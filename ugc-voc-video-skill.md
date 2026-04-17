# UGC VOC Avatar Video Skill

Activate this skill when Ray asks to create: UGC videos, avatar videos, testimonial-style videos, VOC (voice of customer) videos, cinematic avatar content, or any video requiring realistic lip sync.

## Workflow: Lip-Sync First (Workflow B)

This is NOT the caption/VSL workflow. This workflow generates lip-synced video with voice baked in.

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

### 2. Gemini/Veo3 Generation (Voice + Video Together)

**Key rule:** Gemini generates BOTH video AND lip-synced voice in one pass.

**For each 3-5s segment:**
```bash
# Character prompt structure
CHARACTER_PROMPT="Cinematic UGC vertical portrait, 9:16. [Demographics]. [Wardrobe]. [Setting]. [Lighting]. Speaks directly to camera with [emotion]. Natural skin texture, shallow depth of field, bokeh background. Shot on 35mm, [color grade]. UGC style."

# Mood variations (rotate per clip)
MOODS=(
  "speaking with quiet intensity, direct eye contact, slight pause before speaking"
  "speaking confidently, head tilting slightly, natural hand gesture near chest"
  "speaking earnestly, brief look away then back to camera, nodding slightly"
  "speaking with conviction, leaning slightly forward, measured delivery"
  "speaking thoughtfully, brief breath, then direct delivery to camera"
  "speaking openly, relaxed posture, genuine expression"
)

# Call Veo3 text-to-video with dialog
GOOGLE_API_KEY=xxx
curl -X POST "https://generativelanguage.googleapis.com/v1beta/models/veo-2.0-generate-001:predictLongRunning?key=$GOOGLE_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"instances\": [{
      \"prompt\": \"$CHARACTER_PROMPT ${MOODS[$i]}. Says: \\\"$SCRIPT_SEGMENT\\\". Mouth moving naturally, realistic talking motion, 5 second clip.\"
    }],
    \"parameters\": {
      \"sampleCount\": 1,
      \"aspectRatio\": \"9:16\"
    }
  }"
```

**Important:**
- NO background music in Gemini output (voice only)
- Each clip is 3-5 seconds
- Poll operation until complete (5s intervals, 10min timeout)

### 3. Stitch Clips

```bash
# Create concat file
for clip in clip-*.mp4; do
  echo "file '$clip'" >> concat.txt
done

# Concatenate with ffmpeg
ffmpeg -y -f concat -safe 0 -i concat.txt -c copy stitched.mp4
```

### 4. ElevenLabs Video-to-Video Enhancement

```bash
ELEVENLABS_API_KEY=xxx

# Pass stitched video to ElevenLabs video-to-video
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
- Normalizes audio levels
- Maintains lip sync
- Allows voice layering

### 5. Final Mix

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

### 6. QA Validation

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
# Compare Whisper transcription to original script
python3 << EOF
from difflib import SequenceMatcher
original = """$SCRIPT"""
transcribed = """$(whisper final.mp4 --model base --output_format txt)"""
similarity = SequenceMatcher(None, original, transcribed).ratio()
print(f"Lip sync similarity: {similarity*100:.1f}%")
assert similarity >= 0.80, f"Lip sync below threshold: {similarity*100:.1f}%"
EOF

# Check audio normalization
ffprobe -v error -show_entries stream_tags=REPLAYGAIN_TRACK_GAIN -of default=noprint_wrappers=1:nokey=1 final.mp4
```

**Scoring:**
- \>85: Auto-approve
- 60-85: Flag for review, proceed
- <60: Human review required

**Retry policy:**
- 3 retries max per clip
- Each retry gets failure reason as context
- After 3 fails → escalate to Ray

### 7. Logging (for SOP tuning)

```bash
LOG_DIR="/Users/reinaldo/Documents/Marketing Frameworks/VSL-Cinematic-Script-Generator/test-logs"
LOG_FILE="$LOG_DIR/$(date +%Y%m%d_%H%M%S)_ugc_voc.json"

cat > "$LOG_FILE" << EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "workflow": "UGC_VOC_LipSync",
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
- Caption/VSL videos (use remotion skill instead)
- Text-on-screen content (use remotion skill)
- Static image content
- Audio-only content

**If Ray asks for those, say:** "That's caption/VSL content. Using the remotion skill instead."

## Project location

All generation happens in:
`/Users/reinaldo/Documents/Marketing Frameworks/VSL-Cinematic-Script-Generator/`

## Environment variables needed

```bash
GOOGLE_API_KEY=xxx          # Gemini/Veo3 API
ELEVENLABS_API_KEY=xxx      # Voice enhancement
OPENAI_API_KEY=xxx          # Whisper QA (optional, can use local)
```

## Common issues

**Issue:** Veo3 API spending cap exceeded
**Fix:** Check https://ai.studio/spend and increase cap

**Issue:** Lip sync quality <80%
**Fix:** Retry with clearer dialog direction in prompt, reduce background noise

**Issue:** Speech rate out of range
**Fix:** Adjust script pacing, add/remove words per segment

**Issue:** Clips don't stitch smoothly
**Fix:** Ensure consistent character prompt across all clips, use same color grade

## Success criteria

- Script passes Muse beat validation (all 4 tests)
- Hook scores ≥15/20 (if using Kallaway)
- Speech rate 130-160 WPM
- Lip sync similarity ≥80%
- Audio normalized
- QA score >60 (preferably >85)
- Total time <60 minutes for 30s video
- Cost <$5 per 30s video
