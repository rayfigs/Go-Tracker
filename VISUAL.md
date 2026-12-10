# VISUAL.md — Colina International Avatar Specs

> HARD RULES. These are locked constraints, not suggestions. Every image and video generation request for Colina avatars must satisfy all constraints below. If a prompt doesn't include all required elements for the correct avatar, stop and fix the prompt before generating.

---

## How to use this file

Before generating any image or video for a Colina avatar:
1. Identify which avatar you're generating for (avo1, avo2, or avo3)
2. Copy the base prompt string for that avatar
3. Do NOT override the locked fields (skin tone, age range, gender, wardrobe color, setting)
4. Append scene-specific details (emotion, action, lighting variation) after the base prompt

---

## Avatar 1 — Cluj Tech Parent (`avo1-cluj-tech-parent`)

**Character:** Romanian man making a deliberate choice about his son's education. Confident, analytical, slightly defensive about the decision. Proves it with data, not emotion.

### Locked Fields

| Field | Value |
|-------|-------|
| Gender | Male |
| Ethnicity | Romanian |
| Age | Mid-30s |
| Hair | Dark, clean-cut |
| Wardrobe | Casual tech-company hoodie or simple crew neck — neutral or dark color |
| Setting | Modern home — warm ambient light from window, minimal background clutter |
| Film style | Shot on 35mm |
| Color tone | Warm golden-hour |
| Aspect ratio | 9:16 vertical |
| Format | Cinematic UGC portrait |

### Base Prompt String

```
Cinematic UGC vertical portrait, 9:16. Romanian man, mid-30s, dark hair, clean-cut, wearing a casual tech-company hoodie or simple crew neck. Standing or sitting in a modern home, warm ambient light from a window. He speaks directly to camera with measured confidence. Natural skin texture, shallow depth of field, bokeh background. Shot on 35mm, warm golden-hour tone. Real, grounded. UGC style.
```

### Hard No-Gos

- No blond or red hair
- No formal business attire (suits, dress shirts)
- No outdoor settings
- No visible logos or branded clothing
- No dramatic or moody lighting — must stay warm and grounded
- No age drift above 40 or below 30

---

## Avatar 2 — Expat Parent (`avo2-expat-parent`)

**Character:** Woman who moved countries for her family and found an unexpected answer to an uncertain situation. Quiet earnestness, not performative emotion. She's settled, not searching.

### Locked Fields

| Field | Value |
|-------|-------|
| Gender | Female |
| Ethnicity | International — Dutch, British, or Northern European |
| Age | Early 30s |
| Hair | Light skin, natural hair pulled back casually |
| Wardrobe | Simple linen top — natural, muted tones |
| Setting | Cozy apartment interior — books or plants softly blurred in background, afternoon light |
| Film style | Shot on 35mm |
| Color tone | Soft warm tones |
| Aspect ratio | 9:16 vertical |
| Format | Cinematic UGC portrait |

### Base Prompt String

```
Cinematic UGC vertical portrait, 9:16. Woman, early 30s, international look — could be Dutch, British, or Northern European. Light skin, natural hair pulled back casually, wearing a simple linen top. Sitting in a cozy apartment, afternoon light, books or plants softly blurred in the background. She speaks to camera with quiet earnestness. Natural skin texture, shallow depth of field. Shot on 35mm, soft warm tones. UGC style.
```

### Hard No-Gos

- No dark hair — must be light (blonde, light brown, or auburn)
- No bright or saturated wardrobe colors
- No outdoor settings
- No studio or plain-background look — setting must feel lived-in
- No dramatic expressions — tone is calm and settled
- No age drift above 38 or below 28

---

## Avatar 3 — Alt-Ed Believer (`avo3-alt-ed-believer`)

**Character:** Romanian woman who stopped arguing with her mother about school choice. She's done explaining herself. The proof is her daughter walking into school excited on a Monday.

### Locked Fields

| Field | Value |
|-------|-------|
| Gender | Female |
| Ethnicity | Romanian |
| Age | Early 30s |
| Hair | Dark, down or loosely tied |
| Wardrobe | Simple cotton shirt — earthy, natural tones |
| Setting | Kitchen or living room — lived-in real home, objects visible in background |
| Film style | Shot on 35mm |
| Color tone | Earthy warm tones |
| Aspect ratio | 9:16 vertical |
| Format | Cinematic UGC portrait |

### Base Prompt String

```
Cinematic UGC vertical portrait, 9:16. Romanian woman, early 30s, dark hair down or loosely tied, wearing a simple cotton shirt. Standing in a kitchen or living room — lived-in, real home with objects in the background. She speaks directly to camera with quiet conviction. Calm, grounded, slight intensity behind the eyes. Natural skin texture. Shot on 35mm, earthy warm tones. UGC style.
```

### Hard No-Gos

- No light or blonde hair
- No office or modern minimalist setting
- No neutral/sterile backgrounds — room must look used and real
- No smiling or cheerful demeanor — tone is calm with underlying intensity
- No age drift above 38 or below 28

---

## Shared Rules (All Three Avatars)

These apply to every generation regardless of avatar:

- **No text overlays** in generated images or video frames
- **No visible product placement** or branded items
- **Natural skin texture** — no smoothed, airbrushed, or AI-glossy skin
- **Shallow depth of field** — background must be bokeh, never sharp
- **Direct camera address** — character looks at lens, not off to the side
- **No hands covering face** — hands can be visible but not blocking the subject
- **No extreme emotions** — all three avatars are grounded and measured, not performative
- **Consistent lighting across clips** — within a single video, lighting must not shift dramatically between segments

---

## Generation Method

| Task | Correct method | Forbidden |
|------|---------------|-----------|
| UGC avatar video | Vertex AI image-to-video (`generateVideoVeo()`) with reference image | `generateVideoVeoText()` — text-to-video only, no lip sync |
| Reference image | Generate via Gemini image generation using base prompt above | Skipping the reference image step |
| Audio | Pre-generated ElevenLabs MP3 per avatar in `/caption-vsl-generator/output/colina/` | Re-generating ElevenLabs audio per session |
| Final assembly | FFmpeg concat + audio overlay after all clips are generated | Stitching clips without confirming lip-sync quality first |

See `GENERATION_RULES.md` for the full prerequisite checklist before any run.
