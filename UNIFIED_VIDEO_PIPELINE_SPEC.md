# Unified Video Production Pipeline Spec

Version 1.0 | April 12, 2026

The complete system for producing automated video content from brief to delivery. This doc is the single source of truth for how the pipeline works, which frameworks apply when, and what each stage expects as input and produces as output.

---

## Architecture Overview

```
BRIEF
  ↓
MUSE STORY ENGINE (always runs)
  ↓
FORMAT ROUTER
  ↓
PLUGIN LOADER (format-specific)
  ├── Kallaway → hooks (first 3-5s)
  ├── Hype Jet → pacing (1min+)
  └── Hoyos → short-form optimization (sub-60s)
  ↓
HOOK GENERATION
  ↓
VISUAL TRANSLATION LAYER
  ├── Mode 1: Environmental (no reference)
  └── Mode 2: Character (hero reference anchor)
  ↓
PRODUCTION
  ├── Gemini → still images
  ├── Veo3 → video clips
  ├── ElevenLabs → voiceover
  └── After Effects → assembly + captions
  ↓
QA GATES
  ↓
HUMAN CHECKPOINT
  ↓
DELIVERY
```

---

## Stage 1: Brief

**Input:** Client/project context, avatar research, goals, format request.

**Output:** Structured brief containing:
- Target avatar (who this is for)
- Core message (what truth are we telling)
- Desired format (short, mid, long)
- Desired duration range
- Visual style preference (from 9 styles)
- Aspect ratio (portrait / landscape / square)
- Brand kit reference (if exists)

**Rules:**
- Brief must include real avatar data. No fictional characters.
- If avatar research doesn't exist yet, the pipeline stops here and requests it.

---

## Stage 2: Muse Story Engine

**Always runs. This is the foundational layer.**

Takes the brief and produces a story structure grounded in real research.

### Character Scoring (5 dimensions, 1-5 scale)

| Dimension | What it measures | Score 5 | Score 1 |
|-----------|-----------------|---------|---------|
| Desire | What they really want emotionally | Deeply personal, identity-linked | Unclear, externally imposed |
| Uniqueness | What makes them stand out | Instantly memorable | Generic template |
| Motivation | What pushes them to act | Value-driven, consistent | Passive, situational |
| Narrative Strength | Story moments that matter | Strong internal + external change | Static, anecdotal |
| Communication | How they express themselves | Cinematic, paints scenes | Vague, hard to follow |

**Minimum threshold:** Total score < 15 = "needs development." Score of 5 in both Desire and Narrative Strength = "story-ready."

### Beat Validation (4 tests)

Every story beat must pass:

1. **Consequence Test:** What becomes impossible after this moment? If nothing is closed off, it's not a real beat.
2. **Pressure Test:** How does pressure change shape? If it just increases numerically, it's weak.
3. **Identity Test:** What belief or identity is now under threat? If the character could walk away clean, it's decorative.
4. **Visual Test:** Can this be clearly filmed? If it requires voiceover to explain, it's too abstract.

**Imposter beat detection:** A beat is fake if it marks progress without transforming meaning, adds activity without consequence, or the story functions the same without it.

### Output

- Scored character profile
- Validated beat sequence
- Extracted props, visual cues, and quotes from research
- Story phase assignments (which beats map to which emotional phase)

---

## Stage 3: Format Router

Takes the story output and determines which plugins load.

| Format | Duration | Plugins Loaded |
|--------|----------|---------------|
| Short-form | Sub-60s | Muse + Hoyos + Kallaway |
| Standard | 1-2 min | Muse + Kallaway + Hype Jet |
| Mid-form | 2-5 min | Muse + Hype Jet + Kallaway |
| Long-form | 5-10 min | Muse + Hype Jet |
| Documentary | 10+ min | Muse only (human directs) |

**Automation viability:**
- Sub-60s to 2 min: Fully automatable now
- 2-5 min: 70% automated, 30% human
- 5-10 min: 70% automated, 30% human
- 10+ min: AI assists, human directs

---

## Stage 4: Plugin Loader

### Kallaway (Hook Plugin)

Applies to the first 3-5 seconds. Six hook archetypes with prompt factories and a scoring system.

**Hook scoring:** 15/20 minimum to pass. Four components scored: pattern interrupt strength, curiosity gap, emotional stake, and visual alignment.

**When it loads:** Any format with a cold open (all except documentary).

### Hype Jet 8.2 (Pacing Plugin)

