import { z } from "zod";

// VSL Element types extracted from business description
export const vslElementsSchema = z.object({
  targetAudience: z.string(),
  problem: z.string(),
  agitation: z.string(),
  solution: z.string(),
  uniqueMechanism: z.string(),
  benefits: z.array(z.string()),
  socialProof: z.string(),
  offer: z.string(),
  guarantee: z.string(),
  callToAction: z.string(),
  urgency: z.string(),
});

export type VSLElements = z.infer<typeof vslElementsSchema>;

// Scene in a storyboard
export const sceneSchema = z.object({
  id: z.string(),
  sectionName: z.string(),
  sceneNumber: z.number(),
  shotType: z.string(),
  cameraMovement: z.string(),
  dialog: z.string(),
  visualDescription: z.string(),
  duration: z.number(),
  imagePrompt: z.string(),
  imageUrl: z.string().optional(),
});

export type Scene = z.infer<typeof sceneSchema>;

// Storyboard section
export const storyboardSectionSchema = z.object({
  name: z.string(),
  description: z.string(),
  scenes: z.array(sceneSchema),
});

export type StoryboardSection = z.infer<typeof storyboardSectionSchema>;

// Full script structure
export const scriptSchema = z.object({
  hook: z.string(),
  problemAgitation: z.string(),
  solutionIntro: z.string(),
  mechanismExplanation: z.string(),
  benefitsStack: z.string(),
  socialProof: z.string(),
  offerStack: z.string(),
  guarantee: z.string(),
  closeWithVisualization: z.string(),
  urgencyClose: z.string(),
});

export type Script = z.infer<typeof scriptSchema>;

// Visual style options
export const visualStyles = ["talking-head", "cinematic", "motion-graphics", "ugc"] as const;
export type VisualStyle = typeof visualStyles[number];

// Script length options
export const scriptLengths = ["5", "10", "30"] as const;
export type ScriptLength = typeof scriptLengths[number];

// API request schemas
export const generateElementsRequestSchema = z.object({
  businessDescription: z.string().min(50, "Please provide a detailed business description (at least 50 characters)"),
  productName: z.string().min(1, "Product name is required"),
});

export type GenerateElementsRequest = z.infer<typeof generateElementsRequestSchema>;

export const generateScriptRequestSchema = z.object({
  elements: vslElementsSchema,
  scriptLength: z.enum(scriptLengths),
  productName: z.string(),
});

export type GenerateScriptRequest = z.infer<typeof generateScriptRequestSchema>;

export const generateStoryboardRequestSchema = z.object({
  script: scriptSchema,
  visualStyle: z.enum(visualStyles),
  productName: z.string(),
});

export type GenerateStoryboardRequest = z.infer<typeof generateStoryboardRequestSchema>;

// Settings for API keys (stored client-side)
export const settingsSchema = z.object({
  imageProvider: z.enum(["fal", "openai", "stability", "replicate"]).default("fal"),
  falApiKey: z.string().optional(),
  openaiApiKey: z.string().optional(),
  stabilityApiKey: z.string().optional(),
  replicateApiKey: z.string().optional(),
});

export type Settings = z.infer<typeof settingsSchema>;

// Export formats
export const exportFormats = ["json", "csv", "image-prompts", "voice-script", "notch"] as const;
export type ExportFormat = typeof exportFormats[number];

// Legacy user schema (keep for compatibility with template)
import { sql } from "drizzle-orm";
import { pgTable, text, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
