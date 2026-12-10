import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import Anthropic from "@anthropic-ai/sdk";
import { generateElementsRequestSchema, generateScriptRequestSchema, generateStoryboardRequestSchema, insertProjectSchema, refinePromptRequestSchema, generateCharactersRequestSchema, brandContextSchema } from "@shared/schema";
import type { VSLElements, CinematicElements, StoryElements, Script, CinematicScript, StoryboardSection, Scene, CharacterProfile, PipelineState, BrollShot, BrandContext } from "@shared/schema";
import { randomUUID } from "crypto";
import pLimit from "p-limit";
import { storage } from "./storage";
import { requireAuth } from "./middleware/auth";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { generateImageGemini, getGeminiAspectRatio } from "./providers/gemini";
import { isServerManagedImageProvider, resolveImageApiKey } from "./providers/image-provider";
import { buildBrandDirective, buildBrandImagePrefix, fetchBrandContext } from "./brand-kit";
import { generateVideoVeo, generateVideoVeoText } from "./providers/veo";
import { isServerManagedVideoProvider, resolveVideoApiKey } from "./providers/video-provider";
import { translateStoryboardSection, inferStoryPhase } from "./vtl";

// Log API key status on startup (without revealing the key)
if (!process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY) {
  console.warn("⚠️  WARNING: AI_INTEGRATIONS_ANTHROPIC_API_KEY is not set. AI features will not work.");
  console.warn("   Set this in your .env file to enable script generation.");
} else {
  console.log("✓ Anthropic API key configured");
}

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || "missing-key",
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
  timeout: 120_000, // 2 minute timeout to prevent hanging the server
});

// Helper: stream Anthropic messages with a timeout + SSE forwarding.
// Returns the full accumulated text. Throws on timeout or API error.
async function streamAnthropicToSSE(
  res: import("express").Response,
  options: { model: string; max_tokens: number; messages: { role: string; content: string }[]; system?: string },
  timeoutMs: number = 120_000
): Promise<string> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);

  const stream = anthropic.messages.stream(options as any, { signal: abort.signal as any });
  let fullResponse = "";

  res.flushHeaders();
  try {
    for await (const event of stream) {
      if (event.type === "content_block_delta" && (event.delta as any).type === "text_delta") {
        const content = (event.delta as any).text;
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
          (res as any).flush?.();
        }
      }
    }
  } finally {
    clearTimeout(timer);
  }

  return fullResponse;
}

// =============================================================================
// CINEMATIC CONTEXT — Inspiration Guide (condensed for system prompt injection)
// Full reference: INSPIRATION_GUIDE.md
// Injected as `system` for cinematic/film styles so Claude uses proper
// director vocabulary when writing image prompts, not generic descriptions.
// =============================================================================

function buildCinematicContext(visualStyle: string): string | undefined {
  const filmStyles = new Set(["cinematic", "realistic-film", "talking-head", "ugc"]);
  if (!filmStyles.has(visualStyle)) return undefined;

  return `You are directing a short film. Every image prompt you write must use specific cinematic technique vocabulary — not generic descriptions. Use this reference when choosing how to frame each shot.

## EMOTION → TECHNIQUE → PROMPT FRAGMENT

**Isolation / Loneliness**
- Negative space: "wide composition, subject occupying lower third, vast empty space above, muted palette"
- Reflection: "face reflected in dark glass surface, slightly distorted, ambient light from behind"
- Screen-lit: "single source light from laptop screen, deep shadows filling the rest of the frame"

**Tension / Suppressed Anger**
- Silhouette: "profile silhouette against bright background, rim light defining jawline, face in shadow, tension in posture"
- Headroom crush: "tight framing, minimal headroom, subject pressed toward top of frame, harsh overhead lighting"
- Depth separation: "two figures separated by depth, foreground sharp, background soft bokeh, doorframe as visual barrier"

**Fear / Anxiety**
- Dutch angle: "slight dutch angle, compressed interior, warm tungsten fighting cold blue from outside"
- Macro hands: "extreme close-up of hand resting on surface, slight tension in finger positioning, shallow DOF"
- Empty frame: "static composition, empty space dominating, subject at edge, no movement suggested, heavy atmosphere"

**Sadness / Grief**
- Glistening eyes (NEVER use "tears"): "intimate close-up, eyes catching light, glistening moisture, soft focus background, cool blue-white light"
- Hand near face: "hand resting against cheek, natural gesture, eyes focused off-camera, soft window light, quiet moment"
- Back to camera: "figure seen from behind, facing away, natural light wrapping around edges, private moment observed from distance"

**Hope / Relief**
- Grade shift (cold → warm): "same composition as earlier scene, warmer color grade, golden light replacing harsh light, relaxed posture"
- Morning light: "soft golden morning light, warm shadows, natural amber tones, relaxed posture, domestic environment"
- Wider lens: "slightly wider composition than previous shots, more breathing room, warmer palette, same location relit"

**Discovery / Realization**
- Screen light reveal: "face illuminated by screen light in dark room, leaning forward, blue-white glow on skin, everything else in shadow"
- Stillness portrait: "portrait composition, direct gaze into camera, soft neutral background, slight warmth in expression"

**Determination / Resolve**
- Low angle clean: "slight low angle, subject looking directly at camera, clean simple background, natural confident posture, no smile"
- Walking into light: "figure moving from shadow into warm practical light, doorway or window as source, golden tones, purposeful posture"
- Centered symmetry: "perfectly centered composition, symmetrical background, subject at center, direct warm gaze, balanced lighting"

## COLOR GRADES (use the FULL string, never shorthand)

**Hook + Conflict (Oppressive Dawn):**
"color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks"

**Initiation + Journey (Vindicated Clarity):**
"color grade: soft warm shadows with lifted blacks, natural amber midtones, gentle golden highlights, balanced saturation, clear contrast, hopeful atmosphere"

**Resolution + Jab (Confident Home):**
"color grade: rich earthy shadows, inviting golden midtones, soft blooming highlights, rich natural saturation, soft cinematic contrast, peaceful warm atmosphere"

## SHOT PRIORITIES BY STORY PHASE

- HOOK: Extreme close-up OR negative space. High contrast. Single light source.
- CONFLICT: Tight framing, headroom crush, cold grade.
- INITIATION: Screen light reveal, first warm accents appearing.
- JOURNEY: Wider compositions, amber midtones, breathing room.
- RESOLUTION: Grade shift callback, morning light, same location relit warm.
- JAB: Direct gaze portrait, centered symmetry, warm and grounded.

## ANTI-PATTERNS (never do these)

- Never use "tears" → use "glistening eyes" instead
- Never use motion verbs in image prompts (walking, running, turning) → describe the frozen pose
- Never show two characters in coordinated physical contact → use depth separation or cross-cut singles
- Never use more than one meaningful prop per shot → one prop carries the scene
- Never describe a sequence inside one prompt → one frozen moment per prompt
- Never use vague lighting ("warm lighting") → use the full grade string above
- Never skip negative prompts on face shots → always append: "no exaggerated expressions, no dramatic makeup, natural skin texture"
- Never use "clinical", "medical", "fluorescent" near hand shots → causes AI to generate surgical gloves`;
}

// Multi-shot detection patterns - identifies when a prompt describes multiple distinct shots
const MULTI_SHOT_PATTERNS = [
  /(?:transitioning|transitions?)\s+to/i,
  /(?:quick\s+)?cuts?\s+to/i,
  /insert\s+(?:shot|cut)s?\s+(?:of|showing)/i,
  /\bthen\s+(?:cut|switch|move)\s+to\b/i,
  /\bfollowed\s+by\b/i,
  /\bintercut\s+with\b/i,
  /\bcut\s+away\s+to\b/i,
  /\b(?:wide|close|medium)\s+shot[,;]\s+(?:then\s+)?(?:wide|close|medium)\s+(?:shot|up)/i,
];

// Shot type keywords that indicate distinct shots when multiple appear
const SHOT_KEYWORDS = [
  'wide shot', 'close-up', 'close up', 'closeup', 'medium shot', 'extreme close-up',
  'establishing shot', 'insert shot', 'detail shot', 'over-the-shoulder', 'ots',
  'pov shot', 'tracking shot', 'dolly shot', 'crane shot', 'aerial shot'
];

/**
 * Detects if an image prompt describes multiple distinct shots
 */
function detectMultiShot(imagePrompt: string): boolean {
  // Check for explicit transition patterns
  for (const pattern of MULTI_SHOT_PATTERNS) {
    if (pattern.test(imagePrompt)) {
      return true;
    }
  }

  // Count how many distinct shot types are mentioned
  const promptLower = imagePrompt.toLowerCase();
  const shotTypesFound = SHOT_KEYWORDS.filter(keyword => promptLower.includes(keyword));

  // If 2+ different shot types are mentioned, it's likely multi-shot
  if (shotTypesFound.length >= 2) {
    return true;
  }

  return false;
}

/**
 * Splits a multi-shot scene into individual scenes
 */
function splitMultiShotScene(scene: Scene): Scene[] {
  const { imagePrompt, dialog, duration, visualDescription } = scene;

  // Try to split on common transition phrases
  const splitPatterns = [
    /[,;]\s*(?:then\s+)?(?:quick\s+)?cut(?:s|ting)?\s+to\b/i,
    /[,;]\s*(?:transitioning|transition)\s+to\b/i,
    /[,;]\s*(?:followed\s+by)\b/i,
    /[,;]\s*(?:insert\s+(?:shot|cut)s?\s+(?:of|showing))\b/i,
    /\.\s+(?:Then\s+)?(?:Cut|We\s+cut|We\s+see|Next|Switch)\s+to\b/i,
  ];

  let segments: string[] = [imagePrompt];

  // Try each split pattern
  for (const pattern of splitPatterns) {
    const newSegments: string[] = [];
    for (const segment of segments) {
      const parts = segment.split(pattern).filter(p => p.trim().length > 20);
      if (parts.length > 1) {
        newSegments.push(...parts);
      } else {
        newSegments.push(segment);
      }
    }
    segments = newSegments;
  }

  // If no good split found, try splitting on semicolons or periods followed by shot keywords
  if (segments.length === 1) {
    const shotKeywordPattern = new RegExp(
      `[.;]\\s*(?=((?:${SHOT_KEYWORDS.join('|')})\\b))`,
      'gi'
    );
    segments = imagePrompt.split(shotKeywordPattern).filter(p => p && p.trim().length > 20);
  }

  // If still no good split, keep as single scene
  if (segments.length <= 1) {
    return [scene];
  }

  // Distribute duration across new scenes
  const durationPerScene = Math.max(2, Math.floor(duration / segments.length));

  // Split dialog roughly by sentences if we have multiple segments
  const dialogSentences = dialog.split(/(?<=[.!?])\s+/).filter(s => s.trim());
  const dialogPerScene = Math.ceil(dialogSentences.length / segments.length);

  // Create new scenes from segments
  const newScenes: Scene[] = segments.map((segment, index) => {
    // Determine shot type from segment
    let shotType = scene.shotType;
    const segmentLower = segment.toLowerCase();
    for (const keyword of SHOT_KEYWORDS) {
      if (segmentLower.includes(keyword)) {
        shotType = keyword.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        break;
      }
    }

    // Get portion of dialog for this scene
    const startDialogIdx = index * dialogPerScene;
    const endDialogIdx = Math.min(startDialogIdx + dialogPerScene, dialogSentences.length);
    const sceneDialog = dialogSentences.slice(startDialogIdx, endDialogIdx).join(' ') || '';

    // Clean up the segment prompt
    let cleanedPrompt = segment.trim();
    // Remove leading transition words
    cleanedPrompt = cleanedPrompt.replace(/^(?:then|and|also|next|followed by|,|;|\s)+/i, '').trim();
    // Ensure first letter is capitalized
    if (cleanedPrompt.length > 0) {
      cleanedPrompt = cleanedPrompt.charAt(0).toUpperCase() + cleanedPrompt.slice(1);
    }

    return {
      id: `${scene.id}-split-${index + 1}`,
      sectionName: scene.sectionName,
      sceneNumber: scene.sceneNumber + index * 0.1, // Will be renumbered later
      shotType,
      cameraMovement: index === 0 ? scene.cameraMovement : 'Cut',
      dialog: sceneDialog,
      visualDescription: cleanedPrompt.substring(0, 200),
      duration: durationPerScene,
      imagePrompt: cleanedPrompt,
    };
  });

  return newScenes;
}

/**
 * Post-processes storyboard to split multi-shot scenes into individual scenes
 */
function processMultiShotScenes(storyboard: StoryboardSection[]): StoryboardSection[] {
  return storyboard.map(section => {
    const processedScenes: Scene[] = [];

    for (const scene of section.scenes) {
      if (detectMultiShot(scene.imagePrompt)) {
        const splitScenes = splitMultiShotScene(scene);
        processedScenes.push(...splitScenes);
      } else {
        processedScenes.push(scene);
      }
    }

    // Renumber scenes sequentially within section
    processedScenes.forEach((scene, index) => {
      scene.sceneNumber = index + 1;
    });

    return {
      ...section,
      scenes: processedScenes,
    };
  });
}

// Lighting preset descriptions for prompt injection
const LIGHTING_DESCRIPTIONS: Record<string, string> = {
  "warm-golden": "warm golden hour lighting, soft amber tones, long shadows",
  "cool-blue": "cool blue lighting, crisp shadows, slightly desaturated",
  "neutral-daylight": "natural daylight, balanced exposure, soft shadows",
  "dramatic-shadow": "dramatic chiaroscuro lighting, deep shadows, strong contrast",
  "soft-diffused": "soft diffused lighting, minimal shadows, even illumination",
  "neon-glow": "neon lighting, vibrant color spill, urban night atmosphere",
  "candlelight": "warm candlelight, flickering warm tones, intimate atmosphere",
  "overcast": "overcast diffused lighting, soft gray tones, no harsh shadows",
  "sunset": "sunset lighting, orange and pink sky, warm rim light",
  "studio": "professional studio lighting, three-point setup, controlled shadows",
};

// Color grade descriptions for prompt injection
const COLOR_GRADE_DESCRIPTIONS: Record<string, string> = {
  "natural": "natural color grading, true-to-life colors",
  "desaturated": "slightly desaturated, muted colors, understated palette",
  "high-contrast": "high contrast, rich blacks, punchy highlights",
  "warm-vintage": "warm vintage color grade, slightly faded, nostalgic tones",
  "cool-cinematic": "cool cinematic color grade, teal shadows, orange highlights",
  "vibrant": "vibrant saturated colors, bold and punchy palette",
  "muted-pastel": "muted pastel colors, soft and dreamy palette",
  "sepia": "sepia toned, warm brown undertones, vintage look",
  "teal-orange": "teal and orange color grade, cinematic blockbuster look",
  "monochrome": "monochromatic color scheme, limited palette variations",
};

// =============================================================================
// PROMPT CLEANING & RESTRUCTURING
// =============================================================================

// Terms that AI often misinterprets - map to clearer alternatives
const AMBIGUOUS_TERM_FIXES: Record<string, string> = {
  "scanner gun": "handheld retail barcode scanner with small LCD screen and red laser",
  "gun scanner": "handheld retail barcode scanner with small LCD screen and red laser",
  "scanning gun": "handheld retail barcode scanner with small LCD screen",
  "bloodshot eyes": "tired eyes with visible fatigue and dark circles",
  "blood-shot eyes": "tired eyes with visible fatigue and dark circles",
  "red eyes": "tired eyes with slight redness from exhaustion",
  "white-knuckle grip": "tight grip with tense fingers",
  "white knuckle": "tight grip with tense fingers",
  "death grip": "very tight firm grip",
  "knuckle-white": "tense tight grip",
};

// Video/motion concepts that should be removed from image prompts
const MOTION_TERMS_TO_REMOVE = [
  /\bflicker(?:ing|s|ed)?\b/gi,
  /\bstutter(?:ing|ed|s)?\b/gi,
  /\bin\s+(?:stuttered|slow|quick)\s+(?:motion|increments)\b/gi,
  /\btransition(?:ing|s|ed)?\s+to\b/gi,
  /\bcuts?\s+to\b/gi,
  /\bpanning\b/gi,
  /\btracking\s+(?:shot)?\b/gi,
  /\bdolly(?:ing)?\b/gi,
  /\bzooming\b/gi,
  /\bwalking\s+towards?\b/gi,
  /\brunning\b/gi,
  /\bjumping\b/gi,
  /\bmoving\s+(?:towards?|away|from)\b/gi,
];

// =============================================================================
// VISCERAL PROMPT ENFORCEMENT (Muse StoryFinding Standards)
// =============================================================================
// Every moment must be:
// - Clearly visible on screen
// - Emotionally legible through action, not explanation
// - Grounded in physical behavior, objects, or environment
//
// PREFER: Hands shaking, objects exchanged, public exposure, silence after bad news
// AVOID: Abstract explanations, internal monologue, generic reactions, vague summaries

// Abstract emotional terms that need concrete visual descriptions
const ABSTRACT_TO_CONCRETE: Record<string, string> = {
  // Core emotions → physical manifestations
  "tension": "visible stress in facial muscles, furrowed brow, clenched jaw",
  "with tension": "with visible stress, furrowed brow",
  "anxiety": "wide eyes, slightly parted lips, raised eyebrows, tense expression",
  "anxious": "wide-eyed, slightly parted lips, tense expression",
  "exhaustion": "drooping eyelids, dark circles under eyes, slack facial muscles",
  "exhausted": "drooping eyelids, dark circles under eyes, tired expression",
  "determination": "set jaw, focused gaze, slight squint, firm expression",
  "determined": "set jaw, focused gaze, firm expression",
  "hope": "soft eyes, slight smile, relaxed brow, gentle expression",
  "hopeful": "soft eyes, slight smile, relaxed expression",
  "despair": "downcast eyes, furrowed brow, drooping corners of mouth",
  "desperate": "wide pleading eyes, tense brow, open mouth",
  "white-knuckle tension": "tight grip with tense fingers, visible strain",

  // Additional visceral translations (Muse standards)
  "feeling nervous": "hands trembling slightly, fingers fidgeting with object",
  "feels nervous": "hands trembling slightly, fingers fidgeting",
  "nervous": "fingers fidgeting, shoulders slightly raised",
  "scared": "wide eyes, body pulled back, hands raised defensively",
  "fear": "wide eyes, body pulled back, frozen posture",
  "angry": "clenched fists, tight jaw, nostrils flared",
  "anger": "clenched fists, tight jaw, nostrils flared",
  "frustrated": "pinching bridge of nose, eyes closed tight, exhaling",
  "frustration": "hands gripping hair, eyes squeezed shut",
  "sad": "downcast eyes, slumped shoulders, hand on chest",
  "sadness": "single tear on cheek, looking down, shoulders hunched",
  "grief": "hand covering mouth, eyes welling, body curled inward",
  "joy": "eyes crinkled at corners, genuine smile, relaxed shoulders",
  "relief": "shoulders dropping, exhale visible, hand on heart",
  "shame": "head bowed, avoiding eye contact, arms crossed protectively",
  "guilt": "looking away, hand rubbing back of neck, hunched posture",
  "pride": "chin lifted, chest expanded, hands on hips",
  "confusion": "head tilted, brow furrowed, squinting at object",
  "realization": "eyes widening, mouth slightly open, body freezing mid-motion",
  "shock": "frozen mid-action, color draining from face, object slipping from hand",
  "surprise": "eyebrows raised high, mouth open, body leaning back",

  // Generic reactions → specific behaviors
  "receives bad news": "face frozen mid-expression, phone pressed to ear, hand gripping nearby surface",
  "gets bad news": "color draining from face, object dropping from hand",
  "hears bad news": "body going still, eyes unfocused, breath held",
  "feeling overwhelmed": "hands pressed to temples, surrounded by scattered papers",
  "feels overwhelmed": "head in hands, shoulders shaking",
  "making a decision": "hand hovering between two objects, finger trembling",
  "decides": "hand firmly grasping chosen object, other option pushed away",
  "hesitates": "foot hovering above threshold, hand on doorframe",
  "hesitation": "finger hovering over button, not quite touching",
  "agrees": "handshake in progress, eyes meeting",
  "disagrees": "arms crossed, body turned slightly away, chin raised",
  "realizes the truth": "hand covering mouth, eyes wide, body frozen",
  "understands": "slow nod, eyes softening, shoulders relaxing",
};

/**
 * Cleans a prompt by fixing ambiguous terms, removing motion concepts,
 * and converting abstract emotions to concrete visual descriptions
 */
function cleanPromptForImageGeneration(prompt: string): { cleanedPrompt: string; warnings: string[] } {
  let cleaned = prompt;
  const warnings: string[] = [];

  // Strip multi-shot headers like "SHOT 1 (0.8s):" prefix
  cleaned = cleaned.replace(/^SHOT\s+\d+\s*\([^)]*\)\s*:\s*/i, '');

  // Strip leading camera direction header (e.g. "Extreme close-up insert cut to tight close-up with dramatic rack focus reveal - ")
  // These are camera movement instructions not visual descriptions
  cleaned = cleaned.replace(/^(?:(?:extreme\s+)?close[- ]?up|wide\s+shot|medium\s+shot|insert\s+cut|rack\s+focus|push\s+in|pull\s+out|whip\s+pan|snap\s+zoom|tracking\s+shot|macro|dolly|handheld|steadicam)[\w\s,/-]*?(?:\s*[-–—]\s*)/i, '');

  // Fix ambiguous terms (case-insensitive replacement)
  for (const [term, replacement] of Object.entries(AMBIGUOUS_TERM_FIXES)) {
    const regex = new RegExp(`\\b${term}\\b`, 'gi');
    if (regex.test(cleaned)) {
      warnings.push(`Replaced "${term}" with "${replacement}" for clarity`);
      cleaned = cleaned.replace(regex, replacement);
    }
  }

  // Remove motion/video concepts
  for (const pattern of MOTION_TERMS_TO_REMOVE) {
    if (pattern.test(cleaned)) {
      const match = cleaned.match(pattern);
      if (match) {
        warnings.push(`Removed motion term "${match[0]}" (not applicable to static images)`);
      }
      cleaned = cleaned.replace(pattern, '');
    }
  }

  // Convert abstract emotions to concrete visuals (case-insensitive)
  for (const [abstract, concrete] of Object.entries(ABSTRACT_TO_CONCRETE)) {
    const regex = new RegExp(`\\b${abstract}\\b`, 'gi');
    if (regex.test(cleaned)) {
      cleaned = cleaned.replace(regex, concrete);
    }
  }

  // CRITICAL: When the subject is hands/fingers holding paper/document in a medical context,
  // the image model hallucinates latex gloves. Replace medical environment terms with neutral ones
  // to prevent this. Only applies when hands are the visual subject (not when showing medical equipment).
  const hasHandSubject = /\b(?:hand|finger|knuckle|palm|grip|crumpl|hold|clench|fist|tendon|wrist)\b/i.test(cleaned);
  const hasMedicalContext = /\b(?:medical|clinical|fluorescent|consultation|lab report|hospital|doctor|exam room)\b/i.test(cleaned);
  const isActualMedicalProcedure = /\b(?:surgery|operating|scalpel|injection|IV|stethoscope|surgeon|nurse performing)\b/i.test(cleaned);

  if (hasHandSubject && hasMedicalContext && !isActualMedicalProcedure) {
    warnings.push('Neutralized medical context to prevent glove hallucination (hands are the subject)');
    // Replace clinical lighting with neutral dramatic lighting
    cleaned = cleaned.replace(/\bclinical fluorescent lighting\b/gi, 'harsh overhead lighting');
    cleaned = cleaned.replace(/\bfluorescent lighting\b/gi, 'overhead lighting');
    cleaned = cleaned.replace(/\bclinical (?:feel|atmosphere|setting|environment)\b/gi, 'tense atmosphere');
    // Replace medical location terms with neutral office terms
    cleaned = cleaned.replace(/\bmedical (?:office|room|facility)\b/gi, 'office');
    cleaned = cleaned.replace(/\bconsultation (?:room|desk|office)\b/gi, 'office desk');
    cleaned = cleaned.replace(/\bmedical lab report\b/gi, 'official document');
    cleaned = cleaned.replace(/\blab report\b/gi, 'official report');
    cleaned = cleaned.replace(/\bclinical\b/gi, 'stark');
    // Add explicit bare hands reinforcement at the end
    if (!/\b(?:bare|ungloved|naked)\s*hands\b/i.test(cleaned)) {
      cleaned += ', bare natural hands with visible skin texture, no gloves';
    }
  }

  // Clean up any double spaces or orphaned punctuation
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  cleaned = cleaned.replace(/\s*,\s*,/g, ',');
  cleaned = cleaned.replace(/\s*\.\s*\./g, '.');
  cleaned = cleaned.replace(/^\s*[,.\s]+/, '');

  return { cleanedPrompt: cleaned, warnings };
}

/**
 * Checks if a prompt has visceral grounding (physical behavior, props, environment).
 * Based on Muse StoryFinding standards: if it can't be filmed, it's not strong enough.
 */
function hasVisceralGrounding(prompt: string): { isGrounded: boolean; missingElements: string[] } {
  const promptLower = prompt.toLowerCase();
  const missingElements: string[] = [];

  // Check for physical body parts/behavior
  const bodyParts = ['hand', 'finger', 'eye', 'face', 'shoulder', 'arm', 'fist', 'jaw', 'brow', 'lip', 'tear'];
  const hasBodyPart = bodyParts.some(part => promptLower.includes(part));
  if (!hasBodyPart) {
    missingElements.push('physical body language');
  }

  // Check for props/objects
  const commonProps = ['phone', 'cup', 'bottle', 'paper', 'key', 'ring', 'photo', 'mirror', 'door', 'table', 'chair', 'window', 'book', 'letter', 'card', 'watch', 'glass', 'bag', 'box'];
  const hasProps = commonProps.some(prop => promptLower.includes(prop)) ||
                   /\b(?:holding|gripping|touching|reaching for|dropping|picking up)\b/i.test(prompt);
  if (!hasProps) {
    missingElements.push('specific prop or object');
  }

  // Check for environment grounding
  const environments = ['room', 'kitchen', 'bathroom', 'office', 'street', 'car', 'desk', 'bed', 'counter', 'floor', 'wall', 'ceiling', 'light', 'shadow', 'window', 'door'];
  const hasEnvironment = environments.some(env => promptLower.includes(env));
  if (!hasEnvironment) {
    missingElements.push('environmental context');
  }

  return {
    isGrounded: missingElements.length <= 1, // Allow one missing element
    missingElements,
  };
}

/**
 * Suggests visceral enhancements for a prompt that lacks physical grounding.
 * Adds filmable, consequence-bearing details.
 */
function suggestVisceralEnhancements(prompt: string, scene?: { dialog?: string; shotType?: string }): string[] {
  const suggestions: string[] = [];
  const { missingElements } = hasVisceralGrounding(prompt);

  if (missingElements.includes('physical body language')) {
    suggestions.push(
      'Add physical behavior: "hands trembling", "fingers gripping edge", "shoulders hunched"',
      'Show emotion through action: "jaw clenched", "eyes welling", "fists balled"',
    );
  }

  if (missingElements.includes('specific prop or object')) {
    suggestions.push(
      'Add a prop that carries meaning: phone, photo, ring, letter, key',
      'Include an object being interacted with: "gripping the counter edge", "sliding wedding ring"',
    );
  }

  if (missingElements.includes('environmental context')) {
    suggestions.push(
      'Ground in specific location: bathroom mirror, kitchen counter, car dashboard',
      'Add environmental detail: "steam rising", "light through blinds", "papers scattered"',
    );
  }

  return suggestions;
}

