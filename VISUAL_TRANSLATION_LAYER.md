# Visual Translation Layer Spec

The bridge between Muse StoryFinding (story-level emotion) and Veo3 (visual generation prompts).

Muse mappings are written for human readers and scriptwriters. They describe what a character *does* physically. AI video generators interpret these literally and crank them to max. This layer compiles story cues into visual language that produces usable output.

---

## How It Works

```
Muse Story Engine
    ↓ emotion-to-physical mapping (for VO/script)
    ↓
Visual Translation Layer ← YOU ARE HERE
    ↓ atmosphere + composition language (for Veo)
    ↓
Veo3 Prompt
```

The VO/script keeps the original Muse mapping. The visual prompt gets the translated version. Same emotional beat, two different languages.

---

## Rules

1. **Describe the frame, not the action.** Tell Veo what the camera sees at one instant. Not what the body does over time.
2. **Atmosphere over choreography.** Lighting, composition, and mood carry emotion better than specific physical gestures in AI video.
3. **One prop per shot, max.** Multiple meaningful props in one frame compete for attention and confuse generation.
4. **Skip micro-expressions.** Veo can't do subtle mouth/jaw/throat movements. Use posture, framing, and lighting instead.
5. **Two-person scenes get depth separation.** Never ask Veo for coordinated physical interaction. Use wide shots with blur, or cut between singles.
6. **Color grade carries 40% of the emotion.** Always include the phase-appropriate grade (Oppressive Dawn / Vindicated Clarity / Confident Home or project equivalent).

---

## Classification System

Every Muse visceral cue gets one of three ratings before it hits Veo:

| Rating | Meaning | Action |
|--------|---------|--------|
| GREEN | Veo handles it as-is | Pass through, append color grade |
| YELLOW | Concept is right, language is wrong | Swap to Veo-safe alternative |
| RED | Current AI video can't do this | Route to workaround (different shot, or let VO/sound carry it) |

---

## GREEN — Pass Through (11 cues)

These describe atmosphere, environment, or simple single-person compositions. Append color grade and send.

| ID | Emotion | Muse Mapping | Notes |
|----|---------|-------------|-------|
| G01 | Clinical disappointment | Tired face reflected in dark appliance glass | Works because it's composition, not expression |
| G02 | Isolation | Person hunched at desk, face lit only by laptop glow | Single light source + posture = reliable |
| G03 | Relief | Shoulders less hunched, moves with less defeat | Posture-based, Veo handles posture well |
| G04 | Setback/panic | Forehead pressed against hands on steering wheel, eyes closed | Static pose, car interior grounds it |
| G05 | Quiet presence | Looking directly at camera, no smile, no performance | Portrait-style, simplest possible composition |
| G06 | Silence after bad news | Static composition, breathing room, absence of movement | Atmospheric, Veo excels here |
| G07 | Environmental transformation | Same location relit (harsh to golden) | Color grade does the work |
| G08 | Discovery | Face lit by screen, leaning forward | Simple posture + screen light |
| G09 | Compassion | Slight head tilt, direct eye contact | Portrait, minimal action |
| G10 | Public exposure | Wide shot, person among others | Depth and scale, not interaction |
| G11 | Cautious hope | Person studying themselves in mirror, hand near face | Mirror shots are reliable compositions |

---

## YELLOW — Rewrite Required (13 cues)

Strip the choreography. Keep the composition and mood.

| ID | Emotion | Muse Mapping (VO/Script) | Veo Prompt (Visual) | Why the swap |
|----|---------|-------------------------|--------------------|----|
| Y01 | Nervous decision | Hand hovering over phone, finger trembling, ring catching light | Close-up of phone on table, warm side-light, hand resting nearby, contemplative mood | "Trembling finger" produces exaggerated shaking |
| Y02 | Bad news received | Face frozen mid-smile, coffee cup suspended between table and lips | Person sitting still at table, coffee cup untouched, soft focus background, blank expression, overhead light | "Suspended cup" is a motion freeze Veo can't hold |
| Y03 | Realizes the truth | Hand covering mouth, eyes wide, body frozen | Person still, hand near face, eyes focused on something off-camera, natural window light | "Eyes wide + hand on mouth" goes theatrical |
| Y04 | Suppressed anger | Fingers digging into palms, wedding ring catches fluorescent light | Tight framing on folded hands in lap, ring visible, harsh overhead lighting, clinical atmosphere | "Digging into palms" produces claw hands |
| Y05 | Being gaslit | Jaw visibly clenched, throat working as she swallows words | Profile shot, downcast eyes, tense posture, authority figure blurred in background | Jaw/throat movements = uncanny |
| Y06 | Tension/control | Knuckles white gripping object, grip loosens | Close-up of hand holding glass, firm grip, kitchen counter, pre-dawn light | "White knuckles loosening" is a motion sequence |
| Y07 | Making a choice | Fingers trembling over button, ring catches screen light | Close-up of laptop screen with cursor on button, face reflected in screen glass, dim room | Finger trembling + specific button = noise |
| Y08 | Surprise at progress | Clothes fit differently, hands check waistband | Person standing, looking down with soft expression, natural morning light, bedroom setting | "Checking waistband" produces awkward body positioning |
| Y09 | Self-assessment | Hand resting on abdomen, not sucking in, just noticing | Person standing near mirror, relaxed posture, hand at side, neutral expression, warm light | "Hand on abdomen" can produce medical/clinical results |
| Y10 | Unexpected emotion | Tears streaming, hasn't realized she's crying | Person's face in blue-white screen light, glistening eyes, soft focus, intimate framing | AI tears look fake, glistening eyes implies it |
| Y11 | Transformation callback | Same surface reflection, face rested, doesn't flinch | Same composition as opening shot but warmer color grade, relaxed posture, golden light replacing harsh light | Let the grade shift carry the transformation |
| Y12 | Reassurance received | Reading text, jaw unclenches | Person looking at phone in hand, slight exhale, softening posture, golden hour light through car window | "Jaw unclenches" is a micro-expression |
| Y13 | Recognition | Slightest knowing nod, eye contact unwavering | Portrait, soft neutral background, direct warm gaze, slight warmth in expression | "Knowing nod" is a motion Veo over-commits to |

