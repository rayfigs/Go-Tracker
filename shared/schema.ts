import { z } from "zod";

// Script format options
export const scriptFormats = ["vsl", "cinematic"] as const;
export type ScriptFormat = typeof scriptFormats[number];

// Aspect ratio options for storyboard images (declared early for use in imageVersionSchema)
export const aspectRatios = ["landscape", "portrait", "square"] as const;
export type AspectRatio = typeof aspectRatios[number];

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

// Story elements — narrative DNA for character-driven stories
// Replaces marketing-first extraction with story-first extraction
export const storyElementsSchema = z.object({
  protagonist: z.string(),           // Who they are, their flaw, their world
  desire: z.string(),                // What they want (concrete, visible)
  obstacle: z.string(),              // What stands in the way
  transformation: z.string(),        // How they change (before → after arc)
  setting: z.string(),               // Where this takes place (specific, filmable)
  emotionalCore: z.string(),         // The driving emotion of the story
  genre: z.string(),                 // thriller, drama, inspirational, etc.
  visualStyle: z.string(),           // Tone/look
  keyProps: z.array(z.string()),     // Objects meaningful to THIS story (derived from business, not hardcoded)
  keyLocations: z.array(z.string()), // Specific places in THIS story
  // Marketing (optional, for CTA integration)
  offer: z.string().optional(),
  callToAction: z.string().optional(),
  targetAudience: z.string().optional(),
});

export type StoryElements = z.infer<typeof storyElementsSchema>;

// Muse Storyfinding: 5 Story Keywords (Purpose Pillar)
// Each keyword is a single word + definition answering a specific prompt
export const storyKeywordsSchema = z.object({
  inspiration: z.object({ word: z.string(), definition: z.string() }), // "What is most inspiring about this story?"
  different: z.object({ word: z.string(), definition: z.string() }),    // "What makes this story different?"
  audience: z.object({ word: z.string(), definition: z.string() }),     // "Who is the audience?"
  feeling: z.object({ word: z.string(), definition: z.string() }),      // "How do we want this story to feel?"
  action: z.object({ word: z.string(), definition: z.string() }),       // "What do we want our audience to do?"
});
export type StoryKeywords = z.infer<typeof storyKeywordsSchema>;

// Muse Storyfinding: 7 Story Types
export const storyTypes = ["origin", "impact", "teaching", "values", "why", "objection", "vision"] as const;
export type StoryType = (typeof storyTypes)[number];

// Muse Storyfinding: Character Brief (People Pillar — "The Heart")
export const characterBriefSchema = z.object({
  name: z.string(),
  bio: z.string(),
  physicalDescription: z.string().optional(), // Visual appearance for image generation: body type, skin tone, hair, age appearance, distinguishing features
  desire: z.object({ description: z.string(), rating: z.number().min(1).max(5) }),
  motivation: z.object({ description: z.string(), rating: z.number().min(1).max(5) }),
  uniqueness: z.object({ description: z.string(), rating: z.number().min(1).max(5) }),
  keywordsRepresented: z.array(z.string()),
});
export type CharacterBrief = z.infer<typeof characterBriefSchema>;

// Muse Storyfinding: 6 Essential Plot Points (Plot Pillar)
export const plotPointsSchema = z.object({
  hook: z.string(),       // Specific, vulnerable opening with subservient conflict
  conflict: z.string(),   // The big challenge the Heart faces
  initiation: z.string(), // First step to overcome (persistence in face of challenge)
  journey: z.string(),    // Key moments: Wins, Wipeouts, Wild
  resolution: z.string(), // Conflict resolved
  jab: z.string(),        // Universal ending expressing character growth + CTA
});
export type PlotPoints = z.infer<typeof plotPointsSchema>;

// Muse Storyfinding: Combined output (stored in project.elements for cinematic format)
export const storyfindingElementsSchema = z.object({
  keywords: storyKeywordsSchema,
  character: characterBriefSchema,
  storyType: z.enum(storyTypes),
  plotPoints: plotPointsSchema,
  places: z.array(z.object({
    plotPoint: z.string(),
    location: z.string(),
    description: z.string(),
  })),
  targetAudience: z.string().optional(),
  offer: z.string().optional(),
  callToAction: z.string().optional(),
});
export type StoryfindingElements = z.infer<typeof storyfindingElementsSchema>;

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

