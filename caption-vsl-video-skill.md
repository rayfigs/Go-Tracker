# Caption VSL Video Skill

Activate this skill when Ray asks to create: VSL videos, caption videos, text-on-screen videos, or any video where the primary content is text overlays with voiceover (not lip-synced avatars).

## Workflow: Voice-First (Workflow A)

This is the standard caption/VSL workflow. Voice generated first, then video synced to voice timing.

## When to use

**Use for:**
- VSL (Video Sales Letter) content
- Text-on-screen explainer videos
- Caption-driven content
- Educational/tutorial videos
- Any video where text carries the message (not a speaking person)

**Do NOT use for:**
- UGC avatar videos (use ugc-voc-video skill)
- Testimonial-style videos (use ugc-voc-video skill)
- Lip-synced content (use ugc-voc-video skill)

## Process

### 1. Script Generation (Muse + Framework)

**Required inputs from Ray:**
- Target avatar (audience profile)
- Core message / value proposition
- Duration target (recommended 30s-2min)
- Visual style (text template + background style)

**Story frameworks to use:**
- **Muse Story Engine** (always): Beat validation, emotional arc
- **Hype Jet** (if >60s): 5-beat structure, retention timing
- **Kallaway** (hook): First 3-5s pattern interrupt
- **Jenny Hoyos** (if sub-60s): 30-second arc

**Script structure:**
- Write for text-on-screen (short punchy lines)
- Dual-track format if needed: `$400/mo {audio: four hundred dollars a month}`
- Speech rate: 130-160 WPM
- Sentence breathing (pause between sentences)

### 2. Voiceover Generation (ElevenLabs TTS)

**Generate voice FIRST before video.**

```bash
cd /Users/reinaldo/Documents/Marketing\ Frameworks/caption-vsl-generator

# Using the vsl CLI
vsl generate \
  --transcript path/to/script.txt \
  --template rorick-bold \
  --voice adam \
  --canvas portrait \
  --output output/video.mp4

# Or with brand kit
vsl generate \
  --transcript script.txt \
  --brand-kit '{"name":"ClientName","primaryColor":"#33CCFF","secondaryColor":"#0099CC","textColor":"#ffffff","backgroundColor":"#0a0a0a","fontFamily":"Arial","fontWeight":"800"}' \
  --output video.mp4
```

**Voice settings:**
- Voice ID: `YIGmOJ6ir6xFXi2PL5HW` (production clone, default: adam)
- Three-zone structure:
  - Zone 1 (opener): Punchy, stability ~0.50
  - Zone 2 (narrative): Fluid, stability ~0.50
  - Zone 3 (tactical): Active, stability ~0.35
- 350ms pause between zones
- Speech rate target: 130-160 WPM

### 3. Caption Rendering (Remotion)

**The vsl CLI handles this automatically.**

**Templates available:**
- `rorick-bold` - Bold white text, dark bg (default for short-form)
- `classic-dark` - Dark bg, subtle highlight
- `classic-purple` - Purple gradient, premium
- `modern-minimal` - Light/minimal, educational
- `bold-statement` - Large centered text, stat callouts
- `notification-card` - Card UI overlay, social-style

**Animation styles:**
- `snappy` - Fast snap, minimal overshoot (default)
- `bouncy` - Elastic bounce on word entry
- `smooth` - Gentle ease, no bounce
- `elastic` - Strong overshoot
- `none` - Instant

**Word entry:**
- `stagger` - Slide up + fade, 2-frame delay per word (default)
- `pop` - Scale from 0 to 1 with spring
- `cascade` - Drop from above, staggered
- `spotlight` - Non-active words dim to 30%
- `none` - Instant

### 4. QA Validation

```bash
# Check speech rate
vsl validate --file output/video.mp4 --check-wpm

# Manual checks:
# - WPM: 130-160
# - Caption sync: Text appears with spoken word
# - Animation: Smooth, no glitches
# - Audio: Normalized, clear
# - Visual: Text readable, proper contrast
```

**Scoring:**
- >85: Auto-approve
- 60-85: Flag for review, proceed
- <60: Human review required

## Quick Commands

```bash
# Standard portrait VSL
vsl generate --transcript script.txt --template rorick-bold --voice adam --output video.mp4

# Square format for feed
vsl generate --transcript script.txt --canvas square --output video.mp4

# Batch generation
vsl batch --transcripts transcripts/*.txt --output-dir output/ --canvas portrait

# Open Remotion Studio for live preview
vsl studio

# List available templates and voices
vsl templates
vsl voices
```

## Environment Variables

```bash
ELEVENLABS_API_KEY=xxx    # Required for TTS
```

## Project Location

`/Users/reinaldo/Documents/Marketing Frameworks/caption-vsl-generator/`

## Success Criteria

- Script passes Muse beat validation
- Speech rate 130-160 WPM
- Captions sync with audio
- Text readable and high contrast
- Audio normalized
- QA score >60 (preferably >85)
- Total time <30 minutes for 60s video
- Cost <$1 per 60s video
