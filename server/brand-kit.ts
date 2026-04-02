import { createClient } from "@supabase/supabase-js";
import type { BrandContext } from "@shared/schema";

type BrandKitRow = Record<string, any>;

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const brandSupabase =
  supabaseUrl && supabaseServiceKey
    ? createClient(supabaseUrl, supabaseServiceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

const BRAND_TABLES = [
  { table: "brand_kits", filterColumn: "client_id" },
  { table: "client_brand_kits", filterColumn: "client_id" },
  { table: "clients", filterColumn: "id" },
] as const;

function pickString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function ensureStringArray(value: unknown): string[] | undefined {
  if (Array.isArray(value)) {
    const items = value.map(pickString).filter((item): item is string => Boolean(item));
    return items.length > 0 ? items : undefined;
  }

  if (typeof value === "string" && value.trim()) {
    return value
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return undefined;
}

function normalizeColors(row: BrandKitRow): BrandContext["colors"] | undefined {
  const colors = row.colors ?? row.brand_colors ?? {};
  const palette = typeof colors === "object" && colors ? colors : {};

  const normalized = {
    primary: pickString(palette.primary ?? row.primary_color),
    secondary: pickString(palette.secondary ?? row.secondary_color),
    accent: pickString(palette.accent ?? row.accent_color),
    background: pickString(palette.background ?? palette.dark ?? row.background_color),
    text: pickString(palette.text ?? row.text_color),
  };

  return Object.values(normalized).some(Boolean) ? normalized : undefined;
}

function normalizeTypography(row: BrandKitRow): BrandContext["typography"] | undefined {
  const typography = row.typography ?? row.fonts ?? {};
  const social = typography.social ?? {};

  const normalized = {
    headingFont: pickString(
      social.heading ?? typography.heading ?? typography.headingFont ?? row.heading_font,
    ),
    bodyFont: pickString(
      social.body ?? typography.body ?? typography.bodyFont ?? row.body_font,
    ),
  };

  return Object.values(normalized).some(Boolean) ? normalized : undefined;
}

export function normalizeBrandContext(row: BrandKitRow, clientId: string, sourceTable?: string): BrandContext {
  const tone = ensureStringArray(row.tone ?? row.brand_tone ?? row.voice_attributes);
  const imageryGuidelines = ensureStringArray(
    row.imagery_guidelines ?? row.visual_guidelines ?? row.brand_guidelines ?? row.style_notes,
  );
  const complianceRules = ensureStringArray(
    row.compliance_rules ?? row.compliance ?? row.legal_rules ?? row.claim_rules,
  );

  return {
    clientId,
    clientName: pickString(row.client_name ?? row.name),
    sourceTable,
    colors: normalizeColors(row),
    typography: normalizeTypography(row),
    tone,
    imageryGuidelines,
    complianceRules,
    raw: row,
  };
}

export async function fetchBrandContext(clientId?: string | null): Promise<BrandContext | null> {
  if (!clientId || !brandSupabase) {
    return null;
  }

  for (const candidate of BRAND_TABLES) {
    try {
      const { data, error } = await brandSupabase
        .from(candidate.table)
        .select("*")
        .eq(candidate.filterColumn, clientId)
        .limit(1)
        .maybeSingle();

      if (error) {
        continue;
      }

      if (data) {
        return normalizeBrandContext(data, clientId, candidate.table);
      }
    } catch {
      continue;
    }
  }

  return null;
}

function joinGuidance(label: string, items?: string[]): string {
  return items && items.length > 0 ? `${label}: ${items.join("; ")}` : "";
}

export function buildBrandDirective(brandContext?: BrandContext | null): string {
  if (!brandContext) {
    return "";
  }

  const lines = [
    "BRAND CONTEXT (mandatory when relevant):",
    brandContext.clientName ? `- Client: ${brandContext.clientName}` : `- Client ID: ${brandContext.clientId}`,
    brandContext.colors
      ? `- Colors: primary ${brandContext.colors.primary || "n/a"}, secondary ${brandContext.colors.secondary || "n/a"}, accent ${brandContext.colors.accent || "n/a"}, background ${brandContext.colors.background || "n/a"}, text ${brandContext.colors.text || "n/a"}`
      : "",
    brandContext.typography
      ? `- Typography: heading ${brandContext.typography.headingFont || "n/a"}, body ${brandContext.typography.bodyFont || "n/a"}`
      : "",
    joinGuidance("- Tone", brandContext.tone),
    joinGuidance("- Imagery", brandContext.imageryGuidelines),
    joinGuidance("- Compliance", brandContext.complianceRules),
    "- Respect this brand context in voice, claims, visual styling, and scene details without turning the script into a sterile brand memo.",
  ].filter(Boolean);

  return lines.join("\n");
}

export function buildBrandImagePrefix(brandContext?: BrandContext | null): string {
  if (!brandContext) {
    return "";
  }

  const parts = [
    brandContext.clientName ? `${brandContext.clientName} brand look.` : undefined,
    brandContext.colors
      ? `Brand palette: primary ${brandContext.colors.primary || "n/a"}, secondary ${brandContext.colors.secondary || "n/a"}, accent ${brandContext.colors.accent || "n/a"}, background ${brandContext.colors.background || "n/a"}, text ${brandContext.colors.text || "n/a"}.`
      : undefined,
    brandContext.typography
      ? `Typography cues: heading ${brandContext.typography.headingFont || "n/a"}, body ${brandContext.typography.bodyFont || "n/a"}.`
      : undefined,
    brandContext.tone?.length ? `Tone: ${brandContext.tone.join(", ")}.` : undefined,
    brandContext.imageryGuidelines?.length
      ? `Visual guidelines: ${brandContext.imageryGuidelines.join("; ")}.`
      : undefined,
    brandContext.complianceRules?.length
      ? `Compliance constraints: ${brandContext.complianceRules.join("; ")}.`
      : undefined,
  ].filter(Boolean);

  return parts.join(" ");
}