// Aspect ratio-specific video URL overrides
export const videoUrlOverridesSchema = z.object({
  landscape: z.string().optional(),
  portrait: z.string().optional(),
  square: z.string().optional(),
});

export type VideoUrlOverrides = z.infer<typeof videoUrlOverridesSchema>;

// Video provider options
export const videoProviders = ["runway", "kling", "luma", "veo"] as const;
export type VideoProvider = typeof videoProviders[number];
export const imageProviders = ["fal", "openai", "stability", "replicate", "ideogram", "gemini"] as const;
export type ImageProvider = typeof imageProviders[number];

// =============================================================================
// IMAGE GENERATION BEST PRACTICES
// =============================================================================
// Structured prompt system for predictable, consistent image generation
// Separates concerns to avoid conflicting/ambiguous instructions

// Structured prompt components - separates concerns for clarity
export const structuredPromptSchema = z.object({
  // WHO - Primary subject (required, most important)
  subject: z.string(), // "Marcus, African American man early 30s with short cropped hair and beard"

  // ACTION - What they're doing/expression (required)
  action: z.string(), // "exhausted expression, tired eyes with dark circles, holding barcode scanner"

  // PROP - One key prop or detail (optional, but helps focus)
  keyProp: z.string().optional(), // "handheld retail barcode scanner with red LED light"

  // ENVIRONMENT - Where (optional)
  environment: z.string().optional(), // "retail store interior, fluorescent lighting, beige walls"

  // LIGHTING - Atmosphere/mood (inherited from visual consistency if not specified)
  lighting: z.string().optional(), // "harsh overhead fluorescent, sickly yellow-green cast"

  // STYLE - Style anchor (inherited from visual style if not specified)
  styleAnchor: z.string().optional(), // "claymation stop-motion, smooth polymer clay, Laika Studios"

  // SHOT - Camera framing (inherited from scene shotType)
  shotType: z.string().optional(), // "extreme close-up portrait"

  // NEGATIVE - What to avoid (helps prevent misinterpretation)
  negativePrompt: z.string().optional(), // "gun, weapon, firearm, red eyes, demon"
});

export type StructuredPrompt = z.infer<typeof structuredPromptSchema>;

// Image version - tracks each generated image with its prompt and metadata
export const imageVersionSchema = z.object({
  id: z.string(),
  imageUrl: z.string(),
  prompt: z.string(), // The final composed prompt used
  structuredPrompt: structuredPromptSchema.optional(), // Structured breakdown if available
  userDirection: z.string().optional(), // What the user asked to change
  aspectRatio: z.enum(aspectRatios),
  provider: z.string(),
  generatedAt: z.string(), // ISO timestamp
  isFavorite: z.boolean().default(false),
  isSelected: z.boolean().default(false), // Currently selected/active version
});

export type ImageVersion = z.infer<typeof imageVersionSchema>;

// Image history for a scene - tracks all versions across aspect ratios
export const imageHistorySchema = z.object({
  sceneId: z.string(),
  versions: z.array(imageVersionSchema),
});

export type ImageHistory = z.infer<typeof imageHistorySchema>;

// User direction for image refinement
export const imageDirectionSchema = z.object({
  sceneId: z.string(),
  currentImageUrl: z.string().optional(),
  direction: z.string(), // "Make the eyes look more tired, not red. The scanner should look like a retail barcode scanner, not a gun."
  keepElements: z.array(z.string()).optional(), // ["lighting", "style", "pose"]
  changeElements: z.array(z.string()).optional(), // ["prop", "expression"]
});

export type ImageDirection = z.infer<typeof imageDirectionSchema>;

