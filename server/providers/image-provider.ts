import type { ImageProvider } from "@shared/schema";

export function isServerManagedImageProvider(provider: string): provider is ImageProvider {
  return provider === "gemini";
}

export function resolveImageApiKey(provider: string, apiKey?: string): string | undefined {
  if (isServerManagedImageProvider(provider)) {
    return process.env.GOOGLE_API_KEY;
  }

  return apiKey;
}
