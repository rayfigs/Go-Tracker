import { z } from "zod";

// Script format options
export const scriptFormats = ["vsl", "cinematic"] as const;
export type ScriptFormat = typeof scriptFormats[number];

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

// Cinematic elements (Hype Jet 8.2 style)
export const cinematicElementsSchema = z.object({
  genre: z.string(),
  mainCharacter: z.string(),
  setting: z.string(),
  coreDesire: z.string(),
  worstFear: z.string(),
  emotionalCore: z.string(),
  visualStyle: z.string(),
  targetAudience: z.string().optional(),
  offer: z.string().optional(),
  callToAction: z.string().optional(),
});

export type CinematicElements = z.infer<typeof cinematicElementsSchema>;

// Text overlay for post-production
export const textOverlaySchema = z.object({
  id: z.string(),
  text: z.string(),
  position: z.enum(["top", "center", "bottom", "lower-third"]).default("lower-third"),
  style: z.enum(["subtitle", "title", "caption", "headline"]).default("subtitle"),
  startTime: z.number().optional(),
  endTime: z.number().optional(),
});

export type TextOverlay = z.infer<typeof textOverlaySchema>;

// Image framing settings for different aspect ratios
export const imageFramingSchema = z.object({
  focalPointX: z.number().min(0).max(100).default(50),
  focalPointY: z.number().min(0).max(100).default(50),
  zoom: z.number().min(50).max(200).default(100),
});

export type ImageFraming = z.infer<typeof imageFramingSchema>;

// Aspect ratio-specific prompt overrides
export const imagePromptOverridesSchema = z.object({
  landscape: z.string().optional(),
  portrait: z.string().optional(),
  square: z.string().optional(),
});

export type ImagePromptOverrides = z.infer<typeof imagePromptOverridesSchema>;

// Aspect ratio-specific image URL overrides
export const imageUrlOverridesSchema = z.object({
  landscape: z.string().optional(),
  portrait: z.string().optional(),
  square: z.string().optional(),
});

export type ImageUrlOverrides = z.infer<typeof imageUrlOverridesSchema>;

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
  imagePrompt: z.string(), // Base prompt (default/landscape)
  imagePromptOverrides: imagePromptOverridesSchema.optional(), // Aspect ratio-specific prompt overrides
  imageUrl: z.string().optional(), // Base image URL (default/landscape)
  imageUrlOverrides: imageUrlOverridesSchema.optional(), // Aspect ratio-specific image URLs
  textOverlays: z.array(textOverlaySchema).optional(),
  imageFraming: imageFramingSchema.optional(),
  voiceUrl: z.string().optional(), // Generated voiceover audio URL
});

export type Scene = z.infer<typeof sceneSchema>;

// Storyboard section
export const storyboardSectionSchema = z.object({
  name: z.string(),
  description: z.string(),
  scenes: z.array(sceneSchema),
});

export type StoryboardSection = z.infer<typeof storyboardSectionSchema>;

// Full VSL script structure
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

// Cinematic script structure (Hype Jet 8.2 format)
export const cinematicScriptSchema = z.object({
  stimulation: z.string(), // 0-2s: Pattern interrupt
  captivation: z.string(), // 2-6s: Curiosity + stakes
  anticipation: z.string(), // 6-40s: Escalation with micro-turns
  validation: z.string(), // 40-50s: Payoff/reveal
  affectionRevelation: z.string(), // 50-60s: Emotional imprint + future value
  impliedCuriosity: z.string().optional(), // Optional future hook
});

export type CinematicScript = z.infer<typeof cinematicScriptSchema>;

// Visual style options
export const visualStyles = ["talking-head", "cinematic", "motion-graphics", "ugc", "realistic-film", "oil-painting", "stop-motion", "comic-book", "storybook"] as const;
export type VisualStyle = typeof visualStyles[number];

// Script length options (in seconds for cinematic, minutes for VSL)
export const scriptLengths = ["60", "90", "5", "10", "30"] as const;
export type ScriptLength = typeof scriptLengths[number];

// Aspect ratio options for storyboard images
export const aspectRatios = ["landscape", "portrait", "square"] as const;
export type AspectRatio = typeof aspectRatios[number];