// Prompt problem patterns to detect and fix
export const PROMPT_PROBLEM_PATTERNS = {
  // Terms that AI often misinterprets
  ambiguousTerms: {
    "scanner gun": "handheld retail barcode scanner with red LED display",
    "gun scanner": "handheld retail barcode scanner with red LED display",
    "bloodshot eyes": "tired eyes with visible fatigue and dark circles under eyes",
    "red eyes": "tired eyes with slight redness from fatigue",
    "white-knuckle": "tight grip with tense fingers",
    "death grip": "tight firm grip",
  },
  // Video/motion concepts that don't work in static images
  motionTerms: [
    "flickering", "flicker", "stuttered", "stutter", "increments",
    "transitioning", "cuts to", "panning", "tracking", "dollying",
    "zooming", "moving", "walking", "running", "jumping",
  ],
  // Abstract emotional terms that need concrete visual descriptions
  abstractEmotions: {
    "tension": "visible stress in facial muscles, furrowed brow",
    "anxiety": "wide eyes, slightly parted lips, raised eyebrows",
    "exhaustion": "drooping eyelids, dark circles, slack facial muscles",
    "determination": "set jaw, focused gaze, slight squint",
    "hope": "soft eyes, slight smile, relaxed brow",
  },
} as const;

// Individual shot within a scene (sub-division of a scene's visual choreography)
export const shotSchema = z.object({
  id: z.string(),
  shotNumber: z.number(),
  shotType: z.string(),           // e.g. "ECU", "Wide", "Insert", "Macro"
  cameraMovement: z.string(),     // e.g. "static", "snap zoom", "whip pan"
  visualDescription: z.string(),  // What we see in this specific shot
  duration: z.number(),           // Seconds (can be fractional: 0.3, 0.5, 2.8)
  imagePrompt: z.string(),        // AI image generation prompt for this shot
  imagePromptOverrides: imagePromptOverridesSchema.optional(),
  imageUrl: z.string().optional(),
  imageUrlOverrides: imageUrlOverridesSchema.optional(),
  imageHistory: z.array(imageVersionSchema).optional(), // Version history per shot
});

export type Shot = z.infer<typeof shotSchema>;

// B-roll shot within a scene (supplementary footage that cuts away from A-roll)
export const brollShotSchema = z.object({
  id: z.string(),
  triggerWord: z.string(),         // Word in the dialog that triggers the B-roll cut-away
  shotType: z.string(),            // e.g., "detail", "establishing", "insert"
  visualDescription: z.string(),   // What this B-roll shot shows
  duration: z.number(),            // Seconds
  imagePrompt: z.string(),         // Image generation prompt
  imageUrl: z.string().optional(), // Generated B-roll image
  videoUrl: z.string().optional(), // Generated B-roll video clip
});

export type BrollShot = z.infer<typeof brollShotSchema>;

// Whisper word-level timestamp
export const transcriptionWordSchema = z.object({
  word: z.string(),
  start: z.number(),  // seconds
  end: z.number(),    // seconds
});

export type TranscriptionWord = z.infer<typeof transcriptionWordSchema>;

// Caption generated from transcription
export const captionSchema = z.object({
  text: z.string(),
  startTime: z.number(),  // seconds
  endTime: z.number(),    // seconds
});

export type Caption = z.infer<typeof captionSchema>;

