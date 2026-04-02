# Cinematic Story-First Workflow

A practical methodology for creating compelling cinematic short films with consistent visuals.

## The Problem with Current Approach

Current tool generates everything at once - story elements, script, storyboard, images. This creates:
- **Bloated prompts** with too many competing concepts
- **Inconsistent characters** because each image is generated in isolation
- **Weak story beats** because structure isn't locked before visuals

## The Solution: Story-First, Then Lock Visual Identity

### Phase 1: Story Foundation (Do This First)

Before generating ANY visuals, lock down:

1. **The Core Emotional Arc**
   - What's the BEFORE state? (pain, frustration, hopelessness)
   - What's the TRANSFORMATION moment?
   - What's the AFTER state? (relief, empowerment, freedom)

2. **The Single Protagonist**
   - ONE character the audience follows
   - Specific physical appearance (locked before any images)
   - Their flaw and their superpower

3. **The 5-Beat Structure** (Hype Jet 8.2)
   ```
   1. STIMULATION (0-15s): Pattern interrupt. Visually jarring opening.
   2. CAPTIVATION (15-30s): Establish the pain. Show the struggle.
   3. ANTICIPATION (30-45s): Hint at hope. The turning point approaches.
   4. VALIDATION (45-60s): The solution reveals itself. Proof it works.
   5. AFFECTION (60-90s): Emotional payoff. Call to action from place of trust.
   ```

### Phase 2: Visual Identity Lock

Before generating images, define a **Visual Bible**:

```
STYLE: [One phrase - e.g., "Laika-style stop-motion"]
PALETTE: [3-4 colors - e.g., "warm amber, deep teal, muted cream"]
LIGHTING: [Consistent - e.g., "harsh overhead with soft fill"]
MATERIAL: [For animation - e.g., "clay with visible texture, felt props"]

CHARACTER:
- Name: Sarah
- Appearance: Caucasian woman, mid-30s, auburn hair in messy bun,
  tired eyes with dark circles, wearing gray oversized cardigan
- Hands: Slender fingers, unpainted nails, visible veins
```

### Phase 3: Scene-by-Scene Prompts (Simple & Focused)

Each prompt follows this exact template:

```
[STYLE], [SUBJECT doing ACTION], [SETTING], [ONE KEY DETAIL]
```

**Good Example:**
```
Stop-motion clay puppet, tired woman staring at bathroom mirror,
dim bathroom, pill bottles scattered on counter
```

**Bad Example (too complex):**
```
Stop-motion animation scene, extreme close-up 9:16 vertical composition,
felt and clay puppet hand sweeping across white marble counter,
miniature handcrafted supplement bottles mid-fall, paper labels with
tiny text, scattered colored bead pills bouncing, porcelain sink below,
tense gripping fingers on counter edge, tactile materials...
```

### Phase 4: Generation Strategy

**Option A: Use This Tool with Manual Refinement**
1. Generate storyboard for structure only (ignore the image prompts)
2. Manually rewrite each image prompt using the simple template
3. Generate images one at a time, refining until character is consistent
4. Use "Select from History" to pick best versions

**Option B: Use External Tools for Better Consistency**

For maximum consistency, consider this workflow:

1. **Midjourney** for initial character design
   - Generate 4-6 variations of your protagonist
   - Pick ONE and use --cref (character reference) for all subsequent images

2. **ComfyUI / Automatic1111** for batch generation
   - Use IP-Adapter or InstantID for face consistency
   - ControlNet for pose/composition control

3. **Runway ML / Kling** for image-to-video
   - Once you have consistent stills, animate them

**Option C: Hybrid Approach**
1. Use this tool for story structure and script
2. Export prompts to external tools for image generation
3. Import images back for animatic assembly

---

## Practical Checklist

### Before You Start
- [ ] Write a 2-3 sentence emotional journey (Before → Transformation → After)
- [ ] Define ONE protagonist with specific physical details
- [ ] Choose ONE visual style and stick to it
- [ ] Define your color palette (3-4 colors max)

### Story Structure
- [ ] Scene 1-2: STIMULATION - What grabs attention?
- [ ] Scene 3-5: CAPTIVATION - What's the pain?
- [ ] Scene 6-8: ANTICIPATION - What's the hope?
- [ ] Scene 9-11: VALIDATION - What's the proof?
- [ ] Scene 12-15: AFFECTION - What's the emotional payoff?

### Image Prompts
- [ ] Each prompt is under 30 words
- [ ] Each prompt has: Style + Subject + Action + Setting + One Detail
- [ ] Character name is replaced with physical description
- [ ] No technical terms (9:16, depth of field, composition)
- [ ] No motion words (transitioning, panning, sweeping)

### Quality Control
- [ ] First image establishes character look - all others must match
- [ ] Lighting is consistent across all scenes
- [ ] Color palette is maintained
- [ ] Style anchor appears in every prompt

---

## Example: Weight Loss Journey

### Story Foundation
**Before:** Exhausted, defeated, surrounded by failed diet products
**Transformation:** Discovers the real reason diets fail
**After:** Confident, energized, in control

### Character
**Sarah:** Caucasian woman, 35, auburn hair in messy bun, tired eyes,
gray cardigan, slender hands with unpainted nails

### Visual Bible
- Style: Laika-style stop-motion with clay and felt
- Palette: Warm amber (hope), cold blue (struggle), cream (neutral)
- Lighting: Harsh overhead bathroom light, soft golden for transformation
- Material: Smooth clay faces, felt clothing, miniature props

### Scenes

**1. STIMULATION - Pill Sweep**
```
Stop-motion clay puppet, woman's hand sweeping bottles off counter,
bathroom setting, harsh overhead light
```

**2. STIMULATION - Exhausted Face**
```
Stop-motion clay puppet, tired woman with dark circles staring at mirror,
dim bathroom, amber pill bottles reflected
```

**3. CAPTIVATION - Scale Dread**
```
Stop-motion clay puppet, woman's feet hesitating before bathroom scale,
cold blue lighting, cracked tile floor
```

**4. CAPTIVATION - Diet Graveyard**
```
Stop-motion clay puppet, woman sitting among scattered diet books,
living room floor, defeated posture
```

**5. ANTICIPATION - Phone Glow**
```
Stop-motion clay puppet, woman's face illuminated by phone screen,
dark room, hint of hope in expression
```

...and so on.

---

## Tool Recommendations by Phase

| Phase | This Tool | External Option |
|-------|-----------|-----------------|
| Story Structure | Yes - Use Cinematic format | ChatGPT/Claude for refinement |
| Character Design | Limited | Midjourney with --cref |
| Image Generation | Yes - with simple prompts | Midjourney, SDXL, Flux |
| Consistency | Use image history | IP-Adapter, InstantID |
| Video Generation | Yes - Runway/Kling/Luma | Same tools directly |
| Assembly | Yes - Animatic export | After Effects, Premiere |

---

## Key Insight

**The tool doesn't create compelling stories. YOU create compelling stories.**

The tool is a production assistant. It can:
- Help structure your narrative (script generation)
- Generate images from prompts (image generation)
- Assemble into video (animatic export)

But YOU must:
- Define the emotional journey
- Lock the character appearance
- Write focused, simple prompts
- Curate and select the best outputs

Treat this like directing a film:
1. Write the script first
2. Cast your actor (define character)
3. Set the visual style (art direction)
4. Shoot each scene (generate images)
5. Edit it together (animatic)

Don't expect the AI to be writer, director, DP, and editor all at once.