// API request schemas
export const generateElementsRequestSchema = z.object({
  businessDescription: z.string().min(20, "Please provide a description (at least 20 characters)"),
  productName: z.string().min(1, "Product/project name is required"),
  scriptFormat: z.enum(scriptFormats).default("vsl"),
});

export type GenerateElementsRequest = z.infer<typeof generateElementsRequestSchema>;

export const generateScriptRequestSchema = z.object({
  elements: z.union([vslElementsSchema, cinematicElementsSchema]),
  scriptLength: z.enum(scriptLengths),
  productName: z.string(),
  scriptFormat: z.enum(scriptFormats).default("vsl"),
});

export type GenerateScriptRequest = z.infer<typeof generateScriptRequestSchema>;

export const generateStoryboardRequestSchema = z.object({
  script: z.union([scriptSchema, cinematicScriptSchema]),
  visualStyle: z.enum(visualStyles),
  productName: z.string(),
  scriptFormat: z.enum(scriptFormats).default("vsl"),
  scriptLength: z.enum(scriptLengths).optional(),
  location: z.string().optional(),
  aspectRatio: z.enum(aspectRatios).default("landscape"),
});

export type GenerateStoryboardRequest = z.infer<typeof generateStoryboardRequestSchema>;

// Character profile for consistent characters across scenes
export const characterProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(), // Physical appearance, clothing, distinctive features
  age: z.string().optional(),
  role: z.string().optional(), // protagonist, antagonist, supporting, etc.
});

export type CharacterProfile = z.infer<typeof characterProfileSchema>;

// Settings for API keys (stored client-side)
export const settingsSchema = z.object({
  imageProvider: z.enum(["fal", "openai", "stability", "replicate"]).default("fal"),
  falApiKey: z.string().optional(),
  openaiApiKey: z.string().optional(),
  stabilityApiKey: z.string().optional(),
  replicateApiKey: z.string().optional(),
  characterProfiles: z.array(characterProfileSchema).optional(),
  // ElevenLabs settings for voice generation
  elevenLabsApiKey: z.string().optional(),
  elevenLabsVoiceId: z.string().optional(),
  elevenLabsModelId: z.string().optional(),
});

export type Settings = z.infer<typeof settingsSchema>;

// Prompt refinement request schema
export const refinePromptRequestSchema = z.object({
  currentPrompt: z.string(),
  feedback: z.string(),
  characterProfiles: z.array(characterProfileSchema).optional(),
  imageUrl: z.string().optional(),
  aspectRatio: z.enum(["landscape", "portrait", "square"]).optional(),
});

export type RefinePromptRequest = z.infer<typeof refinePromptRequestSchema>;

// Export formats
export const exportFormats = ["json", "csv", "image-prompts", "voice-script", "notch"] as const;
export type ExportFormat = typeof exportFormats[number];

// Database schemas
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

// Projects table for saving work
export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  productName: text("product_name").notNull(),
  businessDescription: text("business_description").notNull(),
  scriptFormat: text("script_format").notNull().default("vsl"),
  scriptLength: text("script_length").notNull().default("10"),
  visualStyle: text("visual_style").notNull().default("cinematic"),
  location: text("location"),
  aspectRatio: text("aspect_ratio").default("landscape"),
  elements: jsonb("elements"),
  script: jsonb("script"),
  storyboard: jsonb("storyboard"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

// Reference images for projects (location photos, inspiration, etc.)
export const referenceImages = pgTable("reference_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  objectPath: text("object_path").notNull(),
  filename: text("filename").notNull(),
  contentType: text("content_type"),
  category: text("category").default("global"), // "global" applies to all scenes, "scene" is linked to specific scenes
  linkedSceneIds: text("linked_scene_ids").array().default([]), // Scene IDs this reference is linked to
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertReferenceImageSchema = createInsertSchema(referenceImages).omit({
  id: true,
  createdAt: true,
});

export type InsertReferenceImage = z.infer<typeof insertReferenceImageSchema>;
export type ReferenceImage = typeof referenceImages.$inferSelect;

// Legacy user schema (keep for compatibility with template)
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