/**
 * AGGRESSIVE prompt rewriter that extracts only the essential elements.
 * Used when the original prompt is hopelessly complex (100+ words, multiple subjects).
 *
 * This function rewrites the prompt from scratch using pattern extraction.
 */
function aggressivePromptRewrite(prompt: string, visualStyle: string): string {
  const promptLower = prompt.toLowerCase();

  // Extract the core subject - look for the main character/object
  let subject = '';

  // Look for hand-focused shots first (common in emotional moments)
  // The pattern is: hand [optional details] action object
  // Example: "woman's hand with visible fingerprint details violently slamming a white bathroom scale"
  const handActionMatch = prompt.match(/(?:woman's|man's|her|his|a)?\s*hand[s]?[^,]*?(?:slamming|sweeping|gripping|holding|reaching|hovering|touching|pressing|pushing|pulling)\s+(?:a\s+)?(?:\w+\s+){0,2}(?:scale|phone|bottle|door|mirror|table|counter|pill|key|ring|letter|photo|button)/i);
  if (handActionMatch) {
    // Simplify to just: "hand slamming scale"
    const simplifiedMatch = handActionMatch[0]
      .replace(/with\s+visible\s+fingerprint\s+details/i, '')
      .replace(/with\s+[^,]*?(?=slamming|sweeping|gripping|holding|reaching)/i, '')
      .replace(/textured\s+clay\s+sculpted/i, 'clay')
      .replace(/\s+/g, ' ')
      .trim();
    subject = simplifiedMatch;
  }

  // Try broader hand capture if specific action not found
  if (!subject) {
    const broadHandMatch = prompt.match(/(?:woman's|man's|her|his|a)?\s*hand[s]?\s+(?:with\s+)?[^,.]{0,40}/i);
    if (broadHandMatch) {
      // Clean up the match - remove excessive details
      let cleaned = broadHandMatch[0].trim();
      cleaned = cleaned.replace(/\s+(onto|into|on|in|at|for|to)\s+.*$/i, '');
      cleaned = cleaned.replace(/with\s+visible\s+\w+\s+details/i, '');
      subject = cleaned.trim();
    }
  }

  // Look for face/person shots
  if (!subject) {
    const faceMatch = prompt.match(/(?:woman|man|person|character|she|he)\s+(?:with|wearing|showing|looking|standing|sitting)[^,.]*/i);
    if (faceMatch) {
      subject = faceMatch[0].trim();
    }
  }

  // Look for close-up of specific object
  if (!subject) {
    const objectMatch = prompt.match(/(?:close-up|extreme close-up|shot)\s+(?:of|on)\s+(?:a\s+)?[^,.]*/i);
    if (objectMatch) {
      subject = objectMatch[0].trim();
    }
  }

  // Fallback: first substantial phrase
  if (!subject) {
    const firstPhrase = prompt.split(/[,.]/).find(p => p.trim().length > 10);
    subject = firstPhrase?.trim() || prompt.slice(0, 60);
  }

  // Extract the action
  let action = '';
  const actionMatch = prompt.match(/(?:slamming|sweeping|gripping|holding|reaching|looking|staring|crying|smiling|frowning|dropping|picking up|throwing|catching)[^,.]*/i);
  if (actionMatch && !subject.toLowerCase().includes(actionMatch[0].toLowerCase())) {
    action = actionMatch[0].trim();
  }

  // Extract setting - just the location word, not a whole phrase
  let setting = '';
  const locationMatch = prompt.match(/\b(bathroom|kitchen|bedroom|office|car interior|street|living room|studio|hallway)\b/i);
  if (locationMatch && !subject.toLowerCase().includes(locationMatch[1].toLowerCase())) {
    setting = locationMatch[1] + ' setting';
  }

  // Extract lighting if mentioned - be concise
  let lighting = '';
  const lightingMatch = prompt.match(/\b(harsh|soft|dramatic|warm|cold|natural|fluorescent|ambient)\s*(overhead\s*)?(light(?:ing)?|shadows?)?\b/i);
  if (lightingMatch) {
    lighting = lightingMatch[0].trim() + (lightingMatch[0].includes('light') ? '' : ' lighting');
  }

  // Build the rewritten prompt
  const styleAnchor = getStyleAnchor(visualStyle);
  const parts: string[] = [];

  if (styleAnchor) parts.push(styleAnchor);
  if (subject) parts.push(subject);
  // Only add action if it's not already in subject
  if (action && !subject.toLowerCase().includes(action.toLowerCase().split(' ')[0])) {
    parts.push(action);
  }
  if (setting) parts.push(setting);
  if (lighting) parts.push(lighting);

  // Remove duplicates and clean up
  const result = parts
    .filter((p, i, arr) => arr.findIndex(x => x.toLowerCase() === p.toLowerCase()) === i)
    .join(', ')
    .replace(/\s+/g, ' ')
    .replace(/,\s*,/g, ',')
    .trim();

  // Ensure it's under 50 words
  const words = result.split(/\s+/);
  if (words.length > 50) {
    return words.slice(0, 50).join(' ');
  }

  return result;
}

/**
 * Simplifies an overly complex prompt by extracting core elements and limiting modifiers.
 * This prevents AI image generators from getting confused by too many competing concepts.
 *
 * Strategy:
 * 1. Extract the SUBJECT (who/what is the focus)
 * 2. Extract the ACTION (what's happening)
 * 3. Extract the SETTING (where)
 * 4. Keep only essential style modifiers (max 3)
 * 5. Remove redundant descriptors that repeat the same concept
 */
function simplifyPromptForClarity(prompt: string, visualStyle: string): string {
  // Count complexity indicators
  const wordCount = prompt.split(/\s+/).length;
  const phraseCount = prompt.split(/[,.]/).filter(p => p.trim().length > 0).length;

  // If the prompt is extremely complex, use aggressive rewrite
  if (wordCount > 80 || phraseCount > 10) {
    console.log(`[PROMPT] Aggressive rewrite triggered: ${wordCount} words, ${phraseCount} phrases`);
    return aggressivePromptRewrite(prompt, visualStyle);
  }

  // Check for patterns that cause "multiple small figures" hallucinations
  const confusingPatterns = [
    /small\s+fragments?\s*(?:\([^)]+\))?\s*scatter/i,  // "small fragments scatter" → tiny figures
    /pieces?\s+scatter/i,                               // "pieces scatter"
    /debris\s+(?:flies|scatters|bouncing)/i,           // debris patterns
    /(?:beads?|pills?|particles?)\s+(?:scatter|bouncing|flying)/i,
    /cut\s+to\s+(?:pure\s+)?black/i,                   // editing instructions don't belong
  ];

  let cleanedPrompt = prompt;
  for (const pattern of confusingPatterns) {
    cleanedPrompt = cleanedPrompt.replace(pattern, '');
  }

  // Also remove location-specific details that don't help image generation
  cleanedPrompt = cleanedPrompt
    .replace(/Houston(?:-area)?/gi, '')
    .replace(/Gray Falls Drive/gi, '')
    .replace(/medical suites?/gi, '')
    .replace(/typical\s+(?:finishes|features)\s+found\s+in[^,.]+/gi, '')
    .replace(/The\s+(?:tile|tiles?)\s+(?:pattern|show)[^,.]+/gi, '')
    .replace(/Cut to[^,.]+/gi, '')                     // Remove editing instructions
    .replace(/at\s+\d+\.?\d*\s*seconds?/gi, '')        // Remove timing markers
    .replace(/\s+/g, ' ')
    .replace(/,\s*,/g, ',')
    .replace(/\.\s*\./g, '.')
    .trim();

  // Use the cleaned prompt from here on
  // Split prompt into phrases
  const phrases = cleanedPrompt.split(/[,.]/).map(p => p.trim()).filter(p => p.length > 0);

  if (phrases.length <= 5) {
    // Already simple enough
    return cleanedPrompt;
  }

  // Categorize phrases
  const styleKeywords = [
    'stop-motion', 'stop motion', 'clay', 'puppet', 'felt', 'handcrafted', 'miniature',
    'cinematic', 'dramatic', 'film', 'photorealistic', 'realistic',
    'oil painting', 'illustration', 'comic', 'storybook',
    'frame-by-frame', 'artisanal', 'stop-frame', 'tactile'
  ];

  const technicalKeywords = [
    'close-up', 'extreme close-up', 'medium shot', 'wide shot', 'composition',
    'shallow depth of field', 'depth of field', 'bokeh', 'focus',
    'lighting', 'shadows', 'harsh', 'soft', 'dramatic'
  ];

  const redundantPhrases = [
    'vertical framing', 'vertical composition', '9:16', '16:9', '1:1',
    'individual frames', 'frame-by-frame animation aesthetic',
    'handcrafted miniature props', 'artisanal stop-frame style',
    'realistic textures', 'tactile materials'
  ];

  // Separate phrases by category
  const subjectPhrases: string[] = [];
  const stylePhrases: string[] = [];
  const technicalPhrases: string[] = [];
  const otherPhrases: string[] = [];

  for (const phrase of phrases) {
    const phraseLower = phrase.toLowerCase();

    // Skip redundant/filler phrases
    if (redundantPhrases.some(r => phraseLower.includes(r))) {
      continue;
    }

    // Categorize
    const isStyle = styleKeywords.some(k => phraseLower.includes(k));
    const isTechnical = technicalKeywords.some(k => phraseLower.includes(k));

    // Detect subject phrases (contains person/character references or main action)
    const isSubject = /(?:hand|finger|face|eye|person|man|woman|character|she|he|their|her|his|'s)\b/i.test(phrase) ||
                      /(?:sweeps?|grips?|holds?|reaches?|looks?|stands?|sits?)\b/i.test(phrase);

    if (isSubject && !isStyle && !isTechnical) {
      subjectPhrases.push(phrase);
    } else if (isStyle) {
      stylePhrases.push(phrase);
    } else if (isTechnical) {
      technicalPhrases.push(phrase);
    } else {
      otherPhrases.push(phrase);
    }
  }

  // Build simplified prompt with priority order
  const simplified: string[] = [];

  // 1. Add style anchor first (just one)
  const styleAnchor = getStyleAnchor(visualStyle);
  if (styleAnchor) {
    simplified.push(styleAnchor);
  }

  // 2. Add subject phrases (the core of the image)
  simplified.push(...subjectPhrases.slice(0, 3));

  // 3. Add one technical phrase for shot framing
  if (technicalPhrases.length > 0) {
    simplified.push(technicalPhrases[0]);
  }

  // 4. Add remaining important context (limited)
  simplified.push(...otherPhrases.slice(0, 2));

  // Join with proper punctuation
  return simplified.join(', ');
}

/**
 * Returns a concise style anchor for the given visual style
 */
function getStyleAnchor(visualStyle: string): string {
  const anchors: Record<string, string> = {
    "stop-motion": "Stop-motion animation with clay and felt puppets",
    "cinematic": "Cinematic film photography",
    "realistic-film": "35mm film photography",
    "oil-painting": "Oil painting style",
    "comic-book": "Comic book illustration",
    "storybook": "Storybook illustration",
  };
  return anchors[visualStyle] || "";
}

/**
 * Generates a negative prompt based on common misinterpretations
 */
function generateNegativePrompt(originalPrompt: string): string {
  const negatives: string[] = [];

  // If scanner is mentioned, explicitly exclude weapons
  if (/scanner|barcode|retail/i.test(originalPrompt)) {
    negatives.push("gun", "weapon", "firearm", "pistol", "rifle");
  }

  // If eyes are mentioned with fatigue terms, exclude demonic appearances
  if (/eyes.*(?:tired|fatigue|exhausted|bloodshot)/i.test(originalPrompt) ||
      /(?:tired|fatigue|exhausted).*eyes/i.test(originalPrompt)) {
    negatives.push("red glowing eyes", "demon eyes", "evil eyes", "supernatural");
  }

  // If clay/stop-motion style, avoid realistic skin
  if (/clay|stop.?motion|puppet|laika/i.test(originalPrompt)) {
    negatives.push("photorealistic skin", "pores", "realistic texture");
  }

  // Medical/clinical context without medical professional subject → exclude medical gear
  if (/medical|lab report|clinical|consultation|doctor|hospital/i.test(originalPrompt) &&
      !/surgeon|nurse|doctor performing|scrubs|operating/i.test(originalPrompt)) {
    negatives.push("latex gloves", "rubber gloves", "surgical gloves", "medical gloves", "nitrile gloves", "PPE", "surgical mask", "medical equipment on hands");
  }

  // General: always exclude common AI hallucinations for hand close-ups
  if (/close.?up.*hand|hand.*close.?up|knuckle|trembling.*finger|finger.*trembling/i.test(originalPrompt)) {
    negatives.push("extra fingers", "deformed hands", "gloves unless specified");
  }

  return negatives.length > 0 ? negatives.join(", ") : "";
}

/**
 * Builds a consistent prompt by injecting character profiles and visual consistency settings
 */
function buildConsistentPrompt(
  basePrompt: string,
  characterProfiles: CharacterProfile[],
  visualConsistency: any | null,
  visualStyle: string,
  hasReferenceImages: boolean,
  brandContext?: BrandContext | null,
): string {
  const parts: string[] = [];
  let workingPrompt = basePrompt;

  const brandPrefix = buildBrandImagePrefix(brandContext);
  if (brandPrefix) {
    parts.push(`[BRAND VISUAL GUIDANCE: ${brandPrefix}]\n\n`);
  }

  // Process character profiles - inject descriptions inline and at the start for maximum impact
  const activeCharacters = characterProfiles.filter(c => c.isActive !== false);
  if (activeCharacters.length > 0) {
    const promptLower = basePrompt.toLowerCase();

    // Find characters mentioned in the prompt
    const relevantCharacters = activeCharacters.filter(c =>
      promptLower.includes(c.name.toLowerCase())
    );

    if (relevantCharacters.length > 0) {
      // CRITICAL: Replace character name references with inline descriptions
      // This ensures the AI sees the full description right where the character is mentioned
      for (const character of relevantCharacters) {
        // Build a compact but complete description
        const compactDesc = character.description.split(',').slice(0, 3).join(',').trim();
        const inlineDesc = `${character.name} (${compactDesc})`;

        // Replace various patterns like "Sarah's", "Sarah is", "Sarah,", standalone "Sarah"
        const namePatterns = [
          new RegExp(`\\b${character.name}'s\\b`, 'gi'),
          new RegExp(`\\b${character.name}\\b`, 'gi'),
        ];

        // For possessive form, keep the possessive
        workingPrompt = workingPrompt.replace(namePatterns[0], `${inlineDesc}'s`);
        // For non-possessive, just inject the description
        workingPrompt = workingPrompt.replace(namePatterns[1], inlineDesc);
      }

      // ALSO prepend character block at the VERY START for highest priority
      const characterBlock = relevantCharacters.map(c => {
        let desc = `${c.name} MUST be: ${c.description}`;
        if (c.age) desc += `, ${c.age}`;
        return desc;
      }).join('. ');

      // Prepend character requirements at the start of the prompt
      parts.push(`[CRITICAL CHARACTER APPEARANCE: ${characterBlock}]\n\n`);
    } else if (activeCharacters.length > 0) {
      // If no specific characters mentioned, prepend main character for consistency
      const mainCharacter = activeCharacters.find(c => c.role === 'protagonist') || activeCharacters[0];
      parts.push(`[PRIMARY CHARACTER: ${mainCharacter.name} - ${mainCharacter.description}]\n\n`);
    }
  }

  // SIMPLIFY the base prompt to reduce competing concepts
  // This is critical for getting strong, focused images
  const simplifiedPrompt = simplifyPromptForClarity(workingPrompt, visualStyle);
  parts.push(simplifiedPrompt);

  // Add visual consistency settings - LIMITED to most impactful ones only
  if (visualConsistency) {
    const consistencyParts: string[] = [];

    // Lighting - high impact on mood
    if (visualConsistency.lightingDescription) {
      consistencyParts.push(visualConsistency.lightingDescription);
    } else if (visualConsistency.lightingPreset && LIGHTING_DESCRIPTIONS[visualConsistency.lightingPreset]) {
      consistencyParts.push(LIGHTING_DESCRIPTIONS[visualConsistency.lightingPreset]);
    }

    // Color grade - high impact on style
    if (visualConsistency.colorGradeDescription) {
      consistencyParts.push(visualConsistency.colorGradeDescription);
    } else if (visualConsistency.colorGrade && COLOR_GRADE_DESCRIPTIONS[visualConsistency.colorGrade]) {
      consistencyParts.push(COLOR_GRADE_DESCRIPTIONS[visualConsistency.colorGrade]);
    }

    // Material style is important for stop-motion
    if (visualConsistency.materialStyle) {
      consistencyParts.push(visualConsistency.materialStyle);
    }

    // LIMIT to 3 consistency parts max to avoid overload
    if (consistencyParts.length > 0) {
      const limitedParts = consistencyParts.slice(0, 3);
      parts.push(`. ${limitedParts.join(', ')}`);
    }
  }

  // Style guidance is now handled by simplifyPromptForClarity via getStyleAnchor
  // Only add style if not already simplified (which includes style anchor)
  const styleGuidance: Record<string, string> = {
    "stop-motion": "stop-motion clay puppet aesthetic",
    "cinematic": "cinematic film look",
    "realistic-film": "35mm film photography",
    "oil-painting": "oil painting style",
    "comic-book": "comic book illustration",
    "storybook": "storybook illustration",
  };

  // Only add if the simplified prompt doesn't already contain style keywords
  const hasStyleInPrompt = /stop-motion|clay|puppet|cinematic|film|oil paint|comic|storybook/i.test(simplifiedPrompt);
  if (styleGuidance[visualStyle] && !hasStyleInPrompt) {
    parts.push(`, ${styleGuidance[visualStyle]}`);
  }

  // Skip reference image note - it adds complexity without clear benefit
  // The reference images are handled separately by the image generation API

  return parts.join('');
}

async function resolveBrandContextForRequest(body: any): Promise<BrandContext | null> {
  const parsedBrand = brandContextSchema.safeParse(body?.brandContext);
  if (parsedBrand.success) {
    return parsedBrand.data;
  }

  const clientId = typeof body?.clientId === "string" && body.clientId.trim() ? body.clientId.trim() : undefined;
  return fetchBrandContext(clientId);
}

