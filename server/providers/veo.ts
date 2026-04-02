import { GoogleAuth } from "google-auth-library";

export type VeoAspectRatio = "16:9" | "9:16" | "1:1";

interface VeoVideoOptions {
  duration: number;
  motion?: string;
  aspectRatio: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
  pollIntervalMs?: number;
  maxAttempts?: number;
}

interface VeoGenerateResponse {
  name?: string;
}

interface VeoOperationResponse {
  name?: string;
  done?: boolean;
  error?: { message?: string };
  response?: {
    videos?: Array<{
      bytesBase64Encoded?: string;
      mimeType?: string;
      gcsUri?: string;
    }>;
  };
}

export function getVeoAspectRatio(aspectRatio: string): VeoAspectRatio {
  switch (aspectRatio) {
    case "portrait":
    case "9:16":
      return "9:16";
    case "square":
    case "1:1":
      return "1:1";
    case "landscape":
    case "16:9":
    default:
      return "16:9";
  }
}

export function buildVeoRequestBody(imageBytesBase64: string, mimeType: string, prompt: string, options: VeoVideoOptions) {
  return {
    instances: [
      {
        prompt,
        image: {
          bytesBase64Encoded: imageBytesBase64,
          mimeType,
        },
      },
    ],
    parameters: {
      sampleCount: 1,
      aspectRatio: getVeoAspectRatio(options.aspectRatio),
      durationSeconds: Math.min(Math.max(Math.round(options.duration || 5), 5), 8),
      enhancePrompt: true,
      ...(options.motion ? { negativePrompt: "", personGeneration: "allow_adult", prompt: options.motion } : {}),
    },
  };
}

async function imageUrlToBase64(imageUrl: string, fetchImpl: typeof fetch): Promise<{ data: string; mimeType: string }> {
  if (imageUrl.startsWith("data:")) {
    const match = imageUrl.match(/^data:(.+?);base64,(.+)$/);
    if (!match) {
      throw new Error("Unsupported image data URL");
    }

    return {
      mimeType: match[1],
      data: match[2],
    };
  }

  const response = await fetchImpl(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch Veo source image: ${response.status}`);
  }

  const mimeType = response.headers.get("content-type") || "image/png";
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    mimeType,
    data: buffer.toString("base64"),
  };
}

async function getGoogleAccessToken(): Promise<string> {
  const auth = new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });
  const client = await auth.getClient();
  const token = await client.getAccessToken();

  if (!token.token) {
    throw new Error("Unable to acquire Google Cloud access token for Veo");
  }

  return token.token;
}

function getVeoEndpoint(model = process.env.VEO_MODEL || "veo-2.0-generate-001"): string {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.VERTEX_PROJECT_ID;
  const location = process.env.VERTEX_LOCATION || "us-central1";

  if (!projectId) {
    throw new Error("GOOGLE_CLOUD_PROJECT or VERTEX_PROJECT_ID is required for Veo");
  }

  return `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:predictLongRunning`;
}

export function extractVideoUrlFromOperation(operation: VeoOperationResponse): string {
  const video = operation.response?.videos?.[0];
  if (!video) {
    throw new Error("Veo returned no video output");
  }

  if (video.bytesBase64Encoded) {
    return `data:${video.mimeType || "video/mp4"};base64,${video.bytesBase64Encoded}`;
  }

  if (video.gcsUri) {
    return video.gcsUri;
  }

  throw new Error("Veo returned a video without a usable URL");
}

export async function pollVeoOperation(
  operationName: string,
  options: Pick<VeoVideoOptions, "fetchImpl" | "pollIntervalMs" | "maxAttempts">,
): Promise<VeoOperationResponse> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const pollIntervalMs = options.pollIntervalMs ?? 5_000;
  const maxAttempts = options.maxAttempts ?? 60;
  const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.VERTEX_PROJECT_ID;
  const location = process.env.VERTEX_LOCATION || "us-central1";

  if (!projectId) {
    throw new Error("GOOGLE_CLOUD_PROJECT or VERTEX_PROJECT_ID is required for Veo");
  }

  const token = await getGoogleAccessToken();
  const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/-:fetchPredictOperation`;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ operationName }),
    });

    if (!response.ok) {
      throw new Error(`Failed to poll Veo operation: ${response.status}`);
    }

    const operation = (await response.json()) as VeoOperationResponse;
    if (operation.error?.message) {
      throw new Error(operation.error.message);
    }

    if (operation.done) {
      return operation;
    }

    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  throw new Error("Timed out waiting for Veo video generation");
}

export async function generateVideoVeo(
  imageUrl: string,
  options: VeoVideoOptions,
): Promise<{ url: string; status: string }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const prompt = options.motion?.trim() || "Subtle cinematic motion, realistic camera movement, premium quality";

  const { data, mimeType } = await imageUrlToBase64(imageUrl, fetchImpl);

  const token = await getGoogleAccessToken();
  const response = await fetchImpl(getVeoEndpoint(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(buildVeoRequestBody(data, mimeType, prompt, options)),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Veo generation failed: ${response.status} ${errorText}`);
  }

  const operation = (await response.json()) as VeoGenerateResponse;
  if (!operation.name) {
    throw new Error("Veo did not return an operation name");
  }

  const completed = await pollVeoOperation(operation.name, options);

  return {
    url: extractVideoUrlFromOperation(completed),
    status: "completed",
  };
}
