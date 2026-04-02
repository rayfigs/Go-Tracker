import type { VideoProvider } from "@shared/schema";

export function isServerManagedVideoProvider(provider: string): provider is VideoProvider {
  return provider === "veo";
}

export function resolveVideoApiKey(provider: string, apiKey?: string): string | undefined {
  if (isServerManagedVideoProvider(provider)) {
    return process.env.GOOGLE_API_KEY || process.env.VEO_API_KEY;
  }

  return apiKey;
}