// Scene in a storyboard
export const sceneSchema = z.object({
  id: z.string(),
  sectionName: z.string(),
  sceneNumber: z.number(),
  shotType: z.string(),           // Compound choreography: "Flash cut montage ending in ECU"
  cameraMovement: z.string(),     // Full camera journey: "Rapid cuts to slow push on eyes"
  dialog: z.string(),
  visualDescription: z.string(),  // Full shot-by-shot breakdown as text
  duration: z.number(),
  imagePrompt: z.string(), // Hero frame prompt (default/landscape)
  imagePromptOverrides: imagePromptOverridesSchema.optional(), // Aspect ratio-specific prompt overrides
  structuredPrompt: structuredPromptSchema.optional(), // Structured prompt breakdown for better control
  imageUrl: z.string().optional(), // Hero frame image URL (default/landscape)
  imageUrlOverrides: imageUrlOverridesSchema.optional(), // Aspect ratio-specific image URLs
  imageHistory: z.array(imageVersionSchema).optional(), // All generated versions for this scene
  textOverlays: z.array(textOverlaySchema).optional(),
  imageFraming: imageFramingSchema.optional(),
  voiceUrl: z.string().optional(), // Generated voiceover audio URL
  videoUrl: z.string().optional(), // Base video URL (default/landscape)
  videoUrlOverrides: videoUrlOverridesSchema.optional(), // Aspect ratio-specific video URLs
  shots: z.array(shotSchema).optional(), // Multi-shot breakdown (undefined = legacy single-shot scene)
  musicUrl: z.string().optional(),  // Per-scene music clip URL (future)
  sfxUrl: z.string().optional(),    // Per-scene sound effect URL (future)

  // A-roll / B-roll pipeline fields
  arollImageUrl: z.string().optional(),    // A-roll (talking head) image
  arollVideoUrl: z.string().optional(),    // A-roll video clip
  brollShots: z.array(brollShotSchema).optional(), // B-roll shots for this scene

  // Voice QA fields
  transcription: z.string().optional(),           // Whisper transcription text
  transcriptionWords: z.array(transcriptionWordSchema).optional(), // Word-level timestamps
  actualWps: z.number().optional(),               // Measured words-per-second
  qaStatus: z.enum(["pending", "passed", "failed", "retrying"]).optional(),
  qaRetryCount: z.number().optional(),            // Number of retry attempts
  captions: z.array(captionSchema).optional(),    // Generated captions with timing
});

export type Scene = z.infer<typeof sceneSchema>;

// Storyboard section
export const storyboardSectionSchema = z.object({
  name: z.string(),
  description: z.string(),
  scenes: z.array(sceneSchema),
  musicUrl: z.string().optional(),    // Section-level mood music URL (future)
  musicMood: z.string().optional(),   // Mood tag for future music generation ("tense", "hopeful", "triumphant")
  sfxNotes: z.string().optional(),    // SFX direction for future generation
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

// Note: AspectRatio is declared at the top of the file (needed early for imageVersionSchema)

// API request schemas
export const generateElementsRequestSchema = z.object({
  businessDescription: z.string().min(20, "Please provide a description (at least 20 characters)"),
  productName: z.string().min(1, "Product/project name is required"),
  scriptFormat: z.enum(scriptFormats).default("vsl"),
});

export type GenerateElementsRequest = z.infer<typeof generateElementsRequestSchema>;

export const generateScriptRequestSchema = z.object({
  elements: z.union([vslElementsSchema, cinematicElementsSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one cinematic element is required" }
  )]),
  scriptLength: z.enum(scriptLengths),
  productName: z.string(),
  scriptFormat: z.enum(scriptFormats).default("vsl"),
  clientId: z.string().optional(),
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
  clientId: z.string().optional(),
});

export type GenerateStoryboardRequest = z.infer<typeof generateStoryboardRequestSchema>;

// Character profile for consistent characters across scenes
export const characterProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(), // Physical appearance, clothing, distinctive features
  age: z.string().optional(),
  role: z.string().optional(), // protagonist, antagonist, supporting, etc.
  isActive: z.boolean().default(true), // Whether this character is used in the current project
});

export type CharacterProfile = z.infer<typeof characterProfileSchema>;

