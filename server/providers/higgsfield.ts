/**
 * Higgsfield AI provider
 * Handles: file upload, lip-sync (Speak), image-to-video (DoP), SoulId character references
 *
 * Auth: HIGGSFIELD_CREDENTIALS="KEY_ID:KEY_SECRET" in .env
 * Docs: https://docs.higgsfield.ai
 */

import fs from "fs";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type HiggsfieldDopModel = "dop-lite" | "dop-turbo" | "dop-standard";
export type HiggsfieldSpeakQuality = "mid" | "high";
export type HiggsfieldSpeakDuration = 5 | 10 | 15;
export type HiggsfieldJobStatus = "queued" | "in_progress" | "completed" | "failed" | "nsfw";

interface HiggsfieldJobResponse {
  status: HiggsfieldJobStatus;
  request_id: string;
  status_url: string;
  cancel_url: string;
  video?: { url: string };
  images?: Array<{ url: string }>;
}

interface HiggsfieldUploadUrlResponse {
  upload_url: string;
  public_url: string;
}

interface HiggsfieldSoulIdResponse {
  id: string;
  status: "not_ready" | "queued" | "in_progress" | "completed" | "failed";
  name?: string;
}

export interface HiggsfieldSpeakOptions {
  imageUrl: string;         // hosted URL of the face image
  audioUrl: string;         // hosted URL of a WAV file
  prompt?: string;          // motion/style description
  quality?: HiggsfieldSpeakQuality;
  duration?: HiggsfieldSpeakDuration;
  seed?: number;
  fetchImpl?: typeof fetch;
  pollIntervalMs?: number;
  maxAttempts?: number;
}

export interface HiggsfieldDopOptions {
  imageUrl: string;         // hosted URL of the reference image
  prompt: string;
  model?: HiggsfieldDopModel;
  seed?: number;
  enhancePrompt?: boolean;
  fetchImpl?: typeof fetch;
  pollIntervalMs?: number;
  maxAttempts?: number;
}