async function attachBrandContextToProjectData(body: any, options?: { forceClientField?: boolean }) {
  const hasClientField = Object.prototype.hasOwnProperty.call(body ?? {}, "clientId");
  if (!hasClientField && !options?.forceClientField) {
    return body;
  }

  const clientId = typeof body?.clientId === "string" && body.clientId.trim() ? body.clientId.trim() : null;

  if (!clientId) {
    return {
      ...body,
      clientId: null,
      brandContext: null,
    };
  }

  return {
    ...body,
    clientId,
    brandContext: await fetchBrandContext(clientId),
  };
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Apply auth middleware to all /api/ routes.
  // When Supabase is configured, this requires a valid JWT.
  // In local dev without Supabase env vars, it passes through (userId = undefined).
  app.use("/api", requireAuth);

  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);

  // Generate VSL/Cinematic Elements from description
  app.post("/api/vsl/elements", async (req: Request, res: Response) => {
    try {
      const parsed = generateElementsRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { businessDescription, productName, scriptFormat } = parsed.data;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      let prompt: string;

      if (scriptFormat === "cinematic") {
        prompt = `You are a Muse Storyfinding specialist — a narrative filmmaker who discovers the authentic story hidden inside a brand. You do NOT create marketing copy. You find the HUMAN TRUTH.

Project Name: ${productName}

Description:
${businessDescription}

Follow the Muse Storyfinding process and return a single JSON object with ALL of the following:

## 1. FIVE STORY KEYWORDS
Each keyword is a single evocative word that answers one of these prompts:
- INSPIRATION: "What one word inspires you about this brand/person?" — the spark, the WHY behind everything
- DIFFERENT: "What one word makes this brand/person different?" — the thing competitors can't copy
- AUDIENCE: "What one word describes who this story is for?" — not demographics, but identity
- FEELING: "What one word is the feeling you want the audience to walk away with?" — the emotional residue
- ACTION: "What one word drives the action you want them to take?" — not "buy" but the deeper impulse

Each keyword gets a short definition explaining why you chose it.

## 2. CHARACTER BRIEF (The "Heart")
The protagonist of this story. A real, specific, named character:
- Name and bio (2-3 sentences — who they are, their world, their flaw)
- PHYSICAL DESCRIPTION: What this person LOOKS LIKE on camera. Be specific and honest to the story. Include: body type/build, approximate age appearance, skin tone, hair color/style, distinguishing features. This MUST be consistent with the story — e.g., if the story is about weight loss struggles, the character must visibly carry extra weight. If about aging, they must look their age. Do NOT default to conventionally attractive/thin/young unless the story demands it.
- DESIRE: What do they want? (description + rate intensity 1-5)
- MOTIVATION: Why do they want it? What's driving them? (description + rate intensity 1-5)
- UNIQUENESS: What makes their situation/approach different? (description + rate intensity 1-5)
- keywordsRepresented: Which of the 5 keywords does this character embody?

## 3. STORY TYPE
Choose exactly ONE of: "origin", "impact", "teaching", "values", "why", "objection", "vision"
- Origin: How it all began — the founding moment
- Impact: The transformation in someone's life
- Teaching: A lesson learned the hard way
- Values: What this brand stands for, demonstrated through action
- Why: The deeper purpose behind what they do
- Objection: Confronting the biggest doubt head-on
- Vision: Where this is all going — the future state

## 4. SIX ESSENTIAL PLOT POINTS
Structure the story using these 6 beats:
- HOOK: The opening image/moment that grabs attention. It must contain a SUBSERVIENT CONFLICT — a small tension that hints at the bigger story.
- CONFLICT: The main problem. What's broken? What's at stake? Be specific and filmable.
- INITIATION: The moment everything changes — the discovery, the decision, the turning point. This is where the protagonist crosses a threshold.
- JOURNEY: The middle — include WINS (small victories), WIPEOUTS (setbacks), and WILD moments (unexpected turns). This is the bulk of the story.
- RESOLUTION: The transformation made visible. Show don't tell. What does the "after" look like in concrete, filmable terms?
- JAB: The final punch — NOT a sales pitch. A universal truth about growth/change that transcends the product. The audience should feel this in their chest.

## 5. PLACES
For each plot point, assign a SPECIFIC, AUTHENTIC location. Not generic — real places this character would actually be. Examples: "cramped apartment kitchen at 5am", "fluorescent-lit office break room", "empty parking lot after closing".

Return this exact JSON structure:
{
  "keywords": {
    "inspiration": { "word": "string", "definition": "string" },
    "different": { "word": "string", "definition": "string" },
    "audience": { "word": "string", "definition": "string" },
    "feeling": { "word": "string", "definition": "string" },
    "action": { "word": "string", "definition": "string" }
  },
  "character": {
    "name": "string",
    "bio": "string",
    "physicalDescription": "Detailed visual appearance: body type, skin tone, hair, age look, distinguishing features. Must be HONEST to the story.",
    "desire": { "description": "string", "rating": 1-5 },
    "motivation": { "description": "string", "rating": 1-5 },
    "uniqueness": { "description": "string", "rating": 1-5 },
    "keywordsRepresented": ["keyword1", "keyword2"]
  },
  "storyType": "origin|impact|teaching|values|why|objection|vision",
  "plotPoints": {
    "hook": "Detailed description of opening moment with subservient conflict",
    "conflict": "The main problem — specific, filmable, high stakes",
    "initiation": "The turning point — the moment everything changes",
    "journey": "The middle with wins, wipeouts, and wild moments",
    "resolution": "The visible transformation — show don't tell",
    "jab": "Universal truth about growth that transcends the product"
  },
  "places": [
    { "plotPoint": "hook", "location": "Specific place name", "description": "Visual details" },
    { "plotPoint": "conflict", "location": "...", "description": "..." },
    { "plotPoint": "initiation", "location": "...", "description": "..." },
    { "plotPoint": "journey", "location": "...", "description": "..." },
    { "plotPoint": "resolution", "location": "...", "description": "..." },
    { "plotPoint": "jab", "location": "...", "description": "..." }
  ],
  "targetAudience": "Who this resonates with",
  "offer": "What's being offered",
  "callToAction": "The desired action"
}

CRITICAL RULES:
- Every plot point must be FILMABLE — describe what we SEE, not what we feel
- The character must be SPECIFIC — named, aged, flawed, real
- Keywords are SINGLE WORDS, not phrases
- The Jab is NOT a call to action — it's a universal human truth
- Places must be AUTHENTIC to this character's world — no generic locations
- This is a STORY, not a sales pitch

Return ONLY the JSON object.`;
      } else {
        prompt = `You are a world-class VSL (Video Sales Letter) copywriter. Analyze the following business description and extract the key VSL elements.

Business/Product Name: ${productName}

Business Description:
${businessDescription}

Extract and return the following elements in JSON format:
{
  "targetAudience": "Detailed description of the ideal customer",
  "problem": "The core problem your audience faces",
  "agitation": "How to agitate and amplify the problem emotionally",
  "solution": "Your product/service as the solution",
  "uniqueMechanism": "What makes your solution different and why it works",
  "benefits": ["Benefit 1", "Benefit 2", "Benefit 3", ...],
  "socialProof": "Testimonials, case studies, or credibility builders",
  "offer": "What's included in the offer",
  "guarantee": "Risk reversal / guarantee",
  "callToAction": "The specific action you want them to take",
  "urgency": "Why they should act now"
}

Think through each element carefully, making them as specific and emotionally compelling as possible. Return ONLY the JSON object.`;
      }

      const fullResponse = await streamAnthropicToSSE(res, {
        model: "claude-sonnet-4-5",
        max_tokens: scriptFormat === "cinematic" ? 8192 : 4096,
        messages: [{ role: "user", content: prompt }],
      });

      // Parse the JSON response
      try {
        const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const elements = JSON.parse(jsonMatch[0]);
          res.write(`data: ${JSON.stringify({ elements })}\n\n`);
        } else {
          console.error("No JSON found in response");
          res.write(`data: ${JSON.stringify({ error: "Failed to extract elements. Please try again." })}\n\n`);
        }
      } catch (parseError) {
        console.error("Failed to parse elements JSON:", parseError);
        res.write(`data: ${JSON.stringify({ error: "Failed to parse response. Please try again." })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      const errorDetails = error instanceof Error && 'status' in error ? (error as { status?: number }).status : undefined;
      console.error("Error generating elements:", {
        message: errorMessage,
        status: errorDetails,
        hasApiKey: !!process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
        stack: error instanceof Error ? error.stack : undefined,
      });

      // Provide more helpful error messages
      let userMessage = "Failed to generate elements. Please try again.";
      if (errorMessage.includes("authentication") || errorMessage.includes("API key") || !process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY) {
        userMessage = "Anthropic API key is not configured. Please set AI_INTEGRATIONS_ANTHROPIC_API_KEY in your environment.";
      } else if (errorMessage.includes("rate limit")) {
        userMessage = "Rate limit exceeded. Please wait a moment and try again.";
      } else if (errorMessage.includes("timeout")) {
        userMessage = "Request timed out. Please try again.";
      }

      if (!res.headersSent) {
        res.status(500).json({ error: userMessage });
      } else {
        res.write(`data: ${JSON.stringify({ error: userMessage })}\n\n`);
        res.end();
      }
    }
  });

  // Generate character profiles from business description using AI
  app.post("/api/vsl/generate-characters", async (req: Request, res: Response) => {
    try {
      const parsed = generateCharactersRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { businessDescription, productName, scriptFormat, targetAudience, visualStyle } = parsed.data;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      const isVSL = scriptFormat === "vsl";

      const prompt = `You are a casting director and visual development expert for ${isVSL ? "video sales letters" : "cinematic short films"}.

Analyze this project and generate 4-6 distinct character profiles that would appear in the visual content.

PROJECT: ${productName}

DESCRIPTION:
${businessDescription}

${targetAudience ? `TARGET AUDIENCE: ${targetAudience}` : ""}
${visualStyle ? `VISUAL STYLE: ${visualStyle}` : ""}

${isVSL ? `
For a VSL (Video Sales Letter), create characters that represent:
1. The IDEAL CUSTOMER - someone the target audience relates to and sees themselves in
2. The SUCCESS STORY - someone who achieved the transformation (testimonial type)
3. The EXPERT/AUTHORITY - the person delivering value and credibility
4. Optional: The SKEPTIC - someone who had doubts but was convinced
5. Optional: The BEFORE STATE - representing the problem/pain point
6. Optional: Supporting characters relevant to the product/service
` : `
For a CINEMATIC piece, create characters that serve the story:
1. The PROTAGONIST - main character the audience follows
2. The MENTOR/GUIDE - someone who helps or advises
3. Optional: The ANTAGONIST or obstacle
4. Optional: Supporting characters that enhance the emotional journey

CRITICAL — BACKGROUND & RECURRING CHARACTERS:
You MUST also define profiles for ANY character who appears in more than one scene,
even if they are not a main character. This includes:
- Clients, customers, or patients the protagonist interacts with
- Coworkers, classmates, or colleagues seen in multiple scenes
- Family members, friends, or romantic partners who recur
- Authority figures (doctors, instructors, bosses) who appear across scenes

If a barber has a regular client, that client needs a profile.
If a student has a teacher, that teacher needs a profile.
Every recurring face on screen MUST have a defined visual identity, or they will
look like a different person in every scene during production.
`}

For each character, provide:
- A memorable name
- Their role in the content (protagonist, customer, expert, etc.)
- Approximate age range
- DETAILED visual description that an image AI can use consistently:
  * Physical features (build, height, ethnicity/skin tone, face shape)
  * Hair (color, style, length)
  * Distinctive features (glasses, beard, tattoos, etc.)
  * Typical clothing/style
  * Expression and demeanor

Return a JSON array:
[
  {
    "name": "string",
    "role": "string",
    "age": "string (e.g. '30s', '45-50')",
    "description": "Detailed visual description for image generation consistency..."
  }
]

Make descriptions specific enough that AI image generators can maintain visual consistency. Return ONLY the JSON array.`;

      const fullResponse = await streamAnthropicToSSE(res, {
        model: "claude-sonnet-4-5",
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      });

      // Parse the JSON response
      try {
        const jsonMatch = fullResponse.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const charactersRaw = JSON.parse(jsonMatch[0]);
          // Add IDs and isActive flag to each character
          const characters: CharacterProfile[] = charactersRaw.map((char: Omit<CharacterProfile, 'id' | 'isActive'>) => ({
            ...char,
            id: randomUUID(),
            isActive: true,
          }));
          res.write(`data: ${JSON.stringify({ characters })}\n\n`);
        } else {
          console.error("No JSON array found in response");
          res.write(`data: ${JSON.stringify({ error: "Failed to generate characters. Please try again." })}\n\n`);
        }
      } catch (parseError) {
        console.error("Failed to parse characters JSON:", parseError);
        res.write(`data: ${JSON.stringify({ error: "Failed to parse response. Please try again." })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating characters:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate characters" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to generate characters" })}\n\n`);
        res.end();
      }
    }
  });

  // Generate Script from elements
  app.post("/api/vsl/script", async (req: Request, res: Response) => {
    try {
      const parsed = generateScriptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { elements, scriptLength, productName, scriptFormat } = parsed.data;
      const brandContext = await resolveBrandContextForRequest(req.body);
      const brandDirective = buildBrandDirective(brandContext);

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      let prompt: string;

      if (scriptFormat === "cinematic") {
        // Cinematic format (Hype Jet 8.2 style)
        const durationSeconds = parseInt(scriptLength);
        const isShort = durationSeconds <= 90;
        
        prompt = `You are Hype Jet 8.2 — a Cinematic AI Scriptwriter specializing in high-retention narrative films.

Create a ${durationSeconds}-second cinematic script for "${productName}".

STORY ELEMENTS:
${JSON.stringify(elements, null, 2)}
${brandDirective ? `\n\n${brandDirective}` : ""}

RETENTION ENGINE RULES (MANDATORY):
1. 0–2s STIMULATION: Pattern interrupt - immediate visual shock, confession, or event. NO exposition.
2. 2–6s CAPTIVATION: Curiosity + stakes. Viewer must understand topic fast AND need the answer.
3. 6–${Math.floor(durationSeconds * 0.7)}s ANTICIPATION: Escalation with micro-turns every 5-7 seconds. Include misdirection, setbacks, reveals, unexpected choices.
4. ${Math.floor(durationSeconds * 0.7)}–${Math.floor(durationSeconds * 0.85)}s VALIDATION: Payoff/reveal. Foreshadowed elements pay off here.
5. ${Math.floor(durationSeconds * 0.85)}–${durationSeconds}s AFFECTION + REVELATION: Emotional imprint + future value. Leave them changed.
6. IMPLIED CURIOSITY (Optional): Hook for what comes next.

RULES:
- NO exposition in first 6 seconds. Start with an EVENT.
- Micro-turn every 5-7 seconds (new info, reversal, higher stakes)
- Simple, modern language. Short sentences. High comprehension.
- Visual > dialogue. Show don't tell.
- If this includes a brand/offer: delay mention until after payoff, CTA only at the end.

Return the script in this JSON format:
{
  "stimulation": "0-2s: The pattern interrupt opening. Pure visual/action. [Write the actual script content here]",
  "captivation": "2-6s: Curiosity hook + stakes established. [Write the actual script content here]",
  "anticipation": "6-${Math.floor(durationSeconds * 0.7)}s: The escalation with micro-turns. [Write the full script content with multiple beats here]",
  "validation": "${Math.floor(durationSeconds * 0.7)}-${Math.floor(durationSeconds * 0.85)}s: The payoff/reveal. [Write the actual script content here]",
  "affectionRevelation": "${Math.floor(durationSeconds * 0.85)}-${durationSeconds}s: Emotional imprint + future value. [Write the actual script content here]",
  "impliedCuriosity": "Optional: Hook for what's next. [Write if applicable]"
}

Write VISUALLY. Each section should include both what we SEE and what we HEAR. Make it cinematic, not explanatory. Return ONLY the JSON object.`;
      } else {
        // VSL format
        const wordCount = scriptLength === "5" ? 750 : scriptLength === "10" ? 1500 : 4500;

        prompt = `You are a world-class VSL (Video Sales Letter) copywriter who has studied the V4 framework extensively. Create a ${scriptLength}-minute VSL script (approximately ${wordCount} words) for ${productName}.

VSL ELEMENTS TO USE:
${JSON.stringify(elements, null, 2)}
${brandDirective ? `\n\n${brandDirective}` : ""}

V4 FRAMEWORK REQUIREMENTS:
1. VISCERAL HOOK: Start with a pattern interrupt that creates immediate emotional engagement
2. PROBLEM AGITATION: Use nested loops and open loops to keep viewers engaged
3. SOLUTION INTRODUCTION: Introduce the solution with hope and possibility
4. UNIQUE MECHANISM: Create a sticky metaphor that explains why this works differently
5. BENEFITS STACK: Stack benefits with proof and mini-stories
6. SOCIAL PROOF: Weave in testimonials and credibility naturally
7. OFFER STACK: Present an irresistible offer with value stacking
8. GUARANTEE: Strong risk reversal
9. GUIDED VISUALIZATION CLOSE: Paint the future picture vividly
10. URGENCY CLOSE: Create legitimate urgency

Return the script in this JSON format:
{
  "hook": "The visceral hook section...",
  "problemAgitation": "Problem and agitation section...",
  "solutionIntro": "Solution introduction...",
  "mechanismExplanation": "Unique mechanism explanation...",
  "benefitsStack": "Benefits with proof...",
  "socialProof": "Testimonials and credibility...",
  "offerStack": "The irresistible offer...",
  "guarantee": "Risk reversal section...",
  "closeWithVisualization": "Guided visualization close...",
  "urgencyClose": "Urgency and final CTA..."
}

Write compelling, conversational copy that sounds natural when spoken. Include emotional triggers, sensory language, and specific details. Return ONLY the JSON object.`;
      }

      const fullResponse = await streamAnthropicToSSE(res, {
        model: "claude-sonnet-4-5",
        max_tokens: 16384,
        messages: [{ role: "user", content: prompt }],
      });

      // Parse the JSON response
      try {
        const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const script = JSON.parse(jsonMatch[0]);
          res.write(`data: ${JSON.stringify({ script })}\n\n`);
        } else {
          console.error("No JSON found in script response");
          res.write(`data: ${JSON.stringify({ error: "Failed to extract script. Please try again." })}\n\n`);
        }
      } catch (parseError) {
        console.error("Failed to parse script JSON:", parseError);
        res.write(`data: ${JSON.stringify({ error: "Failed to parse script. Please try again." })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating script:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate script" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to generate script" })}\n\n`);
        res.end();
      }
    }
  });

  // Generate a single storyboard section
  app.post("/api/vsl/storyboard-section", async (req: Request, res: Response) => {
    try {
      const { sectionName, sectionContent, visualStyle, productName, scriptFormat, scriptLength, sectionIndex, totalSections, location, aspectRatio, fullScript } = req.body;
      const brandContext = await resolveBrandContextForRequest(req.body);
      const brandDirective = buildBrandDirective(brandContext);

      // Calculate timing allocation for this section
      let targetDurationSeconds: number;
      if (scriptFormat === "cinematic") {
        targetDurationSeconds = scriptLength ? parseInt(scriptLength) : 60;
      } else {
        targetDurationSeconds = scriptLength ? parseInt(scriptLength) * 60 : 300;
      }
      
      // Estimate section duration (divide total by expected sections, with some buffer)
      const estimatedSections = totalSections || 5;
      const sectionDuration = Math.floor(targetDurationSeconds / estimatedSections);

      const styleGuidance: Record<string, string> = {
        "talking-head": "Direct to camera shots, intimate close-ups, authentic feel, natural lighting",
        "cinematic": "Film-style shots, dramatic lighting, sweeping camera moves, high production value, 35mm film look",
        "motion-graphics": "Animated text, infographics, dynamic transitions, clean modern aesthetic",
        "ugc": "User-generated content style, phone footage, raw authentic feel, testimonial style",
        "realistic-film": "Realistic 35mm film photography, natural colors, cinematic depth of field",
        "oil-painting": "Oil painting artistic style, rich textures, dramatic brushstrokes",
        "stop-motion": "Stop frame animation style, tactile materials, handcrafted feel",
        "comic-book": "90s comic book art style, bold lines, dynamic action poses, vibrant colors",
        "storybook": "Storybook illustration style, warm and inviting, narrative visual storytelling",
      };

      const aspectRatioGuidance: Record<string, string> = {
        "landscape": "16:9 horizontal/landscape composition - wide shots work well, emphasize horizontal space",
        "portrait": "9:16 vertical/portrait composition - close-ups and vertical subjects work well, emphasize vertical space",
        "square": "1:1 square composition - centered subjects, balanced framing",
      };

      const locationContext = location 
        ? `\nLOCATION CONTEXT: This project is set at a REAL location: ${location}. All visuals must be grounded in this actual place. Reference real architectural features, local scenery, nearby landmarks, and the authentic character of this location. For any exterior shots, imagine what this specific address and its surroundings actually look like. Include regional details that would be authentic to this area.`
        : "";

      // For cinematic format, calculate precise scene counts based on Hype Jet 8.2 framework
      let sceneCount: number;
      let sceneDurationGuidance: string;
      let sectionGuidance: string;
      let targetSectionDuration: number = sectionDuration; // Default to generic, override for cinematic
      
      if (scriptFormat === "cinematic") {
        // Hype Jet 8.2 timing allocation:
        // Stimulation: 0-2s (2s), Captivation: 2-6s (4s), Anticipation: 6-70%, Validation: 70-83%, Affection: 83-100%
        const stimulationDuration = 2;
        const captivationDuration = 4;
        const anticipationEnd = Math.floor(targetDurationSeconds * 0.7);
        const anticipationDuration = anticipationEnd - 6;
        const validationEnd = Math.floor(targetDurationSeconds * 0.83);
        const validationDuration = validationEnd - anticipationEnd;
        const affectionDuration = targetDurationSeconds - validationEnd;
        
        // Set scene count and guidance based on section type
        const sectionLower = sectionName.toLowerCase();
        if (sectionLower.includes("stimulation")) {
          sceneCount = 1;
          targetSectionDuration = stimulationDuration;
          sceneDurationGuidance = `Create exactly 1 scene of ${stimulationDuration} seconds. This is the PATTERN INTERRUPT that stops the scroll.`;
          sectionGuidance = "Make this an unexpected, attention-grabbing moment that creates instant curiosity.";
        } else if (sectionLower.includes("captivation")) {
          sceneCount = 1;
          targetSectionDuration = captivationDuration;
          sceneDurationGuidance = `Create exactly 1 scene of ${captivationDuration} seconds. This establishes curiosity and stakes.`;
          sectionGuidance = "The viewer must NEED to know what happens next. Create compelling stakes.";
        } else if (sectionLower.includes("anticipation")) {
          // CRITICAL: Micro-turns every 5-7 seconds
          sceneCount = Math.max(4, Math.ceil(anticipationDuration / 6));
          targetSectionDuration = anticipationDuration;
          const perSceneDuration = Math.round(anticipationDuration / sceneCount);
          sceneDurationGuidance = `Create ${sceneCount} scenes, each approximately ${perSceneDuration} seconds (5-7s each). Total: ${anticipationDuration} seconds.`;
          sectionGuidance = `**MICRO-TURNS EVERY 5-7 SECONDS**: Each scene must have a distinct BEAT - a revelation, twist, setback, or emotional shift. Build tension through escalation. Dialog should be punchy, direct, and emotionally resonant. Each scene advances the story with something NEW.`;
        } else if (sectionLower.includes("validation")) {
          sceneCount = Math.max(2, Math.ceil(validationDuration / 5));
          targetSectionDuration = validationDuration;
          const perSceneDuration = Math.round(validationDuration / sceneCount);
          sceneDurationGuidance = `Create ${sceneCount} scenes, each approximately ${perSceneDuration} seconds. Total: ${validationDuration} seconds.`;
          sectionGuidance = "This is the PAYOFF that rewards viewer attention. Show transformation or solution in action.";
        } else if (sectionLower.includes("affection") || sectionLower.includes("revelation")) {
          sceneCount = Math.max(2, Math.ceil(affectionDuration / 5));
          targetSectionDuration = affectionDuration;
          const perSceneDuration = Math.round(affectionDuration / sceneCount);
          sceneDurationGuidance = `Create ${sceneCount} scenes, each approximately ${perSceneDuration} seconds. Total: ${affectionDuration} seconds.`;
          sectionGuidance = "Create an emotional imprint with clear call-to-action. End with lasting connection.";
        } else {
          // Default for any unrecognized section
          sceneCount = Math.max(2, Math.ceil(sectionDuration / 6));
          targetSectionDuration = sectionDuration;
          sceneDurationGuidance = `Create ${sceneCount} scenes totaling ${sectionDuration} seconds. Each scene should be 5-7 seconds.`;
          sectionGuidance = "Maintain engagement with clear beats and emotional resonance.";
        }
      } else {
        // VSL format - standard 2-3 scenes per section
        sceneCount = 3;
        targetSectionDuration = sectionDuration;
        sceneDurationGuidance = `Create 2-3 scenes totaling approximately ${sectionDuration} seconds. Each scene should be 3-8 seconds.`;
        sectionGuidance = "Keep dialog concise so it can be naturally spoken within each scene's duration.";
      }

      const isCinematic = scriptFormat === "cinematic";

      const prompt = `You are a ${isCinematic ? "world-class cinematic director and storyboard artist. You think in SHOTS, CUTS, and TRANSITIONS — not static frames. Every scene is a mini-sequence of choreographed camera work" : "professional video storyboard artist"}. Create detailed scenes for this section of a ${visualStyle} style video for "${productName}".

SECTION: ${sectionName}
SECTION CONTENT: ${sectionContent}
${fullScript ? `
**FULL NARRATIVE ARC** (for context — you are generating section "${sectionName}" which is section ${(sectionIndex || 0) + 1} of ${totalSections || fullScript.length}):
${fullScript.map((s: { sectionName: string; content: string }, i: number) => `${i + 1}. ${s.sectionName}${s.sectionName.toLowerCase().replace(/\s/g, '') === sectionName.toLowerCase().replace(/\s/g, '') ? ' ← YOU ARE HERE' : ''}: ${typeof s.content === 'string' ? s.content.slice(0, 200) : ''}...`).join('\n')}

CRITICAL: The dialog you write for THIS section must feel like a CONTINUATION of the story.
- If this is section 1, establish the hook and emotional entry point.
- If this is a middle section, build on what came before — reference or react to earlier moments.
- If this is the final section, bring the narrative to a satisfying close.
The viewer will hear ALL sections played back-to-back as one continuous piece. Every line of dialog must flow naturally from the previous section's last line into this section's first line.
` : ''}VISUAL STYLE: ${visualStyle}
STYLE GUIDANCE: ${styleGuidance[visualStyle] || styleGuidance.cinematic}
ASPECT RATIO: ${aspectRatioGuidance[aspectRatio] || aspectRatioGuidance.landscape}${locationContext}
${brandDirective ? `\n${brandDirective}` : ""}

**CRITICAL TIMING**: ${sceneDurationGuidance}

**SECTION GUIDANCE**: ${sectionGuidance}
${isCinematic ? `
**CINEMATIC SHOT DESIGN** (MANDATORY for every scene):
Each scene is NOT a static frame — it's a SEQUENCE of shots within its duration. Think like a director:

1. SHOT CHOREOGRAPHY: Each scene must have MULTIPLE shots or transitions within its duration.
   Examples of valid shotType values:
   - "Dynamic flash cut montage ending in extreme close-up"
   - "Wide establishing shot with slow dolly into medium close-up"
   - "Extreme close-up transitioning to medium close-up via mirror reflection"
   - "Over-the-shoulder rack focus to reveal reaction shot"
   - "Handheld tracking shot circling subject, settling on profile"
   - "Split-second insert cuts between close-up dialog"

2. CAMERA CHOREOGRAPHY: Describe the full camera journey, not just one movement.
   Examples of valid cameraMovement values:
   - "Rapid cuts transitioning to slow push on eyes"
   - "Slow push in on trembling hand, then quick whip pan to mirror reflection"
   - "Steadicam orbit settling into locked-off profile, breathing room in frame"
   - "Snap zoom to hands, cut to face, hold on eyes"
   - "Crane down from overhead establishing to eye-level intimate"

3. VISUAL DESCRIPTION must be a SHOT-BY-SHOT breakdown with timing. Use this format:
   "SHOT 1 (0.5s): [specific visual]. SHOT 2 (0.8s): [specific visual]. FINAL SHOT (2s): [specific visual with emotional detail]."

   EVERY shot description MUST include:
   - PHYSICAL BEHAVIOR: Hands shaking, jaw clenched, shoulders hunched, fingers drumming, lip quivering
   - SPECIFIC PROPS: Objects that are meaningful to THIS story and character — derived from the business description, NOT generic placeholders
   - REAL ENVIRONMENT: A specific, filmable location from the story's world — NOT generic rooms
   - LIGHTING/ATMOSPHERE: Window light casting shadows, fluorescent overhead, golden hour glow, phone screen glow in darkness

4. IMAGE PROMPT — THE HERO FRAME:
   The imagePrompt must describe the SINGLE MOST POWERFUL FRAME from the scene — the one frame you'd use as a movie poster or thumbnail. This is what will be generated as an image.
   - It MUST directly reflect what's happening in the dialog and emotional moment
   - It MUST include the character's PHYSICAL STATE (expression, body language, specific gesture)
   - It MUST include a KEY PROP that anchors the scene
   - It MUST include specific environment and lighting details
   - It should reference the ${visualStyle} style and ${aspectRatioGuidance[aspectRatio] || aspectRatioGuidance.landscape}
   - NEVER use motion terms like "transitioning to", "moving toward", "panning" — describe the frozen moment

   BAD: "A woman looking sad in a room"
   GOOD: "Extreme close-up, woman's eyes glistening with unshed tears, mascara barely holding, one hand pressed against cold bathroom mirror, reflection showing exhaustion, soft dramatic side-lighting from frosted window creating half-shadow across face, 35mm cinematic depth of field, ${visualStyle} style"
` : ''}
**DIALOG REQUIREMENTS**:
- Every scene MUST have impactful dialog that advances the story
- Use direct, conversational language that connects emotionally
- Each line should create tension, reveal something new, or evoke emotion
- Dialog should be speakable within the scene duration (~2-3 words per second)
- Use pattern interrupts: rhetorical questions, surprising statements, relatable moments
- The visual description MUST serve and amplify the dialog — show us the PHYSICAL REALITY of the words

Create exactly ${sceneCount} scene(s) for this section. Each scene should include:
- Shot type (compound cinematic direction${isCinematic ? ', e.g. "Dynamic flash cut montage ending in extreme close-up"' : ''})
- Camera movement (full choreography${isCinematic ? ', e.g. "Rapid cuts transitioning to slow push on eyes"' : ''})
- Dialog (EXACT words to be spoken - punchy, emotional, direct)
- Visual description (${isCinematic ? 'shot-by-shot breakdown with timing, specific props, physical behavior, real environment' : 'specific, cinematic details'})
- Duration in seconds (total for the scene)
- Image generation prompt (the HERO FRAME — the most powerful single image from this scene, ${visualStyle} style, with aspect ratio framing. NO motion terms.)
${isCinematic ? `- **shots[] array** (MANDATORY): Break each scene into its individual shots. Each shot gets its own image prompt so we can generate a unique image per shot. The shot durations must sum to the scene duration.

CRITICAL: Every image prompt (both hero frame and per-shot) must describe a FROZEN MOMENT — no motion terms like "transitioning", "flickering", "moving", "panning". Describe what the camera SEES at that instant.

IMAGE PROMPT RULES FOR HANDS/SKIN SHOTS:
- When a shot shows human hands, fingers, or skin as the primary subject, NEVER use "clinical", "medical", "fluorescent", "consultation room", "lab report" in the image prompt — these cause AI image models to hallucinate latex/surgical gloves
- Instead use: "official document", "printed report", "overhead lighting", "office desk", "stark atmosphere"
- Always add "bare natural hands with visible skin texture" when hands are the subject
- Props like documents/papers should be described by their visual appearance, not their medical nature` : ''}