---

## RED — Route to Workaround (7 cues)

Current AI video cannot produce these reliably. The emotion gets carried by VO, sound design, or a completely different shot composition.

| ID | Emotion | Muse Mapping | Failure Mode | Workaround |
|----|---------|-------------|-------------|-----------|
| R01 | Objects exchanged | Handing over document, keys, etc. | Two-person hand coordination = uncanny valley | Cut to: object now sitting on surface. Show the result, not the exchange. |
| R02 | Hands shaking (generic) | Trembling hands as primary subject | Exaggerates to full tremor | Static hand shot, slight tension in finger positioning. Or skip hands, show face with tense posture. |
| R03 | Lip quivering | Subtle lip movement expressing restraint | Micro-expression, mouth area goes uncanny | Tight framing on eyes. Lighting and gaze carry the emotion. |
| R04 | Jaw clenched | Visible jaw tension | Often produces gurning or exaggerated bite | Profile shot emphasizing neck/shoulder tension. Jawline in shadow. |
| R05 | Fingers drumming | Nervous energy through repetitive finger motion | Repetitive small movements go robotic | Hand resting but tense on surface. Environment (cluttered desk, harsh light) carries the nervous energy. |
| R06 | Close physical interaction | Two+ people in emotional proximity with coordinated action | Multi-person spatial relationships break | Wide shot with depth separation between figures. Or cross-cut between individual shots. |
| R07 | Throat working/swallowing | Visible swallow conveying suppression | Too anatomically specific | Profile silhouette, downcast posture, tight collar or neckline visible. Sound design handles the rest. |

---

## Color Grade Reference

Always include the phase-appropriate grade. The grade does 40% of the emotional work.

| Phase | Grade Name | Veo Prompt String |
|-------|-----------|------------------|
| HOOK, CONFLICT | Oppressive Dawn | "color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks" |
| INITIATION, JOURNEY | Vindicated Clarity | "color grade: soft warm shadows with lifted blacks, natural amber midtones, gentle golden highlights, balanced saturation, clear contrast, hopeful atmosphere" |
| RESOLUTION, JAB | Confident Home | "color grade: rich earthy shadows, inviting golden midtones, soft blooming highlights, rich natural saturation, soft cinematic contrast, peaceful warm atmosphere" |

---

## Prompt Assembly Order

When building a Veo prompt from Muse output:

```
1. Look up cue ID from Muse mapping
2. Check classification (GREEN / YELLOW / RED)
3. GREEN → use Muse mapping directly
   YELLOW → swap to Veo-safe alternative from this spec
   RED → use workaround composition
4. Append color grade for current story phase
5. Append visual style (from 9 styles in routes.ts)
6. Append aspect ratio framing guidance
7. Append negative constraints if needed ("no exaggerated expressions, no dramatic poses")
```

---

## Negative Prompt Bank

Append these when the cue involves any human body/face to clip the worst outputs:

**Always include for face shots:**
- no exaggerated expressions, no dramatic makeup, no theatrical lighting, natural skin texture

**Always include for hand shots:**
- no latex gloves, no surgical gloves, bare natural hands with visible skin texture, no medical setting

**Always include for two-person scenes:**
- no physical contact between figures, natural spacing, no coordinated gestures

---

## Integration Points

### In the Pipeline
```
Brief → Muse Story Engine → Format Router → Plugins
                                              ↓
                                    VISUAL TRANSLATION LAYER
                                              ↓
                                    Veo3 Prompt Generation
                                              ↓
                                    QA Gates → Human Checkpoint → Delivery
```

### In the Codebase
- This spec lives alongside `STORYFINDING_INTEGRATION.md`
- Implementation goes in `server/routes.ts` where the storyboard prompt is assembled (lines 1524-1610)
- The lookup table (GREEN/YELLOW/RED) can be a JSON map or a function that pattern-matches emotion keywords in the Muse output
- The `visceral-prompt` API endpoint (`POST /api/vsl/visceral-prompt`) from the StoryFinding integration plan is where this translation executes

