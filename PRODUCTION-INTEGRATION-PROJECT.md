# Production Integration Project

Goal: tie off the seven loose ends between your video framework (Muse → Format Router → plugins → VTL → QA)
and the render engine we built (frames-to-film: frames → Seedance → cut → finish → sound), so the next short
film runs clean, with few re-rolls, through one connected system.

**Guiding principle:** your framework is the source of truth. The render engine is a *producer* the pipeline
dispatches to, not a parallel system. Every item below moves us toward one source of truth, not two.

**The gate:** all seven items Done → Ray returns → we test one real short film end to end.

Status keys: ⬜ not started · 🟡 in progress · ✅ done · 🔵 needs Ray's decision

---

## Phase A — Read and audit (no framework edits, no spend)

### A1. Read Hoyos (loose end #5) ✅
- **What:** Read the Hoyos short-form plugin's actual beat structure. Finding: it was never documented in the
  repo (only a 4-bullet name-drop). Ray supplied the primary source (Jenny Hoyos method breakdown video).
- **Done (2026-07-19):** wrote `HOYOS_PLUGIN.md` — the enumerated plugin (34s target, value-per-second, the
  5-slot rollercoaster arc, hook-foreshadow / but-so / dual-narrative / peak-end / breathe, mute+avatar+
  retention-graph QA, buckets) + the **Muse↔Hoyos compatibility map**. UNIFIED spec Stage 4 now points to it.
- **Deepened (2026-07-19, 2nd source):** Ray supplied a second Hoyos interview. Added to HOYOS_PLUGIN.md:
  A-plot/B-plot engine, B-plot sourcing (self/customer/commenter/object), character-as-caricature, the 5-Whys
  story finder, one-conflict throughline (time/mechanism stake), the hook→ending→theme scripting order + the
  short-form 2+2-then-state-it, and the 10-minute selection rule.