// Built-in character library - diverse archetypes for various storytelling needs
// These are designed to be visually distinct and work across different visual styles
export const CHARACTER_LIBRARY: CharacterProfile[] = [
  // PROTAGONISTS - Relatable everyday people
  {
    id: "lib-marcus",
    name: "Marcus",
    description: "African American man, early 30s, medium build, short cropped black hair with subtle fade, warm brown skin, kind eyes with slight crow's feet, short well-groomed beard, wearing casual business attire - usually navy or gray button-up shirt, approachable confident posture",
    age: "early 30s",
    role: "protagonist",
    isActive: false,
  },
  {
    id: "lib-elena",
    name: "Elena",
    description: "Latina woman, late 20s, petite athletic build, long wavy dark brown hair often in a loose ponytail, olive skin, expressive dark eyes, natural makeup, wearing practical stylish clothing - fitted blazer over simple top, determined yet warm expression",
    age: "late 20s",
    role: "protagonist",
    isActive: false,
  },
  {
    id: "lib-david",
    name: "David",
    description: "Caucasian man, mid 40s, tall lean build, salt-and-pepper short hair with receding hairline, light stubble, blue-gray eyes behind modern rectangular glasses, wearing smart casual - oxford shirt with rolled sleeves, thoughtful professorial demeanor",
    age: "mid 40s",
    role: "protagonist",
    isActive: false,
  },
  {
    id: "lib-priya",
    name: "Priya",
    description: "South Asian woman, early 40s, medium height, black hair in professional bob cut, warm brown skin, bright intelligent eyes, minimal elegant jewelry, wearing contemporary professional clothing - structured blouse and tailored pants, confident composed presence",
    age: "early 40s",
    role: "protagonist",
    isActive: false,
  },

  // SUPPORTING CHARACTERS - Mentors, experts, friends
  {
    id: "lib-james",
    name: "James",
    description: "East Asian man, late 50s, distinguished appearance, short gray hair neatly styled, kind weathered face with smile lines, wearing business professional - well-fitted dark suit, reading glasses sometimes perched on nose, wise mentor energy",
    age: "late 50s",
    role: "mentor",
    isActive: false,
  },
  {
    id: "lib-sarah",
    name: "Sarah",
    description: "Caucasian woman, mid 30s, medium build, shoulder-length auburn hair with natural wave, fair skin with light freckles, green eyes, wearing creative professional attire - colorful scarf or statement piece, friendly enthusiastic expression",
    age: "mid 35s",
    role: "friend",
    isActive: false,
  },
  {
    id: "lib-omar",
    name: "Omar",
    description: "Middle Eastern man, late 30s, athletic build, short black curly hair and full well-groomed beard, olive skin, dark expressive eyes, wearing casual tech industry style - henley shirt or quarter-zip sweater, confident relaxed posture",
    age: "late 30s",
    role: "expert",
    isActive: false,
  },

  // TRANSFORMATION/SUCCESS STORIES
  {
    id: "lib-jennifer",
    name: "Jennifer",
    description: "African American woman, early 50s, elegant bearing, natural gray-streaked black hair in sophisticated style, rich brown skin, warm welcoming smile, tasteful gold jewelry, wearing elevated casual - cashmere sweater and quality accessories, radiates accomplishment and warmth",
    age: "early 50s",
    role: "success-story",
    isActive: false,
  },
  {
    id: "lib-michael",
    name: "Michael",
    description: "Caucasian man, late 20s, fit athletic build, sandy brown hair with casual styled look, light tan skin, bright blue eyes, clean-shaven with strong jawline, wearing modern athleisure or smart casual, energetic optimistic presence",
    age: "late 20s",
    role: "success-story",
    isActive: false,
  },

  // SKEPTIC/EVERYMAN
  {
    id: "lib-linda",
    name: "Linda",
    description: "Mixed heritage woman, mid 40s, average build, dark hair with gray streaks pulled back practically, tired but intelligent eyes, minimal makeup, wearing comfortable everyday clothes - cardigan over simple top, initially skeptical expression that can warm to hope",
    age: "mid 40s",
    role: "skeptic",
    isActive: false,
  },
];

// Visual consistency settings for maintaining coherent look across all scenes
export const lightingPresets = ["warm-golden", "cool-blue", "neutral-daylight", "dramatic-shadow", "soft-diffused", "neon-glow", "candlelight", "overcast", "sunset", "studio"] as const;
export type LightingPreset = typeof lightingPresets[number];

export const colorGradePresets = ["natural", "desaturated", "high-contrast", "warm-vintage", "cool-cinematic", "vibrant", "muted-pastel", "sepia", "teal-orange", "monochrome"] as const;
export type ColorGradePreset = typeof colorGradePresets[number];

