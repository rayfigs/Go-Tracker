# Mid-Form Video Skill (Hype Jet)

Activate this skill when Ray asks to create: 1-2 minute videos, retention-focused content, VSLs with emotional pacing, or any video requiring the 5-beat retention structure.

## Workflow: Hype Jet 8.2 Pacing

Uses Hype Jet 5-beat structure for retention timing on 1-2 minute content.

## When to use

**Use for:**
- 1-2 minute VSLs
- Retention-focused content
- Emotional arc videos
- Product explainers (with story)
- Any video over 60s requiring structured pacing

**Do NOT use for:**
- Sub-60s content (use shortform-hoyos-video skill)
- UGC avatars (use ugc-voc-video skill)
- Simple captions (use caption-vsl-video skill)

## Process

### 1. Script Generation (Muse + Hype Jet + Kallaway)

**Required inputs:**
- Avatar profile
- Core transformation (before → after)
- Duration: 60-120 seconds
- Emotional arc intensity

**Frameworks (all 3 required):**

**Muse Story Engine** (foundational):
- Character scoring (15+ minimum)
- Beat validation (all 4 tests)
- Full emotional arc

**Hype Jet 8.2 (5-beat structure)**:

| Beat | Timing | Purpose | WPM |
|------|--------|---------|-----|
| **Stimulation** | 0-2s | Pattern interrupt, stops scroll | 160+ |
| **Captivation** | 2-6s | Stakes + curiosity established | 140-150 |
| **Anticipation** | 6s-70% | Micro-turns every 5-7s, escalating | 130-145 |
| **Validation** | 70-83% | Payoff, proof, resolution | 135-140 |
| **Affection** | 83-100% | Emotional imprint + CTA | 120-130 |

**Micro-turn rule** (Anticipation phase):
Every 5-7 seconds must have a distinct beat:
- Revelation (new info)
- Twist (direction change)
- Setback (obstacle)
- Emotional shift (tone change)

### 2. Beat Mapping (Before Writing)

**For 90s video:**
```
0-2s:    Stimulation (hook)
2-6s:    Captivation (problem + stakes)
6-63s:   Anticipation (57s, ~8 micro-turns)
63-75s:  Validation (12s, proof)
75-90s:  Affection (15s, CTA + emotional close)
```

**Micro-turn schedule (Anticipation):**
```
6-12s:   Revelation (why this happens)
12-19s:  Twist (conventional wisdom is wrong)
19-26s:  Setback (tried solution X, failed)
26-33s:  Emotional shift (frustration → hope)
33-40s:  Revelation (discovered Y)
40-47s:  Twist (opposite of what you'd think)
47-54s:  Setback (almost gave up)
54-63s:  Emotional shift (breakthrough moment)
```

**Each micro-turn = ~7s, keep rhythm consistent.**

### 3. Color Grade Progression

**Map to story phases:**

| Story Phase | Beat | Color Grade | When |
|-------------|------|-------------|------|
| Hook, Conflict | Stimulation, Captivation | **Oppressive Dawn** | Cool blue shadows, desaturated |
| Initiation, Journey | Anticipation (first half) | **Oppressive Dawn → Vindicated Clarity** | Gradual warm shift |
| Journey, Resolution | Anticipation (second half), Validation | **Vindicated Clarity** | Warm lifted blacks, amber |
| Resolution, Affection | Validation, Affection | **Confident Home** | Rich earthy shadows, golden |

### 4. Production

**Option A: UGC Avatar + Captions**
```bash
# Generate avatar video (ugc-voc-video skill)
# Add captions with vsl CLI
```

**Option B: Pure Caption VSL**
```bash
# Use caption-vsl-video skill
vsl generate \
  --transcript script.txt \
  --template classic-purple \
  --voice adam \
  --duration 90 \
  --output vsl.mp4
```

**Option C: Cinematic B-roll**
```bash
# Generate beat-specific B-roll with Veo3
# Match color grade to story phase
# Overlay captions
```

### 5. Retention Timing Validation

**Hype Jet targets:**

| Timestamp | Beat | Retention Target | If Below Target |
|-----------|------|-----------------|-----------------|
| 0-2s | Stimulation | 90%+ | Tighten hook, add shock |
| 2-6s | Captivation | 80%+ | Raise stakes, add specificity |
| 6-42s | Anticipation (early) | 65%+ | Add micro-turn, increase pacing |
| 42-63s | Anticipation (late) | 50%+ | Tighten micro-turns, remove filler |
| 63-75s | Validation | 40%+ | Deliver payoff faster |
| 75-90s | Affection | 25%+ | Strong CTA, loop back to hook |

### 6. Visual Rhythm (Advanced)

**Beat-specific pacing:**

**Stimulation (0-2s):**
- Single bold visual
- Immediate text overlay
- High contrast