- **Deepened (2026-07-19, 3rd source, the 0→8M growth interview):** added the retention standard (under 30s
  ≥100%/never <95%, ~34-45s band, channel-wide length consistency, view-vs-swipe as hook read), first-frame=
  thumbnail / spoken-line=title, question+stakes-raiser hooks, the visual cold-open ("start already in the
  story"), progression as cause-and-effect on a visible progress bar (the mechanism), the ending-loops rule,
  and idea selection (outliers + avatar-fit filter + shareable/steps-rewatch + relatable=universal).
- **Manuals folded (2026-07-19):** the "4th source" was the two operations manuals (no 4th transcript). Added a
  clearly-labeled **Operations-manual layer**: outlier 4-layer teardown + cross-platform validation + blue
  ocean, the 10-hook formula bank (pairs with Kallaway), BUTO (but/so/therefore + 3 conflict layers), psych
  levers (5th-grade readability + dopamine loop; mirror-neuron/bias tagged [manual's claim]), micro-second
  retention + recovery micro-hooks, production reps, the success-formula/avoid-list loop. Embellished specifics
  flagged as the manual's claim, not law.
- **Source set CLOSED:** 3 transcripts + 2 manuals, all folded into HOYOS_PLUGIN.md. A1/A5 complete.
- **Compatibility answer (for Ray's question):** compatible by design and reinforcing. Cleanest statement (in
  Hoyos's own words): **A-plot = Hoyos** (format/hook/pacing/bucket), **B-plot = Muse** (character/why/theme).
  Every video is a Hoyos-format wrapper around a Muse-truth. Three tests also coincide (Muse Visual = Hoyos
  mute; Muse Consequence = Hoyos but/so + one-conflict; Muse Desire = Hoyos 5 Whys). Full tables in
  HOYOS_PLUGIN.md.
- **Owner:** me · **Status:** ✅ DONE (beat-cut consuming Hoyos slots is a C1 wiring task)

### A2. Document your front-end output (loose end #2, part 1)
- **What:** Capture exactly what the Format Router + plugins produce (the shot list / VO / prompt shape) so
  we know the seam we're connecting to.
- **Done when:** a short "front-end output contract" note exists (fields, format, an example).
- **Owner:** me · **Status:** ⬜

### A3. Housekeeping (loose end #7)
- **What:** Verify the standing config: ARK Seedance model, permissioned ElevenLabs key, Gemini + Groq keys.
  Capture the real token/cost via `/cost` (Ray runs it).
- **Done when:** a short config note lists the verified keys/models; the real cost figure replaces the estimate.
- **Owner:** me (config) + Ray (`/cost`) · **Status:** ⬜

---

## Phase B — Reconcile the fork (align tooling to your framework)

### B1. De-fork the skill (loose end #1)
- **What:** Strip duplicated doctrine from `frames-to-film/SKILL.md` (camera rules, QC, story structure) and
  point it at your VTL, Cinematography Library, and Muse as the source of truth. Narrow the skill's role to
  the Production stage only.
- **Done when:** the skill references your docs instead of restating them; no competing camera/QC/story rules
  remain in the skill.
- **Owner:** me · **Status:** ⬜

### B2. Canonical captions (loose end #4) ✅ DECIDED
- **What:** Resolve caption-vsl vs `finish.py`. caption-vsl is canonical for text-on-screen.
- **Ray's call (2026-07-18):** caption-vsl owns text-on-screen. `finish.py` is used ONLY for burning
  captions directly onto generated video (the case caption-vsl doesn't cover). Scope it to that, note it.
- **Done when:** `finish.py` header + SKILL.md say "burn-in on generated video only; caption-vsl is canonical
  for everything else." No overlap.
- **Owner:** me implements · **Status:** ⬜ (decided, not yet implemented)

---

## Phase C — Connect and enforce

### C1. Register the producer (loose end #2, part 2) 🔵
- **What:** Add a producer layer to the Format Router / Unified Pipeline: generated-film → frames-to-film
  (Seedance), text-on-screen → caption-vsl. Wire `assemble.py` to consume the front-end output from A2.
- **Done when:** the pipeline can take a story + shot list and dispatch it to the right producer, and the
  render engine reads the front-end's beat map.
- **Owner:** me · **Depends on:** A1, A2, B1 · **Status:** ⬜

### C2. Enforce the gate everywhere (loose end #3)
- **What:** Make the enforced frame gate the only render path. The project scripts must call the gated
  `seedance.py` (or inherit its gate), so nothing can make a clip on an unapproved frame.
- **Done when:** one gated wrapper is used everywhere; a test proves an unapproved frame is refused.
- **Owner:** me · **Status:** ⬜

### C3. Merge the Seedance VTL column (loose end #1, cont.)
- **What:** Fold `VTL_SEEDANCE_COLUMN_PROPOSAL.md` into `VISUAL_TRANSLATION_LAYER.md` (or keep it as the
  official motion column) so the production knowledge lives in your framework, not a side doc.
- **Done when:** the Seedance motion column is part of the VTL, reviewed.
- **Owner:** me, Ray reviews · **Status:** ⬜

---

## Phase D — Close the current film

### D1. Sound + confirm final (loose end #6) ✅ DECIDED — score it
- **What:** Score the dog "Cruise" film with music + SFX. Confirm `cruise_FINAL_v1.mp4` carries every fix.
- **Ray's call (2026-07-18):** score it now (don't defer). Sound source = ElevenLabs.
- **Seedance-audio finding (2026-07-18, RESOLVED):** Seedance 2.0 does have native audio (`generate_audio`
  field, default off, works on image-to-video), but it's one un-isolatable mixed track, it desyncs under our
  retiming, and it fights the locked VO. So ElevenLabs stays the source. Full write-up in the VTL Seedance
  column ("Native audio" section). Seedance-ambient harvest is a later experiment, not this film's path.
- **Done when:** the film is scored (one continuous ElevenLabs music bed + isolated SFX at their timestamps
  under the VO) and exported final; final verified.
- **Progress (2026-07-18):** v1 scored with 8 SFX → Ray flagged the SFX as ungrounded (a loud zipper where
  no one's pulling a zipper; SFX came from script labels, not the picture). Dropped the SFX. **Keeper =
  `final/cruise_SCORED_v2.mp4`** (63.000s, picture copied, VO + music bed at 0.11, no SFX). Key audit done:
  caption-vsl/my-feet-film ElevenLabs key has `sound_generation`; claudeclaw key does NOT.
- **Owner:** me · **Status:** ✅ DONE (music-only score delivered; SFX intentionally deferred to the spotting
  tool below, can re-spot this film anytime)

### D3. Sound spotting — picture-grounded SFX (new, built 2026-07-18) ✅
- **What:** SFX must be spotted from the finished footage, not invented from the script. Built
  `frames-to-film/scripts/spot.py`: Gemini watches the cut, lists only VISIBLE sound-producing actions with
  on-screen timestamps → human edits the sheet → `approve` gate → `render` generates one sound per surviving
  row (timed + per-row gain) and mixes in. Same enforced-gate discipline as the frame gate (G4).
- **Validated:** ran it on the dog film. It replaced the phantom zipper with "hands folding clothes → cloth
  rustle," caught the fur stroke / pawsteps / the yard pack, and did not invent the car/lock/phone I'd
  guessed. Sheet sample at `pixar-cruise/final/sound/spotting.json`.
- **Wired into:** SKILL.md Sound phase (step 9 + G4 gate + scripts list). Engine = Gemini (Ray's call).
- **Owner:** me · **Status:** ✅ DONE

### D2. Record the rest of the package (loose end #6, cont.)
- **What:** Note the status of the other two dog concepts (real-dog, watercolour: storyboarded, not produced)
  and the avatar UGC + founder (scripts + posters only). In or out of scope.
- **Done when:** their status is recorded so nothing is silently dropped.
- **Owner:** me · **Status:** ⬜

---

## Order of work

A1 · A2 · A3  (reads, safe, parallel)
   → B1 · B2  (reconcile)
      → C1 · C2 · C3  (connect + enforce)
         → D1 · D2  (close the film)
            → GATE: all done → test a short film

Two items need your call before I can finish them: **B2** (which tool owns captions) and **D1** (score the
dog film now or defer). Everything in Phase A and B1 I can start with no framework edits and no spend.
