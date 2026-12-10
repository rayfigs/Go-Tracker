import { GoogleGenerativeAI } from "@google/generative-ai";

export type GeminiAspectRatio = "16:9" | "9:16" | "1:1";

interface GeminiImageOptions {
  aspectRatio: GeminiAspectRatio;
  style?: string;
  referenceImageUrl?: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
}

interface GeminiInlineData {
  data: string;
  mimeType?: string;
}

interface GeminiResponsePart {
  inlineData?: GeminiInlineData;
  text?: string;
}

interface GeminiResponseCandidate {
  content?: {
    parts?: GeminiResponsePart[];
  };
}

interface GeminiResponseShape {
  candidates?: GeminiResponseCandidate[];
}

export function getGeminiAspectRatio(aspectRatio: string): GeminiAspectRatio {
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

export function buildGeminiPrompt(prompt: string, options: Pick<GeminiImageOptions, "aspectRatio" | "style">): string {
  const instructions = [
    "Generate a single cinematic still image.",
    `Aspect ratio: ${options.aspectRatio}.`,
    options.style ? `Visual style: ${options.style}.` : null,
    "Do not return multiple images, collages, diptychs, or contact sheets.",
    prompt,
  ].filter(Boolean);

  return instructions.join(" ");
}

export function extractImageDataUrlFromGeminiResponse(response: GeminiResponseShape): string {
  const parts = response.candidates?.flatMap((candidate) => candidate.content?.parts ?? []) ?? [];
  const inlineImage = parts.find((part) => part.inlineData?.data);

  if (!inlineImage?.inlineData?.data) {
    const textFallback = parts
      .map((part) => part.text)
      .filter(Boolean)
      .join(" ")
      .trim();

    throw new Error(textFallback || "Gemini returned no image data");
  }

  const mimeType = inlineImage.inlineData.mimeType || "image/png";
  return `data:${mimeType};base64,${inlineImage.inlineData.data}`;
}

function parseDataUrl(dataUrl: string): GeminiResponsePart {
  const match = dataUrl.match(/^data:(.+?);base64,(.+)$/);
  if (!match) {
    throw new Error("Unsupported reference image data URL");
  }

  return {
    inlineData: {
      mimeType: match[1],
      data: match[2],
    },
  };
}

async function buildReferenceImagePart(referenceImageUrl: string, fetchImpl: typeof fetch): Promise<GeminiResponsePart> {
  if (referenceImageUrl.startsWith("data:")) {
    return parseDataUrl(referenceImageUrl);
  }

  const response = await fetchImpl(referenceImageUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch Gemini reference image: ${response.status}`);
  }

  const mimeType = response.headers.get("content-type") || "image/png";
  const buffer = Buffer.from(await response.arrayBuffer());

  return {
    inlineData: {
      mimeType,
      data: buffer.toString("base64"),
    },
  };
}

export async function generateImageGemini(
  prompt: string,
  options: GeminiImageOptions
): Promise<{ url: string; seed?: number }> {
  const apiKey = options.apiKey || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error("GOOGLE_API_KEY is not configured");
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-preview-04-17" });
  const fetchImpl = options.fetchImpl ?? fetch;

  const parts: GeminiResponsePart[] = [{ text: buildGeminiPrompt(prompt, options) }];

  if (options.referenceImageUrl) {
    parts.push(await buildReferenceImagePart(options.referenceImageUrl, fetchImpl));
  }

  const result = await model.generateContent({
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"],
    },
  } as any);

  const response = (result as any)?.response ?? result;
  return {
    url: extractImageDataUrlFromGeminiResponse(response as GeminiResponseShape),
  };
}
