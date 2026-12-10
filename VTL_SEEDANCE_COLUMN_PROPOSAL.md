# Visual Translation Layer — Seedance Motion Column (PROPOSAL)

Version 0.1 (proposal, not wired) | drafted from the raccoon + FurBnB dog-ad production lessons

> This extends `VISUAL_TRANSLATION_LAYER.md` for the **Seedance image-to-video** production path. It does
> not change the existing layer. Review, then merge the parts you want. Everything here is the "what a
> finished frame is allowed to DO" layer that sits one step after your existing "what the model can render."

---

## Why a separate column (the one thing to understand)

Your VTL was validated for **Veo3** (text-to-video: one generation makes the whole shot) and for **Gemini
stills** (Mode 2, reference-anchored). Seedance is different: it is **image-to-video**. It takes a finished
Gemini still — already composed, color-graded, and face/place-locked by your existing layer — and only
**adds motion**.

So the composition is already solved by your current VTL. The Seedance column classifies the **motion**, not
the frame. Your layer builds the frame; this layer decides what that frame moves like.

```
… Format Router (Hoyos / Hype Jet / Kallaway)
     ↓
   VISUAL TRANSLATION LAYER  →  Gemini still  (Mode 2, reference-anchored)
     ↓                              ↓
                            FRAME GATE (human approves the still — hard stop)
     ↓                              ↓
   SEEDANCE MOTION COLUMN  ←  (this)  →  Seedance clip
     ↓
   beat-cut on the plugin's beat map + VO word timing
     ↓
   QA → human → delivery
```

---

## Seedance production defaults (bake into the wrapper, never the prompt)

These are the four quirks that caused the most re-rolls. They belong in the render wrapper, so they are
never a live decision:

1. **Crop-to-fill 9:16, never stretch.** A mismatched-aspect input gets squished otherwise.
2. **Trim the frame-0 snap (~0.25s).** Seedance drops your input still in as literal frame 0, then starts
   its motion at a slightly different scale on frame 1 — a one-frame horizontal pop. Trim the head.
3. **Constant frame rate out.** Variable-speed fits without CFR drift the timeline off the voice.
4. **Frame gate.** No clip is generated on a still the human has not approved. Enforced, not trusted.

---

## Camera defaults (the cadence lessons)

- **Static locked-off is the default** for a single subject. It avoids most morph/drift.
- **Zoom is allowed, not banned.** The failure is *sameness* — many shots all doing the same slow push read
  cheap. Vary it: mix statics with the occasional push, change height/angle.
- **≥30% frame change between neighbors.** Two shots of the same subject from the same angle read as an
  error, not an edit. If two adjacent beats share a location, change the lens or the height.
- **A scripted mechanical move** (a door, a gate) uses **first/last-frame**, not a text-described move.

---

## GREEN motion — ask for it directly

Single-subject, ambient, or within-frame action. Seedance handles these from a good still.

| ID | Motion cue | Seedance prompt fragment | Notes |
|----|-----------|--------------------------|-------|
| M-G01 | Static hold | "locked-off static camera; the subject holds, subtle breath / ear / hair movement" | Safest. Most shots should be this. |
| M-G02 | Single subject moves within frame | "the dog trots across the grass; camera stays static" | Reliable, the subject animates, the frame doesn't. |
| M-G03 | Gentle push-in | "very slow push-in" | Fine in moderation. Vary so neighbors don't all push. |
| M-G04 | Ambient environment | "leaves drift, dusk light flickers; the subject stays still" | Atmosphere carries the shot. |
| M-G05 | Hands / one action | "hands keep folding clothes into the suitcase; camera static" | One action per shot. |

---

## YELLOW motion — swap the language

The intent is right, the phrasing produces the failure. Swap it.

| ID | Asked for | Fails as | Swap to |
|----|-----------|----------|---------|
| M-Y01 | "pan across the row of cages" | near objects **grow** (a pan through a perspective corridor reads as a dolly, scaling the foreground) | "static camera; the caged dogs shift and peer out" — move the subjects, not the camera |
| M-Y02 | "zoom in" on many shots | repetitive, cheap sameness | vary: mostly static, one deliberate push; change the angle on the neighbor |
| M-Y03 | "the dog jumps onto the bed" | enlarges / rescales the subject so it no longer matches | keep the subject small: "the dog hops up and settles" from a wider still, or a static watch |
| M-Y04 | "the camera flies through the space" | morph / warp | a single-axis gentle move, or static |

---

## RED motion — route to first/last-frame or a cut

Seedance can't do these as one text-driven clip. Route them.

