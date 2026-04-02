# Storyfinding Integration Plan

## Overview

This document outlines how to integrate the Muse StoryFinding methodology into the VSL-Cinematic-Script-Generator. The goal is to shift from **storymaking** (generating fictional content) to **storyfinding** (discovering truth from real research).

---

## The Core Shift

### Before (Current Approach)
1. User describes business/product
2. AI generates fictional characters and story
3. AI creates storyboard with invented beats
4. Images are generated from manufactured scenarios

### After (Storyfinding Approach)
1. User inputs **real** character research (interviews, avatar data)
2. AI **scores** characters using the 5-dimension rubric
3. AI **validates** beats against consequence/pressure tests
4. Only **discovered** material becomes storyboard
5. Images are grounded in **real props, behaviors, environments**

---

## Character Scoring Engine

### The 5 Dimensions (1-5 scale each)

1. **DESIRE** - What do they *really* want emotionally?
   - 5: Deeply personal, purpose-rooted, identity-linked
   - 3: Practical, surface-level
   - 1: Unclear or externally imposed

2. **UNIQUENESS** - What makes them stand out?
   - 5: Instantly memorable, clear contrast (ex-con turned priest)
   - 3: Some flavor, not highly distinct
   - 1: Generic, common template

3. **MOTIVATION** - What pushes them to act?
   - 5: Acts from within, value-driven, consistent
   - 3: Shows belief but limited follow-through
   - 1: Passive, situational only

4. **NARRATIVE STRENGTH** - Story moments that matter
   - 5: Strong internal + external change, doors closed
   - 3: Some conflict, low stakes
   - 1: Static, anecdotal, descriptive

5. **COMMUNICATION** - How they express themselves
   - 5: Cinematic speaker, paints scenes
   - 3: Clear but lacks affect
   - 1: Vague, hard to follow

### Minimum Threshold
- Characters with total score < 15 are flagged as "needs development"
- Characters scoring 5 in Desire + Narrative Strength are "story-ready"

---

## Beat Validation Tests

Every story beat must pass these tests:

### The Consequence Test
- What becomes **impossible** after this moment?
- If nothing is closed off, it's not a real beat

### The Pressure Test
- How does pressure change shape? (external→internal, tactical→moral)
- If pressure just increases numerically, it's weak

### The Identity Test
- What belief, strategy, or identity is now under threat?
- If the character could walk away clean, it's decorative

### The Visual Test
- Can this be clearly filmed?
- Is there physical behavior, objects, environment?
- If it requires voiceover to explain, it's too abstract

### Imposter Beat Detection
A beat is an **imposter** if:
- It marks progress but doesn't transform meaning
- It adds activity without consequence
- It raises stakes numerically but not personally
- The story would function the same without it

---

## Visual/Visceral Standards

### PREFER
- Hands shaking
- Objects exchanged
- Public exposure
- Silence after bad news
- Choices made in front of witnesses
- Props with emotional history
- Environmental storytelling

### AVOID
- Abstract explanations
- Internal monologue without action
- Generic reactions ("she felt sad")
- Vague summaries
- Emotions described, not shown

### Prompt Translation Examples

**Weak (Abstract):**
```
Woman feeling anxious about her decision
```

**Strong (Visceral):**
```
Woman's hand hovering over phone, finger trembling,
wedding ring catching light, crumpled note visible on table
```

**Weak (Generic):**
```
Man receives bad news
```

**Strong (Visceral):**
```
Man's face frozen mid-smile, phone pressed to ear,
coffee cup suspended between table and lips,
steam rising past unblinking eyes
```

---

## Implementation Phases

### Phase 1: Character Research Input (New Feature)

Add a "Research" tab before Script generation:
- Input interview transcripts or avatar notes
- AI parses and scores character dimensions
- Extract: notable quotes, story moments, props/visual cues
- Output: Scored character profiles ready for script

**UI Components:**
- Textarea for interview transcript
- Character scoring dashboard (5 radial meters)
- Extracted elements cards (quotes, moments, props)
- "Story-ready" badge when threshold met

### Phase 2: Beat Validation Layer

After storyboard generation, add validation step:
- Each scene rated: ✓ True Beat / ⚠️ Weak / ✗ Imposter
- Hover shows which test failed
- "Strengthen" button generates alternatives
- User can accept, revise, or remove beats

