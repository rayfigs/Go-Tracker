import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

/**
 * Client-side Supabase instance.
 * Uses the anon (public) key — safe to include in browser bundles.
 * Auth is only active when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY are set.
 */
export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/** Whether Supabase auth is configured for this deployment */
export const isAuthEnabled = !!supabase;