| ID | Asked for | Failure mode | Route |
|----|-----------|--------------|-------|
| M-R01 | A door / gate closing, latch clicking | mid-swing morph, see-through door | **first/last-frame**: an "open" still and a matched "closed" still, Seedance interpolates the swing |
| M-R02 | A scale or reveal change mid-clip | one-frame "snap" | two stills (start + end), or a straight cut — not one clip |
| M-R03 | A pack running in sync / multi-object choreography | breaks, duplicates, warps | compose the pack **in the still**; Seedance only adds ambient motion on top |
| M-R04 | A precise object handoff between two figures | uncanny (matches your R01) | show the result still, animate lightly |

---

## Refinement to your Mode 2 (native 9:16 + place consistency)

Your Batch-1 finding was "a different woman is generated each time without a reference." We hit the dog
version, and two additions closed it:

1. **Native 9:16.** Gemini matches the aspect of its reference images, and a trailing "9:16" instruction is
   ignored. So pass **portrait-cropped references** and **lead** the prompt with "native vertical 9:16 tall
   portrait frame," then hard-crop to 720×1280. (Landscape refs were producing landscape frames.)
2. **Lock the place, not just the face.** Your Mode 2 anchors the character. Add **one board per
   environment** (home, kennel, daycare) passed as a reference too, so the location holds shot-to-shot. Most
   of our "wrong house / different house" re-rolls were an unanchored environment.

---

## Beat-cut connection (Hoyos / Hype Jet)

The "cut per visual beat" — Hype Jet's micro-turn rule (a distinct beat every 5–7s) and the Hoyos short-form
plugin — is the edit rule, and we confirmed it in practice: the dog film's good-home section changes shot on
every visual beat and it lands. The cut should read the **beat map from the Format Router's plugin output**
plus the **VO word timing** (Whisper), and land each cut on its word. The edit should consume the plugin's
beats, not hand-authored timings.

---

## Native audio (Seedance 2.0) — known capability, not our sound source

Seedance 2.0 can generate audio jointly with the video. On our ByteDance ARK/ModelArk endpoint it is the
`generate_audio` boolean field (default **false**), and it works on image-to-video. When on, it produces one
mixed track: dialogue + sound effects + ambient + music, frame-synced.

**We keep it off (default) and score with ElevenLabs instead.** Four reasons it doesn't fit this pipeline:

1. **One mixed track, no stems.** You can't isolate just an SFX (a door latch, a bark) from the ambient/music.
   Our sound design needs isolated, placeable elements.
2. **Retiming desyncs it.** The assembler head-trims ~0.25s and time-stretches clips to fill beat windows.
   Any frame-synced native audio pitch-shifts and drifts as soon as the clip is retimed.
3. **It fights the locked VO.** The film's spine is one continuous voiceover; per-clip native dialogue/ambient
   under it turns to mud. Lip-sync is for human faces, not a dog-POV VO.
4. **Per-clip, not per-film.** Music restarts every clip; we want one continuous bed.

So: ElevenLabs Music (one continuous bed that survives the cut) + ElevenLabs sound-generation (isolated SFX
placed at exact timestamps by `sound.py`). Reference-audio input (`audio_urls` / `@Audio1`) exists only on the
reference-to-video endpoint, not plain image-to-video.

**One experiment worth running later:** on a single establishing shot we do NOT retime and that has no competing
VO, turn `generate_audio` on and harvest its ambient as a low texture bed. Marginal vs ElevenLabs ambient, so
it's a test, not the path. (Confirmed against BytePlus ModelArk API reference + apidog, 2026-07-18.)

## Negative motion bank (append to Seedance prompts)

- Always: `no morphing, no warping, no scale change, no camera shake, keep the subject the same size`
- Mechanical objects: `solid and opaque, no transparency`
- Packs / crowds: `each animal stays separate, no duplicates, no merging`

---

## Validation (a Seedance prompt passes if)

1. It names the camera explicitly (static unless the beat scripts a move).
2. It does not ask for a pan across a perspective corridor.
3. A scripted mechanical move uses first/last-frame.
4. The neighboring shot differs by at least ~30%.
5. Motion is single-subject or ambient, not multi-object choreography.
6. The negative motion bank is appended.

---

## Where this would live in the codebase (for when you decide to wire it)

- Sits beside `VISUAL_TRANSLATION_LAYER.md` as its motion counterpart.
- The composition path is unchanged: Muse → VTL → Gemini still.
- After the still passes the frame gate, this column selects the motion prompt (a small lookup, same shape
  as your GREEN/YELLOW/RED classifier).
- The render wrapper (crop, snap-trim, CFR, first/last-frame) is the `frames-to-film` skill's `seedance.py`.
- The Production stage of `UNIFIED_VIDEO_PIPELINE_SPEC.md` gains a second back-end: **Seedance** (generated
  film) alongside routing **text-on-screen** work to the `caption-vsl` tool.