Controls retention timing for content over 60 seconds. Five-beat structure:

| Beat | Timing | Purpose |
|------|--------|---------|
| Stimulation | 0-2s | Pattern interrupt, stops the scroll |
| Captivation | 2-6s | Establishes curiosity and stakes |
| Anticipation | 6s-70% | Micro-turns every 5-7s, escalating tension |
| Validation | 70-83% | Payoff that rewards attention |
| Affection | 83-100% | Emotional imprint + CTA |

**Micro-turn rule:** During Anticipation, every 5-7 seconds must have a distinct beat: revelation, twist, setback, or emotional shift.

**When it loads:** Any format over 60 seconds.

### Hoyos (Short-Form Optimization Plugin)

**Full spec:** `HOYOS_PLUGIN.md` (enumerated from Jenny Hoyos's own method, with the Muse compatibility map).

Governs sub-60s pacing: how Muse's validated beats are timed and retention-tuned. Five-slot arc:

| Slot | Tempo | Rule |
|------|-------|------|
| Hook (≤3s) | quick | mute-legible, ≤3 objects, foreshadows the payoff (opens a loop) |
| Rising middle | medium | but/so conflict chain + dual narrative (say one thing, show another) |
| Peak | spike | the one memorable moment (peak-end theory) |
| Breathe | slow | a beat of silence after dense context |
| Quick ending | fast | close the foreshadowed loop, strong last frame |

**Target length:** ~34s (not 60). Value-per-second: one second ≈ 1%+ retention, so every second must earn.

**Muse handoff:** Muse decides what's true and what it means; Hoyos decides tempo and whether a beat earns its
seconds. Two of their tests coincide — Muse Visual Test = Hoyos mute test, Muse Consequence Test = Hoyos
but/so — so a beat that passes both is doubly validated. Map in `HOYOS_PLUGIN.md`.

**When it loads:** Sub-60s formats only.

---

## Stage 5: Hook Generation

Takes Kallaway output (or Muse first beat if Kallaway didn't load) and produces the opening shot sequence.

**Input:** Hook archetype, scored hook prompt, story context.
**Output:** Opening 3-5 second visual + VO sequence, ready for VTL processing.

---

## Stage 6: Visual Translation Layer

**Reference doc:** `VISUAL_TRANSLATION_LAYER.md` (full spec with all 31 cue mappings)

Converts Muse story-level emotion cues into visual language that AI image/video tools can actually render without going over the top.

### Two Modes

**Mode 1: Environmental / VO-Driven**
- No face consistency needed
- Text prompt only, no reference image
- For: establishing shots, prop close-ups, silhouettes, environmental storytelling
- 11 GREEN cues pass through directly
- 7 RED cues route to workaround compositions

**Mode 2: Character-Driven**
- Face consistency required across shots
- Generate one hero portrait first → use as reference for all subsequent character shots
- Hero passed as `inlineData` part to Gemini before the text prompt
- For: any shot where the character's face is visible and must match across scenes

### Translation Rules

| Rating | Count | Action |
|--------|-------|--------|
| GREEN | 11 cues | Pass through, append color grade |
| YELLOW | 13 cues | Swap to Veo-safe alternative |
| RED | 7 cues | Route to workaround (different composition, or VO/sound carries the emotion) |

### Color Grades (3 phases, always use full strings)

| Story Phase | Grade Name | When |
|-------------|-----------|------|
| Hook, Conflict | Oppressive Dawn | Cool blue shadows, desaturated, clinical |
| Initiation, Journey | Vindicated Clarity | Warm lifted blacks, amber midtones, hopeful |
| Resolution, Jab | Confident Home | Rich earthy shadows, golden midtones, peaceful |

### Validated Rules (from April 2026 test batch)

1. Always use full color grade strings, not shorthand
2. Always include negative prompts for face shots
3. Mode 2 is mandatory for any multi-shot character arc
4. Mode 1 is fine for environmental, prop, and silhouette shots
5. "Glistening eyes" = validated alternative for tears
6. "Hand resting against cheek" = validated distance for hand-near-face
7. Profile silhouettes = proven workaround for jaw/throat micro-expressions

### Prompt Assembly Order

```
1. Look up cue from Muse mapping
2. Classify: GREEN / YELLOW / RED
3. GREEN → use directly | YELLOW → swap | RED → workaround
4. Append color grade for current story phase
5. Append visual style
6. Append aspect ratio framing
7. Append negative constraints for face/hand shots
8. If Mode 2: prepend hero reference image
```

---

## Stage 7: Production

### Image Generation (Gemini)

- Model: `gemini-2.5-flash-image` (or current latest)
- API key auth (GOOGLE_API_KEY)
- Reference image support via `inlineData` parts
- Output: base64 PNG/JPG data URLs

### Video Generation (Veo)

- Model: `veo-3.0-generate-001` (available on API key)
- Image-to-video: takes generated still + motion prompt
- Duration: 5-8 seconds per clip
- Aspect ratios: 16:9, 9:16, 1:1
- Polling: 5s intervals, 60 attempts max (5 min timeout)
- Square or portrait aspect ratios enforced
- No sound effects in generated clips (voice added in post)

### Voiceover (ElevenLabs)

- Voice ID: `YIGmOJ6ir6xFXi2PL5HW` (production clone)
- Three-zone structure:
  - Zone 1 (opener): Punchy, high stability (~0.50), low style
  - Zone 2 (narrative): Fluid, higher stability (~0.50), moderate style
  - Zone 3 (tactical): Punchy, lower stability (~0.35), active style
- 350ms pause between zones
- Speech rate target: 130-160 WPM
- Audio normalization required

### Assembly (After Effects)

- Voice-to-voice pipeline: VO generated first, clips synced to VO timing
- Caption style: rorick-bold (no outlines, minimalist)
- Sentence breathing: last word lingers with slight pause before next sentence
- Export bundle: images, videos, audio, manifest.json, text-overlays.json

---

## Production Workflow Variants

The pipeline supports two distinct production workflows depending on content type:

### Workflow A: Caption/VSL Content (Voice-First)

**When to use:** Text-on-screen videos, VSL content, any format where lip sync is not required.

**Process:**
1. Generate ElevenLabs voiceover (130-160 WPM)
2. Generate Veo3 video clips (visual prompts only, no audio)
3. Stitch clips to match VO timing
4. Overlay voice + captions in After Effects
5. Add background music/sound

**Key rule:** Voice generated first, video synced to voice timing.

### Workflow B: UGC VOC Avatar Content (Lip-Sync First)

**When to use:** Cinematic avatar videos, testimonial-style content, any format requiring realistic lip sync and human-like delivery.

**Process:**
1. **Script preparation**
   - Write using storytelling frameworks (Jenny Hoyos, JET, Muse)
   - Break into 3-5 second segments
   - Each segment = one natural sentence or phrase

2. **Generate reference image**
   - Create one character portrait (Gemini image generation)
   - Neutral expression, direct to camera
   - This ensures visual consistency across all clips

3. **Veo3 generation (image + dialog → video WITH voice)**
   - Pass TWO inputs per clip:
     - **Input A:** Reference image (visual consistency)
     - **Input B:** Text prompt with dialog (what to say)
   - Veo3 generates video with lip-synced voice
   - No background music/sound at this stage (voice only)
   - Duration: 3-5 seconds per clip
   - Output: Video clips with baked-in lip-synced speech
   - Uses Vertex AI image-to-video endpoint with dialog prompt

3. **Stitch clips**
   - Concatenate all clips into one continuous video
   - Preserve audio from Gemini (lip-synced)

4. **ElevenLabs video-to-video enhancement**
   - Pass stitched video to ElevenLabs video-to-video API
   - Enhances voice quality while maintaining lip sync
   - Normalizes audio levels across clips
   - Allows voice layering and control

5. **Final mix**
   - Add background music/ambient sound separately
   - Balance levels (voice 100%, music 12-15%)
   - Export final video

**Key rules:**
- Gemini generates voice + video together (lip-synced)
- ElevenLabs comes AFTER for voice enhancement, not before
- Background sound added last, never baked into Gemini output
- Speech rate: 130-160 WPM (validated via Whisper after generation)

**Why this workflow:**
- Maintains lip sync accuracy (Gemini generates matched audio)
- Allows voice enhancement without breaking sync (ElevenLabs video-to-video)
- Separates voice from background for mixing control
- Avoids "bad Chinese dub" effect from overlaying mismatched audio

---

## Stage 8: QA Gates

Automated quality checks before human review.

### Scoring

| Score | Action |
|-------|--------|
| > 85 | Auto-approve |
| 60-85 | Flag for review, proceed |
| < 60 | Human review required |

### Checks

- **Speech validation:** 130-160 WPM rate
- **Lip sync quality (UGC VOC only):** ≥80% dialog similarity via Whisper transcription
- **Visual face similarity:** Character matches hero reference across shots (Mode 2)
- **Theme consistency:** Warm/office theme matches brief
- **Audio normalization:** Levels within spec
- **POV verification:** Content matches avatar perspective
- **Beat validation:** All beats pass the 4 tests (consequence, pressure, identity, visual)

### Retry Policy

- 3 retries maximum per asset
- Each retry gets the failure reason as context
- After 3 fails, escalate to human

---

## Stage 9: Human Checkpoint

Human reviews flagged assets and anything scoring below 60.

**What gets reviewed:**
- Overall narrative coherence
- Emotional arc accuracy (does the grade progression feel right?)
- Character consistency across shots
- VO sync to visual timing
- Any edge cases the QA gates can't catch

**Output:** Approve, request revision (with specific notes), or reject.

---

## Stage 10: Delivery

Final export and distribution.

**Formats:**
- Square (1:1) for feed posts
- Portrait (9:16) for stories/reels/shorts
- Landscape (16:9) for YouTube/web

**Package includes:**
- Final rendered video(s)
- Thumbnail stills (hero frames from each phase)
- Caption/subtitle files
- Asset manifest for archiving

---

## Tool Decision Matrix

| Tool | Use For | Workflow | API |
|------|---------|----------|-----|
| Gemini | Still image generation (both modes) | Both | GOOGLE_API_KEY |
| Gemini/Veo 3.0 | Lip-synced video clips (video + voice) | UGC VOC (B) | GOOGLE_API_KEY |
| Veo 3.0 | Image-to-video clips (visual only) | Caption/VSL (A) | GOOGLE_API_KEY or Vertex AI |
| ElevenLabs TTS | Production voiceover generation | Caption/VSL (A) | ELEVENLABS_API_KEY |
| ElevenLabs Video-to-Video | Voice enhancement (post-generation) | UGC VOC (B) | ELEVENLABS_API_KEY |
| Whisper | Transcription for QA (speech rate, lip sync) | Both | OPENAI_API_KEY or Local |
| After Effects | Assembly, captions, export | Both | Local + ExtendScript |
| Chatterbox / Qwen3 | Draft audio, script pacing tests | Both | Local |

---

## Framework Hierarchy (Conflict Resolution)

When frameworks disagree, this is the priority order:

1. **Muse StoryFinding** — Always wins on story decisions. If a hook or pacing suggestion conflicts with the story truth, Muse wins.
2. **Format-specific plugin** — Wins on format-specific technical decisions (Hoyos on sub-60s pacing, Hype Jet on retention timing, Kallaway on hook structure).
3. **Visual Translation Layer** — Wins on prompt language. If any upstream stage produces a visceral cue that's RED-classified, VTL overrides it.
4. **QA Gates** — Final authority on technical quality. Can reject output from any upstream stage.

---

## File References

| Document | Location | Purpose |
|----------|----------|---------|
| This spec | `UNIFIED_VIDEO_PIPELINE_SPEC.md` | Pipeline architecture |
| Visual Translation Layer | `VISUAL_TRANSLATION_LAYER.md` | Cue mappings + test results |
| StoryFinding Integration | `STORYFINDING_INTEGRATION.md` | Muse methodology + schemas |
| Cinematic Workflow | `CINEMATIC_WORKFLOW.md` | Story-first production methodology |
| Rorick Health Assets | `RORICK_HEALTH_HIGGSFIELD_ASSETS.md` | Production asset example |
| Production code | `server/routes.ts` | DP templates, styles, Hype Jet timing |
| Image generation | `server/providers/gemini.ts` | Gemini API wrapper |
| Video generation | `server/providers/veo.ts` | Veo API wrapper |

---

## What's Automated vs. Human

| Stage | Automation Level |
|-------|-----------------|
| Brief intake | Human (structured form) |
| Character scoring | Automated |
| Beat validation | Automated |
| Format routing | Automated |
| Plugin loading | Automated |
| Hook generation | Automated |
| Visual translation | Automated |
| Image generation | Automated |
| Video generation | Automated |
| Voiceover generation | Automated |
| AE assembly | Semi-automated (templates) |
| QA scoring | Automated |
| Human checkpoint | Human |
| Delivery packaging | Automated |

For 30s-2min content: ~90% automated, human touches brief intake and checkpoint only.
