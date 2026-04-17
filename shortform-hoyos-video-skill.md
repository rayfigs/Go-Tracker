# Short-Form Video Skill (Jenny Hoyos)

Activate this skill when Ray asks to create: short-form videos, reels, TikToks, YouTube Shorts, or any sub-60s social video.

## Workflow: Sub-60s Optimization

Uses Jenny Hoyos framework for maximum retention on short-form platforms.

## When to use

**Use for:**
- Instagram Reels
- TikTok videos
- YouTube Shorts
- Any video under 60 seconds
- Social media content optimized for retention

## Process

### 1. Script Generation (Muse + Hoyos + Kallaway)

**Required inputs:**
- Avatar profile (who this is for)
- Core hook / pattern interrupt
- Duration: 25-35 seconds (optimal)
- Platform target (TikTok, IG, YouTube)

**Frameworks (all 3 required):**

**Muse Story Engine** (foundational):
- Character scoring
- Beat validation (all 4 tests)
- Emotional arc

**Jenny Hoyos 30-Second Arc**:
```
0-3s:   Hook (pattern interrupt, starts mid-action)
3-10s:  Problem (what's broken)
10-20s: Build (tension, stakes, specificity)
20-28s: Resolution or pivot
28-33s: CTA or loop trigger
```

**Kallaway Hook Types**:
- Question hook: Can't ignore
- Contradiction hook: Conflicts with belief
- Result-first hook: Show outcome, explain how
- Confession hook: "I used to think X until Y"

**Script structure:**
- Single protagonist
- One clear problem
- **Burst pacing**: Cut every 1.5-2.5s
- **Skip cuts**: Remove dead air
- No setup, start in action

### 2. Hook Scoring (15/20 minimum)

**Score 4 components (1-5 each):**

| Component | What to score |
|-----------|--------------|
| Pattern interrupt | Stops the scroll (5 = visceral shock) |
| Curiosity gap | Makes them need to know (5 = unbearable) |
| Emotional stake | Personal relevance (5 = identity-level) |
| Visual alignment | Can be filmed clearly (5 = instantly clear) |

**Minimum 15/20 to proceed.** If hook scores <15, rewrite.

### 3. Cut Planning (Burst & Skip)

**Burst cuts** (energy):
- New angle every 1.5-2.5 seconds
- Camera movement, zoom, pan
- Jump cuts on beat

**Skip cuts** (efficiency):
- Remove pauses, breaths, hesitations
- No dead air
- Maintain natural rhythm

**Visual rhythm:**
```
Hook:      0.0-0.5s  Wide shot
           0.5-1.5s  Close-up
           1.5-3.0s  Medium shot + text overlay
Problem:   3.0-4.5s  B-roll visual proof
           4.5-6.0s  Back to subject, text
...continue every 1.5-2.5s
```

### 4. Production

**Option A: UGC Avatar Style**
```bash
# Use ugc-voc-video skill for lip-synced avatar
# OR use caption-vsl-video skill for text-driven
```

**Option B: B-roll Compilation**
```bash
# Generate B-roll clips with Veo3 (Vertex AI)
# Use vsl for captions
# Stitch with burst pacing
```

### 5. Caption Strategy

**Text on screen is MANDATORY.**

**Rules:**
- Max 6 words per text event
- Text appears WITH spoken word (not before/after)
- Bold or heavy font weight
- High contrast (white on dark or dark on light)
- Center alignment, safe zone (center 80%)

```bash
# Use vsl CLI with short-form template
vsl generate \
  --transcript script.txt \
  --template rorick-bold \
  --voice adam \
  --canvas portrait \
  --duration 30 \
  --output reel.mp4
```

### 6. Metadata Optimization

**20 strategic tags (Jenny Hoyos system):**
- Mix broad, niche, content-specific
- Front-load high-volume tags
- Include 2-3 branded/unique tags

**Hook in first line of caption:**
```
"Your doctor told you it was normal →"

[body copy]

#avatarmotivation #over50fitness #jointhealth
#bonedensity #osteoporosis #womenshealth
[...15 more tags]
```

### 7. Retention Curve Targeting

**Hoyos retention targets:**
```
0-3s:   95%+ (hook must hold)
3-10s:  75%+ (problem established)
10-20s: 60%+ (building tension)
20-30s: 40%+ (payoff delivered)
30s+:   20%+ (loop/CTA)
```

**If retention drops early:**
- Tighten hook (remove setup)
- Add pattern interrupt (visual shock)
- Start with result, explain how after

### 8. QA Checks

**Hoyos-specific:**
- [ ] Hook starts in action (no intro)
- [ ] Cut rhythm every 1.5-2.5s
- [ ] Dead air removed (skip cuts)
- [ ] Text on screen (all key phrases)
- [ ] CTA or loop trigger at end
- [ ] 25-35 seconds duration
- [ ] WPM 130-160

**Standard:**
- [ ] Audio normalized
- [ ] Text readable
- [ ] Aspect ratio 9:16
- [ ] QA score >60

### 9. Logging

```bash
LOG_FILE="test-logs/$(date +%Y%m%d_%H%M%S)_shortform_hoyos.json"

cat > "$LOG_FILE" << EOF
{
  "workflow": "ShortForm_Hoyos",
  "frameworks_used": ["Muse", "Jenny Hoyos", "Kallaway"],
  "script": {
    "hook_score": $HOOK_SCORE,
    "hook_archetype": "$HOOK_TYPE",
    "arc_structure": "30-second",
    "cut_count": $CUT_COUNT,
    "cut_rhythm_seconds": 2.0
  },
  "qa": {
    "burst_pacing": true,
    "skip_cuts": true,
    "text_on_screen": true,
    "duration_seconds": $DURATION,
    "wpm": $WPM
  }
}
EOF
```

## Platform Specs

| Platform | Aspect Ratio | Max Duration | Optimal Duration |
|----------|--------------|--------------|------------------|
| TikTok | 9:16 | 10min | 15-30s |
| Instagram Reels | 9:16 | 90s | 20-35s |
| YouTube Shorts | 9:16 | 60s | 30-45s |

## Hook Archetype Examples

**Question Hook:**
> "Why do doctors never tell you this about bone loss?"

**Contradiction Hook:**
> "Everything you know about aging is backwards."

**Result-First Hook:**
> "I reversed 10 years of bone density loss. Here's how."

**Confession Hook:**
> "I used to think mobility loss was inevitable. I was wrong."

## Common Mistakes

**Mistake:** Starting with context/setup
**Fix:** Cut first 5 seconds, start in action

**Mistake:** Long static shots
**Fix:** Cut every 1.5-2.5s, add camera movement

**Mistake:** No text on screen
**Fix:** Add captions for all key phrases

**Mistake:** CTA too early
**Fix:** Save CTA for 28-33s (after payoff)

**Mistake:** Video too long (>40s)
**Fix:** Cut aggressively, remove B-roll, tighten pacing

## Success Criteria

- Hook scores ≥15/20
- Duration 25-35s
- Cut rhythm 1.5-2.5s
- Text on screen for all key phrases
- WPM 130-160
- Retention curve meets targets
- QA score >60
- Total time <20 minutes to produce
- Cost <$2 per video

## Tools

- Muse: Story validation
- Kallaway: Hook scoring
- Jenny Hoyos: Arc structure + retention targeting
- vsl CLI: Caption rendering
- Veo3: B-roll clips (if needed)
- ElevenLabs: Voiceover
- ffmpeg: Burst cut assembly