**Captivation (2-6s):**
- 2-3 quick cuts
- Establish problem visually
- Text reinforces stakes

**Anticipation (6s-70%):**
- Cut every 5-7s (aligned with micro-turns)
- Color grade shifts gradually
- Visual complexity increases

**Validation (70-83%):**
- Longer holds (8-10s shots)
- Calm, stable framing
- Warm lighting

**Affection (83-100%):**
- Final emotional beat (long hold)
- CTA with clear visual direction
- Callback to hook (loop)

### 7. QA Checks

**Hype Jet-specific:**
- [ ] 5-beat structure clear
- [ ] Micro-turns every 5-7s (Anticipation)
- [ ] Color grade progression matches arc
- [ ] WPM varies by beat (160 → 120)
- [ ] Retention targets validated

**Standard:**
- [ ] Muse beats validated (all 4 tests)
- [ ] Audio normalized
- [ ] Text readable
- [ ] Duration 60-120s
- [ ] QA score >60

### 8. Logging

```bash
LOG_FILE="test-logs/$(date +%Y%m%d_%H%M%S)_midform_hypejet.json"

cat > "$LOG_FILE" << EOF
{
  "workflow": "MidForm_HypeJet",
  "frameworks_used": ["Muse", "Hype Jet 8.2", "Kallaway"],
  "script": {
    "muse_character_score": $MUSE_SCORE,
    "beats_validated": true,
    "duration_seconds": $DURATION,
    "beat_structure": {
      "stimulation": "0-2s",
      "captivation": "2-6s",
      "anticipation": "6-${ANTICIPATION_END}s",
      "validation": "${VALIDATION_START}-${VALIDATION_END}s",
      "affection": "${AFFECTION_START}-${DURATION}s"
    },
    "micro_turn_count": $MICRO_TURNS,
    "color_grade_progression": ["Oppressive Dawn", "Vindicated Clarity", "Confident Home"]
  },
  "qa": {
    "retention_targets": {
      "stimulation": $RET_STIM,
      "captivation": $RET_CAPT,
      "anticipation_early": $RET_ANT_EARLY,
      "anticipation_late": $RET_ANT_LATE,
      "validation": $RET_VAL,
      "affection": $RET_AFF
    },
    "wpm_range": "120-160",
    "final_score": $QA_SCORE
  }
}
EOF
```

## 5-Beat Template (90s video)

```markdown
# Script: [Title]

## Beat 1: STIMULATION (0-2s)
[Hook line - pattern interrupt]

## Beat 2: CAPTIVATION (2-6s)
[Problem statement]
[Stakes established]

## Beat 3: ANTICIPATION (6-63s)

### Micro-turn 1 (6-12s): Revelation
[Why this problem exists]

### Micro-turn 2 (12-19s): Twist
[Conventional wisdom is wrong]

### Micro-turn 3 (19-26s): Setback
[Tried solution X, failed]

### Micro-turn 4 (26-33s): Emotional shift
[Frustration → hope]

### Micro-turn 5 (33-40s): Revelation
[Discovered new approach]

### Micro-turn 6 (40-47s): Twist
[Opposite of what you'd think]

### Micro-turn 7 (47-54s): Setback
[Almost gave up]

### Micro-turn 8 (54-63s): Emotional shift
[Breakthrough moment]

## Beat 4: VALIDATION (63-75s)
[Proof it works]
[Results, testimonial, data]

## Beat 5: AFFECTION (75-90s)
[Emotional payoff]
[CTA from place of trust]
[Loop back to hook]
```

## Common Mistakes

**Mistake:** No micro-turns (flat Anticipation)
**Fix:** Add revelation/twist/setback every 5-7s

**Mistake:** WPM constant throughout
**Fix:** Vary by beat (fast hook, slow close)

**Mistake:** Color grade static
**Fix:** Shift gradually from Oppressive → Vindicated → Confident

**Mistake:** CTA too early
**Fix:** Save for Affection beat (83%+)

**Mistake:** Micro-turns too fast (<5s)
**Fix:** Stretch to 5-7s, add breathing room

## Success Criteria

- 5-beat structure clear and timed correctly
- Micro-turns every 5-7s in Anticipation
- Color grade progression matches emotional arc
- WPM varies by beat (160 → 120)
- Retention targets met
- Muse beats validated (all 4 tests)
- Duration 60-120s
- QA score >60
- Total time <45 minutes to produce
- Cost <$3 per 90s video

## Tools

- Muse: Story engine + beat validation
- Hype Jet 8.2: 5-beat pacing + micro-turns
- Kallaway: Hook scoring
- vsl CLI: Caption rendering
- Veo3: Cinematic B-roll (optional)
- ElevenLabs: Voiceover
- Color grading: Oppressive Dawn, Vindicated Clarity, Confident Home