export interface HiggsfieldSoulIdOptions {
  name: string;
  imageUrls: string[];      // 1–5 reference image URLs
  fetchImpl?: typeof fetch;
  pollIntervalMs?: number;
  maxAttempts?: number;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

function getAuthHeader(): string {
  const creds = process.env.HIGGSFIELD_CREDENTIALS;
  if (!creds) {
    throw new Error(
      "HIGGSFIELD_CREDENTIALS is not set. Add KEY_ID:KEY_SECRET to .env"
    );
  }
  return `Key ${creds}`;
}

const BASE_URL = "https://platform.higgsfield.ai";

function higgsfieldHeaders(): Record<string, string> {
  return {
    Authorization: getAuthHeader(),
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

// ---------------------------------------------------------------------------
// Polling
// ---------------------------------------------------------------------------

async function pollJob(
  requestId: string,
  options: {
    fetchImpl?: typeof fetch;
    pollIntervalMs?: number;
    maxAttempts?: number;
  }
): Promise<HiggsfieldJobResponse> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const pollIntervalMs = options.pollIntervalMs ?? 3_000;
  const maxAttempts = options.maxAttempts ?? 100; // 5 min at 3s intervals

  const statusUrl = `${BASE_URL}/requests/${requestId}/status`;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const res = await fetchImpl(statusUrl, {
      headers: higgsfieldHeaders(),
    });

    if (!res.ok) {
      throw new Error(
        `Higgsfield poll failed: ${res.status} ${await res.text()}`
      );
    }

    const job = (await res.json()) as HiggsfieldJobResponse;

    if (job.status === "completed") return job;
    if (job.status === "failed") throw new Error(`Higgsfield job failed: ${requestId}`);
    if (job.status === "nsfw") throw new Error(`Higgsfield job rejected (NSFW): ${requestId}`);

    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  throw new Error(`Timed out waiting for Higgsfield job: ${requestId}`);
}

// ---------------------------------------------------------------------------
// File upload
// Higgsfield requires hosted URLs — use this to upload local files first.
// ---------------------------------------------------------------------------

/**
 * Upload a local file to Higgsfield's CDN.
 * Returns the public_url to use in subsequent API calls.
 *
 * Accepted content types: image/png, image/jpeg, image/jpg, image/gif,
 * image/webp, audio/x-wav. Note: WAV files must use "audio/x-wav" NOT "audio/wav".
 */
export async function uploadFileToHiggsfield(
  filePath: string,
  contentType: string,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  // Normalize common WAV content type mistake
  if (contentType === "audio/wav") contentType = "audio/x-wav";
  // Step 1: Get a pre-signed upload URL
  const urlRes = await fetchImpl(`${BASE_URL}/files/generate-upload-url`, {
    method: "POST",
    headers: higgsfieldHeaders(),
    body: JSON.stringify({ content_type: contentType }),
  });

  if (!urlRes.ok) {
    throw new Error(
      `Higgsfield upload URL generation failed: ${urlRes.status} ${await urlRes.text()}`
    );
  }

  const { upload_url, public_url } =
    (await urlRes.json()) as HiggsfieldUploadUrlResponse;

  // Step 2: PUT raw bytes to the pre-signed URL
  const fileBytes = fs.readFileSync(filePath);
  const putRes = await fetchImpl(upload_url, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: fileBytes,
  });

  if (!putRes.ok) {
    throw new Error(
      `Higgsfield file upload failed: ${putRes.status} ${await putRes.text()}`
    );
  }

  return public_url;
}

// ---------------------------------------------------------------------------
// Lip-sync: Speak
// Input: face image URL + WAV audio URL → lip-synced video
// ---------------------------------------------------------------------------

/**
 * Generate a lip-synced video clip via Higgsfield Speak.
 * Audio MUST be WAV format.
 * Returns the video URL (hosted for ≥7 days).
 */
export async function generateSpeakHiggsfield(
  options: HiggsfieldSpeakOptions
): Promise<{ url: string; status: string }> {
  const fetchImpl = options.fetchImpl ?? fetch;

  // v1 API requires params wrapper
  const body = {
    params: {
      input_image: {
        type: "image_url",
        image_url: options.imageUrl,
      },
      input_audio: {
        type: "audio_url",
        audio_url: options.audioUrl,
      },
      prompt: options.prompt ?? "Natural speaking motion, direct eye contact, realistic lip sync",
      quality: options.quality ?? "high",
      duration: options.duration ?? 10,
      ...(options.seed !== undefined ? { seed: options.seed } : {}),
    },
  };

  const res = await fetchImpl(`${BASE_URL}/v1/speak/higgsfield`, {
    method: "POST",
    headers: higgsfieldHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(
      `Higgsfield Speak submission failed: ${res.status} ${await res.text()}`
    );
  }

  const job = (await res.json()) as HiggsfieldJobResponse;
  if (!job.request_id) {
    throw new Error("Higgsfield Speak did not return a request_id");
  }

  const completed = await pollJob(job.request_id, {
    fetchImpl,
    pollIntervalMs: options.pollIntervalMs,
    maxAttempts: options.maxAttempts,
  });

  if (!completed.video?.url) {
    throw new Error("Higgsfield Speak completed but returned no video URL");
  }

  return { url: completed.video.url, status: "completed" };
}

// ---------------------------------------------------------------------------
// Image-to-video: DoP
// Input: reference image URL + motion prompt → video clip
// ---------------------------------------------------------------------------

/**
 * Generate a motion video clip via Higgsfield DoP.
 * Use for environmental shots, B-roll, or non-speaking segments.
 * dop-turbo is recommended for pipeline use (priority queue, 2x faster).
 */
export async function generateVideoDop(
  options: HiggsfieldDopOptions
): Promise<{ url: string; status: string }> {
  const fetchImpl = options.fetchImpl ?? fetch;

  // v1 API requires params wrapper
  const body = {
    params: {
      model: options.model ?? "dop-turbo",
      prompt: options.prompt,
      input_images: [
        { type: "image_url", image_url: options.imageUrl },
      ],
      ...(options.seed !== undefined ? { seed: options.seed } : {}),
      ...(options.enhancePrompt !== undefined
        ? { enhance_prompt: options.enhancePrompt }
        : {}),
    },
  };

  const res = await fetchImpl(`${BASE_URL}/v1/image2video/dop`, {
    method: "POST",
    headers: higgsfieldHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(
      `Higgsfield DoP submission failed: ${res.status} ${await res.text()}`
    );
  }

  const job = (await res.json()) as HiggsfieldJobResponse;
  if (!job.request_id) {
    throw new Error("Higgsfield DoP did not return a request_id");
  }

  const completed = await pollJob(job.request_id, {
    fetchImpl,
    pollIntervalMs: options.pollIntervalMs,
    maxAttempts: options.maxAttempts,
  });

  if (!completed.video?.url) {
    throw new Error("Higgsfield DoP completed but returned no video URL");
  }

  return { url: completed.video.url, status: "completed" };
}

// ---------------------------------------------------------------------------
// SoulId: persistent character reference
// Create once, reuse across all clips for consistent character appearance.
// ---------------------------------------------------------------------------

/**
 * Create a SoulId (persistent character reference) from 1–5 reference images.
 * Poll until ready, then use the returned id in text2image/soul calls.
 */
export async function createSoulId(
  options: HiggsfieldSoulIdOptions
): Promise<string> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const pollIntervalMs = options.pollIntervalMs ?? 3_000;
  const maxAttempts = options.maxAttempts ?? 40; // 2 min

  const body = {
    name: options.name,
    input_images: options.imageUrls.map((url) => ({
      type: "image_url",
      image_url: url,
    })),
  };

  const res = await fetchImpl(`${BASE_URL}/v1/custom-references`, {
    method: "POST",
    headers: higgsfieldHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(
      `Higgsfield SoulId creation failed: ${res.status} ${await res.text()}`
    );
  }

  const soul = (await res.json()) as HiggsfieldSoulIdResponse;
  if (!soul.id) {
    throw new Error("Higgsfield SoulId did not return an id");
  }

  // Poll until ready
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const statusRes = await fetchImpl(
      `${BASE_URL}/v1/custom-references/${soul.id}`,
      { headers: higgsfieldHeaders() }
    );

    if (!statusRes.ok) {
      throw new Error(`Higgsfield SoulId poll failed: ${statusRes.status}`);
    }

    const current = (await statusRes.json()) as HiggsfieldSoulIdResponse;

    if (current.status === "completed") return soul.id;
    if (current.status === "failed") {
      throw new Error(`Higgsfield SoulId creation failed for id: ${soul.id}`);
    }

    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  throw new Error(`Timed out waiting for Higgsfield SoulId: ${soul.id}`);
}

/**
 * List existing SoulIds (character references).
 */
export async function listSoulIds(
  fetchImpl: typeof fetch = fetch
): Promise<HiggsfieldSoulIdResponse[]> {
  const res = await fetchImpl(
    `${BASE_URL}/v1/custom-references/list?page=1&page_size=50`,
    { headers: higgsfieldHeaders() }
  );

  if (!res.ok) {
    throw new Error(
      `Higgsfield SoulId list failed: ${res.status} ${await res.text()}`
    );
  }

  return res.json() as Promise<HiggsfieldSoulIdResponse[]>;
}
