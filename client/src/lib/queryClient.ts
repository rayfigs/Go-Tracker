import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { supabase } from "./supabase";

/**
 * Base URL for API requests.
 * In dev (Vite), this is empty so fetches go to the same origin.
 * In production (Vercel), VITE_API_URL points to the Railway backend.
 */
export const API_BASE: string = import.meta.env.VITE_API_URL || "";

/**
 * Get the current Supabase access token (if available).
 * Returns undefined when auth is not configured or the user is not signed in.
 */
async function getAuthToken(): Promise<string | undefined> {
  if (!supabase) return undefined;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token;
}

/**
 * Build headers for an API request, automatically injecting the auth token
 * when Supabase auth is configured and the user is signed in.
 */
async function buildHeaders(extraHeaders?: Record<string, string>): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extraHeaders };
  const token = await getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
  timeoutMs: number = 15000,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = await buildHeaders(
      data ? { "Content-Type": "application/json" } : undefined,
    );

    const res = await fetch(`${API_BASE}${url}`, {
      method,
      headers,
      body: data ? JSON.stringify(data) : undefined,
      credentials: "include",
      signal: controller.signal,
    });

    await throwIfResNotOk(res);
    return res;
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Request timed out. The database may be unavailable.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const headers = await buildHeaders();

    const res = await fetch(`${API_BASE}${queryKey.join("/")}`, {
      credentials: "include",
      headers,
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});

/**
 * Helper to get auth headers for direct fetch calls (SSE endpoints, etc.).
 * Import this in components that do their own `fetch()` to `/api/` endpoints.
 */
export { getAuthToken, buildHeaders };
