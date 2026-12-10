# UGC VOC Avatar Video Skill (v2)

Activate this skill when Ray asks to create: UGC videos, avatar videos, testimonial-style videos, VOC (voice of customer) videos, cinematic avatar content, or any video requiring realistic lip sync.

## Workflow: Image + Dialog → Lip-Synced Video (Workflow B)

**Key innovation:** Pass BOTH reference image AND dialog text prompt to Veo3. This generates lip-synced video while maintaining visual consistency.

## Process

### 1. Script Generation (Muse + Framework)

**Required inputs from Ray:**
- Avatar profile (who is speaking)
- Core message / pain point
- Duration target (20-40s recommended)
- Visual style preference

**Story frameworks to use:**
- **Muse Story Engine** (always): Character scoring, beat validation, emotional arc
- **Jenny Hoyos** (if sub-60s): 30-second arc, hook types
- **Kallaway** (hook only): First 3-5s pattern interrupt
- **JET** (if testimonial): Journey, Emotion, Transformation

**Script structure:**
- Break into 3-5 second segments
- Each segment = one natural sentence or phrase
- Speech rate: 130-160 WPM
- Include hooks, emotional beats, dialog direction

**Muse beat validation (all 4 tests):**
1. Consequence Test: What becomes impossible after this moment?
2. Pressure Test: How does pressure change shape?
3. Identity Test: What belief is under threat?
4. Visual Test: Can this be filmed without voiceover explanation?

### 2. Generate Reference Image

**Create ONE reference portrait for visual consistency:**

```typescript
import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import dotenv from 'dotenv';
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });

const CHARACTER_PROMPT = `Cinematic UGC vertical portrait, 9:16. [Demographics], [hair], wearing [wardrobe]. [Setting]. Direct eye contact, neutral expression, ready to speak. Natural skin texture, shallow depth of field, bokeh background. Shot on 35mm, [color grade]. UGC style.`

const response = await ai.models.generateImages({
  model: 'imagen-4.0-generate-001',
  prompt: CHARACTER_PROMPT,
  config: {
    numberOfImages: 1,
    aspectRatio: '9:16',
    negativePrompt: 'cartoon, anime, text overlays, makeup, filters, fake skin',
  }
});

// Save reference image
const imageBytes = response.generatedImages[0].image.imageBytes; // base64 string
fs.writeFileSync('reference.png', Buffer.from(imageBytes, 'base64'));
```

**Reference image rules:**
- Neutral expression (not speaking yet)
- Direct to camera
- Natural lighting
- No text, no overlays
- High quality (will be used for all clips)

### 3. Veo3 Generation (Image + Dialog → Lip-Synced Video)

**For each 3-5s segment, pass TWO inputs:**

**Input A: Reference Image** (visual consistency)  
**Input B: Dialog Prompt** (what to say + how to say it)

```typescript
import { generateVideoVeo } from './server/providers/veo.ts'

// Mood variations (rotate per clip for variety)
const MOODS = [
  'speaking with quiet intensity, direct eye contact, slight pause before speaking',
  'speaking confidently, head tilting slightly, natural hand gesture near chest',
  'speaking earnestly, brief look away then back to camera, nodding slightly',
  'speaking with conviction, leaning slightly forward, measured delivery',
  'speaking thoughtfully, brief breath, then direct delivery to camera',
  'speaking openly, relaxed posture, genuine expression',
]

// Generate each clip
for (let i = 0; i < segments.length; i++) {
  const segment = segments[i]
  const mood = MOODS[i % MOODS.length]
  
  const motionPrompt = `${mood}. Says: "${segment.text}". Mouth moving naturally in sync with speech, realistic talking motion, ${segment.duration} second clip.`
  
  const result = await generateVideoVeo('reference.png', {
    motion: motionPrompt,
    duration: segment.duration,
    aspectRatio: '9:16',
  })
  
  // Save clip
  fs.writeFileSync(`clip-${i+1}.mp4`, videoBuffer)
}
```