### Data Flow
```typescript
// Pseudocode for the translation function
function translateForVeo(museCue: string, storyPhase: string): VeoPrompt {
  const cue = classifyCue(museCue);        // → GREEN | YELLOW | RED
  const visual = cue.rating === 'GREEN'
    ? museCue
    : cue.rating === 'YELLOW'
    ? cue.veoAlternative
    : cue.workaround;
  const grade = getColorGrade(storyPhase);  // → Oppressive Dawn | etc.
  const negatives = getNegativePrompts(cue.bodyParts);
  return { visual, grade, negatives };
}
```

---

## Validation Criteria

A translated prompt passes if:
1. No motion verbs (transitioning, moving, panning, flickering)
2. No micro-expression descriptions (lip quiver, jaw clench, throat working)
3. No multi-person physical coordination
4. Includes at least one environmental anchor
5. Includes color grade string
6. Single prop maximum per shot
7. Describes a frozen moment, not a sequence

---

## Generation Modes

The translation layer operates in two modes depending on whether the shot needs a consistent character.

### Mode 1: Environmental / VO-Driven

No face consistency required. Environmental shots, object close-ups, silhouettes, atmosphere. Most GREEN cues and RED workarounds live here.

- Text prompt only, no reference image
- Translation layer rewrites apply directly
- Color grade string + negative prompts appended

Use for: establishing shots, prop close-ups, environmental storytelling, silhouette tension shots, any frame where the character's specific face doesn't need to match other shots.

### Mode 2: Character-Driven

Face consistency required across multiple shots. Uses a reference image anchor.

**Pipeline:**
1. Generate one **hero portrait** from the character description (Muse character profile)
2. Store as the canonical reference for this character
3. Every subsequent character shot passes the hero as `referenceImageUrl` alongside the translated prompt
4. Gemini's `generateContent` accepts the reference as an `inlineData` part before the text prompt

**Prompt pattern for Mode 2:**
```
[reference image inline] + "Generate a single cinematic still image using the provided reference face. Keep the same woman's face consistent. [composition + grade + negatives]"
```

Use for: any shot where the character's face is visible and needs to match the hero portrait across scenes.

**Validated behavior (April 2026 test batch):**
- Face structure, hair, age, and bone structure hold across compositions
- Color grade shifts (Oppressive Dawn → Confident Home) work without breaking face consistency
- Outfit changes are acceptable and natural for transformation arcs
- The reference doesn't lock the pose or angle, only the face identity

---

## Test Results (April 12, 2026)

### Batch 1: Mode 1 (Translation Layer Validation)

9 images generated via `gemini-2.5-flash-image`. No reference images.

| Test | Question | Result | Finding |
|------|----------|--------|---------|
| 1 (Y10) | Do "glistening eyes" imply tears without fake streaks? | PASS | Subtle, believable moisture. No tear streaks. |
| 2 (Y03) | What's the right hand-to-face distance? | PASS | "Hand resting against cheek" = natural. Not theatrical. |
| 3 (R04) | Can profile silhouette carry tension? | PASS | Posture + rim lighting carries emotion without micro-expressions. |
| 4a vs 4b | Full vs short color grade strings | FULL WINS | Full strings produce more controlled shadows, contrast, and atmosphere. Short gets ballpark but loses precision. |
| 5a vs 5b | Effect of negative prompts on faces | NEGATIVES HELP | "No dramatic makeup, natural skin texture, photorealistic" shifts output toward documentary realism. Measurable difference. |
| 6a vs 6b | Before/after grade swap consistency | PARTIAL | Emotional contrast is clear. But without reference image, different woman generated each time. |

**Key learning from Batch 1:** Translation layer prompts work for composition and mood. But character consistency requires Mode 2.

### Batch 2: Mode 2 (Character Consistency)

4 images generated. 1 hero portrait + 3 compositions with hero as reference.

| Shot | Composition | Grade | Face Match | Usable? |
|------|------------|-------|------------|---------|
| Hero | Portrait, window light, gray athleisure | Neutral | Baseline | Yes |
| Comp 1 | Kitchen counter, pendant light, vitamins | Oppressive Dawn | YES | Yes |
| Comp 2 | Laptop glow, dark bedroom, close-up | Vindicated Clarity | YES | Yes |
| Comp 3 | Golden kitchen, cooking breakfast, relaxed | Confident Home | YES | Yes |

**Key learning from Batch 2:** Reference image anchoring solves face consistency across grade shifts and compositions. This is the production pipeline.

### Rules Confirmed

1. Always use **full color grade strings**, not shorthand
2. Always include **negative prompts** for face shots
3. **Mode 2 is mandatory** for any multi-shot character arc
4. **Mode 1 is fine** for environmental, prop, and silhouette shots
5. "Glistening eyes" is the validated Veo-safe alternative for tears
6. "Hand resting against cheek" is the validated distance for hand-near-face cues
7. Profile silhouettes are a proven workaround for jaw/throat micro-expressions