export const visualConsistencySchema = z.object({
  // Global lighting settings
  lightingPreset: z.enum(lightingPresets).optional(),
  lightingDescription: z.string().optional(), // Custom lighting description override

  // Color grading
  colorGrade: z.enum(colorGradePresets).optional(),
  colorGradeDescription: z.string().optional(), // Custom color grade description

  // Camera/lens characteristics
  lensStyle: z.string().optional(), // e.g., "35mm anamorphic", "50mm portrait lens"
  depthOfField: z.enum(["shallow", "medium", "deep"]).optional(),

  // Style anchoring
  styleReferenceDescription: z.string().optional(), // Text description of the overall visual style

  // Time of day consistency
  timeOfDay: z.enum(["dawn", "morning", "midday", "afternoon", "golden-hour", "dusk", "night", "varied"]).optional(),

  // Environment consistency
  weatherCondition: z.enum(["clear", "cloudy", "rainy", "foggy", "snowy", "stormy", "varied"]).optional(),

  // Material/texture consistency (for stop-motion, animation styles)
  materialStyle: z.string().optional(), // e.g., "clay with visible fingerprints", "smooth polymer clay"
});

export type VisualConsistency = z.infer<typeof visualConsistencySchema>;

// Request schema for AI-powered character generation
export const generateCharactersRequestSchema = z.object({
  businessDescription: z.string(),
  productName: z.string(),
  scriptFormat: z.enum(scriptFormats).default("vsl"),
  targetAudience: z.string().optional(),
  visualStyle: z.enum(visualStyles).optional(),
});

export type GenerateCharactersRequest = z.infer<typeof generateCharactersRequestSchema>;

// Pipeline step enum for automated video creation
export const pipelineSteps = [
  "idle",
  "planning_broll",
  "generating_aroll_images",
  "generating_broll_images",
  "generating_aroll_video",
  "generating_broll_video",
  "generating_voice",
  "transcribing",
  "qa_checking",
  "retrying_failed",
  "normalizing_pacing",
  "generating_captions",
  "generating_music",
  "assembling",
  "complete",
  "error",
] as const;
export type PipelineStep = typeof pipelineSteps[number];

// Pipeline state for automated video creation
export const pipelineStateSchema = z.object({
  currentStep: z.enum(pipelineSteps).default("idle"),
  stepProgress: z.object({
    current: z.number(),
    total: z.number(),
    detail: z.string(),
  }).optional(),
  targetWps: z.number().default(3.15),
  maxRetries: z.number().default(3),
  selectedVoiceId: z.string().optional(),
  avatarImageUrl: z.string().optional(),
  avatarDescription: z.string().optional(),
  musicUrl: z.string().optional(),
  musicMood: z.string().optional(),
  finalVideoUrl: z.string().optional(),
  errors: z.array(z.object({
    step: z.string(),
    sceneId: z.string().optional(),
    message: z.string(),
    timestamp: z.string(),
  })).optional(),
});

export type PipelineState = z.infer<typeof pipelineStateSchema>;

export const brandContextSchema = z.object({
  clientId: z.string(),
  clientName: z.string().optional(),
  sourceTable: z.string().optional(),
  colors: z.object({
    primary: z.string().optional(),
    secondary: z.string().optional(),
    accent: z.string().optional(),
    background: z.string().optional(),
    text: z.string().optional(),
  }).optional(),
  typography: z.object({
    headingFont: z.string().optional(),
    bodyFont: z.string().optional(),
  }).optional(),
  tone: z.array(z.string()).optional(),
  imageryGuidelines: z.array(z.string()).optional(),
  complianceRules: z.array(z.string()).optional(),
  raw: z.record(z.string(), z.unknown()).optional(),
});

export type BrandContext = z.infer<typeof brandContextSchema>;

