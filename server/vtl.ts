/**
 * Visual Translation Layer (VTL)
 *
 * Bridges Muse StoryFinding emotion cues and Veo/Gemini prompt language.
 * Classifies visceral cues as GREEN (pass-through), YELLOW (rewrite), or RED (workaround),
 * then appends the phase-appropriate color grade and negative prompts.
 *
 * Reference: VISUAL_TRANSLATION_LAYER.md
 */

// --- Types ---

export type VtlRating = "GREEN" | "YELLOW" | "RED";

export type StoryPhase = "hook" | "conflict" | "initiation" | "journey" | "resolution" | "jab";

export interface VtlCue {
  id: string;
  rating: VtlRating;
  emotion: string;
  /** Regex patterns that match this cue in a Muse mapping or image prompt */
  patterns: RegExp[];
  /** For YELLOW: the Veo-safe alternative prompt fragment */
  veoAlternative?: string;
  /** For RED: the workaround composition */
  workaround?: string;
  /** Which body parts are involved (drives negative prompt selection) */
  bodyParts: ("face" | "hands" | "two-person")[];
}

export interface VtlResult {
  /** The translated prompt text (original, rewritten, or workaround) */
  visual: string;
  /** Color grade string for the current story phase */
  grade: string;
  /** Negative prompt fragments to append */
  negatives: string;
  /** Which cue was matched, if any */
  matchedCue: VtlCue | null;
  /** Whether a translation was applied */
  translated: boolean;
}

// --- Color Grades ---

const COLOR_GRADES: Record<StoryPhase, { name: string; prompt: string }> = {
  hook: {
    name: "Oppressive Dawn",
    prompt: "color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks",
  },
  conflict: {
    name: "Oppressive Dawn",
    prompt: "color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks",
  },
  initiation: {
    name: "Vindicated Clarity",
    prompt: "color grade: soft warm shadows with lifted blacks, natural amber midtones, gentle golden highlights, balanced saturation, clear contrast, hopeful atmosphere",
  },
  journey: {
    name: "Vindicated Clarity",
    prompt: "color grade: soft warm shadows with lifted blacks, natural amber midtones, gentle golden highlights, balanced saturation, clear contrast, hopeful atmosphere",
  },
  resolution: {
    name: "Confident Home",
    prompt: "color grade: rich earthy shadows, inviting golden midtones, soft blooming highlights, rich natural saturation, soft cinematic contrast, peaceful warm atmosphere",
  },
  jab: {
    name: "Confident Home",
    prompt: "color grade: rich earthy shadows, inviting golden midtones, soft blooming highlights, rich natural saturation, soft cinematic contrast, peaceful warm atmosphere",
  },
};

// --- Negative Prompt Banks ---

const NEGATIVE_FACE = "no exaggerated expressions, no dramatic makeup, no theatrical lighting, natural skin texture";
const NEGATIVE_HANDS = "no latex gloves, no surgical gloves, bare natural hands with visible skin texture, no medical setting";
const NEGATIVE_TWO_PERSON = "no physical contact between figures, natural spacing, no coordinated gestures";

// --- Cue Database ---