Return ONLY this JSON:
{
  "name": "${sectionName}",
  "description": "Brief description of this section's role in the narrative",
  "scenes": [
    {
      "sceneNumber": 1,
      "shotType": "${isCinematic ? 'Compound cinematic direction describing the shot sequence' : 'Close-up'}",
      "cameraMovement": "${isCinematic ? 'Full camera choreography with transitions' : 'Slow push in'}",
      "dialog": "Punchy, engaging dialog...",
      "visualDescription": "${isCinematic ? 'SHOT 1 (0.5s): [specific visual]. SHOT 2 (1s): [next shot]. FINAL SHOT (2s): [hero moment].' : 'Cinematic visual description...'}",
      "duration": 5,
      "imagePrompt": "${isCinematic ? 'Hero frame: the single most powerful frozen moment from this scene — NO motion terms' : `Detailed ${visualStyle} style prompt...`}"${isCinematic ? `,
      "shots": [
        {
          "shotNumber": 1,
          "shotType": "ECU insert",
          "cameraMovement": "static",
          "visualDescription": "Specific frozen moment with props, behavior, environment, lighting",
          "duration": 0.5,
          "imagePrompt": "Image gen prompt for this specific shot — frozen moment, specific details, ${visualStyle} style, NO motion terms"
        },
        {
          "shotNumber": 2,
          "shotType": "Overhead insert",
          "cameraMovement": "static",
          "visualDescription": "Next specific frozen moment...",
          "duration": 1.0,
          "imagePrompt": "Image gen prompt for this shot..."
        },
        {
          "shotNumber": 3,
          "shotType": "ECU",
          "cameraMovement": "slow push in",
          "visualDescription": "Hero moment with full emotional detail...",
          "duration": 3.5,
          "imagePrompt": "Most impactful frozen frame — character state, physical behavior, key prop, environment, lighting, ${visualStyle} style"
        }
      ]` : ''}
    }
  ]
}`;

      const sectionCinematicContext = buildCinematicContext(visualStyle);

      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-5",
        max_tokens: isCinematic ? 8192 : 4096,
        system: sectionCinematicContext,
        messages: [{ role: "user", content: prompt }],
      });

      const text = response.content[0].type === "text" ? response.content[0].text : "";
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        // Calculate total scene duration from AI response
        const rawScenes = parsed.scenes || [];
        const totalRawDuration = rawScenes.reduce((sum: number, s: any) => sum + (s.duration || 5), 0);
        
        // Normalize durations to fit within sectionDuration
        // This guarantees the section matches its allocated time
        const scaleFactor = targetSectionDuration > 0 && totalRawDuration > 0 
          ? targetSectionDuration / totalRawDuration 
          : 1;
        
        console.log(`Section "${sectionName}": raw ${totalRawDuration}s, target ${targetSectionDuration}s, scaling by ${scaleFactor.toFixed(2)}`);
        
        // First pass: scale durations with minimum constraint
        const minDuration = 2;
        const scaledDurations: number[] = rawScenes.map((scene: any) => {
          const rawDuration = scene.duration || 5;
          return Math.max(minDuration, Math.round(rawDuration * scaleFactor));
        });
        
        // Reconciliation: iteratively adjust to hit exact target duration
        let scaledTotal = scaledDurations.reduce((sum: number, d: number) => sum + d, 0);
        let delta = targetSectionDuration - scaledTotal;
        
        // Distribute delta across scenes (positive = add time, negative = remove time)
        while (delta !== 0 && scaledDurations.length > 0) {
          const step = delta > 0 ? 1 : -1;
          let adjusted = false;
          
          for (let i = scaledDurations.length - 1; i >= 0 && delta !== 0; i--) {
            const newDuration = scaledDurations[i] + step;
            if (newDuration >= minDuration) {
              scaledDurations[i] = newDuration;
              delta -= step;
              adjusted = true;
            }
          }
          
          // If we couldn't adjust any scene, break to prevent infinite loop
          if (!adjusted) break;
        }
        
        const finalTotal = scaledDurations.reduce((sum: number, d: number) => sum + d, 0);
        console.log(`Section "${sectionName}": final total ${finalTotal}s (target was ${targetSectionDuration}s, delta remaining: ${delta})`);
        
        // Infer the story phase for VTL color grading
        const storyPhase = inferStoryPhase(sectionName, sectionIndex || 0, totalSections || 1);

        const rawSection: StoryboardSection = {
          name: parsed.name || sectionName,
          description: parsed.description || "",
          scenes: rawScenes.map((scene: any, idx: number) => {
            const sceneDur = scaledDurations[idx];

            // Build shots array if AI returned them
            let shots: any[] | undefined;
            if (Array.isArray(scene.shots) && scene.shots.length > 0) {
              // Scale shot durations proportionally to fit the scaled scene duration
              const rawShotTotal = scene.shots.reduce((s: number, sh: any) => s + (sh.duration || 1), 0);
              const shotScale = rawShotTotal > 0 ? sceneDur / rawShotTotal : 1;

              shots = scene.shots.map((shot: any, si: number) => ({
                id: randomUUID(),
                shotNumber: shot.shotNumber || si + 1,
                shotType: shot.shotType || "Medium shot",
                cameraMovement: shot.cameraMovement || "Static",
                visualDescription: shot.visualDescription || "",
                duration: Math.max(0.2, parseFloat((((shot.duration || 1) * shotScale)).toFixed(1))),
                imagePrompt: shot.imagePrompt || "",
              }));
            }

            return {
              id: randomUUID(),
              sectionName: parsed.name || sectionName,
              sceneNumber: scene.sceneNumber || idx + 1,
              shotType: scene.shotType || "Medium shot",
              cameraMovement: scene.cameraMovement || "Static",
              dialog: scene.dialog || "",
              visualDescription: scene.visualDescription || "",
              duration: sceneDur,
              imagePrompt: scene.imagePrompt || "",
              ...(shots ? { shots } : {}),
            };
          }),
        };

        // Apply Visual Translation Layer: classify cues, rewrite YELLOW/RED prompts,
        // append phase-appropriate color grade and negative prompts
        const section: StoryboardSection = {
          ...rawSection,
          scenes: translateStoryboardSection(rawSection.scenes, storyPhase) as any,
        };

        console.log(`VTL applied to section "${sectionName}" (phase: ${storyPhase}, ${section.scenes.length} scenes)`);
        res.json({ section, sectionIndex });
      } else {
        res.status(500).json({ error: "Failed to parse section" });
      }
    } catch (error) {
      console.error("Error generating section:", error);
      res.status(500).json({ error: "Failed to generate section" });
    }
  });

  // ==========================================================================
  // UNIFIED STORY GENERATION — Single-call narrative + storyboard
  // ==========================================================================
  // Generates a complete character-driven story as StoryboardSection[] in one
  // Claude call. Dialog, visual direction, and image prompts are created together
  // so they're inherently coherent. Replaces the disconnected script→storyboard flow.
  app.post("/api/vsl/story", async (req: Request, res: Response) => {
    try {
      const {
        elements,
        scriptLength,
        productName,
        scriptFormat,
        visualStyle,
        aspectRatio = "landscape",
        location,
        characterProfiles = [],
        businessDescription = "",
      } = req.body;
      const brandContext = await resolveBrandContextForRequest(req.body);
      const brandDirective = buildBrandDirective(brandContext);

      if (!elements || !productName) {
        return res.status(400).json({ error: "Missing required fields: elements, productName" });
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();

      // Calculate total duration
      let totalDuration: number;
      if (scriptFormat === "cinematic") {
        totalDuration = parseInt(scriptLength) || 60;
      } else {
        totalDuration = (parseInt(scriptLength) || 5) * 60;
      }

      // Determine element type: storyfinding (new), story elements (old cinematic), or VSL
      const isStoryfinding = elements.keywords && elements.plotPoints;

      // Build timing structure
      let structureBlock = "";
      if (scriptFormat === "cinematic" && isStoryfinding) {
        // Muse Storyfinding 6 Plot Points structure
        const hookEnd = Math.floor(totalDuration * 0.05);
        const conflictEnd = Math.floor(totalDuration * 0.15);
        const initiationEnd = Math.floor(totalDuration * 0.30);
        const journeyEnd = Math.floor(totalDuration * 0.70);
        const resolutionEnd = Math.floor(totalDuration * 0.85);

        structureBlock = `
NARRATIVE STRUCTURE (Muse 6 Plot Points — total ${totalDuration}s):

1. HOOK (0-${hookEnd}s, ${hookEnd}s) — 1 scene
   ${elements.plotPoints.hook}
   Contains a SUBSERVIENT CONFLICT — a small tension hinting at the bigger story.

2. CONFLICT (${hookEnd}-${conflictEnd}s, ${conflictEnd - hookEnd}s) — 1-2 scenes
   ${elements.plotPoints.conflict}
   The main problem made visible and filmable. What's broken? What's at stake?

3. INITIATION (${conflictEnd}-${initiationEnd}s, ${initiationEnd - conflictEnd}s) — 2-3 scenes
   ${elements.plotPoints.initiation}
   The turning point. The protagonist crosses a threshold — no going back.

4. JOURNEY (${initiationEnd}-${journeyEnd}s, ${journeyEnd - initiationEnd}s) — ${Math.max(4, Math.ceil((journeyEnd - initiationEnd) / 6))} scenes
   ${elements.plotPoints.journey}
   Include WINS (small victories), WIPEOUTS (setbacks), and WILD moments (unexpected turns).

5. RESOLUTION (${journeyEnd}-${resolutionEnd}s, ${resolutionEnd - journeyEnd}s) — 2-3 scenes
   ${elements.plotPoints.resolution}
   Transformation made visible. Show don't tell.

6. JAB (${resolutionEnd}-${totalDuration}s, ${totalDuration - resolutionEnd}s) — 1-2 scenes
   ${elements.plotPoints.jab}
   Universal truth about growth. NOT a sales pitch. The audience feels this in their chest.`;
      } else if (scriptFormat === "cinematic") {
        // Legacy Hype Jet 8.2
        const stimEnd = 2;
        const captEnd = 6;
        const antEnd = Math.floor(totalDuration * 0.7);
        const valEnd = Math.floor(totalDuration * 0.83);
        const antDuration = antEnd - captEnd;
        const valDuration = valEnd - antEnd;
        const affDuration = totalDuration - valEnd;
        const antScenes = Math.max(4, Math.ceil(antDuration / 6));

        structureBlock = `
NARRATIVE STRUCTURE (Hype Jet 8.2 — total ${totalDuration}s):

1. STIMULATION (0-${stimEnd}s, ${stimEnd}s) — 1 scene
   Pattern interrupt. An EVENT, not exposition. Stop the scroll instantly.

2. CAPTIVATION (${stimEnd}-${captEnd}s, ${captEnd - stimEnd}s) — 1 scene
   Curiosity + stakes. The viewer must NEED to know what happens next.

3. ANTICIPATION (${captEnd}-${antEnd}s, ${antDuration}s) — ${antScenes} scenes
   Escalation with micro-turns every 5-7 seconds. Misdirection, setbacks, reveals.
   Each scene is a new BEAT — revelation, twist, setback, or emotional shift.

4. VALIDATION (${antEnd}-${valEnd}s, ${valDuration}s) — ${Math.max(2, Math.ceil(valDuration / 5))} scenes
   The payoff. Foreshadowed elements pay off here. Transformation visible.

5. AFFECTION + REVELATION (${valEnd}-${totalDuration}s, ${affDuration}s) — ${Math.max(2, Math.ceil(affDuration / 5))} scenes
   Emotional imprint. Leave the viewer changed. CTA only at the very end.`;
      } else {
        // VSL V4 framework
        const sectionCount = 10;
        const perSection = Math.floor(totalDuration / sectionCount);
        structureBlock = `
NARRATIVE STRUCTURE (V4 Framework — total ${totalDuration}s):

1. VISCERAL HOOK (${perSection}s) — 1-2 scenes. Pattern interrupt, emotional engagement.
2. PROBLEM AGITATION (${perSection * 2}s) — 2-3 scenes. Show the pain vividly.
3. SOLUTION INTRO (${perSection}s) — 1-2 scenes. Hope and possibility.
4. MECHANISM (${perSection}s) — 1-2 scenes. Why this works differently.
5. BENEFITS (${perSection * 2}s) — 2-3 scenes. Stack benefits with proof.
6. SOCIAL PROOF (${perSection}s) — 1-2 scenes. Testimonials, credibility.
7. OFFER (${perSection}s) — 1-2 scenes. Value stacking.
8. GUARANTEE (${perSection / 2}s) — 1 scene. Risk reversal.
9. VISUALIZATION (${perSection}s) — 1-2 scenes. Paint the future.
10. URGENCY CLOSE (${perSection / 2}s) — 1 scene. Final CTA.`;
      }

      // Build style guidance
      const styleGuidance: Record<string, string> = {
        "talking-head": "Direct to camera, intimate close-ups, authentic feel, natural lighting",
        "cinematic": "Film-style, dramatic lighting, sweeping camera moves, 35mm film look",
        "motion-graphics": "Animated text, infographics, dynamic transitions, clean modern aesthetic",
        "ugc": "User-generated content, phone footage, raw authentic feel, testimonial style",
        "realistic-film": "Realistic 35mm film photography, natural colors, cinematic depth of field",
        "oil-painting": "Oil painting artistic style, rich textures, dramatic brushstrokes",
        "stop-motion": "Stop frame animation, tactile materials, handcrafted feel, Laika Studios quality",
        "comic-book": "90s comic book art style, bold lines, dynamic action poses, vibrant colors",
        "storybook": "Storybook illustration style, warm and inviting, narrative visual storytelling",
      };

      const aspectRatioGuidance: Record<string, string> = {
        "landscape": "16:9 horizontal composition — wide shots, emphasize horizontal space",
        "portrait": "9:16 vertical composition — close-ups, emphasize vertical space",
        "square": "1:1 square composition — centered subjects, balanced framing",
      };

      const isStoryElements = !isStoryfinding && elements.protagonist && elements.desire && elements.obstacle;

      let storyDNA = "";
      if (isStoryfinding) {
        const kw = elements.keywords;
        const ch = elements.character;
        const pp = elements.plotPoints;
        const places = elements.places || [];
        storyDNA = `
MUSE STORYFINDING DNA:

STORY KEYWORDS (these filter ALL creative decisions):
- INSPIRATION: "${kw.inspiration.word}" — ${kw.inspiration.definition}
- DIFFERENT: "${kw.different.word}" — ${kw.different.definition}
- AUDIENCE: "${kw.audience.word}" — ${kw.audience.definition}
- FEELING: "${kw.feeling.word}" — ${kw.feeling.definition} → USE THIS for lighting/color grade
- ACTION: "${kw.action.word}" — ${kw.action.definition} → USE THIS for final frame composition

CHARACTER (The Heart):
- Name: ${ch.name}
- Bio: ${ch.bio}
${ch.physicalDescription ? `- VISUAL APPEARANCE (MANDATORY in every image prompt): ${ch.physicalDescription}` : ""}
- Desire (${ch.desire.rating}/5): ${ch.desire.description}
- Motivation (${ch.motivation.rating}/5): ${ch.motivation.description}
- Uniqueness (${ch.uniqueness.rating}/5): ${ch.uniqueness.description}
- Embodies keywords: ${ch.keywordsRepresented.join(", ")}

${ch.physicalDescription ? `CRITICAL CHARACTER APPEARANCE RULE: The character "${ch.name}" MUST be described as "${ch.physicalDescription}" in EVERY image prompt where they appear. Do NOT deviate from this physical description. This is NON-NEGOTIABLE.` : ""}

STORY TYPE: ${elements.storyType}

6 ESSENTIAL PLOT POINTS:
- HOOK: ${pp.hook}
- CONFLICT: ${pp.conflict}
- INITIATION: ${pp.initiation}
- JOURNEY: ${pp.journey}
- RESOLUTION: ${pp.resolution}
- JAB: ${pp.jab}

PLACES (use these EXACT locations):
${places.map((p: any) => `- ${p.plotPoint}: ${p.location} — ${p.description}`).join("\n")}
${elements.offer ? `\nOFFER: ${elements.offer}` : ""}
${elements.callToAction ? `CALL TO ACTION: ${elements.callToAction}` : ""}`;
      } else if (isStoryElements) {
        storyDNA = `
STORY DNA:
- Protagonist: ${elements.protagonist}
- Desire: ${elements.desire}
- Obstacle: ${elements.obstacle}
- Transformation: ${elements.transformation}
- Setting: ${elements.setting}
- Emotional Core: ${elements.emotionalCore}
- Genre: ${elements.genre}
- Key Props (use ONLY these): ${(elements.keyProps || []).join(", ")}
- Key Locations (use ONLY these): ${(elements.keyLocations || []).join(", ")}
${elements.offer ? `- Offer: ${elements.offer}` : ""}
${elements.callToAction ? `- Call to Action: ${elements.callToAction}` : ""}`;
      } else {
        // Legacy cinematic or VSL elements — extract what we can
        storyDNA = `
STORY CONTEXT (derive a character-driven narrative from these elements):
${JSON.stringify(elements, null, 2)}

IMPORTANT: Even though these are marketing elements, you must create a CHARACTER-DRIVEN STORY.
Invent a specific protagonist with a name, flaw, and desire. Show their journey.
Derive props and locations from the business description — do NOT use generic placeholders.`;
      }

      // Character profiles
      let characterBlock = "";
      if (characterProfiles.length > 0) {
        characterBlock = `
CHARACTER PROFILES (maintain visual consistency):
${characterProfiles.map((c: any) => `- ${c.name} (${c.role || 'character'}): ${c.description}${c.age ? `, ${c.age}` : ""}`).join("\n")}

CRITICAL — CHARACTER CONSISTENCY RULE:
Every person who appears on screen MUST use a character profile defined above.
- Do NOT invent new unnamed people. If a scene needs a client, instructor, friend, or
  background character, use one of the profiles above.
- If a needed character role is NOT covered by the profiles, use the CLOSEST match
  and include their name in the imagePrompt so they can be identified.
- The protagonist's physical description MUST appear in every imagePrompt where they are shown.
- Supporting/background characters' descriptions MUST also appear in imagePrompts when they are visible.
This ensures every face on screen has a trackable identity for production.`;
      }

      const locationContext = location
        ? `\nLOCATION: Set at ${location}. Ground all visuals in this real place.`
        : "";

      const prompt = `You are a cinematic director creating a character-driven short film for "${productName}".

Your job is to create a COMPLETE STORY told through scenes — not marketing copy with visuals bolted on.
Every scene must advance the protagonist's journey. The viewer should FEEL something.

${storyDNA}
${characterBlock}
${locationContext}
${brandDirective ? `\n${brandDirective}\n` : ""}
${structureBlock}

VISUAL STYLE: ${styleGuidance[visualStyle] || styleGuidance.cinematic}
ASPECT RATIO: ${aspectRatioGuidance[aspectRatio] || aspectRatioGuidance.landscape}
TOTAL DURATION: ${totalDuration} seconds

RULES FOR EVERY SCENE:

1. **DIALOG** — Punchy, emotional, direct. Each line advances the story.
   Dialog flows naturally from the previous scene's last line.
   Speakable within the scene duration (~2-3 words per second).

2. **IMAGE PROMPT** — Describes a SINGLE FROZEN MOMENT. What the camera sees at that instant.
   Format: [STYLE], [LENS/FOCAL LENGTH], [SUBJECT in static pose with physical behavior], [SETTING], [KEY LIGHT]
   Example: "${visualStyle}, 50mm medium close-up, woman's trembling hands gripping bathroom counter edge, knuckles white, modern bathroom, harsh overhead fluorescent"

   NEVER include: motion verbs (stomping, sweeping, cracking), geographic addresses,
   narrative prose ("this represents..."), aspect ratio numbers, or generic placeholder props.

   ALWAYS include: lens/focal length, light direction, one clear subject in a STATIC pose,
   a specific prop from the Story DNA above, environment from Story DNA.

3. **VISUAL DESCRIPTION** — Shot-by-shot breakdown with timing.
   EVERY shot must include: physical behavior, specific prop, real environment, lighting.

4. **SHOTS ARRAY** — Break each scene into its individual camera shots.
   Each shot gets its own image prompt (a frozen moment). Shot durations sum to scene duration.

5. **MUSIC MOOD** — Per section, specify the emotional tone for future music generation.

CRITICAL PROP RULE: Use ONLY objects and locations derived from the story —
${isStoryfinding ? `Use the PLACES assigned to each plot point. Locations: ${(elements.places || []).map((p: any) => p.location).join(", ")}` : isStoryElements && elements.keyProps ? `specifically: ${elements.keyProps.join(", ")}` : "derived from the business description"}.
NEVER use generic placeholder props. If you need a prop not in the list,
derive it logically from the protagonist's world.
${isStoryfinding ? `\nKEYWORD VISUAL FILTER:
- FEELING ("${elements.keywords.feeling.word}") → dictates lighting and color grade for every scene
- INSPIRATION ("${elements.keywords.inspiration.word}") → influences lens choice and composition
- DIFFERENT ("${elements.keywords.different.word}") → recurring visual motif throughout
- AUDIENCE ("${elements.keywords.audience.word}") → wardrobe and environment styling
- ACTION ("${elements.keywords.action.word}") → final frame composition` : ""}

Return ONLY this JSON:
{
  "sections": [
    {
      "name": "Section Name",
      "description": "Section's role in the narrative arc",
      "musicMood": "tense / hopeful / triumphant / melancholic / urgent",
      "scenes": [
        {
          "sceneNumber": 1,
          "shotType": "Close-up",
          "cameraMovement": "Slow push in",
          "dialog": "The exact words spoken...",
          "visualDescription": "SHOT 1 (1s): [specific frozen moment]. SHOT 2 (2s): [next moment].",
          "duration": 5,
          "imagePrompt": "${visualStyle}, [lens], [subject in static pose], [setting], [light]",
          "shots": [
            {
              "shotNumber": 1,
              "shotType": "ECU insert",
              "cameraMovement": "static",
              "visualDescription": "Specific frozen moment...",
              "duration": 1,
              "imagePrompt": "${visualStyle}, [lens], [subject], [setting], [light]"
            }
          ]
        }
      ]
    }
  ]
}`;

      console.log(`Unified story generation: ${totalDuration}s, ${scriptFormat}, ${visualStyle}`);

      const cinematicContext = buildCinematicContext(visualStyle);
      if (cinematicContext) {
        console.log(`Cinematic context injected for style: ${visualStyle}`);
      }

      // Use extended timeout for full story generation (can take 60-90s)
      const fullResponse = await streamAnthropicToSSE(res, {
        model: "claude-sonnet-4-5",
        max_tokens: 16384,
        system: cinematicContext,
        messages: [{ role: "user", content: prompt }],
      }, 180_000);

      // Parse the JSON response
      try {
        const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const sections: any[] = parsed.sections || [];

          // Assign global scene numbers and IDs, then apply Visual Translation Layer
          let globalSceneNumber = 1;
          const totalSections = sections.length;
          const storyboard = sections.map((section: any, sIdx: number) => {
            const sectionName = section.name || "Untitled";
            const storyPhase = inferStoryPhase(sectionName, sIdx, totalSections);

            const rawScenes = (section.scenes || []).map((scene: any) => ({
              id: randomUUID(),
              sectionName,
              sceneNumber: globalSceneNumber++,
              shotType: scene.shotType || "Medium shot",
              cameraMovement: scene.cameraMovement || "Static",
              dialog: scene.dialog || "",
              visualDescription: scene.visualDescription || "",
              duration: scene.duration || 5,
              imagePrompt: scene.imagePrompt || "",
              shots: scene.shots ? scene.shots.map((shot: any, idx: number) => ({
                id: randomUUID(),
                shotNumber: shot.shotNumber || idx + 1,
                shotType: shot.shotType || "Medium shot",
                cameraMovement: shot.cameraMovement || "static",
                visualDescription: shot.visualDescription || "",
                duration: shot.duration || 2,
                imagePrompt: shot.imagePrompt || "",
              })) : undefined,
            }));

            // Apply VTL: classify cues, rewrite YELLOW/RED prompts, append color grade + negatives
            const translatedScenes = translateStoryboardSection(rawScenes, storyPhase);

            return {
              name: sectionName,
              description: section.description || "",
              musicMood: section.musicMood || undefined,
              scenes: translatedScenes,
            };
          });

          console.log(`Story generated: ${storyboard.length} sections, ${globalSceneNumber - 1} scenes (VTL applied)`);
          res.write(`data: ${JSON.stringify({ storyboard })}\n\n`);
        } else {
          console.error("No JSON found in story response");
          res.write(`data: ${JSON.stringify({ error: "Failed to generate story. Please try again." })}\n\n`);
        }
      } catch (parseError) {
        console.error("Failed to parse story JSON:", parseError);
        res.write(`data: ${JSON.stringify({ error: "Failed to parse story. Please try again." })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating story:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate story" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to generate story" })}\n\n`);
        res.end();
      }
    }
  });

  // Generate Storyboard from script (legacy - still available)
  app.post("/api/vsl/storyboard", async (req: Request, res: Response) => {
    try {
      const parsed = generateStoryboardRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { script, visualStyle, productName, scriptFormat, scriptLength, location, aspectRatio } = parsed.data;
      const brandContext = await resolveBrandContextForRequest(req.body);
      const brandDirective = buildBrandDirective(brandContext);

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      // Calculate target duration for storyboard
      let targetDurationSeconds: number;
      if (scriptFormat === "cinematic") {
        // Cinematic uses seconds directly
        targetDurationSeconds = scriptLength ? parseInt(scriptLength) : 60;
      } else {
        // VSL uses minutes - convert to seconds
        targetDurationSeconds = scriptLength ? parseInt(scriptLength) * 60 : 300;
      }

      const styleGuidance: Record<string, string> = {
        "talking-head": "Direct to camera shots, intimate close-ups, authentic feel, natural lighting",
        "cinematic": "Film-style shots, dramatic lighting, sweeping camera moves, high production value, 35mm film look",
        "motion-graphics": "Animated text, infographics, dynamic transitions, clean modern aesthetic",
        "ugc": "User-generated content style, phone footage, raw authentic feel, testimonial style",
        "realistic-film": "Realistic 35mm film photography, natural colors, cinematic depth of field",
        "oil-painting": "Oil painting artistic style, rich textures, dramatic brushstrokes",
        "stop-motion": "Stop frame animation style, tactile materials, handcrafted feel",
        "comic-book": "90s comic book art style, bold lines, dynamic action poses, vibrant colors",
        "storybook": "Storybook illustration style, warm and inviting, narrative visual storytelling",
      };

      const aspectRatioGuidance: Record<string, string> = {
        "landscape": "16:9 horizontal/landscape composition",
        "portrait": "9:16 vertical/portrait composition",
        "square": "1:1 square composition",
      };

      const locationContext = location 
        ? `\nLOCATION: This project is set at ${location}. Ground all visuals in this actual location with authentic details.`
        : "";

      let sectionNames: string[];
      let prompt: string;
      
      if (scriptFormat === "cinematic") {
        sectionNames = ["Stimulation", "Captivation", "Anticipation", "Validation", "Affection + Revelation"];
        
        // Calculate precise timing for Hype Jet 8.2 framework
        // Stimulation: 0-2s (2s), Captivation: 2-6s (4s), Anticipation: 6-70% (variable), 
        // Validation: 70-83% (variable), Affection + Revelation: 83-100% (variable)
        const stimulationDuration = 2;
        const captivationDuration = 4;
        const anticipationEnd = Math.floor(targetDurationSeconds * 0.7);
        const anticipationDuration = anticipationEnd - 6;
        const validationEnd = Math.floor(targetDurationSeconds * 0.83);
        const validationDuration = validationEnd - anticipationEnd;
        const affectionDuration = targetDurationSeconds - validationEnd;
        
        // Calculate scene counts (5-7 seconds per scene is ideal for engagement)
        const stimulationScenes = 1; // One powerful pattern interrupt
        const captivationScenes = 1; // One curiosity-building moment
        const anticipationScenes = Math.max(4, Math.ceil(anticipationDuration / 6)); // Micro-turns every 5-7 seconds
        const validationScenes = Math.max(2, Math.ceil(validationDuration / 5));
        const affectionScenes = Math.max(2, Math.ceil(affectionDuration / 5));
        
        prompt = `You are a professional cinematic storyboard artist specializing in HIGH-RETENTION video content using the Hype Jet 8.2 framework. Create an engaging storyboard for a ${visualStyle} style video for "${productName}".

VISUAL STYLE: ${visualStyle}
STYLE GUIDANCE: ${styleGuidance[visualStyle] || styleGuidance.cinematic}
ASPECT RATIO: ${aspectRatioGuidance[aspectRatio] || aspectRatioGuidance.landscape}${locationContext}
${brandDirective ? `\n${brandDirective}` : ""}

**CRITICAL: HYPE JET 8.2 TIMING STRUCTURE** (Total: ${targetDurationSeconds} seconds)

The Hype Jet 8.2 framework creates maximum viewer retention through rapid-fire emotional beats:

1. **STIMULATION (0-2s)** - ${stimulationDuration}s total, ${stimulationScenes} scene
   - Pattern interrupt that STOPS the scroll
   - Unexpected visual or statement that creates instant curiosity
   - Duration: ${stimulationDuration} seconds

2. **CAPTIVATION (2-6s)** - ${captivationDuration}s total, ${captivationScenes} scene
   - Establish curiosity + stakes immediately
   - Make viewer NEED to know what happens next
   - Duration: ${captivationDuration} seconds

3. **ANTICIPATION (6-${anticipationEnd}s)** - ${anticipationDuration}s total, ${anticipationScenes} scenes
   **CRITICAL: MICRO-TURNS EVERY 5-7 SECONDS**
   - Each scene must have a BEAT: a revelation, twist, or emotional shift
   - Build tension through escalation, misdirection, setbacks, unexpected choices
   - Dialog should be punchy, direct, and emotionally resonant
   - Each scene: 5-7 seconds maximum
   - Scene count: ${anticipationScenes} scenes (one micro-turn per scene)

4. **VALIDATION (${anticipationEnd}-${validationEnd}s)** - ${validationDuration}s total, ${validationScenes} scenes
   - The payoff/reveal that rewards viewer attention
   - Show the transformation or solution in action
   - Duration per scene: ~${Math.round(validationDuration / validationScenes)} seconds

5. **AFFECTION + REVELATION (${validationEnd}-${targetDurationSeconds}s)** - ${affectionDuration}s total, ${affectionScenes} scenes
   - Emotional imprint that creates lasting connection
   - Clear call-to-action with emotional resonance
   - Duration per scene: ~${Math.round(affectionDuration / affectionScenes)} seconds