// Settings for API keys (stored client-side)
export const settingsSchema = z.object({
  imageProvider: z.enum(imageProviders).default("fal"),
  falApiKey: z.string().optional(),
  openaiApiKey: z.string().optional(),
  stabilityApiKey: z.string().optional(),
  replicateApiKey: z.string().optional(),
  ideogramApiKey: z.string().optional(),
  characterProfiles: z.array(characterProfileSchema).optional(),
  // Visual consistency settings for coherent look across scenes
  visualConsistency: visualConsistencySchema.optional(),
  // ElevenLabs settings for voice generation
  elevenLabsApiKey: z.string().optional(),
  elevenLabsVoiceId: z.string().optional(),
  elevenLabsModelId: z.string().optional(),
  // Video generation settings
  videoProvider: z.enum(videoProviders).default("runway"),
  runwayApiKey: z.string().optional(),
  klingApiKey: z.string().optional(),
  lumaApiKey: z.string().optional(),
  veoApiKey: z.string().optional(),
  // Pipeline settings
  openaiWhisperApiKey: z.string().optional(),  // OpenAI API key for Whisper transcription
  sunoApiKey: z.string().optional(),           // Suno API key for AI music generation
  pipelineTargetWps: z.number().optional(),    // Target words-per-second for voice QA (default 3.15)
  pipelineMaxRetries: z.number().optional(),   // Max voice QA retry attempts (default 3)
});

export type Settings = z.infer<typeof settingsSchema>;

// Prompt refinement request schema
export const refinePromptRequestSchema = z.object({
  currentPrompt: z.string(),
  feedback: z.string(),
  characterProfiles: z.array(characterProfileSchema).optional(),
  imageUrl: z.string().optional(),
  aspectRatio: z.enum(["landscape", "portrait", "square"]).optional(),
  // Sequence context: sibling shots in the same scene for cross-shot consistency
  siblingShots: z.array(z.object({
    shotNumber: z.number(),
    prompt: z.string(),
    imageUrl: z.string().optional(),
    isCurrent: z.boolean(), // true for the shot being refined
  })).optional(),
  // Previous revision attempts for the current shot so AI understands what was tried
  revisionHistory: z.array(z.object({
    prompt: z.string(),
    imageUrl: z.string().optional(),
  })).optional(),
  // Whether to return refined prompts for ALL sibling shots (cross-shot consistency)
  applyToSiblings: z.boolean().optional(),
  // Original storyboard description — anchors AI to the intended scene beat
  originalDescription: z.string().optional(),
  // Shot type and camera movement from storyboard
  shotType: z.string().optional(),
  cameraMovement: z.string().optional(),
  // Storyfinding character physical description — injected into all refined prompts
  characterPhysicalDescription: z.string().optional(),
});

export type RefinePromptRequest = z.infer<typeof refinePromptRequestSchema>;

// Export formats
export const exportFormats = ["json", "csv", "image-prompts", "simple-prompts", "voice-script", "notch", "ae-bundle", "higgsfield"] as const;
export type ExportFormat = typeof exportFormats[number];

// Database schemas
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

// Projects table for saving work
export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id"), // Supabase Auth user ID — nullable for migration of existing rows
  name: text("name").notNull(),
  productName: text("product_name").notNull(),
  businessDescription: text("business_description").notNull(),
  scriptFormat: text("script_format").notNull().default("vsl"),
  scriptLength: text("script_length").notNull().default("10"),
  visualStyle: text("visual_style").notNull().default("cinematic"),
  location: text("location"),
  clientId: text("client_id"),
  aspectRatio: text("aspect_ratio").default("landscape"),
  brandContext: jsonb("brand_context"),
  elements: jsonb("elements"),
  script: jsonb("script"),
  storyboard: jsonb("storyboard"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

// Reference images for projects (location photos, inspiration, etc.)
export const referenceImages = pgTable("reference_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id"), // Supabase Auth user ID — nullable for migration of existing rows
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
  userId: true,
  createdAt: true,
});

export type InsertReferenceImage = z.infer<typeof insertReferenceImageSchema>;
export type ReferenceImage = typeof referenceImages.$inferSelect;

// User settings — encrypted API keys stored server-side (Phase 3)
export const userSettings = pgTable("user_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().unique(),
  encryptedSettings: text("encrypted_settings").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type UserSettings = typeof userSettings.$inferSelect;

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