**Important:**
- Uses **Vertex AI** image-to-video endpoint (not Gemini Developer API)
- Reference image passed as first parameter
- Dialog in motion prompt triggers lip-sync generation
- NO background music (voice only)
- Duration: 3-5 seconds per clip
- Veo3 generates BOTH video AND lip-synced voice

### 4. Stitch Clips

```bash
# Create concat file
for i in {1..N}; do
  echo "file 'clip-$i.mp4'" >> concat.txt
done

# Concatenate with ffmpeg
ffmpeg -y -f concat -safe 0 -i concat.txt -c copy stitched.mp4
```

### 5. ElevenLabs Video-to-Video Enhancement

**Enhance voice quality while maintaining lip sync:**

```bash
ELEVENLABS_API_KEY=xxx

# Pass stitched video to video-to-video API
curl -X POST "https://api.elevenlabs.io/v1/video-to-video" \
  -H "xi-api-key: $ELEVENLABS_API_KEY" \
  -F "video=@stitched.mp4" \
  -F "voice_id=YIGmOJ6ir6xFXi2PL5HW" \
  -F "stability=0.5" \
  -F "similarity_boost=0.75" \
  -F "normalize_audio=true" \
  -o enhanced.mp4
```

**This step:**
- Enhances voice quality
- Normalizes audio levels across clips
- Maintains lip sync (does NOT regenerate video)
- Allows voice layering and control

### 6. Final Mix

```bash
# Add background music at 12-15% volume
ffmpeg -y \
  -i enhanced.mp4 \
  -i background_music.mp3 \
  -filter_complex "[1:a]volume=0.12[bg];[0:a][bg]amix=inputs=2:duration=first[a]" \
  -map 0:v -map "[a]" \
  -c:v copy -c:a aac -b:a 128k \
  final.mp4

# Add AI-Simulated Avatar disclaimer
ffmpeg -y -i final.mp4 \
  -vf "drawtext=text='AI-Simulated Avatar':fontcolor=white@0.75:fontsize=28:fontfile=/System/Library/Fonts/Helvetica.ttc:x=(w-text_w)/2:y=h-80:box=1:boxcolor=black@0.35:boxborderw=10" \
  -c:a copy \
  final_with_disclaimer.mp4
```

### 7. QA Validation

**Run these checks before delivery:**

```bash
# Check speech rate (130-160 WPM)
whisper final.mp4 --model base --output_format json
python3 << EOF
import json
with open('final.json') as f:
    data = json.load(f)
    duration = data['segments'][-1]['end']
    word_count = len(data['text'].split())
    wpm = (word_count / duration) * 60
    print(f"WPM: {wpm:.1f}")
    assert 130 <= wpm <= 160, f"WPM out of range: {wpm}"
EOF

# Check lip sync quality (≥80% dialog similarity)
python3 << EOF
from difflib import SequenceMatcher
original = """$SCRIPT"""
transcribed = """$(whisper final.mp4 --model base --output_format txt)"""
similarity = SequenceMatcher(None, original, transcribed).ratio()
print(f"Lip sync similarity: {similarity*100:.1f}%")
assert similarity >= 0.80, f"Lip sync below threshold: {similarity*100:.1f}%"
EOF

# Check audio normalization
ffprobe -v error -show_entries stream_tags=REPLAYGAIN_TRACK_GAIN final.mp4
```

**Scoring:**
- >85: Auto-approve
- 60-85: Flag for review, proceed
- <60: Human review required

**Retry policy:**
- 3 retries max per clip
- Each retry gets failure reason as context
- After 3 fails → escalate to Ray

### 8. Logging (for SOP tuning)

