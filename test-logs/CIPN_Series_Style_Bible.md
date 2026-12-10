# CIPN Film Series — Shared Style Bible (LOCKED)

**Lens:** Painterly 2D animated documentary (reference register: *Flee*).
**Applies to:** Andrea, Brenda, Mike (Films 1-3), reusable for the wider 10-film set.
**Purpose:** one locked look so every frame, beat, and film stays continuous. Nothing renders off-anchor. This is the Gate-B style anchor from the iteration-cycle SOP.

---

## 1. The look in one line
Hand-painted 2D animation, soft gouache/watercolor texture, real domestic spaces, restrained and tender. It reads as *documentary*, not cartoon, and clearly not live footage (so no uncanny valley on a sincere illness story).

## 2. Render + line
- Soft painterly fills, visible brush/paper texture, gentle grain.
- Thin, imperfect hand-drawn contour lines (not clean vector, not thick comic ink).
- Limited frame-rate feel (animated-on-twos), slight shimmer of hand-made motion.
- Faces drawn with restraint: few lines, expressive eyes, no caricature.

## 3. Palette + color-grade phases (maps to VTL)
| Story phase | Grade | Palette |
|---|---|---|
| Hook / symptoms (cold) | **Oppressive Dawn** | cool desaturated blue-grey shadows, clinical, muted |
| Dismissal (the low) | Oppressive Dawn, deepest | near-monochrome, isolating |
| Name + CTA (turn) | **Vindicated Clarity** | warm amber lift in midtones, hope returning |

Always full grade strings, never shorthand. The warm shift arrives only at the turn, never before.

## 4. Lighting
Soft single-source window light, large and directional. Domestic, natural, never studio. Shadows soft-edged. The world is quiet.

## 5. Camera + framing
- 9:16 portrait, always.
- Mostly still or very slow drift (documentary stillness). No swooping moves.
- Intimate scale: close on hands, feet, faces, objects. Wide only to show isolation.
- 30% rule: consecutive shots differ ≥30% in scale/angle so no two frames sit too close.

## 6. Character construction (the anchor rule)
- ONE locked hero turnaround per character (front + 3/4), generated once, approved, then every downstream frame is edit-chained from it. Never generate a character fresh.
- Construction sheet per character: age, build, hair, wardrobe (one outfit), and 1-2 signature props from their real story.
  - **Andrea:** mid-30s, tired but composed, hair loosely tied, soft sweater. Props: a flip-flop, a glass.
  - **Brenda:** late-40s, capable, sensible sneakers (she gave up dress shoes). Prop: the treadmill, socks.
  - **Mike:** middle-aged, grounded, physical-therapist hands. Prop: his hands, bare feet on textured ground.
- One person per frame unless the beat needs more. Limbs attached. No duplicates.

## 7. Prompt assembly order (every still)
```
1. Painterly-2D style block (this bible, verbatim)
2. Character identity from the locked anchor (verbatim)
3. Environment (real domestic space)
4. ONE shot action (single verb)
5. Camera + framing (portrait, scale)
6. Color grade string for the beat's phase
7. Negative constraints
```

## 8. Negative prompts (always)
`no 3D render, no Pixar/Dreamworks gloss, no photorealism, no live-action, no thick comic outlines, no clean vector flat, no text, no watermark, no extra limbs, no duplicate person, no landscape framing.`

## 9. Gates (from the iteration SOP — enforce before spending the next render)
- **Gate B (anchor):** hero turnaround approved before any scene still.
- **Gate C (still QA, per frame):** identity match to anchor, one-person anatomy, portrait aspect, correct grade for phase, painterly (not 3D/photoreal), 30% framing vs prior. Fail = don't move forward.
- **Gate D (motion):** animate only beats that need motion; ffprobe + frame-hash to prove motion; re-export versioned + faststart.
- **Gate E (final):** watch end-to-end, confirm CTA/quiz tail plays.

## 10. Production path (Workflow A, voice-first)
ElevenLabs VO (clone `YIGmOJ`, 130-160 WPM) → animated scene stills (Gemini, off anchor) → motion only where needed (Veo) → assemble in HyperFrames → captions (rorick-bold, no outlines) → quiz CTA card.
