# GENERATION_RULES.md — Video Pipeline Prerequisites

> Run this checklist before every video generation session. If any item fails, stop and fix it before calling any generation API. Skipping checks wastes API credits and produces unusable output.

---

## Pre-Flight Checklist

### 1. Credentials

- [ ] `GOOGLE_CLOUD_PROJECT` env var is set
- [ ] Vertex AI ADC is active: `gcloud auth application-default print-access-token` returns a token without error
- [ ] `GOOGLE_API_KEY` is set (for Gemini image generation)
- [ ] ElevenLabs audio files already exist at `/caption-vsl-generator/output/colina/` — do NOT regenerate unless a new script was written

**If Vertex credentials fail:** Stop. Do not fall back to `generateVideoVeoText()`. Fix credentials first.

```bash
# Check Vertex auth
gcloud auth application-default print-access-token

# Check project
echo $GOOGLE_CLOUD_PROJECT

# If expired, refresh
gcloud auth application-default login
```

---

### 2. Reference Image

Every `generateVideoVeo()` call requires a reference image. No exceptions.

- [ ] Reference image exists for each avatar being generated
- [ ] Image was generated using the base prompt from `VISUAL.md` for this avatar
- [ ] Image passes visual QA (see Visual QA below) before passing to video generation

**If no reference image exists:** Generate it first using Gemini image generation with the correct base prompt from `VISUAL.md`. Do not pass a blank `imageBytesBase64`.

---

### 3. Visual QA — Image

Before using any generated image as a reference for video:

- [ ] Correct avatar (gender, ethnicity, age range match `VISUAL.md`)
- [ ] Correct wardrobe (color, style match locked fields)
- [ ] Correct setting (interior, correct room type)
- [ ] Natural skin texture — no AI gloss
- [ ] No text visible in frame
- [ ] Shallow depth of field — background is bokeh
- [ ] Subject looking directly at camera
- [ ] 9:16 aspect ratio

**If image fails QA:** Regenerate with the same base prompt. Do not pass a failing image to video generation.

---

### 4. Prompt Construction

- [ ] Prompt uses the base prompt string from `VISUAL.md` for the correct avatar
- [ ] Dialog content is appended after the base character description, not replacing it
- [ ] Prompt does NOT contain words that trigger RAI filters: "school", "children", "kids" in combination with adult-authority language is fine — but avoid explicit age references for minors
- [ ] Prompt specifies `speaks directly to camera` or equivalent
- [ ] No conflicting instructions (e.g., don't specify both "outdoor" and "cozy apartment")

**RAI note:** Veo3 blocks audio generation when dialog is flagged. If a clip generates without lip-sync audio, the dialog triggered a filter. Rephrase the text segment — remove or soften direct quotes that read as instructional to a child.

---

### 5. Audio Files

- [ ] Audio file for the target avatar exists and is playable
- [ ] Audio duration matches what's recorded in `AVATARS` config in the generation script
- [ ] Audio file is not corrupt: `ffprobe [file]` returns clean output

```bash
# Verify audio
ffprobe "/Users/reinaldo/Documents/Marketing Frameworks/caption-vsl-generator/output/colina/avo1-cluj-tech-parent.mp3"
ffprobe "/Users/reinaldo/Documents/Marketing Frameworks/caption-vsl-generator/output/colina/avo2-expat-parent.mp3"
ffprobe "/Users/reinaldo/Documents/Marketing Frameworks/caption-vsl-generator/output/colina/avo3-alt-ed-believer.mp3"
```

---

### 6. Output Directories

- [ ] Output directory exists: `/Users/reinaldo/Documents/Marketing Frameworks/Sales Wingman/public/videos/colina/`
- [ ] Cache directory writable: `/tmp/colina-veo3-v2/`

```bash
mkdir -p "/Users/reinaldo/Documents/Marketing Frameworks/Sales Wingman/public/videos/colina"
mkdir -p /tmp/colina-veo3-v2
```

---

## Approved Generation Methods

### UGC Avatar Video (Colina)

**Correct:** `generateVideoVeo()` in `server/providers/veo.ts`
- Uses Vertex AI image-to-video
- Requires `imageBytesBase64` (reference image)
- Produces native Veo3 audio + lip-sync when dialog is in the prompt
- Model: `veo-2.0-flash-001` (fast) or `veo-3.0-generate-001` (quality)

**Forbidden:** `generateVideoVeoText()` in `server/providers/veo.ts`
- Uses Gemini Dev API text-to-video
- No reference image = no consistent avatar appearance
- No reliable lip-sync
- Do not use for UGC avatar work under any circumstances

**Forbidden:** Any pipeline that:
- Generates audio separately and syncs it to random mouth-movement clips
- Uses ElevenLabs audio overlaid on a Veo text-to-video output
- Skips the reference image step because "it's faster"

---

## Clip Generation Flow

```
1. Load avatar config (VISUAL.md base prompt + transcript)
2. Check pre-flight (credentials, audio files, output dirs)
3. Generate reference image via Gemini
4. Run Visual QA on reference image — STOP if it fails
5. Chunk transcript into ~19-word segments (~8s each)
6. For each segment:
   a. Build prompt = base character prompt + dialog segment
   b. Call generateVideoVeo() with reference image
   c. Poll for completion
   d. Download clip to cache dir
7. Concatenate all clips in order (FFmpeg)
8. Overlay ElevenLabs audio, trim to audio duration (FFmpeg)
9. Write final MP4 to output dir
10. Spot-check: watch first 10s and last 10s of output
```

---

## Failure Modes and Fixes

| Symptom | Cause | Fix |
|---------|-------|-----|
| Clips generate but no lip-sync | Dialog triggered RAI audio filter | Rephrase the affected segment — soften or paraphrase the dialog |
| Avatar looks different per clip | Reference image not reused consistently | Pass same `imageBytesBase64` to every clip in the sequence |
| Generation falls back to text-to-video | `generateVideoVeoText()` called instead of `generateVideoVeo()` | Check the function name in the script — they are different functions |
| Vertex auth error | ADC expired or not configured | Run `gcloud auth application-default login` |
| Output video has audio/video desync | Clip durations don't match audio chunks | Check `audioDuration` config matches actual ffprobe output |
| Blank or black frames | Vertex job failed silently | Check job status response for `state: FAILED` before downloading |

---

## Quick Run Command

```bash
cd "/Users/reinaldo/Documents/Marketing Frameworks/VSL-Cinematic-Script-Generator"
GOOGLE_API_KEY=xxx GOOGLE_CLOUD_PROJECT=yyy node --import tsx generate-colina-ugc-v2.mts
```

Run pre-flight checks above before this command. Don't skip them.