**DIALOG REQUIREMENTS - BEAT-BY-BEAT ENGAGEMENT**:
- Every scene MUST have impactful dialog that advances the story
- Use direct, conversational language that connects emotionally
- Each line should create tension, reveal something new, or evoke emotion
- Dialog should be speakable within the scene duration (aim for 10-15 words per 5s scene)
- Use pattern interrupts: rhetorical questions, surprising statements, relatable moments
- Build a narrative arc: setup → tension → resolution → action

**SCRIPT CONTENT TO ADAPT**:
${JSON.stringify(script, null, 2)}

Create scenes that break down the script into rapid, engaging beats. Each scene should include:
- Shot type (Close-up, Medium shot, Wide shot, Extreme close-up, etc.)
- Camera movement (Static, Slow push, Rack focus, Tracking, etc.)
- Dialog (EXACT words to be spoken - punchy, emotional, direct)
- Visual description (specific, cinematic details)
- Duration (5-7 seconds for Anticipation, as specified for other sections)
- Image prompt (detailed ${visualStyle} style prompt)

**CRITICAL - ONE SHOT PER SCENE**:
- Each scene MUST represent exactly ONE distinct camera shot
- NEVER combine multiple shots in a single scene (e.g., "wide shot transitioning to close-up")
- If you need a transition from wide to close-up, create TWO separate scenes
- NEVER use language like "cuts to", "then shows", "followed by" within a single image prompt
- Each imagePrompt should describe ONE specific moment/frame that can be captured in a single AI-generated image
- If a narrative beat requires showing multiple angles or subjects, split them into separate scenes

**TRUE BEAT TEST** (Every scene must pass):
A scene is a TRUE BEAT if it:
- Changes what's possible (closes a door, makes something irreversible)
- Forces a choice or decision visible on screen
- Puts identity or belief under threat
- Cannot be removed without changing the story's meaning

REJECT "imposter beats" that:
- Mark progress without transformation
- Add activity without consequence
- Raise stakes numerically but not personally
- Let the character walk away clean

**VISCERAL STANDARD** (Every moment must be filmable):
- Show emotion through PHYSICAL BEHAVIOR (hands shaking, jaw clenched, shoulders hunched)
- Include SPECIFIC PROPS that carry meaning (phone, ring, photo, letter, key)
- Ground in REAL ENVIRONMENT (bathroom mirror, kitchen counter, car dashboard)

PREFER: Hands shaking, objects exchanged, silence after bad news, choices made before witnesses
AVOID: Abstract explanations, internal monologue, generic reactions ("she felt sad")

**IMAGE PROMPT FORMAT** (Write prompts like a Director of Photography):

AI image generators create STATIC IMAGES. Every prompt must describe a SINGLE FROZEN MOMENT.

