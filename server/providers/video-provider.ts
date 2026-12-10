import type { VideoProvider } from "@shared/schema";

export function isServerManagedVideoProvider(provider: string): provider is VideoProvider {
  return provider === "veo" || provider === "higgsfield";
}

export function resolveVideoApiKey(provider: string, apiKey?: string): string | undefined {
  if (provider === "veo") {
    return process.env.GOOGLE_API_KEY || process.env.VEO_API_KEY;
  }

  if (provider === "higgsfield") {
    return process.env.HIGGSFIELD_CREDENTIALS;
  }

  return apiKey;
}