**Validation Output Example:**
```
Scene 3: "Sarah stares at scale"
Status: ⚠️ WEAK
Failed: Consequence Test
Reason: Looking at scale doesn't close any doors
Alternatives:
  1. Sarah steps on scale, number appears, she kicks it across bathroom
  2. Sarah throws scale in trash, neighbors see, she waves
  3. Sarah weighs herself, writes number on mirror in lipstick
```

### Phase 3: Prompt Visceral Enforcement

Update prompt generation to enforce visual standards:
- Detect abstract emotions → suggest physical manifestations
- Require at least one prop per scene
- Flag prompts without specific physical behavior
- Auto-enhance with environment details from research

---

## Data Schema Additions

### CharacterResearch (New)
```typescript
characterResearchSchema = z.object({
  id: z.string(),
  name: z.string(),
  interviewTranscript: z.string().optional(),
  summaryParagraph: z.string(),
  desire: z.string(),
  uniqueness: z.string(),
  motivation: z.string(),
  notableQuotes: z.array(z.string()),
  storyMoments: z.array(z.string()),
  propsAndVisualCues: z.array(z.string()),
  communicationStyle: z.string(),
  scores: z.object({
    desire: z.number().min(1).max(5),
    uniqueness: z.number().min(1).max(5),
    motivation: z.number().min(1).max(5),
    narrativeStrength: z.number().min(1).max(5),
    communication: z.number().min(1).max(5),
  }),
  isStoryReady: z.boolean(),
});
```

### BeatValidation (New)
```typescript
beatValidationSchema = z.object({
  sceneId: z.string(),
  consequenceTest: z.enum(["pass", "weak", "fail"]),
  pressureTest: z.enum(["pass", "weak", "fail"]),
  identityTest: z.enum(["pass", "weak", "fail"]),
  visualTest: z.enum(["pass", "weak", "fail"]),
  overallStatus: z.enum(["true-beat", "weak", "imposter"]),
  failureReason: z.string().optional(),
  alternatives: z.array(z.string()).optional(),
});
```

---

## API Endpoints (New)

| Endpoint | Purpose |
|----------|---------|
| `POST /api/vsl/parse-interview` | Parse transcript, extract character elements |
| `POST /api/vsl/score-character` | Score character on 5 dimensions |
| `POST /api/vsl/validate-beat` | Run beat through 4 tests |
| `POST /api/vsl/strengthen-beat` | Generate stronger alternatives |
| `POST /api/vsl/visceral-prompt` | Convert abstract prompt to visceral |

---

## Workflow Summary

```
┌─────────────────────────────────────────────────────────────┐
│                    STORYFINDING WORKFLOW                     │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. RESEARCH INPUT                                          │
│     ↓ Interview transcripts, avatar notes                   │
│                                                             │
│  2. CHARACTER SCORING                                       │
│     ↓ 5-dimension analysis, story-ready threshold           │
│                                                             │
│  3. ELEMENT EXTRACTION                                      │
│     ↓ Quotes, moments, props, visual cues                   │
│                                                             │
│  4. SCRIPT GENERATION (grounded in research)                │
│     ↓ Uses discovered material, not invented                │
│                                                             │
│  5. STORYBOARD CREATION                                     │
│     ↓ Each beat validated for consequence                   │
│                                                             │
│  6. BEAT VALIDATION                                         │
│     ↓ True beat / Weak / Imposter classification            │
│                                                             │
│  7. BEAT STRENGTHENING (if needed)                          │
│     ↓ Generate alternatives that close doors                │
│                                                             │
│  8. VISCERAL PROMPT GENERATION                              │
│     ↓ Physical behavior, props, environment                 │
│                                                             │
│  9. IMAGE GENERATION (grounded, visual, filmable)           │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Quick Win: Immediate Integration

Without building new features, users can apply storyfinding principles now:

1. **Before using the tool**, conduct avatar research
2. **Score your character** using the 5-dimension rubric manually
3. **Extract props and visual cues** from real interviews
4. **Add character to Cast** with specific physical description + props
5. **Review generated storyboard** - test each beat for consequence
6. **Manually edit weak beats** to close doors, add physical behavior
7. **Use Simple Prompts export** to refine in Midjourney

The tool becomes a **production assistant** for discovered story, not a story generator.

---

## Priority Recommendation

**Start with Phase 3 (Visceral Prompt Enforcement)** - it's the quickest win:
- Modify existing prompt generation
- No new UI needed
- Immediate improvement in image quality
- Grounds all prompts in physical behavior

Then build Phase 2 (Beat Validation) to catch weak moments before image generation.

Phase 1 (Character Research Input) is the most valuable but most complex - save for later.