**MANDATORY STRUCTURE** (under 40 words):
\`\`\`
[STYLE], [LENS/FRAMING], [SUBJECT in STATIC POSE], [SETTING], [KEY LIGHT DIRECTION]
\`\`\`

**DP-STYLE EXAMPLES**:

GOOD: "Stop-motion clay puppet, 50mm lens medium shot, woman's bare foot hovering 2 inches above bathroom scale, white tile floor, soft top light from window"

GOOD: "Cinematic 35mm, close-up, cracked LCD screen on bathroom scale showing distorted numbers, spider-web glass fracture, harsh overhead fluorescent"

GOOD: "Stop-motion, macro lens, woman's hand gripping phone edge, knuckles white with tension, kitchen counter background, warm side light"

BAD (motion): "Woman's foot stomping down violently, LCD cracking dramatically, glass spiderwebbing across numbers" — IMPOSSIBLE TO CAPTURE IN ONE IMAGE

BAD (narrative prose): "The scale sits in an upscale Houston bathroom reflecting typical finishes found in Gray Falls Dr. medical complex" — LOCATION NAMES DON'T TRANSLATE TO VISUALS

**CRITICAL: SPLIT COMPLEX ACTIONS INTO SEPARATE SHOTS**

If a moment involves IMPACT or MOTION, split it:

INSTEAD OF: "Foot stomping on scale, glass cracking"
CREATE TWO SCENES:
  - Scene A (BEFORE): "Foot hovering above scale, tension before impact"
  - Scene B (AFTER): "Cracked scale on floor, foot visible at edge of frame"

**NEVER INCLUDE**:
- Motion verbs as primary action (stomping, sweeping, cracking, shattering)
- Geographic locations (Houston, Gray Falls Dr., medical complex)
- Narrative prose ("this represents her frustration")
- Aspect ratio numbers (9:16, 16:9)
- Multiple objects with equal focus
- Humidity, temperature, or invisible conditions

**ALWAYS INCLUDE**:
- Lens type or focal length (50mm, macro, wide angle)
- Light direction (top light, side light, backlit, soft window light)
- One clear subject in a STATIC pose (hovering, gripping, staring, lying)
- Simple setting (bathroom, kitchen, office)

Return the storyboard in this JSON format:
{
  "sections": [
    {
      "name": "Section Name",
      "description": "Section purpose in the narrative arc",
      "scenes": [
        {
          "id": "unique-id",
          "sectionName": "Section Name",
          "sceneNumber": 1,
          "shotType": "Close-up",
          "cameraMovement": "Static",
          "dialog": "Punchy, engaging dialog...",
          "visualDescription": "Cinematic visual description...",
          "duration": 5,
          "imagePrompt": "[STYLE], [LENS], [SUBJECT IN STATIC POSE], [SETTING], [LIGHTING]"
        }
      ]
    }
  ]
}

**TOTAL SCENES REQUIRED**: Stimulation(${stimulationScenes}) + Captivation(${captivationScenes}) + Anticipation(${anticipationScenes}) + Validation(${validationScenes}) + Affection(${affectionScenes}) = ${stimulationScenes + captivationScenes + anticipationScenes + validationScenes + affectionScenes} scenes

Make every scene VIVID, SPECIFIC, and EMOTIONALLY ENGAGING. Return ONLY the JSON object.`;
      } else {
        sectionNames = ["Hook", "Problem Agitation", "Solution Intro", "Mechanism", "Benefits", "Social Proof", "Offer", "Guarantee", "Visualization Close", "Urgency Close"];
        
        prompt = `You are a professional video storyboard artist and VSL director. Create a detailed storyboard for a ${visualStyle} style video for "${productName}".

VISUAL STYLE: ${visualStyle}
STYLE GUIDANCE: ${styleGuidance[visualStyle] || styleGuidance.cinematic}
ASPECT RATIO: ${aspectRatioGuidance[aspectRatio] || aspectRatioGuidance.landscape}${locationContext}
${brandDirective ? `\n${brandDirective}` : ""}

**CRITICAL TIMING REQUIREMENT**: The total video duration MUST be exactly ${targetDurationSeconds} seconds.
- All scene durations MUST add up to exactly ${targetDurationSeconds} seconds total
- Plan your scenes so the combined duration equals this target
- Typical scenes are 5-10 seconds each

SCRIPT SECTIONS:
${JSON.stringify(script, null, 2)}

Create a storyboard with 2-3 scenes per script section.

Each scene should include:
- Shot type (Close-up, Medium shot, Wide shot, Extreme close-up, Over-the-shoulder, etc.)
- Camera movement (Static, Pan, Zoom, Dolly, Tracking, Crane, Handheld, etc.)
- Dialog excerpt (the spoken words or VO for this scene - keep CONCISE so it can be spoken within the scene duration)
- Visual description (what we see on screen - be specific and cinematic)
- Duration in seconds (IMPORTANT: ensure all durations sum to ${targetDurationSeconds} seconds)
- Image generation prompt (detailed prompt for AI image generation in ${visualStyle} style)

**CRITICAL - ONE SHOT PER SCENE**:
- Each scene MUST represent exactly ONE distinct camera shot
- NEVER combine multiple shots in a single scene (e.g., "wide shot transitioning to close-up")
- If you need a transition from wide to close-up, create TWO separate scenes
- NEVER use language like "cuts to", "then shows", "followed by" within a single image prompt
- Each imagePrompt should describe ONE specific moment/frame that can be captured in a single AI-generated image
- If a narrative beat requires showing multiple angles or subjects, split them into separate scenes

**TRUE BEAT TEST** (Every scene must pass):
A scene is a TRUE BEAT if it:
- Changes what's possible (closes a door, makes something irreversible)
- Forces a choice or decision visible on screen
- Puts identity or belief under threat
- Cannot be removed without changing the story's meaning

REJECT "imposter beats" that:
- Mark progress without transformation
- Add activity without consequence
- Raise stakes numerically but not personally
- Let the character walk away clean

**VISCERAL STANDARD** (Every moment must be filmable):
- Show emotion through PHYSICAL BEHAVIOR (hands shaking, jaw clenched, shoulders hunched)
- Include SPECIFIC PROPS that carry meaning (phone, ring, photo, letter, key)
- Ground in REAL ENVIRONMENT (bathroom mirror, kitchen counter, car dashboard)

PREFER: Hands shaking, objects exchanged, silence after bad news, choices made before witnesses
AVOID: Abstract explanations, internal monologue, generic reactions ("she felt sad")

**IMAGE PROMPT FORMAT** (Write prompts like a Director of Photography):

AI image generators create STATIC IMAGES. Every prompt must describe a SINGLE FROZEN MOMENT.

**MANDATORY STRUCTURE** (under 40 words):
\`\`\`
[STYLE], [LENS/FRAMING], [SUBJECT in STATIC POSE], [SETTING], [KEY LIGHT DIRECTION]
\`\`\`

**DP-STYLE EXAMPLES**:

GOOD: "Stop-motion clay puppet, 50mm lens medium shot, woman's bare foot hovering 2 inches above bathroom scale, white tile floor, soft top light from window"

GOOD: "Cinematic 35mm, close-up, cracked LCD screen on bathroom scale showing distorted numbers, spider-web glass fracture, harsh overhead fluorescent"

BAD (motion): "Woman's foot stomping down violently, LCD cracking dramatically, glass spiderwebbing across numbers" — IMPOSSIBLE TO CAPTURE IN ONE IMAGE

BAD (narrative prose): "The scale sits in an upscale Houston bathroom reflecting typical finishes found in Gray Falls Dr. medical complex" — LOCATION NAMES DON'T TRANSLATE TO VISUALS

**CRITICAL: SPLIT COMPLEX ACTIONS INTO SEPARATE SHOTS**

If a moment involves IMPACT or MOTION, split it:

INSTEAD OF: "Foot stomping on scale, glass cracking"
CREATE TWO SCENES:
  - Scene A (BEFORE): "Foot hovering above scale, tension before impact"
  - Scene B (AFTER): "Cracked scale on floor, foot visible at edge of frame"

**NEVER INCLUDE**:
- Motion verbs as primary action (stomping, sweeping, cracking, shattering)
- Geographic locations (Houston, Gray Falls Dr., medical complex)
- Narrative prose ("this represents her frustration")
- Aspect ratio numbers (9:16, 16:9)
- Multiple objects with equal focus
- Humidity, temperature, or invisible conditions

**ALWAYS INCLUDE**:
- Lens type or focal length (50mm, macro, wide angle)
- Light direction (top light, side light, backlit, soft window light)
- One clear subject in a STATIC pose (hovering, gripping, staring, lying)
- Simple setting (bathroom, kitchen, office)

Return the storyboard in this JSON format:
{
  "sections": [
    {
      "name": "Section Name",
      "description": "Section description",
      "scenes": [
        {
          "id": "unique-id",
          "sectionName": "Section Name",
          "sceneNumber": 1,
          "shotType": "Close-up",
          "cameraMovement": "Slow zoom in",
          "dialog": "Exact dialog/VO for this scene...",
          "visualDescription": "Cinematic description of what we see...",
          "duration": 5,
          "imagePrompt": "Detailed ${visualStyle} style prompt for image generation..."
        }
      ]
    }
  ]
}

Make visuals VIVID and SPECIFIC. Image prompts should be detailed enough for AI image generation and include the ${visualStyle} style. Return ONLY the JSON object.`;
      }

      const storyboardCinematicContext = buildCinematicContext(visualStyle);

      const fullResponse = await streamAnthropicToSSE(res, {
        model: "claude-sonnet-4-5",
        max_tokens: 16384,
        system: storyboardCinematicContext,
        messages: [{ role: "user", content: prompt }],
      });

      // Parse the JSON response
      try {
        console.log("Storyboard full response length:", fullResponse.length);
        const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
        console.log("JSON match found:", !!jsonMatch);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          console.log("Parsed sections count:", parsed.sections?.length || 0);
          const totalSections = parsed.sections.length;
          const rawStoryboard: StoryboardSection[] = parsed.sections.map((section: any, sIdx: number) => {
            const sectionName = section.name || "Untitled";
            const storyPhase = inferStoryPhase(sectionName, sIdx, totalSections);

            const rawScenes = section.scenes.map((scene: any) => ({
              id: scene.id || randomUUID(),
              sectionName: scene.sectionName || sectionName,
              sceneNumber: scene.sceneNumber || 1,
              shotType: scene.shotType || "Medium shot",
              cameraMovement: scene.cameraMovement || "Static",
              dialog: scene.dialog || "",
              visualDescription: scene.visualDescription || "",
              duration: scene.duration || 5,
              imagePrompt: scene.imagePrompt || "",
            }));

            // Apply VTL: classify cues, rewrite YELLOW/RED prompts, append color grade + negatives
            return {
              name: sectionName,
              description: section.description || "",
              scenes: translateStoryboardSection(rawScenes, storyPhase) as any,
            };
          });

          // Post-process to split multi-shot scenes into individual scenes
          const storyboard = processMultiShotScenes(rawStoryboard);

          // Log scene counts before and after splitting
          const rawSceneCount = rawStoryboard.reduce((sum, s) => sum + s.scenes.length, 0);
          const processedSceneCount = storyboard.reduce((sum, s) => sum + s.scenes.length, 0);
          if (processedSceneCount > rawSceneCount) {
            console.log(`Multi-shot detection: Split ${rawSceneCount} scenes into ${processedSceneCount} scenes`);
          }

          console.log("Storyboard generated with", storyboard.length, "sections, sending to client");
          res.write(`data: ${JSON.stringify({ storyboard })}\n\n`);
        } else {
          console.error("No JSON found in storyboard response");
          res.write(`data: ${JSON.stringify({ error: "Failed to extract storyboard. Please try again." })}\n\n`);
        }
      } catch (parseError) {
        console.error("Failed to parse storyboard JSON:", parseError);
        res.write(`data: ${JSON.stringify({ error: "Failed to parse storyboard. Please try again." })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating storyboard:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate storyboard" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to generate storyboard" })}\n\n`);
        res.end();
      }
    }
  });

  // Generate image for a scene with prompt cleaning and version tracking
  app.post("/api/vsl/generate-image", async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        provider,
        apiKey,
        aspectRatio = "landscape",
        referenceImageUrls = [],
        characterProfiles = [],
        visualConsistency = null,
        visualStyle = "cinematic",
        sceneId, // For version tracking
        userDirection, // User's feedback on what to change
        characterPhysicalDescription, // From Storyfinding character brief
      } = req.body;
      const brandContext = await resolveBrandContextForRequest(req.body);

      const resolvedApiKey = resolveImageApiKey(provider, apiKey);

      if (!prompt || !provider || (!resolvedApiKey && !isServerManagedImageProvider(provider))) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Step 1: Clean the prompt (fix ambiguous terms, remove motion concepts)
      const { cleanedPrompt, warnings } = cleanPromptForImageGeneration(prompt);

      // Log any prompt fixes for debugging
      if (warnings.length > 0) {
        console.log("Prompt cleaning applied:", warnings);
      }

      // Step 2: Build enhanced prompt with visual consistency settings
      let enhancedPrompt = buildConsistentPrompt(
        cleanedPrompt,
        characterProfiles,
        visualConsistency,
        visualStyle,
        referenceImageUrls.length > 0,
        brandContext,
      );

      // Step 2b: Inject Storyfinding character physical description if available
      if (characterPhysicalDescription) {
        // Replace generic terms like "woman", "man", "person" with the physical description
        const physDesc = characterPhysicalDescription.trim();
        // Prepend the physical description to ensure the AI sees it first
        enhancedPrompt = `CHARACTER APPEARANCE: ${physDesc}. ${enhancedPrompt}`;
        console.log(`[Image Gen] Injected character physical description: "${physDesc.slice(0, 80)}..."`);
      }

      // Step 3: Generate negative prompt to prevent misinterpretations
      const negativePrompt = generateNegativePrompt(prompt);

      // DEBUG: Log the full prompt pipeline for visibility
      console.log('\n========== IMAGE GENERATION PROMPT PIPELINE ==========');
      console.log('1. ORIGINAL PROMPT (from storyboard):');
      console.log(`   Word count: ${prompt.split(/\s+/).length}`);
      console.log(`   "${prompt.slice(0, 200)}${prompt.length > 200 ? '...' : ''}"`);
      console.log('\n2. AFTER cleanPromptForImageGeneration:');
      console.log(`   Word count: ${cleanedPrompt.split(/\s+/).length}`);
      console.log(`   "${cleanedPrompt.slice(0, 200)}${cleanedPrompt.length > 200 ? '...' : ''}"`);
      if (warnings.length > 0) {
        console.log(`   Warnings: ${warnings.join(', ')}`);
      }
      console.log('\n3. FINAL PROMPT (sent to ${provider}):');
      console.log(`   Word count: ${enhancedPrompt.split(/\s+/).length}`);
      console.log(`   "${enhancedPrompt}"`);
      if (negativePrompt) {
        console.log(`\n4. NEGATIVE PROMPT: "${negativePrompt}"`);
      }
      console.log('======================================================\n');

      let imageUrl: string;

      switch (provider) {
        case "fal":
          imageUrl = await generateImageWithFal(enhancedPrompt, resolvedApiKey!, aspectRatio, referenceImageUrls, negativePrompt);
          break;
        case "openai":
          imageUrl = await generateImageWithOpenAI(enhancedPrompt, resolvedApiKey!, aspectRatio);
          break;
        case "stability":
          imageUrl = await generateImageWithStability(enhancedPrompt, resolvedApiKey!, aspectRatio);
          break;
        case "replicate":
          imageUrl = await generateImageWithReplicate(enhancedPrompt, resolvedApiKey!, aspectRatio);
          break;
        case "ideogram":
          imageUrl = await generateImageWithIdeogram(enhancedPrompt, resolvedApiKey!, aspectRatio, negativePrompt, referenceImageUrls);
          break;
        case "gemini":
          imageUrl = (await generateImageGemini(enhancedPrompt, {
            apiKey: resolvedApiKey,
            aspectRatio: getGeminiAspectRatio(aspectRatio),
            style: visualStyle,
            referenceImageUrl: referenceImageUrls[0],
          })).url;
          break;
        default:
          return res.status(400).json({ error: "Invalid provider" });
      }

      // Create version metadata for tracking
      const version = {
        id: randomUUID(),
        imageUrl,
        prompt: enhancedPrompt,
        originalPrompt: prompt,
        cleanedPrompt,
        userDirection: userDirection || null,
        aspectRatio,
        provider,
        generatedAt: new Date().toISOString(),
        promptWarnings: warnings,
        negativePrompt: negativePrompt || null,
      };

      res.json({
        imageUrl,
        version,
        promptWarnings: warnings.length > 0 ? warnings : undefined,
      });
    } catch (error) {
      console.error("Error generating image:", error);
      res.status(500).json({ error: "Failed to generate image" });
    }
  });

  // Helper function to fetch image and convert to base64
  async function fetchImageAsBase64(url: string): Promise<{ base64: string; mediaType: string } | null> {
    try {
      // Handle data: URLs directly — no need to fetch
      if (url.startsWith("data:")) {
        const match = url.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          let mediaType = match[1];
          // Normalize to accepted types
          if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(mediaType)) {
            mediaType = "image/png";
          }
          return { base64: match[2], mediaType };
        }
        return null;
      }

      const response = await fetch(url);
      if (!response.ok) return null;

      const contentType = response.headers.get('content-type') || 'image/png';
      const arrayBuffer = await response.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');

      let mediaType = 'image/png';
      if (contentType.includes('jpeg') || contentType.includes('jpg')) {
        mediaType = 'image/jpeg';
      } else if (contentType.includes('gif')) {
        mediaType = 'image/gif';
      } else if (contentType.includes('webp')) {
        mediaType = 'image/webp';
      }

      return { base64, mediaType };
    } catch (error) {
      console.error('Failed to fetch image:', error);
      return null;
    }
  }

  // AI Prompt Refinement endpoint
  app.post("/api/vsl/refine-prompt", async (req: Request, res: Response) => {
    try {
      const parsed = refinePromptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { currentPrompt, feedback, characterProfiles, imageUrl, aspectRatio, siblingShots, revisionHistory, applyToSiblings, originalDescription, shotType, cameraMovement, characterPhysicalDescription } = parsed.data;

      // Build character identity string that MUST appear in the output prompt
      let characterContext = "";
      let characterIdentityClause = "";

      // Storyfinding physical description takes priority
      if (characterPhysicalDescription) {
        characterIdentityClause = characterPhysicalDescription;
        characterContext = `\n\nCHARACTER PHYSICAL APPEARANCE (MANDATORY — must match in every prompt):\n${characterPhysicalDescription}`;
      }
      if (characterProfiles && characterProfiles.length > 0) {
        const activeChars = characterProfiles.filter(c => (c as any).isActive !== false);
        if (activeChars.length > 0) {
          characterContext = `\n\nCHARACTER PROFILES (these descriptions MUST appear in your output prompt):\n${activeChars.map(c =>
            `- ${c.name}${c.role ? ` (${c.role})` : ''}: ${c.description}${c.age ? `, age ${c.age}` : ''}`
          ).join('\n')}`;
          // Build a short identity clause from the first/main character
          const main = activeChars[0];
          const descParts = main.description.split(',').slice(0, 3).join(',').trim();
          characterIdentityClause = `${main.name ? main.name + "'s " : ''}${descParts}`;
        }
      }

      const aspectRatioGuidance: Record<string, string> = {
        "landscape": "16:9 horizontal/landscape composition - use wide shots, emphasize horizontal space, position subjects left-to-right",
        "portrait": "9:16 vertical/portrait composition - use close-ups and vertical framing, emphasize vertical space, position subjects top-to-bottom, tall narrow frame ideal for mobile viewing",
        "square": "1:1 square composition - use centered subjects, balanced framing, symmetrical layouts",
      };
      
      const currentAspectRatio = aspectRatio || "landscape";
      const aspectContext = `\n\nCRITICAL ASPECT RATIO REQUIREMENT: ${aspectRatioGuidance[currentAspectRatio]}
The prompt MUST be written specifically for ${currentAspectRatio} (${currentAspectRatio === 'portrait' ? '9:16 vertical' : currentAspectRatio === 'square' ? '1:1 square' : '16:9 horizontal'}) framing. Do NOT use horizontal/wide shot terminology for portrait format. For portrait, use vertical close-ups, top-to-bottom compositions, and subjects that work in a tall narrow frame.`;

      // Fetch image as base64 if URL provided
      let imageData: { base64: string; mediaType: string } | null = null;
      if (imageUrl) {
        imageData = await fetchImageAsBase64(imageUrl);
      }

      // Fetch sibling shot images for multi-image context
      const siblingImageData: Array<{ shotNumber: number; base64: string; mediaType: string; isCurrent: boolean }> = [];
      if (siblingShots && siblingShots.length > 0) {
        for (const sibling of siblingShots) {
          if (sibling.imageUrl) {
            const data = await fetchImageAsBase64(sibling.imageUrl);
            if (data) {
              siblingImageData.push({
                shotNumber: sibling.shotNumber,
                base64: data.base64,
                mediaType: data.mediaType,
                isCurrent: sibling.isCurrent,
              });
            }
          }
        }
      }

      // Fetch revision history images
      const revisionImageData: Array<{ base64: string; mediaType: string; prompt: string }> = [];
      if (revisionHistory && revisionHistory.length > 0) {
        // Only fetch last 3 revisions to avoid overwhelming context
        const recentRevisions = revisionHistory.slice(-3);
        for (const rev of recentRevisions) {
          if (rev.imageUrl) {
            const data = await fetchImageAsBase64(rev.imageUrl);
            if (data) {
              revisionImageData.push({ base64: data.base64, mediaType: data.mediaType, prompt: rev.prompt });
            }
          }
        }
      }

      const hasImage = !!imageData;
      const hasSiblings = siblingShots && siblingShots.length > 1;
      const hasRevisions = revisionImageData.length > 0;

      // Build sequence context section
      let sequenceContext = "";
      if (hasSiblings) {
        sequenceContext = `\n\nSEQUENCE CONTEXT — This shot is part of a multi-shot scene. All shots in this scene must be visually consistent (same lighting, same character appearance, same environment, NO contradictory elements like gloves appearing in one shot but not another).

The full sequence:
${siblingShots!.map(s => `  Shot ${s.shotNumber}${s.isCurrent ? ' [THIS IS THE SHOT BEING REFINED]' : ''}: "${s.prompt.slice(0, 150)}..."`).join('\n')}

CRITICAL: Any correction the user makes to THIS shot (e.g., "remove gloves", "change lighting") implies the same correction should be reflected in the prompt. The refined prompt must be consistent with what the other shots show.`;
      }

      // Build revision history context
      let revisionContext = "";
      if (hasRevisions) {
        revisionContext = `\n\nREVISION HISTORY — The user has already tried these prompts for this shot. Study what changed between iterations to understand the direction:
${revisionImageData.map((r, i) => `  Attempt ${i + 1}: "${r.prompt.slice(0, 150)}..."`).join('\n')}
The images from these attempts are included below. Compare them to understand what worked and what didn't, then apply the user's new feedback.`;
      }

      // Build original intent anchor
      let intentAnchor = "";
      if (originalDescription) {
        intentAnchor = `\n\nORIGINAL STORYBOARD INTENT (this is what the shot is SUPPOSED to show):
"${originalDescription}"
${shotType ? `Shot type: ${shotType}` : ''}
${cameraMovement ? `Camera: ${cameraMovement}` : ''}
This is your ANCHOR. The refined prompt must serve this intent. Do NOT introduce elements, props, or subjects that aren't in this description or the user's feedback.`;
      }

      // Truncate bloated prompts — only show first 300 chars as reference
      const promptReference = currentPrompt.length > 300
        ? currentPrompt.slice(0, 300) + "... [truncated — prompt was too long]"
        : currentPrompt;

      const textPrompt = `You are an expert image prompt engineer. Write a CLEAN, CONCISE image generation prompt.

YOUR OUTPUT MUST:
- Be 40-80 words (3-4 short sentences max)
- No repetition or redundancy
- No negative instructions ("no gloves", "no bars") — only describe what IS visible
- ALWAYS include character identity when a character's body part is shown
${characterIdentityClause ? `- The character in this scene is: ${characterIdentityClause}. Even for close-ups of hands/body parts, include their identifying features (skin tone, ethnicity, gender, accessories like rings).` : ''}

USER'S DIRECTION (PRIMARY input):
"${feedback}"
${intentAnchor}

PREVIOUS PROMPT (reference only — do NOT copy or extend):
"${promptReference}"
${characterContext}${aspectContext}

${hasImage ? 'Look at the provided image. The user wants something DIFFERENT from this.' : ''}
${hasRevisions ? 'Previous attempts failed. Study the revision images to avoid repeating mistakes.' : ''}
${sequenceContext}${revisionContext}

STRUCTURE YOUR PROMPT AS:
1. SUBJECT with character identity: Who/what is shown, including character-specific features (skin tone, ethnicity, age, distinguishing marks)
2. ACTION: What is happening
3. SETTING: Where, what's in the background
4. TECHNICAL: Lighting, lens, aspect ratio, film style

${characterIdentityClause ? `CRITICAL: Even for extreme close-ups (hands, eyes, etc.), you MUST describe the character's specific physical traits from the profile above. "${characterIdentityClause}" — these details must appear in the prompt so the generated image matches the hero character.` : ''}
${applyToSiblings ? `\nReturn JSON: {"shots": [{"shotNumber": 1, "refinedPrompt": "..."}, ...]}` : '\nReturn ONLY the prompt text. No explanations, no quotes.'}`;

      type ImageMediaType = "image/png" | "image/jpeg" | "image/gif" | "image/webp";
      type MessageContent =
        | { type: "text"; text: string }
        | { type: "image"; source: { type: "base64"; media_type: ImageMediaType; data: string } };

      const messageContent: MessageContent[] = [];

      // Add current shot's image first
      if (imageData) {
        messageContent.push({
          type: "text",
          text: "CURRENT SHOT IMAGE (the one being refined):",
        });
        messageContent.push({
          type: "image",
          source: {
            type: "base64",
            media_type: imageData.mediaType as ImageMediaType,
            data: imageData.base64,
          },
        });
      }

      // Add sibling shot images for sequence context
      for (const sibling of siblingImageData) {
        if (!sibling.isCurrent) {
          messageContent.push({
            type: "text",
            text: `SIBLING SHOT ${sibling.shotNumber} IMAGE (for consistency reference):`,
          });
          messageContent.push({
            type: "image",
            source: {
              type: "base64",
              media_type: sibling.mediaType as ImageMediaType,
              data: sibling.base64,
            },
          });
        }
      }

      // Add revision history images
      for (let i = 0; i < revisionImageData.length; i++) {
        const rev = revisionImageData[i];
        messageContent.push({
          type: "text",
          text: `PREVIOUS ATTEMPT ${i + 1} (prompt: "${rev.prompt.slice(0, 100)}..."):`,
        });
        messageContent.push({
          type: "image",
          source: {
            type: "base64",
            media_type: rev.mediaType as ImageMediaType,
            data: rev.base64,
          },
        });
      }

      messageContent.push({
        type: "text",
        text: textPrompt,
      });

      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-5",
        max_tokens: applyToSiblings ? 4096 : 1024,
        messages: [{ role: "user", content: messageContent }],
      });

      let responseText = response.content[0].type === "text"
        ? response.content[0].text.trim()
        : currentPrompt;

      // Strip any quotes wrapping the response
      if ((responseText.startsWith('"') && responseText.endsWith('"')) ||
          (responseText.startsWith("'") && responseText.endsWith("'"))) {
        responseText = responseText.slice(1, -1);
      }

      // Validation: if prompt is still too long (>200 words), ask Claude to compress it
      const wordCount = responseText.split(/\s+/).length;
      if (wordCount > 120 && !applyToSiblings) {
        console.log(`[Refine] Prompt too long (${wordCount} words), compressing...`);
        const compressResponse = await anthropic.messages.create({
          model: "claude-sonnet-4-5",
          max_tokens: 512,
          messages: [{
            role: "user",
            content: `Compress this image generation prompt to under 60 words. Keep the core subject, action, setting, and technical look. Remove ALL redundancy and negative instructions. Return ONLY the compressed prompt:\n\n"${responseText}"`,
          }],
        });
        const compressed = compressResponse.content[0].type === "text"
          ? compressResponse.content[0].text.trim()
          : responseText;
        // Strip quotes
        responseText = (compressed.startsWith('"') && compressed.endsWith('"'))
          ? compressed.slice(1, -1)
          : compressed;
        console.log(`[Refine] Compressed to ${responseText.split(/\s+/).length} words`);
      }

      console.log(`[Refine] Final prompt (${responseText.split(/\s+/).length} words): "${responseText.slice(0, 150)}..."`);

      // If applyToSiblings, parse JSON response with all shot prompts
      if (applyToSiblings) {
        try {
          const jsonMatch = responseText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            res.json({ refinedPrompt: responseText, siblingPrompts: parsed.shots });
          } else {
            res.json({ refinedPrompt: responseText });
          }
        } catch {
          res.json({ refinedPrompt: responseText });
        }
      } else {
        res.json({ refinedPrompt: responseText });
      }
    } catch (error: any) {
      console.error("Error refining prompt:", error?.message || error, error?.status);
      const detail = error?.message ? `: ${error.message.slice(0, 200)}` : '';
      res.status(500).json({ error: `Failed to refine prompt${detail}` });
    }
  });

  // Project management routes

  // Get all projects
  app.get("/api/projects", async (req: Request, res: Response) => {
    try {
      const projects = await storage.getProjects(req.userId);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ error: "Failed to fetch projects" });
    }
  });

  // Get single project
  app.get("/api/projects/:id", async (req: Request, res: Response) => {
    try {
      const project = await storage.getProject(req.params.id as string, req.userId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ error: "Failed to fetch project" });
    }
  });

  // Create new project
  app.post("/api/projects", async (req: Request, res: Response) => {
    try {
      const hydratedBody = await attachBrandContextToProjectData(req.body, { forceClientField: true });
      const parsed = insertProjectSchema.safeParse(hydratedBody);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const project = await storage.createProject(parsed.data, req.userId);
      res.status(201).json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ error: "Failed to create project" });
    }
  });

  // Update project
  app.patch("/api/projects/:id", async (req: Request, res: Response) => {
    try {
      const hydratedBody = await attachBrandContextToProjectData(req.body);
      const project = await storage.updateProject(req.params.id as string, hydratedBody, req.userId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error updating project:", error instanceof Error ? error.message : error);
      console.error("Error stack:", error instanceof Error ? error.stack : "no stack");
      res.status(500).json({ error: "Failed to update project", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Delete project
  app.delete("/api/projects/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteProject(req.params.id as string, req.userId);
      if (!deleted) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ error: "Failed to delete project" });
    }
  });

  // Reference Images API
  app.get("/api/projects/:projectId/reference-images", async (req: Request, res: Response) => {
    try {
      const images = await storage.getReferenceImages(req.params.projectId as string, req.userId);
      res.json(images);
    } catch (error) {
      console.error("Error fetching reference images:", error);
      res.status(500).json({ error: "Failed to fetch reference images" });
    }
  });

  app.post("/api/projects/:projectId/reference-images", async (req: Request, res: Response) => {
    try {
      const { objectPath, filename, contentType, category, linkedSceneIds } = req.body;
      if (!objectPath || !filename) {
        return res.status(400).json({ error: "Missing required fields: objectPath and filename" });
      }
      const image = await storage.createReferenceImage({
        projectId: req.params.projectId as string,
        objectPath,
        filename,
        contentType,
        category: category || "global",
        linkedSceneIds: linkedSceneIds || [],
      }, req.userId);
      res.status(201).json(image);
    } catch (error) {
      console.error("Error creating reference image:", error);
      res.status(500).json({ error: "Failed to create reference image" });
    }
  });

  // Update reference image (for linking/unlinking scenes)
  app.patch("/api/reference-images/:id", async (req: Request, res: Response) => {
    try {
      const { category, linkedSceneIds } = req.body;
      const image = await storage.updateReferenceImage(req.params.id as string, {
        category,
        linkedSceneIds,
      }, req.userId);
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error updating reference image:", error);
      res.status(500).json({ error: "Failed to update reference image" });
    }
  });

  // Link a reference image to a scene (legacy route)
  app.post("/api/reference-images/:id/link-scene/:sceneId", async (req: Request, res: Response) => {
    try {
      const image = await storage.linkReferenceToScene(req.params.id as string, req.params.sceneId as string, req.userId);
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error linking reference to scene:", error);
      res.status(500).json({ error: "Failed to link reference to scene" });
    }
  });

  // Unlink a reference image from a scene (legacy route)
  app.delete("/api/reference-images/:id/link-scene/:sceneId", async (req: Request, res: Response) => {
    try {
      const image = await storage.unlinkReferenceFromScene(req.params.id as string, req.params.sceneId as string, req.userId);
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error unlinking reference from scene:", error);
      res.status(500).json({ error: "Failed to unlink reference from scene" });
    }
  });

  // Link a reference image to a scene (project-scoped route)
  app.post("/api/projects/:projectId/reference-images/:id/link", async (req: Request, res: Response) => {
    try {
      const { sceneId } = req.body;
      if (!sceneId) {
        return res.status(400).json({ error: "sceneId is required" });
      }
      const image = await storage.linkReferenceToScene(req.params.id as string, sceneId, req.userId);
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error linking reference to scene:", error);
      res.status(500).json({ error: "Failed to link reference to scene" });
    }
  });

  // Unlink a reference image from a scene (project-scoped route)
  app.post("/api/projects/:projectId/reference-images/:id/unlink", async (req: Request, res: Response) => {
    try {
      const { sceneId } = req.body;
      if (!sceneId) {
        return res.status(400).json({ error: "sceneId is required" });
      }
      const image = await storage.unlinkReferenceFromScene(req.params.id as string, sceneId, req.userId);
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error unlinking reference from scene:", error);
      res.status(500).json({ error: "Failed to unlink reference from scene" });
    }
  });

  app.delete("/api/reference-images/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteReferenceImage(req.params.id as string, req.userId);
      if (!deleted) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting reference image:", error);
      res.status(500).json({ error: "Failed to delete reference image" });
    }
  });

  // Generate animatic video from scenes with images and audio
  // Helper function to run FFmpeg with timeout
  async function runFFmpegWithTimeout(
    args: string[],
    timeoutMs: number = 60000
  ): Promise<{ success: boolean; stderr: string }> {
    const { spawn } = await import("child_process");
    
    return new Promise((resolve) => {
      const ffmpeg = spawn("ffmpeg", args);
      let stderr = "";
      
      const timeout = setTimeout(() => {
        ffmpeg.kill("SIGKILL");
        resolve({ success: false, stderr: "FFmpeg operation timed out" });
      }, timeoutMs);
      
      ffmpeg.stderr.on("data", (data) => {
        stderr += data.toString();
      });
      
      ffmpeg.on("close", (code) => {
        clearTimeout(timeout);
        resolve({ success: code === 0, stderr });
      });
      
      ffmpeg.on("error", (err) => {
        clearTimeout(timeout);
        resolve({ success: false, stderr: err.message });
      });
    });
  }

  app.post("/api/vsl/generate-animatic", async (req: Request, res: Response) => {
    try {
      const { scenes, aspectRatio = "landscape" } = req.body;

      if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
        return res.status(400).json({ error: "Missing or empty scenes array" });
      }

      // Validate scenes have required data
      const validScenes = scenes.filter((scene: { imageUrl?: string; voiceUrl?: string; duration?: number }) => 
        scene.imageUrl && scene.duration
      );

      if (validScenes.length === 0) {
        return res.status(400).json({ error: "No scenes with images found" });
      }

      // Set up SSE for progress updates
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();
      
      const sendProgress = (step: string, current: number, total: number, detail?: string) => {
        try {
          const data = JSON.stringify({ type: "progress", step, current, total, detail });
          res.write(`data: ${data}\n\n`);
        } catch {}
      };
      
      const sendError = (error: string) => {
        try {
          const data = JSON.stringify({ type: "error", error });
          res.write(`data: ${data}\n\n`);
          res.end();
        } catch {}
      };
      
      const sendComplete = (videoUrl: string) => {
        try {
          // For large video URLs, send in smaller chunks to avoid SSE payload issues
          const data = JSON.stringify({ type: "complete", videoUrl });
          res.write(`data: ${data}\n\n`);
          res.end();
        } catch {}
      };

      // Log timing information for debugging
      const totalDuration = validScenes.reduce((sum: number, s: { duration?: number }) => sum + (s.duration || 0), 0);
      const scenesWithVoice = validScenes.filter((s: { voiceUrl?: string }) => s.voiceUrl).length;
      console.log(`Animatic generation: ${validScenes.length} scenes, ${totalDuration}s total, ${scenesWithVoice} with voice`);
      let runningOffset = 0;
      validScenes.forEach((s: { duration?: number; voiceUrl?: string }, i: number) => {
        console.log(`  Frame ${i + 1}: ${s.duration}s, voice: ${!!s.voiceUrl}, timeline: ${runningOffset}s`);
        runningOffset += s.duration || 0;
      });
      
      sendProgress("Preparing", 0, validScenes.length, "Initializing...");

      const { spawn } = await import("child_process");
      const fs = await import("fs/promises");
      const path = await import("path");
      const os = await import("os");

      // Create temp directory for processing
      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "animatic-"));
      const outputPath = path.join(tempDir, "animatic.mp4");

      // Get dimensions based on aspect ratio
      const dimensions = aspectRatio === "portrait" 
        ? { width: 1080, height: 1920 }
        : aspectRatio === "square"
        ? { width: 1080, height: 1080 }
        : { width: 1920, height: 1080 };

      try {
        // Create concat file for images
        const concatFile = path.join(tempDir, "concat.txt");
        const imageFiles: string[] = [];

        // Download/save images and create concat file entries
        let concatContent = "";
        for (let i = 0; i < validScenes.length; i++) {
          const scene = validScenes[i];
          const imageFile = path.join(tempDir, `image_${i}.png`);
          
          sendProgress("Downloading images", i + 1, validScenes.length, `Image ${i + 1} of ${validScenes.length}`);
          
          // Handle base64 or URL images
          if (scene.imageUrl.startsWith("data:")) {
            const base64Data = scene.imageUrl.split(",")[1];
            await fs.writeFile(imageFile, Buffer.from(base64Data, "base64"));
          } else {
            const imageResponse = await fetch(scene.imageUrl);
            const imageBuffer = await imageResponse.arrayBuffer();
            await fs.writeFile(imageFile, Buffer.from(imageBuffer));
          }
          
          imageFiles.push(imageFile);
          concatContent += `file '${imageFile}'\nduration ${scene.duration}\n`;
        }
        
        // Add last image again (required for concat demuxer)
        if (imageFiles.length > 0) {
          concatContent += `file '${imageFiles[imageFiles.length - 1]}'\n`;
        }
        
        await fs.writeFile(concatFile, concatContent);

        // Process audio using timeline-based mixing.
        // Each voice clip is placed at its correct timeline start time and plays its
        // FULL natural duration — it is never trimmed to match the frame's visual duration.
        // We build the audio iteratively: start with a silent base track, then overlay
        // each voice clip one at a time using adelay. This avoids amix volume issues.
        let hasAudio = false;
        const audioFile = path.join(tempDir, "combined_audio.aac");
        const anySceneHasAudio = validScenes.some((s: { voiceUrl?: string }) => s.voiceUrl);

        if (anySceneHasAudio) {
          // Step 1: Calculate timeline offsets and total duration
          const totalDuration = validScenes.reduce((sum: number, s: { duration?: number }) => sum + (s.duration || 0), 0);
          let timelineOffset = 0; // milliseconds

          interface VoiceClip {
            file: string;
            offsetMs: number;
            frameIndex: number;
          }
          const voiceClips: VoiceClip[] = [];

          // Step 2: Download all voice files (no padding, no trimming)
          for (let i = 0; i < validScenes.length; i++) {
            const scene = validScenes[i];
            sendProgress("Processing audio", i + 1, validScenes.length, `Audio ${i + 1} of ${validScenes.length}`);

            if (scene.voiceUrl) {
              const rawAudioFile = path.join(tempDir, `audio_raw_${i}.mp3`);
              if (scene.voiceUrl.startsWith("data:")) {
                const base64Data = scene.voiceUrl.split(",")[1];
                await fs.writeFile(rawAudioFile, Buffer.from(base64Data, "base64"));
              } else {
                const audioResponse = await fetch(scene.voiceUrl);
                const audioBuffer = await audioResponse.arrayBuffer();
                await fs.writeFile(rawAudioFile, Buffer.from(audioBuffer));
              }

              console.log(`Frame ${i}: voice clip at timeline offset ${timelineOffset}ms`);
              voiceClips.push({
                file: rawAudioFile,
                offsetMs: timelineOffset,
                frameIndex: i,
              });
            }

            timelineOffset += (scene.duration || 0) * 1000;
          }

          if (voiceClips.length > 0) {
            sendProgress("Mixing audio", 0, 1, "Building audio timeline...");

            // Step 3: Build audio iteratively — start with silence, overlay each clip.
            // This approach avoids amix volume normalization bugs by doing one overlay at a time.

            // First: create a silent base track for the full duration
            const silenceFile = path.join(tempDir, "silence_base.aac");
            const silenceResult = await runFFmpegWithTimeout([
              "-y",
              "-f", "lavfi",
              "-i", `anullsrc=r=44100:cl=stereo`,
              "-t", String(totalDuration),
              "-c:a", "aac",
              "-ar", "44100",
              "-ac", "2",
              "-b:a", "128k",
              silenceFile,
            ], 15000);

            if (!silenceResult.success) {
              console.error(`Silence base generation failed: ${silenceResult.stderr}`);
            }

            // Iteratively overlay each voice clip onto the base track
            let currentBase = silenceFile;
            for (let i = 0; i < voiceClips.length; i++) {
              const clip = voiceClips[i];
              const outputFile = path.join(tempDir, `audio_mix_${i}.aac`);
              const delayMs = Math.round(clip.offsetMs);

              sendProgress("Mixing audio", i + 1, voiceClips.length, `Overlaying voice ${i + 1} of ${voiceClips.length}`);

              console.log(`  Overlaying clip ${i} at ${delayMs}ms onto base`);

              // Overlay: delay the voice clip, then mix it with the current base.
              // Using volume=1 on both inputs and dropout_transition=0 to prevent fadeout.
              const overlayResult = await runFFmpegWithTimeout([
                "-y",
                "-i", currentBase,
                "-i", clip.file,
                "-filter_complex",
                `[1]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${delayMs}|${delayMs}[delayed];[0][delayed]amix=inputs=2:duration=first:dropout_transition=0:weights=1 1`,
                "-c:a", "aac",
                "-ar", "44100",
                "-ac", "2",
                "-b:a", "128k",
                outputFile,
              ], 30000);

              if (overlayResult.success) {
                currentBase = outputFile;
              } else {
                console.error(`Audio overlay ${i} failed: ${overlayResult.stderr}`);
                // Continue with previous base — this clip is skipped
              }
            }

            // Copy the final mixed file to the expected output path
            try {
              await fs.copyFile(currentBase, audioFile);
              hasAudio = true;
              console.log(`Audio timeline complete: ${voiceClips.length} clips over ${totalDuration}s`);
            } catch (err) {
              console.error(`Failed to copy final audio: ${err}`);
            }
          }
        }

        // Generate video with FFmpeg
        const ffmpegArgs = [
          "-y",
          "-f", "concat",
          "-safe", "0",
          "-i", concatFile,
        ];

        if (hasAudio) {
          ffmpegArgs.push("-i", audioFile);
        }

        // Explicit stream mapping — without this FFmpeg may ignore the audio
        if (hasAudio) {
          ffmpegArgs.push("-map", "0:v", "-map", "1:a");
        }

        ffmpegArgs.push(
          "-vf", `scale=${dimensions.width}:${dimensions.height}:force_original_aspect_ratio=decrease,pad=${dimensions.width}:${dimensions.height}:(ow-iw)/2:(oh-ih)/2,format=yuv420p`,
          "-c:v", "libx264",
          "-preset", "fast",
          "-crf", "23",
        );

        if (hasAudio) {
          ffmpegArgs.push("-c:a", "aac", "-b:a", "128k");
        }

        ffmpegArgs.push(outputPath);

        sendProgress("Rendering video", 0, 1, "Encoding video (this may take a minute)...");
        
        // Video encoding with 3 minute timeout (longer for complex videos)
        const videoResult = await runFFmpegWithTimeout(ffmpegArgs, 180000);
        
        if (!videoResult.success) {
          console.error("FFmpeg video error:", videoResult.stderr);
          sendError(`Video encoding failed: ${videoResult.stderr.slice(0, 200)}`);
          await fs.rm(tempDir, { recursive: true, force: true });
          return;
        }

        sendProgress("Finalizing", 0, 1, "Preparing video for download...");
        
        // Read the generated video and convert to base64
        const videoBuffer = await fs.readFile(outputPath);
        const base64Video = videoBuffer.toString("base64");
        const videoUrl = `data:video/mp4;base64,${base64Video}`;

        // Cleanup temp files
        await fs.rm(tempDir, { recursive: true, force: true });

        sendComplete(videoUrl);
      } catch (innerError) {
        // Cleanup on error
        try {
          const fs = await import("fs/promises");
          await fs.rm(tempDir, { recursive: true, force: true });
        } catch {}
        sendError(`Video generation failed: ${innerError instanceof Error ? innerError.message : "Unknown error"}`);
      }
    } catch (error) {
      console.error("Error generating animatic:", error);
      // Check if headers are already sent (SSE mode)
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate animatic video" });
      } else {
        res.write(`data: ${JSON.stringify({ type: "error", error: "Failed to generate animatic video" })}\n\n`);
        res.end();
      }
    }
  });

  // Helper function to clean dialog text for voice generation
  // Removes stage directions, audio descriptions, and voice labels
  function cleanDialogForVoice(text: string): { cleanedText: string; voiceStyle: string | null } {
    let cleaned = text;
    let voiceStyle: string | null = null;
    
    // Extract voice direction hints like (whispered, desperate) or (shouting)
    const voiceDirectionMatch = cleaned.match(/\(([^)]+)\)/);
    if (voiceDirectionMatch) {
      const direction = voiceDirectionMatch[1].toLowerCase();
      // Common voice directions that could inform delivery
      if (direction.includes('whisper') || direction.includes('soft') || direction.includes('quiet')) {
        voiceStyle = 'whisper';
      } else if (direction.includes('shout') || direction.includes('loud') || direction.includes('yell')) {
        voiceStyle = 'loud';
      } else if (direction.includes('sad') || direction.includes('melancholy') || direction.includes('somber')) {
        voiceStyle = 'sad';
      } else if (direction.includes('excited') || direction.includes('enthusiastic') || direction.includes('happy')) {
        voiceStyle = 'excited';
      } else if (direction.includes('angry') || direction.includes('furious')) {
        voiceStyle = 'angry';
      } else if (direction.includes('desperate') || direction.includes('urgent')) {
        voiceStyle = 'urgent';
      }
    }
    
    // Remove content in square brackets [Text overlay appears: ...]
    cleaned = cleaned.replace(/\[[^\]]*\]/g, '');
    
    // Remove content in parentheses (whispered, desperate) - these are stage directions
    cleaned = cleaned.replace(/\([^)]*\)/g, '');
    
    // Remove VOICEOVER: or VO: prefixes
    cleaned = cleaned.replace(/^(VOICEOVER|VO)\s*:\s*/gi, '');
    cleaned = cleaned.replace(/\b(VOICEOVER|VO)\s*:\s*/gi, '');
    
    // Remove AUDIO: descriptions (these are sound design notes, not spoken)
    cleaned = cleaned.replace(/AUDIO\s*:\s*[^.]*\.?/gi, '');
    
    // Remove SFX: or SOUND: descriptions
    cleaned = cleaned.replace(/(SFX|SOUND)\s*:\s*[^.]*\.?/gi, '');
    
    // Remove MUSIC: descriptions
    cleaned = cleaned.replace(/MUSIC\s*:\s*[^.]*\.?/gi, '');
    
    // Clean up extra whitespace and trim
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    
    return { cleanedText: cleaned, voiceStyle };
  }

  // Generate voiceover using ElevenLabs
  app.post("/api/vsl/generate-voice", async (req: Request, res: Response) => {
    try {
      const { text, apiKey, voiceId, modelId } = req.body;

      if (!text || !apiKey) {
        return res.status(400).json({ error: "Missing required fields: text and apiKey" });
      }

      // Clean the dialog text to remove stage directions
      const { cleanedText, voiceStyle } = cleanDialogForVoice(text);
      
      // If no speakable text remains after cleaning, return empty
      if (!cleanedText) {
        return res.json({ audioUrl: null, skipped: true, reason: "No speakable text after cleaning" });
      }

      // Default voice and model if not provided
      const voice = voiceId || "21m00Tcm4TlvDq8ikWAM"; // Rachel - default ElevenLabs voice
      const model = modelId || "eleven_multilingual_v2";
      
      // Adjust voice settings based on detected voice style
      let stability = 0.5;
      let similarity_boost = 0.75;
      let style = 0.0;
      
      if (voiceStyle === 'whisper') {
        stability = 0.8; // More stable for whispers
        style = 0.3;
      } else if (voiceStyle === 'loud' || voiceStyle === 'angry') {
        stability = 0.3; // More variation for intensity
        style = 0.6;
      } else if (voiceStyle === 'sad') {
        stability = 0.7;
        style = 0.4;
      } else if (voiceStyle === 'excited') {
        stability = 0.4;
        style = 0.5;
      } else if (voiceStyle === 'urgent') {
        stability = 0.4;
        style = 0.4;
      }

      const response = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voice}`,
        {
          method: "POST",
          headers: {
            "Accept": "audio/mpeg",
            "Content-Type": "application/json",
            "xi-api-key": apiKey,
          },
          body: JSON.stringify({
            text: cleanedText,
            model_id: model,
            voice_settings: {
              stability,
              similarity_boost,
              style,
              use_speaker_boost: true,
            },
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("ElevenLabs error:", errorText);
        return res.status(response.status).json({ 
          error: `ElevenLabs API error: ${response.statusText}`,
          details: errorText,
        });
      }

      // Convert audio to base64 data URL
      const audioBuffer = await response.arrayBuffer();
      const base64Audio = Buffer.from(audioBuffer).toString("base64");
      const audioUrl = `data:audio/mpeg;base64,${base64Audio}`;

      res.json({ audioUrl });
    } catch (error) {
      console.error("Error generating voice:", error);
      res.status(500).json({ error: "Failed to generate voiceover" });
    }
  });

  // Generate video from image using AI video providers
  app.post("/api/vsl/generate-video", async (req: Request, res: Response) => {
    try {
      const { imageUrl, prompt, provider, apiKey, aspectRatio = "landscape", duration = 5 } = req.body;
      const resolvedApiKey = resolveVideoApiKey(provider, apiKey);

      // Veo allows text-to-video (no imageUrl). All other providers require imageUrl.
      const requiresImage = provider !== "veo" || imageUrl;
      if ((requiresImage && !imageUrl) || !provider || (!resolvedApiKey && !isServerManagedVideoProvider(provider))) {
        return res.status(400).json({ error: "Missing required fields: provider and a configured credential are required. imageUrl is required for all providers except veo." });
      }

      // Set up SSE for progress (video generation takes longer than images)
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      const sendProgress = (step: string, detail?: string) => {
        res.write(`data: ${JSON.stringify({ type: "progress", step, detail })}\n\n`);
      };

      sendProgress("Starting video generation", `Provider: ${provider}`);

      try {
        let videoUrl: string;

        switch (provider) {
          case "runway":
            videoUrl = await generateVideoWithRunway(imageUrl, prompt || "", resolvedApiKey!, aspectRatio, duration, sendProgress);
            break;
          case "kling":
            videoUrl = await generateVideoWithKling(imageUrl, prompt || "", resolvedApiKey!, aspectRatio, duration, sendProgress);
            break;
          case "luma":
            videoUrl = await generateVideoWithLuma(imageUrl, prompt || "", resolvedApiKey!, aspectRatio, duration, sendProgress);
            break;
          case "veo":
            if (imageUrl) {
              sendProgress("Initiating Veo", "Submitting image-to-video request to Google Vertex AI...");
              videoUrl = (await generateVideoVeo(imageUrl, {
                apiKey: resolvedApiKey,
                duration,
                motion: prompt || "",
                aspectRatio,
              })).url;
            } else {
              if (!prompt) {
                res.write(`data: ${JSON.stringify({ type: "error", error: "Veo text-to-video requires a prompt" })}\n\n`);
                return res.end();
              }
              sendProgress("Initiating Veo text-to-video", "Submitting prompt to Gemini Developer API...");
              videoUrl = (await generateVideoVeoText(prompt, {
                duration,
                aspectRatio,
              })).url;
            }
            break;
          default:
            res.write(`data: ${JSON.stringify({ type: "error", error: "Invalid video provider" })}\n\n`);
            return res.end();
        }

        res.write(`data: ${JSON.stringify({ type: "complete", videoUrl })}\n\n`);
      } catch (error: any) {
        console.error("Video generation error:", error);
        res.write(`data: ${JSON.stringify({ type: "error", error: error.message || "Video generation failed" })}\n\n`);
      }

      res.end();
    } catch (error) {
      console.error("Error in video generation endpoint:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate video" });
      }
    }
  });

  // Export After Effects bundle with all assets
  app.post("/api/vsl/export-ae-bundle", async (req: Request, res: Response) => {
    try {
      const { storyboard, productName, aspectRatio = "landscape", scriptFormat } = req.body;

      if (!storyboard || storyboard.length === 0) {
        return res.status(400).json({ error: "No storyboard data provided" });
      }

      // Set up SSE for progress
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      const sendProgress = (step: string, current: number, total: number, detail?: string) => {
        res.write(`data: ${JSON.stringify({ type: "progress", step, current, total, detail })}\n\n`);
      };

      try {
        const archiver = await import("archiver");
        const fs = await import("fs/promises");
        const path = await import("path");
        const os = await import("os");

        const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "ae-bundle-"));

        // Create folder structure
        const imageFolderPath = path.join(tempDir, "images");
        const videoFolderPath = path.join(tempDir, "videos");
        const audioFolderPath = path.join(tempDir, "audio");

        await fs.mkdir(imageFolderPath, { recursive: true });
        await fs.mkdir(videoFolderPath, { recursive: true });
        await fs.mkdir(audioFolderPath, { recursive: true });

        const allScenes = storyboard.flatMap((s: any) => s.scenes);
        let processedCount = 0;
        const totalAssets = allScenes.length * 3; // images, videos, audio

        const manifest = {
          projectName: productName,
          scriptFormat,
          aspectRatio,
          exportedAt: new Date().toISOString(),
          totalDuration: 0,
          timeline: [] as any[],
          assets: {
            images: [] as string[],
            videos: [] as string[],
            audio: [] as string[],
          },
        };

        let currentTime = 0;

        for (let i = 0; i < allScenes.length; i++) {
          const scene = allScenes[i];
          const sceneNum = String(i + 1).padStart(3, "0");

          // Process image
          const imageUrl = aspectRatio === "landscape"
            ? scene.imageUrl
            : scene.imageUrlOverrides?.[aspectRatio] || scene.imageUrl;

          if (imageUrl) {
            const ext = imageUrl.startsWith("data:image/png") ? "png" : "jpg";
            const imagePath = `images/${sceneNum}_${aspectRatio}.${ext}`;
            await downloadAsset(imageUrl, path.join(tempDir, imagePath));
            manifest.assets.images.push(imagePath);
          }
          sendProgress("Processing images", ++processedCount, totalAssets);

          // Process video
          const videoUrl = aspectRatio === "landscape"
            ? scene.videoUrl
            : scene.videoUrlOverrides?.[aspectRatio] || scene.videoUrl;

          if (videoUrl) {
            const videoPath = `videos/${sceneNum}_${aspectRatio}.mp4`;
            await downloadAsset(videoUrl, path.join(tempDir, videoPath));
            manifest.assets.videos.push(videoPath);
          }
          sendProgress("Processing videos", ++processedCount, totalAssets);

          // Process audio
          if (scene.voiceUrl) {
            const audioPath = `audio/${sceneNum}_voice.mp3`;
            await downloadAsset(scene.voiceUrl, path.join(tempDir, audioPath));
            manifest.assets.audio.push(audioPath);
          }
          sendProgress("Processing audio", ++processedCount, totalAssets);

          // Process shot-level images if they exist
          if (scene.shots && scene.shots.length > 0) {
            for (let si = 0; si < scene.shots.length; si++) {
              const shot = scene.shots[si];
              const shotImageUrl = aspectRatio === "landscape"
                ? shot.imageUrl
                : shot.imageUrlOverrides?.[aspectRatio] || shot.imageUrl;

              if (shotImageUrl) {
                const ext = shotImageUrl.startsWith("data:image/png") ? "png" : "jpg";
                const shotImagePath = `images/${sceneNum}_shot${String(si + 1).padStart(2, "0")}_${aspectRatio}.${ext}`;
                await downloadAsset(shotImageUrl, path.join(tempDir, shotImagePath));
                manifest.assets.images.push(shotImagePath);
              }
            }
          }

          // Add to timeline — expand shots if present
          if (scene.shots && scene.shots.length > 0) {
            for (let si = 0; si < scene.shots.length; si++) {
              const shot = scene.shots[si];
              const shotImageUrl = aspectRatio === "landscape"
                ? shot.imageUrl
                : shot.imageUrlOverrides?.[aspectRatio] || shot.imageUrl;

              manifest.timeline.push({
                sceneNumber: i + 1,
                shotNumber: si + 1,
                sectionName: scene.sectionName,
                startTime: currentTime,
                duration: shot.duration,
                endTime: currentTime + shot.duration,
                shotType: shot.shotType,
                cameraMovement: shot.cameraMovement,
                dialog: si === 0 ? scene.dialog : "", // Dialog on first shot only
                visualDescription: shot.visualDescription,
                assets: {
                  image: shotImageUrl ? `images/${sceneNum}_shot${String(si + 1).padStart(2, "0")}_${aspectRatio}.${shotImageUrl.startsWith("data:image/png") ? "png" : "jpg"}` : null,
                  video: null, // Video is per-scene, not per-shot
                  audio: si === 0 && scene.voiceUrl ? `audio/${sceneNum}_voice.mp3` : null,
                },
                textOverlays: si === 0 ? (scene.textOverlays || []) : [],
              });
              currentTime += shot.duration;
            }
          } else {
            // Legacy single-shot scene
            manifest.timeline.push({
              sceneNumber: i + 1,
              sectionName: scene.sectionName,
              startTime: currentTime,
              duration: scene.duration,
              endTime: currentTime + scene.duration,
              shotType: scene.shotType,
              cameraMovement: scene.cameraMovement,
              dialog: scene.dialog,
              visualDescription: scene.visualDescription,
              assets: {
                image: imageUrl ? `images/${sceneNum}_${aspectRatio}.${imageUrl.startsWith("data:image/png") ? "png" : "jpg"}` : null,
                video: videoUrl ? `videos/${sceneNum}_${aspectRatio}.mp4` : null,
                audio: scene.voiceUrl ? `audio/${sceneNum}_voice.mp3` : null,
              },
              textOverlays: scene.textOverlays || [],
            });
            currentTime += scene.duration;
          }
        }

        manifest.totalDuration = currentTime;

        // Write manifest.json
        await fs.writeFile(
          path.join(tempDir, "manifest.json"),
          JSON.stringify(manifest, null, 2)
        );

        // Write text-overlays.json (for After Effects expressions/scripts)
        const textOverlays = allScenes.flatMap((scene: any, idx: number) =>
          (scene.textOverlays || []).map((overlay: any) => ({
            sceneNumber: idx + 1,
            sceneStartTime: manifest.timeline[idx].startTime,
            sceneDuration: scene.duration,
            ...overlay,
          }))
        );
        await fs.writeFile(
          path.join(tempDir, "text-overlays.json"),
          JSON.stringify(textOverlays, null, 2)
        );

        // Create ZIP archive
        sendProgress("Creating ZIP archive", 0, 1);

        const { createWriteStream } = await import("fs");
        const zipPath = path.join(tempDir, "ae-bundle.zip");
        const output = createWriteStream(zipPath);
        const archive = archiver.default("zip", { zlib: { level: 9 } });

        archive.pipe(output);
        archive.directory(imageFolderPath, "images");
        archive.directory(videoFolderPath, "videos");
        archive.directory(audioFolderPath, "audio");
        archive.file(path.join(tempDir, "manifest.json"), { name: "manifest.json" });
        archive.file(path.join(tempDir, "text-overlays.json"), { name: "text-overlays.json" });

        await archive.finalize();

        // Wait for output stream to finish
        await new Promise<void>((resolve, reject) => {
          output.on("close", resolve);
          output.on("error", reject);
        });

        // Read ZIP and convert to base64
        const zipBuffer = await fs.readFile(zipPath);
        const base64Zip = zipBuffer.toString("base64");

        // Cleanup
        await fs.rm(tempDir, { recursive: true, force: true });

        const filename = `${productName.replace(/\s+/g, "-").toLowerCase()}-ae-bundle.zip`;
        res.write(`data: ${JSON.stringify({
          type: "complete",
          zipData: base64Zip,
          filename
        })}\n\n`);
      } catch (error: any) {
        console.error("AE bundle generation error:", error);
        res.write(`data: ${JSON.stringify({ type: "error", error: error.message || "Bundle generation failed" })}\n\n`);
      }

      res.end();
    } catch (error) {
      console.error("Error in AE bundle export endpoint:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate export bundle" });
      }
    }
  });

  // =========================================================================
  // VIDEO CREATION PIPELINE - Automated orchestration endpoint
  // =========================================================================

  interface PipelineRequest {
    storyboard: StoryboardSection[];
    settings: {
      imageProvider: string;
      imageApiKey?: string;
      videoProvider?: string;
      videoApiKey?: string;
      elevenLabsApiKey?: string;
      elevenLabsVoiceId?: string;
      elevenLabsModelId?: string;
      openaiWhisperApiKey?: string;
      sunoApiKey?: string;
      characterProfiles?: CharacterProfile[];
      visualConsistency?: any;
      visualStyle?: string;
      avatarDescription?: string;
    };
    aspectRatio?: string;
    targetWps?: number;
    maxRetries?: number;
    startFromStep?: string;
  }

  app.post("/api/vsl/pipeline/run", async (req: Request, res: Response) => {
    try {
      const {
        storyboard,
        settings,
        aspectRatio = "landscape",
        targetWps = 3.15,
        maxRetries = 3,
        startFromStep,
      } = req.body as PipelineRequest;

      if (!storyboard || !settings) {
        return res.status(400).json({ error: "Missing storyboard or settings" });
      }

      const pipelineImageApiKey = resolveImageApiKey(settings.imageProvider, settings.imageApiKey);
      const pipelineVideoApiKey = resolveVideoApiKey(settings.videoProvider || "runway", settings.videoApiKey);

      // Validate required API key
      if (!pipelineImageApiKey && !isServerManagedImageProvider(settings.imageProvider)) {
        return res.status(400).json({
          error: `No API key provided for image provider "${settings.imageProvider}". Configure it in Settings → Images.`,
        });
      }

      // Set up SSE
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();

      const sendEvent = (event: Record<string, any>) => {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
        (res as any).flush?.();
      };

      const sendStepStart = (step: string, detail: string) => {
        sendEvent({ type: "step_start", step, detail });
      };

      const sendProgress = (step: string, current: number, total: number, detail?: string) => {
        sendEvent({ type: "step_progress", step, current, total, detail });
      };

      const sendSceneUpdate = (sceneId: string, field: string, value: any) => {
        sendEvent({ type: "scene_update", sceneId, field, value });
      };

      const sendError = (step: string, message: string, sceneId?: string) => {
        sendEvent({ type: "error", step, sceneId, message, timestamp: new Date().toISOString() });
      };

      // Flatten all scenes
      const allScenes = storyboard.flatMap(section => section.scenes);
      const concurrencyLimit = pLimit(2);

      // Helper: generate image using configured provider
      const pipelineGenerateImage = async (prompt: string): Promise<string> => {
        const { cleanedPrompt } = cleanPromptForImageGeneration(prompt);
        const enhancedPrompt = buildConsistentPrompt(
          cleanedPrompt,
          settings.characterProfiles || [],
          settings.visualConsistency || null,
          settings.visualStyle || "cinematic",
          false
        );
        const negativePrompt = generateNegativePrompt(prompt);

        switch (settings.imageProvider) {
          case "fal":
            return generateImageWithFal(enhancedPrompt, pipelineImageApiKey!, aspectRatio, [], negativePrompt);
          case "openai":
            return generateImageWithOpenAI(enhancedPrompt, pipelineImageApiKey!, aspectRatio);
          case "stability":
            return generateImageWithStability(enhancedPrompt, pipelineImageApiKey!, aspectRatio);
          case "replicate":
            return generateImageWithReplicate(enhancedPrompt, pipelineImageApiKey!, aspectRatio);
          case "ideogram":
            return generateImageWithIdeogram(enhancedPrompt, pipelineImageApiKey!, aspectRatio, negativePrompt, []);
          case "gemini":
            return (await generateImageGemini(enhancedPrompt, {
              apiKey: pipelineImageApiKey,
              aspectRatio: getGeminiAspectRatio(aspectRatio),
              style: settings.visualStyle || "cinematic",
            })).url;
          default:
            throw new Error(`Unknown image provider: ${settings.imageProvider}`);
        }
      };

      // Helper: generate video using configured provider
      const pipelineGenerateVideo = async (imageUrl: string, motionPrompt: string, duration: number): Promise<string> => {
        const noop = () => {};
        switch (settings.videoProvider) {
          case "runway":
            return generateVideoWithRunway(imageUrl, motionPrompt, pipelineVideoApiKey!, aspectRatio, duration, noop);
          case "kling":
            return generateVideoWithKling(imageUrl, motionPrompt, pipelineVideoApiKey!, aspectRatio, duration, noop);
          case "luma":
            return generateVideoWithLuma(imageUrl, motionPrompt, pipelineVideoApiKey!, aspectRatio, duration, noop);
          case "veo":
            return (await generateVideoVeo(imageUrl, {
              apiKey: pipelineVideoApiKey,
              duration,
              motion: motionPrompt,
              aspectRatio,
            })).url;
          default:
            throw new Error(`Unknown video provider: ${settings.videoProvider}`);
        }
      };

      // Helper: generate voice for a scene
      const pipelineGenerateVoice = async (dialog: string): Promise<string | null> => {
        const { cleanedText, voiceStyle } = cleanDialogForVoice(dialog);
        if (!cleanedText) return null;

        const voice = settings.elevenLabsVoiceId || "21m00Tcm4TlvDq8ikWAM";
        const model = settings.elevenLabsModelId || "eleven_multilingual_v2";

        let stability = 0.5;
        let similarity_boost = 0.75;
        let style = 0.0;

        if (voiceStyle === 'whisper') { stability = 0.8; style = 0.3; }
        else if (voiceStyle === 'loud' || voiceStyle === 'angry') { stability = 0.3; style = 0.6; }
        else if (voiceStyle === 'sad') { stability = 0.7; style = 0.4; }
        else if (voiceStyle === 'excited') { stability = 0.4; style = 0.5; }
        else if (voiceStyle === 'urgent') { stability = 0.4; style = 0.4; }

        const response = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${voice}`,
          {
            method: "POST",
            headers: {
              "Accept": "audio/mpeg",
              "Content-Type": "application/json",
              "xi-api-key": settings.elevenLabsApiKey!,
            },
            body: JSON.stringify({
              text: cleanedText,
              model_id: model,
              voice_settings: { stability, similarity_boost, style, use_speaker_boost: true },
            }),
          }
        );

        if (!response.ok) {
          throw new Error(`ElevenLabs error: ${response.statusText}`);
        }

        const audioBuffer = await response.arrayBuffer();
        const base64Audio = Buffer.from(audioBuffer).toString("base64");
        return `data:audio/mpeg;base64,${base64Audio}`;
      };

      // Helper: transcribe voice with Whisper (word-level timestamps)
      const transcribeWithWhisper = async (audioBase64: string): Promise<{
        text: string;
        words: { word: string; start: number; end: number }[];
        duration: number;
      }> => {
        if (!settings.openaiWhisperApiKey) {
          throw new Error("OpenAI API key required for Whisper transcription");
        }

        const base64Data = audioBase64.replace(/^data:audio\/mpeg;base64,/, "");
        const audioBuffer = Buffer.from(base64Data, "base64");

        const formData = new FormData();
        const blob = new Blob([audioBuffer], { type: "audio/mpeg" });
        formData.append("file", blob, "audio.mp3");
        formData.append("model", "whisper-1");
        formData.append("response_format", "verbose_json");
        formData.append("timestamp_granularities[]", "word");

        const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${settings.openaiWhisperApiKey}`,
          },
          body: formData,
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Whisper API error: ${response.statusText} - ${errorText}`);
        }

        const result = await response.json() as any;
        const words = (result.words || []).map((w: any) => ({
          word: w.word,
          start: w.start,
          end: w.end,
        }));

        return {
          text: result.text || "",
          words,
          duration: result.duration || 0,
        };
      };

      // Helper: calculate WPS
      const calculateWps = (text: string, duration: number): number => {
        const wordCount = text.trim().split(/\s+/).filter(w => w.length > 0).length;
        return duration > 0 ? wordCount / duration : 0;
      };

      // Helper: compare dialog similarity using Claude
      const compareDialogs = async (expected: string, actual: string): Promise<number> => {
        try {
          const result = await anthropic.messages.create({
            model: "claude-sonnet-4-20250514",
            max_tokens: 50,
            messages: [{
              role: "user",
              content: `Compare these two texts for semantic similarity. Return ONLY a number between 0 and 1 (e.g., 0.95).

Expected: "${expected}"
Actual: "${actual}"

Score:`,
            }],
          });
          const scoreText = (result.content[0] as any).text?.trim() || "0";
          const score = parseFloat(scoreText);
          return isNaN(score) ? 0 : Math.min(1, Math.max(0, score));
        } catch {
          return 0.5;
        }
      };

      // Helper: detect speech onset using FFmpeg silencedetect
      const detectSpeechOnset = async (audioPath: string): Promise<number> => {
        const result = await runFFmpegWithTimeout([
          "-i", audioPath,
          "-af", "silencedetect=noise=-30dB:d=0.1",
          "-f", "null", "-",
        ], 15000);

        const match = result.stderr.match(/silence_end:\s*([\d.]+)/);
        return match ? parseFloat(match[1]) : 0;
      };

      // =========================================================================
      // PIPELINE EXECUTION
      // =========================================================================

      try {
        // --- STEP 1: Plan B-roll ---
        const scenesNeedingBroll = allScenes.filter(s => !s.brollShots || s.brollShots.length === 0);
        if (scenesNeedingBroll.length > 0) {
          sendStepStart("planning_broll", "Planning B-roll shots for each scene...");

          const brollPrompt = `You are a video production assistant. For each scene below, plan exactly ONE B-roll cut-away shot.

For each scene, identify a "trigger word" in the dialog — the word where the video should cut from the talking head (A-roll) to the supplementary B-roll footage. Then describe the B-roll shot.

Scenes:
${scenesNeedingBroll.map((s) => `Scene ${s.sceneNumber}: "${s.dialog}"
Setting: ${s.visualDescription}`).join("\n\n")}

Return a JSON array with one object per scene:
[{
  "sceneNumber": number,
  "triggerWord": "word from dialog",
  "shotType": "detail|establishing|insert|macro",
  "visualDescription": "What the B-roll shows",
  "duration": number (2-3 seconds),
  "imagePrompt": "Image generation prompt for this B-roll shot"
}]

Return ONLY the JSON array, no other text.`;

          try {
            const brollResult = await anthropic.messages.create({
              model: "claude-sonnet-4-20250514",
              max_tokens: 2000,
              messages: [{ role: "user", content: brollPrompt }],
            });

            const brollText = (brollResult.content[0] as any).text || "";
            const jsonMatch = brollText.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
              const brollPlans = JSON.parse(jsonMatch[0]) as any[];
              for (const plan of brollPlans) {
                const scene = allScenes.find(s => s.sceneNumber === plan.sceneNumber);
                if (scene) {
                  scene.brollShots = [{
                    id: randomUUID(),
                    triggerWord: plan.triggerWord,
                    shotType: plan.shotType,
                    visualDescription: plan.visualDescription,
                    duration: plan.duration || 2.5,
                    imagePrompt: plan.imagePrompt,
                  }];
                  sendSceneUpdate(scene.id, "brollShots", scene.brollShots);
                }
              }
            }
          } catch (err: any) {
            sendError("planning_broll", err.message);
          }

          sendEvent({ type: "step_complete", step: "planning_broll" });
        }

        // --- STEP 2: Generate A-roll images ---
        const scenesNeedingArollImage = allScenes.filter(s => !s.arollImageUrl && !s.imageUrl);
        if (scenesNeedingArollImage.length > 0) {
          sendStepStart("generating_aroll_images", `Generating A-roll images for ${scenesNeedingArollImage.length} scenes...`);

          await Promise.all(scenesNeedingArollImage.map((scene, i) =>
            concurrencyLimit(async () => {
              try {
                let prompt = scene.imagePrompt;
                if (settings.avatarDescription) {
                  prompt = `CHARACTER APPEARANCE: ${settings.avatarDescription}. ${prompt}`;
                }
                const imageUrl = await pipelineGenerateImage(prompt);
                scene.arollImageUrl = imageUrl;
                if (!scene.imageUrl) scene.imageUrl = imageUrl;
                sendSceneUpdate(scene.id, "arollImageUrl", imageUrl);
                sendProgress("generating_aroll_images", i + 1, scenesNeedingArollImage.length);
              } catch (err: any) {
                sendError("generating_aroll_images", err.message, scene.id);
              }
            })
          ));

          sendEvent({ type: "step_complete", step: "generating_aroll_images" });
        }

        // --- STEP 3: Generate B-roll images ---
        const brollShotsToGenerate = allScenes.flatMap(s =>
          (s.brollShots || []).filter(b => !b.imageUrl).map(b => ({ scene: s, broll: b }))
        );
        if (brollShotsToGenerate.length > 0) {
          sendStepStart("generating_broll_images", `Generating B-roll images for ${brollShotsToGenerate.length} shots...`);

          await Promise.all(brollShotsToGenerate.map(({ scene, broll }, i) =>
            concurrencyLimit(async () => {
              try {
                const imageUrl = await pipelineGenerateImage(broll.imagePrompt);
                broll.imageUrl = imageUrl;
                sendSceneUpdate(scene.id, "brollShots", scene.brollShots);
                sendProgress("generating_broll_images", i + 1, brollShotsToGenerate.length);
              } catch (err: any) {
                sendError("generating_broll_images", err.message, scene.id);
              }
            })
          ));

          sendEvent({ type: "step_complete", step: "generating_broll_images" });
        }

        // --- STEP 4: Generate A-roll video clips ---
        const scenesNeedingArollVideo = allScenes.filter(s => !s.arollVideoUrl && (s.arollImageUrl || s.imageUrl));
        if (scenesNeedingArollVideo.length > 0 && (pipelineVideoApiKey || isServerManagedVideoProvider(settings.videoProvider || "runway"))) {
          sendStepStart("generating_aroll_video", `Generating A-roll video clips for ${scenesNeedingArollVideo.length} scenes...`);

          await Promise.all(scenesNeedingArollVideo.map((scene, i) =>
            concurrencyLimit(async () => {
              try {
                const sourceImage = scene.arollImageUrl || scene.imageUrl!;
                const motionPrompt = `Subtle natural movement, person talking to camera, gentle head movement, ${scene.cameraMovement || "static"}`;
                const videoUrl = await pipelineGenerateVideo(sourceImage, motionPrompt, Math.min(scene.duration, 10));
                scene.arollVideoUrl = videoUrl;
                sendSceneUpdate(scene.id, "arollVideoUrl", videoUrl);
                sendProgress("generating_aroll_video", i + 1, scenesNeedingArollVideo.length);
              } catch (err: any) {
                sendError("generating_aroll_video", err.message, scene.id);
              }
            })
          ));

          sendEvent({ type: "step_complete", step: "generating_aroll_video" });
        }

        // --- STEP 5: Generate B-roll video clips ---
        const brollShotsNeedingVideo = allScenes.flatMap(s =>
          (s.brollShots || []).filter(b => !b.videoUrl && b.imageUrl).map(b => ({ scene: s, broll: b }))
        );
        if (brollShotsNeedingVideo.length > 0 && (pipelineVideoApiKey || isServerManagedVideoProvider(settings.videoProvider || "runway"))) {
          sendStepStart("generating_broll_video", `Generating B-roll video clips for ${brollShotsNeedingVideo.length} shots...`);

          await Promise.all(brollShotsNeedingVideo.map(({ scene, broll }, i) =>
            concurrencyLimit(async () => {
              try {
                const motionPrompt = `Gentle cinematic movement, ${broll.visualDescription}`;
                const videoUrl = await pipelineGenerateVideo(broll.imageUrl!, motionPrompt, broll.duration);
                broll.videoUrl = videoUrl;
                sendSceneUpdate(scene.id, "brollShots", scene.brollShots);
                sendProgress("generating_broll_video", i + 1, brollShotsNeedingVideo.length);
              } catch (err: any) {
                sendError("generating_broll_video", err.message, scene.id);
              }
            })
          ));

          sendEvent({ type: "step_complete", step: "generating_broll_video" });
        }

        // --- STEP 6: Generate voice ---
        const scenesNeedingVoice = allScenes.filter(s => !s.voiceUrl && cleanDialogForVoice(s.dialog).cleanedText);
        if (scenesNeedingVoice.length > 0 && settings.elevenLabsApiKey) {
          sendStepStart("generating_voice", `Generating voiceovers for ${scenesNeedingVoice.length} scenes...`);

          for (let i = 0; i < scenesNeedingVoice.length; i++) {
            const scene = scenesNeedingVoice[i];
            try {
              const voiceUrl = await pipelineGenerateVoice(scene.dialog);
              if (voiceUrl) {
                scene.voiceUrl = voiceUrl;
                sendSceneUpdate(scene.id, "voiceUrl", voiceUrl);
              }
              sendProgress("generating_voice", i + 1, scenesNeedingVoice.length);
            } catch (err: any) {
              sendError("generating_voice", err.message, scene.id);
            }
          }

          sendEvent({ type: "step_complete", step: "generating_voice" });
        }

        // --- STEP 7: Transcription + QA ---
        const scenesNeedingQA = allScenes.filter(s => s.voiceUrl && s.qaStatus !== "passed");
        if (scenesNeedingQA.length > 0 && settings.openaiWhisperApiKey) {
          sendStepStart("transcribing", `Transcribing and QA-checking ${scenesNeedingQA.length} scenes...`);

          for (let i = 0; i < scenesNeedingQA.length; i++) {
            const scene = scenesNeedingQA[i];
            scene.qaStatus = "pending";
            scene.qaRetryCount = scene.qaRetryCount || 0;

            let passed = false;
            let attempts = 0;

            while (!passed && attempts <= maxRetries) {
              try {
                const transcript = await transcribeWithWhisper(scene.voiceUrl!);
                scene.transcription = transcript.text;
                scene.transcriptionWords = transcript.words;

                const expectedText = cleanDialogForVoice(scene.dialog).cleanedText;
                const wps = calculateWps(transcript.text, transcript.duration);
                scene.actualWps = wps;

                const wpsOk = wps >= 2.5 && wps <= 3.5;
                const similarity = await compareDialogs(expectedText, transcript.text);
                const dialogOk = similarity >= 0.8;

                if (wpsOk && dialogOk) {
                  scene.qaStatus = "passed";
                  passed = true;
                  sendEvent({
                    type: "qa_result",
                    sceneId: scene.id,
                    passed: true,
                    wps: Math.round(wps * 100) / 100,
                    similarity: Math.round(similarity * 100) / 100,
                    transcription: transcript.text,
                  });
                } else {
                  attempts++;
                  scene.qaRetryCount = attempts;

                  if (attempts <= maxRetries) {
                    scene.qaStatus = "retrying";
                    sendEvent({
                      type: "qa_result",
                      sceneId: scene.id,
                      passed: false,
                      wps: Math.round(wps * 100) / 100,
                      similarity: Math.round(similarity * 100) / 100,
                      transcription: transcript.text,
                      reason: !wpsOk ? `WPS ${wps.toFixed(2)} out of range` : `Dialog mismatch (${(similarity * 100).toFixed(0)}% match)`,
                      retrying: true,
                      attempt: attempts,
                    });

                    const newVoice = await pipelineGenerateVoice(scene.dialog);
                    if (newVoice) {
                      scene.voiceUrl = newVoice;
                      sendSceneUpdate(scene.id, "voiceUrl", newVoice);
                    }
                  } else {
                    scene.qaStatus = "failed";
                    sendEvent({
                      type: "qa_result",
                      sceneId: scene.id,
                      passed: false,
                      wps: Math.round(wps * 100) / 100,
                      similarity: Math.round(similarity * 100) / 100,
                      transcription: transcript.text,
                      reason: "Max retries exceeded",
                      retrying: false,
                    });
                  }
                }
              } catch (err: any) {
                scene.qaStatus = "failed";
                sendError("qa_checking", err.message, scene.id);
                break;
              }
            }

            sendProgress("transcribing", i + 1, scenesNeedingQA.length);
          }

          sendEvent({ type: "step_complete", step: "transcribing" });
        }

        // --- STEP 8: Pacing normalization ---
        const scenesWithWps = allScenes.filter(s => s.actualWps && s.actualWps > 0);
        if (scenesWithWps.length > 0) {
          sendStepStart("normalizing_pacing", "Checking pacing consistency...");

          const avgWps = scenesWithWps.reduce((sum, s) => sum + (s.actualWps || 0), 0) / scenesWithWps.length;
          sendEvent({
            type: "pacing_report",
            averageWps: Math.round(avgWps * 100) / 100,
            targetWps,
            scenes: scenesWithWps.map(s => ({
              sceneId: s.id,
              sceneNumber: s.sceneNumber,
              wps: Math.round((s.actualWps || 0) * 100) / 100,
              deviation: Math.round(Math.abs((s.actualWps || 0) - targetWps) / targetWps * 100),
            })),
          });

          // Note: FFmpeg atempo adjustment would happen here in a future iteration
          sendEvent({ type: "step_complete", step: "normalizing_pacing" });
        }

        // --- STEP 9: Caption generation ---
        const scenesNeedingCaptions = allScenes.filter(s =>
          s.transcriptionWords && s.transcriptionWords.length > 0 && (!s.captions || s.captions.length === 0)
        );
        if (scenesNeedingCaptions.length > 0) {
          sendStepStart("generating_captions", `Generating captions for ${scenesNeedingCaptions.length} scenes...`);

          for (const scene of scenesNeedingCaptions) {
            const words = scene.transcriptionWords!;
            const captions: { text: string; startTime: number; endTime: number }[] = [];
            const chunkSize = 5;

            for (let j = 0; j < words.length; j += chunkSize) {
              const chunk = words.slice(j, j + chunkSize);
              captions.push({
                text: chunk.map(w => w.word).join(" "),
                startTime: chunk[0].start,
                endTime: chunk[chunk.length - 1].end,
              });
            }

            scene.captions = captions;
            sendSceneUpdate(scene.id, "captions", captions);
          }

          sendEvent({ type: "step_complete", step: "generating_captions" });
        }

        // --- STEP 10: Final assembly ---
        sendStepStart("assembling", "Assembling final video...");

        try {
          const fs = await import("fs");
          const path = await import("path");
          const os = await import("os");

          const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pipeline-"));
          const outputPath = path.join(tmpDir, "final.mp4");

          const sceneFiles: { scene: typeof allScenes[0]; videoPath: string; voicePath?: string }[] = [];

          for (let i = 0; i < allScenes.length; i++) {
            const scene = allScenes[i];
            const videoSource = scene.arollVideoUrl || scene.videoUrl;

            if (videoSource) {
              const videoPath = path.join(tmpDir, `aroll_${i}.mp4`);
              if (videoSource.startsWith("data:")) {
                const base64 = videoSource.replace(/^data:[^;]+;base64,/, "");
                fs.writeFileSync(videoPath, Buffer.from(base64, "base64"));
              } else {
                const resp = await fetch(videoSource);
                const buf = Buffer.from(await resp.arrayBuffer());
                fs.writeFileSync(videoPath, buf);
              }

              let voicePath: string | undefined;
              if (scene.voiceUrl) {
                voicePath = path.join(tmpDir, `voice_${i}.mp3`);
                if (scene.voiceUrl.startsWith("data:")) {
                  const base64 = scene.voiceUrl.replace(/^data:[^;]+;base64,/, "");
                  fs.writeFileSync(voicePath, Buffer.from(base64, "base64"));
                } else {
                  const resp = await fetch(scene.voiceUrl);
                  const buf = Buffer.from(await resp.arrayBuffer());
                  fs.writeFileSync(voicePath, buf);
                }
              }

              sceneFiles.push({ scene, videoPath, voicePath });
            } else if (scene.arollImageUrl || scene.imageUrl) {
              const imgSource = scene.arollImageUrl || scene.imageUrl!;
              const imgPath = path.join(tmpDir, `img_${i}.png`);

              if (imgSource.startsWith("data:")) {
                const base64 = imgSource.replace(/^data:[^;]+;base64,/, "");
                fs.writeFileSync(imgPath, Buffer.from(base64, "base64"));
              } else {
                const resp = await fetch(imgSource);
                const buf = Buffer.from(await resp.arrayBuffer());
                fs.writeFileSync(imgPath, buf);
              }

              const videoPath = path.join(tmpDir, `aroll_${i}.mp4`);
              await runFFmpegWithTimeout([
                "-y", "-loop", "1", "-i", imgPath,
                "-c:v", "libx264", "-t", String(scene.duration),
                "-pix_fmt", "yuv420p", "-r", "30",
                videoPath,
              ], 30000);

              let voicePath: string | undefined;
              if (scene.voiceUrl) {
                voicePath = path.join(tmpDir, `voice_${i}.mp3`);
                if (scene.voiceUrl.startsWith("data:")) {
                  const base64 = scene.voiceUrl.replace(/^data:[^;]+;base64,/, "");
                  fs.writeFileSync(voicePath, Buffer.from(base64, "base64"));
                } else {
                  const resp = await fetch(scene.voiceUrl);
                  const buf = Buffer.from(await resp.arrayBuffer());
                  fs.writeFileSync(voicePath, buf);
                }
              }

              sceneFiles.push({ scene, videoPath, voicePath });
            }

            sendProgress("assembling", i + 1, allScenes.length, `Processing scene ${scene.sceneNumber}`);
          }

          if (sceneFiles.length === 0) {
            throw new Error("No scenes with video or image content to assemble");
          }

          // Create concat file for FFmpeg
          const concatPath = path.join(tmpDir, "concat.txt");
          const concatContent = sceneFiles.map(sf => `file '${sf.videoPath}'`).join("\n");
          fs.writeFileSync(concatPath, concatContent);

          // Step 1: Concatenate all A-roll videos
          const concatVideoPath = path.join(tmpDir, "concat_video.mp4");
          const concatResult = await runFFmpegWithTimeout([
            "-y", "-f", "concat", "-safe", "0", "-i", concatPath,
            "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-an",
            concatVideoPath,
          ], 120000);

          if (!concatResult.success) {
            throw new Error(`Video concatenation failed: ${concatResult.stderr}`);
          }

          // Step 2: Mix all voice audio tracks
          const voiceFiles = sceneFiles.filter(sf => sf.voicePath);
          let audioPath: string | undefined;

          if (voiceFiles.length > 0) {
            let currentAudioPath = voiceFiles[0].voicePath!;

            for (let v = 1; v < voiceFiles.length; v++) {
              const nextAudioPath = path.join(tmpDir, `mixed_audio_${v}.mp3`);
              await runFFmpegWithTimeout([
                "-y", "-i", currentAudioPath,
                "-i", voiceFiles[v].voicePath!,
                "-filter_complex", "[0:a][1:a]concat=n=2:v=0:a=1[out]",
                "-map", "[out]",
                "-c:a", "aac", "-b:a", "128k",
                nextAudioPath,
              ], 30000);

              currentAudioPath = nextAudioPath;
            }

            audioPath = currentAudioPath;
          }

          // Step 3: Combine video + audio
          if (audioPath) {
            await runFFmpegWithTimeout([
              "-y", "-i", concatVideoPath,
              "-i", audioPath,
              "-c:v", "copy", "-c:a", "aac",
              "-shortest",
              outputPath,
            ], 60000);
          } else {
            fs.copyFileSync(concatVideoPath, outputPath);
          }

          // Read the final video and return as base64
          const finalVideo = fs.readFileSync(outputPath);
          const finalBase64 = finalVideo.toString("base64");
          const finalVideoUrl = `data:video/mp4;base64,${finalBase64}`;

          // Clean up temp directory
          try {
            fs.rmSync(tmpDir, { recursive: true, force: true });
          } catch { /* ignore cleanup errors */ }

          sendEvent({ type: "step_complete", step: "assembling" });
          sendEvent({ type: "pipeline_complete", finalVideoUrl, storyboard });

        } catch (err: any) {
          sendError("assembling", err.message);
        }

      } catch (err: any) {
        sendError("pipeline", err.message);
      }

      res.end();
    } catch (error: any) {
      console.error("Pipeline error:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Pipeline failed: " + error.message });
      }
    }
  });

  // ── Health check (used by Railway for readiness probes) ────────────
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  return httpServer;
}

// Helper function to get image dimensions for aspect ratio
function getImageDimensions(aspectRatio: string): { width: number; height: number } {
  switch (aspectRatio) {
    case "portrait":
      return { width: 576, height: 1024 };
    case "square":
      return { width: 1024, height: 1024 };
    case "landscape":
    default:
      return { width: 1024, height: 576 };
  }
}

// Helper to get fal.ai image size format
// fal.ai expects: 'square_hd', 'square', 'portrait_4_3', 'portrait_16_9', 'landscape_4_3', 'landscape_16_9'
function getFalImageSize(aspectRatio: string): string {
  switch (aspectRatio) {
    case "portrait":
      return "portrait_16_9";
    case "square":
      return "square";
    case "landscape":
    default:
      return "landscape_16_9";
  }
}

// Helper to get OpenAI image size format
function getOpenAIImageSize(aspectRatio: string): string {
  switch (aspectRatio) {
    case "portrait":
      return "1024x1792";
    case "square":
      return "1024x1024";
    case "landscape":
    default:
      return "1792x1024";
  }
}

// Image generation helper functions
async function generateImageWithFal(
  prompt: string,
  apiKey: string,
  aspectRatio: string,
  referenceImageUrls: string[] = [],
  negativePrompt: string = ""
): Promise<string> {
  // If reference images are provided, use IP-Adapter for style/character consistency
  // Otherwise use the fast flux/schnell model
  const hasReferenceImages = referenceImageUrls.length > 0;

  if (hasReferenceImages) {
    // Use flux with IP-Adapter for reference image support
    // This allows maintaining character/style consistency across scenes
    console.log(`Using IP-Adapter with ${referenceImageUrls.length} reference image(s)`);

    const requestBody: any = {
      prompt,
      image_size: getFalImageSize(aspectRatio),
      num_inference_steps: 28,
      num_images: 1,
      enable_safety_checker: true,
      guidance_scale: 3.5,
      // IP-Adapter settings for reference images
      ip_adapter: {
        ip_adapter_image_url: referenceImageUrls[0], // Primary reference
        ip_adapter_scale: 0.7, // Balance between reference and prompt
        ip_adapter_mask_image_url: null,
      },
    };

    // Add negative prompt if provided (helps prevent misinterpretations)
    if (negativePrompt) {
      requestBody.negative_prompt = negativePrompt;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000); // 2 minute timeout

    try {
      const response = await fetch("https://fal.run/fal-ai/flux-lora-general", {
        method: "POST",
        headers: {
          "Authorization": `Key ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("fal.ai IP-Adapter error details:", errorText);
        // Fall back to regular generation if IP-Adapter fails
        console.log("Falling back to standard generation...");
        return generateImageWithFalStandard(prompt, apiKey, aspectRatio, negativePrompt);
      }

      const data = await response.json();
      return data.images?.[0]?.url || "";
    } finally {
      clearTimeout(timeout);
    }
  }

  // Standard generation without reference images
  return generateImageWithFalStandard(prompt, apiKey, aspectRatio, negativePrompt);
}