const CUES: VtlCue[] = [
  // ===== GREEN (pass-through) =====
  { id: "G01", rating: "GREEN", emotion: "clinical disappointment", patterns: [/tired\s+face.*(?:reflected|reflection).*(?:glass|screen|appliance)/i, /(?:reflection|reflected).*dark.*glass/i], bodyParts: ["face"] },
  { id: "G02", rating: "GREEN", emotion: "isolation", patterns: [/hunched.*desk.*(?:laptop|screen)\s*glow/i, /(?:lit|illuminated)\s+(?:only\s+)?by\s+(?:laptop|screen|monitor)/i], bodyParts: ["face"] },
  { id: "G03", rating: "GREEN", emotion: "relief", patterns: [/shoulders?\s+less\s+hunched/i, /moves?\s+with\s+less\s+defeat/i, /relaxed\s+posture/i], bodyParts: [] },
  { id: "G04", rating: "GREEN", emotion: "setback/panic", patterns: [/forehead.*(?:pressed|against).*(?:hands|steering)/i, /(?:steering\s+wheel|car\s+interior).*eyes?\s+closed/i], bodyParts: ["face"] },
  { id: "G05", rating: "GREEN", emotion: "quiet presence", patterns: [/looking\s+(?:directly\s+)?at\s+camera.*no\s+(?:smile|performance)/i, /direct\s+(?:eye\s+)?contact.*no\s+smile/i], bodyParts: ["face"] },
  { id: "G06", rating: "GREEN", emotion: "silence after bad news", patterns: [/static\s+composition.*(?:breathing\s+room|absence)/i, /absence\s+of\s+movement/i], bodyParts: [] },
  { id: "G07", rating: "GREEN", emotion: "environmental transformation", patterns: [/same\s+(?:location|room|space)\s+relit/i, /harsh\s+to\s+golden/i, /(?:location|environment).*(?:warmer|golden)\s+(?:light|grade)/i], bodyParts: [] },
  { id: "G08", rating: "GREEN", emotion: "discovery", patterns: [/face\s+lit\s+by\s+screen.*leaning\s+forward/i, /leaning\s+forward.*screen\s+(?:light|glow)/i], bodyParts: ["face"] },
  { id: "G09", rating: "GREEN", emotion: "compassion", patterns: [/slight\s+head\s+tilt.*(?:eye\s+)?contact/i, /head\s+tilt.*direct/i], bodyParts: ["face"] },
  { id: "G10", rating: "GREEN", emotion: "public exposure", patterns: [/wide\s+shot.*person\s+among\s+others/i, /(?:crowd|group|others).*wide/i], bodyParts: [] },
  { id: "G11", rating: "GREEN", emotion: "cautious hope", patterns: [/(?:studying|looking\s+at)\s+(?:themselves|herself|himself)\s+in\s+mirror/i, /mirror.*hand\s+near\s+face/i], bodyParts: ["face"] },

  // ===== YELLOW (rewrite) =====
  {
    id: "Y01", rating: "YELLOW", emotion: "nervous decision",
    patterns: [/hand\s+hovering.*phone/i, /finger\s+trembling/i, /trembling.*finger/i],
    veoAlternative: "Close-up of phone on table, warm side-light, hand resting nearby, contemplative mood",
    bodyParts: ["hands"],
  },
  {
    id: "Y02", rating: "YELLOW", emotion: "bad news received",
    patterns: [/face\s+frozen\s+mid[- ]smile/i, /coffee\s+cup\s+suspended/i],
    veoAlternative: "Person sitting still at table, coffee cup untouched, soft focus background, blank expression, overhead light",
    bodyParts: ["face"],
  },
  {
    id: "Y03", rating: "YELLOW", emotion: "realizes the truth",
    patterns: [/hand\s+covering\s+mouth.*eyes?\s+wide/i, /eyes?\s+wide.*body\s+frozen/i],
    veoAlternative: "Person still, hand near face, eyes focused on something off-camera, natural window light",
    bodyParts: ["face", "hands"],
  },
  {
    id: "Y04", rating: "YELLOW", emotion: "suppressed anger",
    patterns: [/fingers?\s+digging\s+into\s+palms?/i, /wedding\s+ring.*fluorescent/i],
    veoAlternative: "Tight framing on folded hands in lap, ring visible, harsh overhead lighting, clinical atmosphere",
    bodyParts: ["hands"],
  },
  {
    id: "Y05", rating: "YELLOW", emotion: "being gaslit",
    patterns: [/jaw\s+(?:visibly\s+)?clenched.*throat/i, /throat\s+working.*swallows?\s+words/i],
    veoAlternative: "Profile shot, downcast eyes, tense posture, authority figure blurred in background",
    bodyParts: ["face"],
  },
  {
    id: "Y06", rating: "YELLOW", emotion: "tension/control",
    patterns: [/knuckles?\s+white.*grip/i, /grip\s+loosens/i, /white\s+(?:knuckle|grip)/i],
    veoAlternative: "Close-up of hand holding glass, firm grip, kitchen counter, pre-dawn light",
    bodyParts: ["hands"],
  },
  {
    id: "Y07", rating: "YELLOW", emotion: "making a choice",
    patterns: [/fingers?\s+trembling\s+over\s+button/i, /ring\s+catches\s+screen\s+light/i],
    veoAlternative: "Close-up of laptop screen with cursor on button, face reflected in screen glass, dim room",
    bodyParts: ["hands", "face"],
  },
  {
    id: "Y08", rating: "YELLOW", emotion: "surprise at progress",
    patterns: [/clothes?\s+fit\s+differently/i, /hands?\s+check\s+waistband/i],
    veoAlternative: "Person standing, looking down with soft expression, natural morning light, bedroom setting",
    bodyParts: ["face"],
  },
  {
    id: "Y09", rating: "YELLOW", emotion: "self-assessment",
    patterns: [/hand\s+resting\s+on\s+abdomen/i, /not\s+sucking\s+in.*(?:noticing|aware)/i],
    veoAlternative: "Person standing near mirror, relaxed posture, hand at side, neutral expression, warm light",
    bodyParts: ["face"],
  },
  {
    id: "Y10", rating: "YELLOW", emotion: "unexpected emotion",
    patterns: [/tears?\s+streaming/i, /hasn'?t\s+realized.*crying/i, /crying.*hasn'?t\s+realized/i],
    veoAlternative: "Person's face in blue-white screen light, glistening eyes, soft focus, intimate framing",
    bodyParts: ["face"],
  },
  {
    id: "Y11", rating: "YELLOW", emotion: "transformation callback",
    patterns: [/same\s+(?:surface\s+)?reflection.*(?:rested|doesn'?t\s+flinch)/i],
    veoAlternative: "Same composition as opening shot but warmer color grade, relaxed posture, golden light replacing harsh light",
    bodyParts: ["face"],
  },
  {
    id: "Y12", rating: "YELLOW", emotion: "reassurance received",
    patterns: [/reading\s+text.*jaw\s+unclenches/i, /jaw\s+unclenches/i],
    veoAlternative: "Person looking at phone in hand, slight exhale, softening posture, golden hour light through car window",
    bodyParts: ["face"],
  },
  {
    id: "Y13", rating: "YELLOW", emotion: "recognition",
    patterns: [/knowing\s+nod/i, /eye\s+contact\s+unwavering/i],
    veoAlternative: "Portrait, soft neutral background, direct warm gaze, slight warmth in expression",
    bodyParts: ["face"],
  },

  // ===== RED (workaround) =====
  {
    id: "R01", rating: "RED", emotion: "objects exchanged",
    patterns: [/handing\s+over/i, /(?:passing|exchanging)\s+(?:document|keys|object)/i],
    workaround: "Object now sitting on surface, result of the exchange visible, no hands in contact with each other",
    bodyParts: ["hands", "two-person"],
  },
  {
    id: "R02", rating: "RED", emotion: "hands shaking",
    patterns: [/(?:trembling|shaking)\s+hands?\b/i, /hands?\s+(?:trembling|shaking)\b/i],
    workaround: "Static hand shot, slight tension in finger positioning, or skip hands entirely and show face with tense posture",
    bodyParts: ["hands"],
  },
  {
    id: "R03", rating: "RED", emotion: "lip quivering",
    patterns: [/lip\s+(?:quiver|trembl)/i, /(?:quiver|trembl).*lip/i],
    workaround: "Tight framing on eyes, lighting and gaze carry the emotion, mouth not visible or in shadow",
    bodyParts: ["face"],
  },
  {
    id: "R04", rating: "RED", emotion: "jaw clenched",
    patterns: [/jaw\s+clenched/i, /visible\s+jaw\s+tension/i, /clenched\s+jaw/i],
    workaround: "Profile shot emphasizing neck and shoulder tension, jawline in shadow",
    bodyParts: ["face"],
  },
  {
    id: "R05", rating: "RED", emotion: "fingers drumming",
    patterns: [/fingers?\s+drumming/i, /drumming\s+fingers?/i, /(?:tapping|drumming)\s+(?:on\s+)?(?:table|desk|surface)/i],
    workaround: "Hand resting but tense on surface, cluttered desk and harsh light carry the nervous energy",
    bodyParts: ["hands"],
  },
  {
    id: "R06", rating: "RED", emotion: "close physical interaction",
    patterns: [/(?:two|2)\s+(?:people|persons?|figures?).*(?:close|touching|embracing)/i, /(?:hugging|holding\s+hands|embracing)/i, /emotional\s+proximity.*coordinated/i],
    workaround: "Wide shot with depth separation between figures, or cross-cut between individual shots",
    bodyParts: ["two-person"],
  },
  {
    id: "R07", rating: "RED", emotion: "throat working/swallowing",
    patterns: [/throat\s+working/i, /visible\s+swallow/i, /swallowing.*suppression/i],
    workaround: "Profile silhouette, downcast posture, tight collar or neckline visible, sound design handles the rest",
    bodyParts: ["face"],
  },
];

// --- Core Functions ---

/**
 * Classify a prompt or Muse cue text against the VTL database.
 * Returns the first matching cue, or null if no match.
 */
export function classifyCue(text: string): VtlCue | null {
  for (const cue of CUES) {
    for (const pattern of cue.patterns) {
      if (pattern.test(text)) {
        return cue;
      }
    }
  }
  return null;
}

/**
 * Get the color grade string for a story phase.
 */
export function getColorGrade(phase: StoryPhase): string {
  return COLOR_GRADES[phase]?.prompt ?? COLOR_GRADES.hook.prompt;
}

/**
 * Get the color grade name for a story phase.
 */
export function getColorGradeName(phase: StoryPhase): string {
  return COLOR_GRADES[phase]?.name ?? COLOR_GRADES.hook.name;
}

/**
 * Build negative prompt string based on which body parts are in the shot.
 */
export function getNegativePrompts(bodyParts: ("face" | "hands" | "two-person")[]): string {
  const parts: string[] = [];
  if (bodyParts.includes("face")) parts.push(NEGATIVE_FACE);
  if (bodyParts.includes("hands")) parts.push(NEGATIVE_HANDS);
  if (bodyParts.includes("two-person")) parts.push(NEGATIVE_TWO_PERSON);
  return parts.join(". ");
}

/**
 * Detect which body parts are referenced in a prompt (for prompts that don't match a specific cue).
 */
export function detectBodyParts(text: string): ("face" | "hands" | "two-person")[] {
  const parts: ("face" | "hands" | "two-person")[] = [];
  if (/\b(?:face|eyes?|portrait|close[- ]?up|expression|gaze|glistening|forehead|cheek)\b/i.test(text)) {
    parts.push("face");
  }
  if (/\b(?:hand|finger|knuckle|palm|grip|fist|wrist)\b/i.test(text)) {
    parts.push("hands");
  }
  if (/\b(?:two\s+(?:people|persons?|figures?)|couple|together|facing\s+each\s+other)\b/i.test(text)) {
    parts.push("two-person");
  }
  return parts;
}

/**
 * Translate a Muse visceral cue (or raw image prompt) for Veo/Gemini.
 *
 * This is the main entry point. It:
 * 1. Classifies the input against the 31 known cues
 * 2. Applies the appropriate translation (pass-through, rewrite, or workaround)
 * 3. Appends the phase-appropriate color grade
 * 4. Builds the negative prompt based on body parts detected
 *
 * If no cue matches, it still appends grade and negatives based on detected body parts.
 */
export function translateForVeo(promptText: string, storyPhase: StoryPhase): VtlResult {
  const cue = classifyCue(promptText);

  let visual: string;
  let translated = false;

  if (cue) {
    switch (cue.rating) {
      case "GREEN":
        // Pass through the original prompt
        visual = promptText;
        break;
      case "YELLOW":
        // Replace with Veo-safe alternative
        visual = cue.veoAlternative!;
        translated = true;
        break;
      case "RED":
        // Use workaround composition
        visual = cue.workaround!;
        translated = true;
        break;
    }
  } else {
    // No cue match: pass through as-is
    visual = promptText;
  }

  const grade = getColorGrade(storyPhase);
  const bodyParts = cue ? cue.bodyParts : detectBodyParts(promptText);
  const negatives = getNegativePrompts(bodyParts);

  return {
    visual,
    grade,
    negatives,
    matchedCue: cue,
    translated,
  };
}

/**
 * Apply the full VTL translation to a prompt, returning the assembled string
 * ready for Gemini/Veo. This combines the visual, grade, and negatives into
 * a single prompt string.
 */
export function applyVtl(promptText: string, storyPhase: StoryPhase): string {
  const result = translateForVeo(promptText, storyPhase);

  const parts = [result.visual];

  // Append color grade if not already present
  if (!result.visual.toLowerCase().includes("color grade:")) {
    parts.push(result.grade);
  }

  // Append negatives if we have any
  if (result.negatives) {
    parts.push(result.negatives);
  }

  return parts.join(". ");
}

/**
 * Map a section name (from the storyboard) to a story phase.
 * Handles common section naming patterns from the pipeline.
 */
export function inferStoryPhase(sectionName: string, sectionIndex: number, totalSections: number): StoryPhase {
  const name = sectionName.toLowerCase();

  // Direct name matches
  if (/\bhook\b/.test(name) || /\bopener\b/.test(name) || /\bintro\b/.test(name)) return "hook";
  if (/\bconflict\b/.test(name) || /\bproblem\b/.test(name) || /\bpain\b/.test(name) || /\bstruggle\b/.test(name)) return "conflict";
  if (/\binitiation\b/.test(name) || /\bdiscovery\b/.test(name) || /\bturning\s+point\b/.test(name)) return "initiation";
  if (/\bjourney\b/.test(name) || /\btransformation\b/.test(name) || /\bprogress\b/.test(name)) return "journey";
  if (/\bresolution\b/.test(name) || /\bpayoff\b/.test(name) || /\bresult\b/.test(name) || /\boutcome\b/.test(name)) return "resolution";
  if (/\bjab\b/.test(name) || /\bcta\b/.test(name) || /\bcall\s+to\s+action\b/.test(name) || /\bclose\b/.test(name)) return "jab";

  // Position-based fallback (Hype Jet 8.2 timing)
  if (totalSections <= 0) return "hook";

  const position = sectionIndex / totalSections;

  if (position < 0.05) return "hook";       // First 5%
  if (position < 0.30) return "conflict";    // 5-30%
  if (position < 0.50) return "initiation";  // 30-50%
  if (position < 0.70) return "journey";     // 50-70%
  if (position < 0.85) return "resolution";  // 70-85%
  return "jab";                              // 85-100%
}

/**
 * Bulk translate all image prompts in a storyboard section's scenes.
 * Returns a new scenes array with translated imagePrompts and per-shot imagePrompts.
 */
export function translateStoryboardSection(
  scenes: Array<{
    imagePrompt?: string;
    shots?: Array<{ imagePrompt?: string; [key: string]: any }>;
    [key: string]: any;
  }>,
  storyPhase: StoryPhase,
): typeof scenes {
  return scenes.map((scene) => {
    const translatedScene = { ...scene };

    if (scene.imagePrompt) {
      translatedScene.imagePrompt = applyVtl(scene.imagePrompt, storyPhase);
    }

    if (scene.shots && Array.isArray(scene.shots)) {
      translatedScene.shots = scene.shots.map((shot) => {
        if (shot.imagePrompt) {
          return { ...shot, imagePrompt: applyVtl(shot.imagePrompt, storyPhase) };
        }
        return shot;
      });
    }

    return translatedScene;
  });
}
