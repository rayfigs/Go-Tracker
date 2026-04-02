import { createClient } from "@supabase/supabase-js";
import type { Request, Response, NextFunction } from "express";

// Extend Express Request to carry the authenticated user ID
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

// Server-side Supabase client (uses the service-role key so it can validate
// any user's JWT without being restricted by RLS).
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabaseAdmin: ReturnType<typeof createClient> | null = null;

if (supabaseUrl && supabaseServiceKey) {
  supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Middleware that requires a valid Supabase JWT in the Authorization header.
 *
 * If auth is not configured (missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)
 * the middleware falls through with `req.userId = undefined` so the app still
 * works in local dev without Supabase.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  // If Supabase auth is not configured, allow unauthenticated access (local dev)
  if (!supabaseAdmin) {
    req.userId = undefined;
    return next();
  }

  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Missing authentication token" });
  }

  try {
    const {
      data: { user },
      error,
    } = await supabaseAdmin.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    req.userId = user.id;
    next();
  } catch (err) {
    console.error("Auth middleware error:", err);
    return res.status(401).json({ error: "Authentication failed" });
  }
}

/**
 * Optional auth — extracts userId if a token is present but doesn't reject
 * unauthenticated requests. Useful for endpoints that work with or without
 * auth (e.g., health check, public endpoints).
 */
export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
  if (!supabaseAdmin) {
    req.userId = undefined;
    return next();
  }

  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    req.userId = undefined;
    return next();
  }

  try {
    const {
      data: { user },
    } = await supabaseAdmin.auth.getUser(token);
    req.userId = user?.id;
  } catch {
    req.userId = undefined;
  }

  next();
}