// Standard fal.ai generation without IP-Adapter
async function generateImageWithFalStandard(
  prompt: string,
  apiKey: string,
  aspectRatio: string,
  negativePrompt: string = ""
): Promise<string> {
  const requestBody: any = {
    prompt,
    image_size: getFalImageSize(aspectRatio),
    num_inference_steps: 4,
    num_images: 1,
    enable_safety_checker: true,
  };

  // Add negative prompt if provided
  if (negativePrompt) {
    requestBody.negative_prompt = negativePrompt;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000); // 2 minute timeout

  try {
    const response = await fetch("https://fal.run/fal-ai/flux/schnell", {
      method: "POST",
      headers: {
        "Authorization": `Key ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("fal.ai error details:", errorText);
      throw new Error(`fal.ai API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return data.images?.[0]?.url || "";
  } finally {
    clearTimeout(timeout);
  }
}

async function generateImageWithOpenAI(prompt: string, apiKey: string, aspectRatio: string): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "dall-e-3",
      prompt,
      n: 1,
      size: getOpenAIImageSize(aspectRatio),
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.data?.[0]?.url || "";
}

async function generateImageWithStability(prompt: string, apiKey: string, aspectRatio: string): Promise<string> {
  const { width, height } = getImageDimensions(aspectRatio);
  const response = await fetch(
    "https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image",
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        text_prompts: [{ text: prompt, weight: 1 }],
        cfg_scale: 7,
        height,
        width,
        samples: 1,
        steps: 30,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Stability API error: ${response.status}`);
  }

  const data = await response.json();
  const base64 = data.artifacts?.[0]?.base64;
  return base64 ? `data:image/png;base64,${base64}` : "";
}

async function generateImageWithReplicate(prompt: string, apiKey: string, aspectRatio: string): Promise<string> {
  const { width, height } = getImageDimensions(aspectRatio);
  // Start prediction
  const response = await fetch("https://api.replicate.com/v1/predictions", {
    method: "POST",
    headers: {
      "Authorization": `Token ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      version: "39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b",
      input: {
        prompt,
        width,
        height,
        num_outputs: 1,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Replicate API error: ${response.status}`);
  }

  const prediction = await response.json();
  
  // Poll for result
  let result = prediction;
  while (result.status !== "succeeded" && result.status !== "failed") {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const pollResponse = await fetch(result.urls.get, {
      headers: { "Authorization": `Token ${apiKey}` },
    });
    result = await pollResponse.json();
  }

  if (result.status === "failed") {
    throw new Error("Replicate prediction failed");
  }

  return result.output?.[0] || "";
}

// Ideogram aspect ratio mapping
function getIdeogramAspectRatio(aspectRatio: string): string {
  switch (aspectRatio) {
    case "portrait": return "9x16";
    case "square": return "1x1";
    case "landscape":
    default: return "16x9";
  }
}

async function generateImageWithIdeogram(
  prompt: string,
  apiKey: string,
  aspectRatio: string,
  negativePrompt: string = "",
  referenceImageUrls: string[] = [],
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);

  try {
    const hasReferenceImages = referenceImageUrls.length > 0;

    console.log(`\n[Ideogram] Generating image with aspect_ratio=${getIdeogramAspectRatio(aspectRatio)}, has_negative=${!!negativePrompt}, ref_images=${referenceImageUrls.length}, mode=${hasReferenceImages ? 'multipart' : 'json'}`);

    let response: globalThis.Response;

    if (hasReferenceImages) {
      // Multipart form-data mode — needed for image file uploads
      const formData = new FormData();
      formData.append("prompt", prompt);
      formData.append("aspect_ratio", getIdeogramAspectRatio(aspectRatio));
      formData.append("style_type", "REALISTIC");
      formData.append("rendering_speed", "DEFAULT");

      if (negativePrompt) {
        formData.append("negative_prompt", negativePrompt);
      }

      // First reference image → character reference
      try {
        const charResponse = await fetch(referenceImageUrls[0]);
        if (charResponse.ok) {
          const charBuffer = Buffer.from(await charResponse.arrayBuffer());
          const contentType = charResponse.headers.get("content-type") || "image/jpeg";
          const ext = contentType.includes("png") ? "png" : "jpg";
          formData.append("character_reference_images", new Blob([charBuffer], { type: contentType }), `character_ref.${ext}`);
        }
      } catch (e) {
        console.warn("Failed to fetch character reference image:", e);
      }

      // Remaining → style references (up to 3)
      for (let i = 1; i < Math.min(referenceImageUrls.length, 4); i++) {
        try {
          const styleResponse = await fetch(referenceImageUrls[i]);
          if (styleResponse.ok) {
            const styleBuffer = Buffer.from(await styleResponse.arrayBuffer());
            const contentType = styleResponse.headers.get("content-type") || "image/jpeg";
            const ext = contentType.includes("png") ? "png" : "jpg";
            formData.append("style_reference_images", new Blob([styleBuffer], { type: contentType }), `style_ref_${i}.${ext}`);
          }
        } catch (e) {
          console.warn(`Failed to fetch style reference image ${i}:`, e);
        }
      }

      response = await fetch("https://api.ideogram.ai/v1/ideogram-v3/generate", {
        method: "POST",
        headers: { "Api-Key": apiKey },
        body: formData,
        signal: controller.signal,
      });
    } else {
      // JSON mode — simpler and more reliable when no image uploads needed
      const requestBody: Record<string, any> = {
        prompt,
        aspect_ratio: getIdeogramAspectRatio(aspectRatio),
        style_type: "REALISTIC",
        rendering_speed: "DEFAULT",
      };

      if (negativePrompt) {
        requestBody.negative_prompt = negativePrompt;
      }

      console.log(`[Ideogram] Request body:`, JSON.stringify(requestBody).slice(0, 200));

      response = await fetch("https://api.ideogram.ai/v1/ideogram-v3/generate", {
        method: "POST",
        headers: {
          "Api-Key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Ideogram API error:", response.status, errorText);
      throw new Error(`Ideogram API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log(`[Ideogram] Response keys:`, Object.keys(data));
    const imageUrl = data.data?.[0]?.url;
    if (!imageUrl) {
      console.error("[Ideogram] Unexpected response structure:", JSON.stringify(data).slice(0, 500));
      throw new Error("Ideogram returned no image URL");
    }

    console.log(`[Ideogram] Image generated successfully: ${imageUrl.slice(0, 80)}...`);
    return imageUrl;
  } finally {
    clearTimeout(timeout);
  }
}

// Helper function to download assets (handles both URLs and base64 data URIs)
async function downloadAsset(url: string, destPath: string): Promise<void> {
  const fs = await import("fs/promises");

  if (url.startsWith("data:")) {
    // Handle base64 data URLs
    const matches = url.match(/^data:[^;]+;base64,(.+)$/);
    if (matches) {
      await fs.writeFile(destPath, Buffer.from(matches[1], "base64"));
    }
  } else {
    // Handle remote URLs
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to download asset: ${response.status}`);
    }
    const buffer = await response.arrayBuffer();
    await fs.writeFile(destPath, Buffer.from(buffer));
  }
}

// Video generation helper functions
type ProgressCallback = (step: string, detail?: string) => void;

// Helper to get video aspect ratio format for different providers
function getVideoAspectRatio(aspectRatio: string): string {
  switch (aspectRatio) {
    case "portrait":
      return "9:16";
    case "square":
      return "1:1";
    case "landscape":
    default:
      return "16:9";
  }
}

// Runway ML Gen-3 Alpha Turbo
async function generateVideoWithRunway(
  imageUrl: string,
  prompt: string,
  apiKey: string,
  aspectRatio: string,
  duration: number,
  onProgress: ProgressCallback
): Promise<string> {
  onProgress("Initiating Runway Gen-3", "Sending request...");

  // Start the generation task
  const response = await fetch("https://api.dev.runwayml.com/v1/image_to_video", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Runway-Version": "2024-11-06",
    },
    body: JSON.stringify({
      model: "gen3a_turbo",
      promptImage: imageUrl,
      promptText: prompt || "Subtle cinematic camera movement, high quality",
      duration: Math.min(Math.max(duration, 5), 10), // Runway supports 5-10 seconds
      ratio: getVideoAspectRatio(aspectRatio),
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Runway API error:", errorText);
    throw new Error(`Runway API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const taskId = data.id;

  if (!taskId) {
    throw new Error("No task ID returned from Runway");
  }

  onProgress("Processing video", "Waiting for Runway to generate...");

  // Poll for completion
  let attempts = 0;
  const maxAttempts = 120; // 2 minutes with 1 second intervals

  while (attempts < maxAttempts) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    attempts++;

    const statusResponse = await fetch(`https://api.dev.runwayml.com/v1/tasks/${taskId}`, {
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "X-Runway-Version": "2024-11-06",
      },
    });

    if (!statusResponse.ok) {
      continue; // Retry on transient errors
    }

    const status = await statusResponse.json();

    if (status.status === "SUCCEEDED") {
      onProgress("Video ready", "Download complete");
      return status.output?.[0] || "";
    } else if (status.status === "FAILED") {
      throw new Error(status.failure || "Runway video generation failed");
    }

    // Update progress
    if (attempts % 5 === 0) {
      onProgress("Processing video", `Still generating... (${attempts}s)`);
    }
  }

  throw new Error("Runway video generation timed out");
}

// Kling AI
async function generateVideoWithKling(
  imageUrl: string,
  prompt: string,
  apiKey: string,
  aspectRatio: string,
  duration: number,
  onProgress: ProgressCallback
): Promise<string> {
  onProgress("Initiating Kling AI", "Sending request...");

  // Kling uses a different API structure
  const response = await fetch("https://api.klingai.com/v1/videos/image2video", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model_name: "kling-v1",
      image: imageUrl,
      prompt: prompt || "Smooth cinematic motion",
      duration: String(Math.min(duration, 5)), // Kling typically supports up to 5 seconds
      aspect_ratio: getVideoAspectRatio(aspectRatio),
      mode: "std", // standard mode
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Kling API error:", errorText);
    throw new Error(`Kling API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const taskId = data.data?.task_id;

  if (!taskId) {
    throw new Error("No task ID returned from Kling");
  }

  onProgress("Processing video", "Waiting for Kling to generate...");

  // Poll for completion
  let attempts = 0;
  const maxAttempts = 180; // 3 minutes

  while (attempts < maxAttempts) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    attempts++;

    const statusResponse = await fetch(`https://api.klingai.com/v1/videos/image2video/${taskId}`, {
      headers: {
        "Authorization": `Bearer ${apiKey}`,
      },
    });

    if (!statusResponse.ok) {
      continue;
    }

    const status = await statusResponse.json();
    const taskStatus = status.data?.task_status;

    if (taskStatus === "succeed") {
      onProgress("Video ready", "Download complete");
      const videoUrl = status.data?.task_result?.videos?.[0]?.url;
      if (!videoUrl) {
        throw new Error("No video URL in Kling response");
      }
      return videoUrl;
    } else if (taskStatus === "failed") {
      throw new Error(status.data?.task_status_msg || "Kling video generation failed");
    }

    if (attempts % 5 === 0) {
      onProgress("Processing video", `Still generating... (${attempts}s)`);
    }
  }

  throw new Error("Kling video generation timed out");
}

// Luma Dream Machine
async function generateVideoWithLuma(
  imageUrl: string,
  prompt: string,
  apiKey: string,
  aspectRatio: string,
  duration: number,
  onProgress: ProgressCallback
): Promise<string> {
  onProgress("Initiating Luma Dream Machine", "Sending request...");

  const response = await fetch("https://api.lumalabs.ai/dream-machine/v1/generations", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt: prompt || "Cinematic camera movement, smooth motion",
      aspect_ratio: getVideoAspectRatio(aspectRatio),
      keyframes: {
        frame0: {
          type: "image",
          url: imageUrl,
        },
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Luma API error:", errorText);
    throw new Error(`Luma API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const generationId = data.id;

  if (!generationId) {
    throw new Error("No generation ID returned from Luma");
  }

  onProgress("Processing video", "Waiting for Luma to generate...");

  // Poll for completion
  let attempts = 0;
  const maxAttempts = 180; // 3 minutes

  while (attempts < maxAttempts) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    attempts++;

    const statusResponse = await fetch(`https://api.lumalabs.ai/dream-machine/v1/generations/${generationId}`, {
      headers: {
        "Authorization": `Bearer ${apiKey}`,
      },
    });

    if (!statusResponse.ok) {
      continue;
    }

    const status = await statusResponse.json();

    if (status.state === "completed") {
      onProgress("Video ready", "Download complete");
      const videoUrl = status.assets?.video;
      if (!videoUrl) {
        throw new Error("No video URL in Luma response");
      }
      return videoUrl;
    } else if (status.state === "failed") {
      throw new Error(status.failure_reason || "Luma video generation failed");
    }

    if (attempts % 5 === 0) {
      onProgress("Processing video", `Still generating... (${attempts}s)`);
    }
  }

  throw new Error("Luma video generation timed out");
}
