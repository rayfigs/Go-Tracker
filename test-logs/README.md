# Video Generation Test Logs

This directory contains detailed logs from video generation tests across all workflow types. Purpose: battle-test each process to determine best practices and tune SOPs.

## Test Framework

**5 projects per workflow type:**
1. **Muse (full process)** - Complete story engine with all validation
2. **Jenny Hoyos (short-form)** - 30-second arc optimization
3. **Kallaway (hook-focused)** - First 3-5s pattern interrupt
4. **Hype Jet (pacing-focused)** - 5-beat retention structure
5. **JET (hybrid)** - Journey, Emotion, Transformation

**Each test project generates:**
- 5 videos (different avatars/scenarios)
- Detailed logs (JSON format)
- Comparative analysis

## Log Format

```json
{
  "timestamp": "2026-04-17T10:30:00Z",
  "workflow": "UGC_VOC_LipSync | Caption_VSL | ShortForm_Hoyos | MidForm_HypeJet | JET",
  "test_project": "Muse_Test_01",
  "avatar": "Tech Parent Justifying Choice",
  "duration_target": "30s",
  "frameworks_used": ["Muse", "Jenny Hoyos", "Kallaway"],
  
  "script": {
    "word_count": 75,
    "segment_count": 3,
    "hook_score": 17,
    "hook_archetype": "Contradiction",
    "muse_character_score": 18,
    "muse_dimensions": {
      "desire": 5,
      "uniqueness": 4,
      "motivation": 4,
      "narrative_strength": 3,
      "communication": 2
    },
    "beats_validated": true,
    "beat_tests": {
      "consequence": "pass",
      "pressure": "pass",
      "identity": "pass",
      "visual": "pass"
    },
    "emotional_arc": ["hook", "conflict", "journey", "resolution"]
  },
  
  "generation": {
    "clips_generated": 3,
    "clips_failed": 0,
    "retries_used": 0,
    "total_time_seconds": 450,
    "cost_breakdown": {
      "gemini_images": 0.02,
      "veo3_clips": 2.40,
      "elevenlabs_v2v": 0.50,
      "whisper_qa": 0.01,
      "total_usd": 2.93
    }
  },
  
  "qa": {
    "wpm": 145,
    "lip_sync_similarity": 0.87,
    "audio_normalized": true,
    "visual_consistency": 0.92,
    "pov_alignment": true,
    "final_score": 88,
    "pass": true,
    "retry_needed": false
  },
  
  "output": {
    "file": "avo4-tech-parent-justify.mp4",
    "size_mb": 5.3,
    "duration_seconds": 24.3,
    "aspect_ratio": "9:16",
    "resolution": "720x1280"
  },
  
  "feedback": {
    "what_worked": "Hook grabbed attention immediately, emotional arc felt authentic",
    "what_failed": "Third clip had slight audio dropout, required retry",
    "improvements": "Could reduce segment count to 2 longer clips for smoother pacing",
    "framework_notes": "Muse character scoring caught weak Communication score early, improved script before generation"
  }
}
```

## Testing Schedule

**Week 1: Muse Process (5 projects)**
- Day 1: Tech parent scenario
- Day 2: Healthcare professional scenario
- Day 3: Small business owner scenario
- Day 4: Educator scenario
- Day 5: Analysis + SOP draft

**Week 2: Jenny Hoyos Process (5 projects)**
- Day 1-4: 4 short-form scenarios
- Day 5: Analysis + comparative report

**Week 3: Kallaway + Hype Jet (5 projects each)**
**Week 4: JET + Hybrid (5 projects each)**
**Week 5: Final analysis and SOP consolidation**

## Analysis Metrics

For each workflow type, track:

### Script Quality
- Average Muse character score
- Hook effectiveness (% scoring ≥15/20)
- Beat validation pass rate
- Emotional arc coherence (human rating 1-10)

### Generation Efficiency
- Average time per video
- Average cost per video
- Retry rate (% clips requiring retry)
- Failure rate (% clips failed after 3 retries)

### QA Performance
- Average speech rate (target: 130-160 WPM)
- Average lip sync similarity (target: ≥80%)
- QA pass rate (% videos scoring >85)
- Human review rate (% videos scoring <60)

### Output Quality
- Professional quality (human rating 1-10)
- Emotional impact (human rating 1-10)
- Avatar authenticity (human rating 1-10)
- Would-use-in-production (yes/no)

## Comparative Report Template

After each workflow type is tested:

```markdown
# [Workflow Name] Test Results

**Test period:** [dates]
**Projects completed:** 5/5
**Total videos generated:** 25

## Summary Metrics

| Metric | Result | Target | Pass |
|--------|--------|--------|------|
| Avg cost per video | $2.93 | <$5 | ✓ |
| Avg time per video | 45min | <60min | ✓ |
| QA pass rate | 88% | >85% | ✓ |
| Retry rate | 12% | <20% | ✓ |

## Framework Performance

**Strengths:**
- [What worked consistently well]

**Weaknesses:**
- [What failed or needed frequent intervention]

**Surprising findings:**
- [Unexpected results, good or bad]

## Best Practices Identified

1. [Practice from testing]
2. [Practice from testing]
3. [Practice from testing]

## SOP Updates Needed

- [Change to documented process]
- [New rule or guideline]
- [Tool/setting optimization]

## Next Steps

- [Improvements to test in next round]
```

## File Naming Convention

```
YYYYMMDD_HHMMSS_[workflow]_[project]_[avatar].json
```

Examples:
- `20260417_103000_ugc_voc_muse_test_01_tech_parent.json`
- `20260418_140000_shortform_hoyos_test_02_healthcare.json`

## Analysis Scripts

```bash
# Generate summary report
python3 analyze_logs.py --workflow UGC_VOC --output muse_summary.md

# Compare workflows
python3 compare_workflows.py --workflows Muse,Hoyos,JET --output comparison.md

# Cost analysis
python3 cost_analysis.py --date-range 2026-04-01:2026-04-30
```

## Current Status

- [ ] Muse Process (0/5 projects)
- [ ] Jenny Hoyos Process (0/5 projects)
- [ ] Kallaway Process (0/5 projects)
- [ ] Hype Jet Process (0/5 projects)
- [ ] JET Process (0/5 projects)

Last updated: 2026-04-17