```bash
LOG_DIR="/Users/reinaldo/Documents/Marketing Frameworks/VSL-Cinematic-Script-Generator/test-logs"
LOG_FILE="$LOG_DIR/$(date +%Y%m%d_%H%M%S)_ugc_voc.json"

cat > "$LOG_FILE" << EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "workflow": "UGC_VOC_ImagePlusDialog",
  "avatar": "$AVATAR_NAME",
  "duration_target": "$DURATION",
  "frameworks_used": ["Muse", "Jenny Hoyos", "Kallaway"],
  "script": {
    "word_count": $WORD_COUNT,
    "segment_count": $SEGMENT_COUNT,
    "hook_score": $HOOK_SCORE,
    "muse_character_score": $MUSE_SCORE,
    "beats_validated": true
  },
  "generation": {
    "reference_image": "reference.png",
    "clips_generated": $CLIP_COUNT,
    "clips_failed": $FAILED_COUNT,
    "retries_used": $RETRY_COUNT,
    "total_time_seconds": $TOTAL_TIME,
    "cost_usd": $COST
  },
  "qa": {
    "wpm": $WPM,
    "lip_sync_similarity": $LIP_SYNC,
    "audio_normalized": true,
    "visual_consistency": true,
    "final_score": $QA_SCORE,
    "pass": true
  },
  "output": {
    "file": "$OUTPUT_FILE",
    "size_mb": $SIZE_MB,
    "duration_seconds": $DURATION
  }
}
EOF
```

## When NOT to use this skill

**Do NOT use for:**
- Caption/VSL videos (use remotion skill)
- Text-on-screen content (use remotion skill)
- Static image content
- Audio-only content

**If Ray asks for those, say:** "That's caption/VSL content. Using the remotion skill instead."

## Project location

All generation happens in:
`/Users/reinaldo/Documents/Marketing Frameworks/VSL-Cinematic-Script-Generator/`

## Environment variables needed

```bash
GOOGLE_CLOUD_PROJECT=xxx       # Vertex AI project ID
VERTEX_LOCATION=us-central1    # Vertex AI location
ELEVENLABS_API_KEY=xxx         # Voice enhancement
OPENAI_API_KEY=xxx             # Whisper QA (optional, can use local)
```

## Common issues

**Issue:** Visual inconsistency across clips
**Fix:** Ensure reference image is high quality, use same character prompt for all

**Issue:** Lip sync quality <80%
**Fix:** Clearer dialog in motion prompt, check Whisper transcription, retry clip

**Issue:** Speech rate out of range
**Fix:** Adjust script pacing, add/remove words per segment

**Issue:** Clips don't stitch smoothly
**Fix:** Use consistent duration, check concat file order

**Issue:** Vertex AI quota exceeded
**Fix:** Check quota limits, request increase, or use rate limiting

**Issue:** Imagen 404 error
**Fix:** Use model `imagen-4.0-generate-001` with `ai.models.generateImages()`. Do NOT use Gemini chat models (gemini-2.0-flash, gemini-2.5-flash, etc.) for image generation — they are text-only and will 404.

**Issue:** Veo3 spending cap (GOOGLE_API_KEY path blocked)
**Fix:** Veo3 image-to-video already routes through Vertex AI (correct). If text-to-video hits the cap, raise it at https://aistudio.google.com/settings/billing or switch to Vertex AI path using GOOGLE_CLOUD_PROJECT + VERTEX_LOCATION.

## Success criteria

- Script passes Muse beat validation (all 4 tests)
- Hook scores ≥15/20 (if using Kallaway)
- Speech rate 130-160 WPM
- Lip sync similarity ≥80%
- Visual consistency across clips
- Audio normalized
- QA score >60 (preferably >85)
- Total time <60 minutes for 30s video
- Cost <$5 per 30s video

## Key differences from v1

**v1 (incorrect):**
- Generated ElevenLabs audio first
- Overlaid audio on Veo3 video (no lip sync)
- Result: "Bad Chinese dub" effect

**v2 (correct):**
- Generate reference image first
- Pass image + dialog to Veo3 (lip-synced generation)
- ElevenLabs AFTER for voice enhancement
- Result: True lip sync maintained

## To install

```bash
mv ugc-voc-video-skill-v2.md ~/.claude/skills/ugc-voc-video.md
```
