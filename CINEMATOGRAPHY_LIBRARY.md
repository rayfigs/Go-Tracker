# Cinematography Library

Director-first reference for lenses, lighting, pacing, and iconic sequences. Use this to explain a visual target to collaborators, to pull prompt vocabulary for Gemini/Veo, or to anchor creative decisions to a known reference point.

**Companion files:**
- `INSPIRATION_GUIDE.md` — emotion → technique → prompt fragment (opposite lookup direction)
- `VISUAL_TRANSLATION_LAYER.md` — 31 classified cue types (GREEN/YELLOW/RED)

---

## How to Use This

**For prompt engineering:** Find the director whose look you're after. Use the **Prompt Vocabulary** section verbatim. Combine with a color grade string from INSPIRATION_GUIDE.md.

**For creative direction:** Reference the **Iconic Sequences** section when briefing a human collaborator or reviewing generated output.

**For pipeline decisions:** The **What Works in Generation** section tells you which techniques translate to Gemini/Veo vs. which ones don't.

---

## Directors

1. [David Fincher](#david-fincher)
2. [Denis Villeneuve](#denis-villeneuve)
3. [Park Chan-wook](#park-chan-wook)
4. [Barry Jenkins](#barry-jenkins)
5. [Wong Kar-wai](#wong-kar-wai)
6. [Darren Aronofsky](#darren-aronofsky)
7. [Terrence Malick](#terrence-malick)
8. [Stanley Kubrick](#stanley-kubrick)

---

## David Fincher

**Key DPs:** Jeff Cronenweth (Fight Club, The Social Network, Gone Girl), Erik Messerschmidt (Mank, The Killer), Dariusz Wolski (The Curious Case of Benjamin Button)

### Lenses
- Fight Club, Se7en: Cooke S2/S3 spherical, 35–85mm range, minimal distortion
- The Social Network onward: Zeiss Master Primes on RED/ARRI digital, razor-sharp, flat rendering
- Deliberately avoids wide-angle distortion — Fincher's world is slightly compressed, always controlled
- No flares, no breathing, no character — lenses are invisible tools

### Lighting Philosophy
Fincher lights what he wants you to see and shadows everything else. His sets are 80% darkness.
- **Practical-first:** Screen glow, single desk lamps, fluorescent strips. Every practical is augmented with a precisely placed source to match it
- **No motivated mystery:** You always know where the light is coming from — but the darkness around it is intentional
- **Face carving:** Sidelight that defines one cheekbone, lets the other fall away. Never flat
- **Blue-green bias:** Cold color temps (2700–3200K) with blue offset. Skin looks slightly clinical
- Key tell: Faces lit from slightly below screen level in dark rooms — information is illuminating the character

### Camera Movement + Pacing
- Locked off or imperceptibly slow push
- When the camera moves, it's on a precise programmed path (motion control), never handheld
- Shot lengths: 3–7 seconds. No shot overstays. Every frame has a purpose
- Famous for 40–99 takes to find the exact performance, then cuts on the one that feels inevitable
- Transitions are invisible — match cuts on sound, motion, or eyeline

### Editing Style
- Editors: Angus Wall, Kirk Baxter (both Oscar winners working with Fincher)
- Rhythm comes from dialogue and sound design, not music
- No reaction shots until they're earned
- Montage sequences are precisely timed to a specific beat map — if you changed the music, the whole sequence falls apart
- His trailers cut differently from his films: films are patient, trailers are frantic

### Color Signature
- Desaturated, pushed teal in shadows, yellow-green in midtones
- Skin tones drift toward olive or pale — warmth is removed
- High contrast but with detail held in shadows (crushed blacks are rare — he wants you to see what's in the dark)
- **Full prompt string:** `color grade: desaturated palette, deep teal shadows, yellow-green midtones, clinical cool highlights, muted skin tones, high contrast with detail in shadows, no warmth`

### Iconic Sequences

**Se7en — Title Sequence (1995)**
- Shot on Super 35mm, deliberately scratched and burned during optical printing
- Technique: filmed at 8fps and reprinted to 24fps for strobe effect
- Every frame feels like evidence from a crime scene
- Prompt reference: "scratched film texture, extreme close-ups of hands working on objects, single source hard light, deep shadows, clinical obsession"

**The Social Network — Opening Scene (2010)**
- Harvard pub. Two people at a table. Fixed camera, cold blue-grey interior light
- The conversation moves at 120% of normal speech speed — Fincher had the script paced faster than real dialogue
- Every cut is a reaction shot held half a beat too short
- Prompt reference: "cold fluorescent bar interior, two figures at table, deep background blur, blue-grey color temperature, tight framing, muted skin tones"

**Gone Girl — Nick Returns Home / Discovery (2014)**
- Frozen yellow-amber light — the American suburb as a washed-out nightmare
- Wide shots of empty domestic spaces before any human enters
- Prompt reference: "suburban interior, wide composition, golden-yellow afternoon light through blinds, empty spaces, antiseptic warmth, clinical domestic"

### What Works in Generation
✓ Single source lighting from screen or window — Gemini handles this well
✓ Shadow-dominant frames — describe what's lit, not what's dark
✓ Clinical fluorescent environments — "fluorescent strip lights, teal cast" works
✗ The precise motion control camera movement doesn't translate — describe the frozen composition instead
✗ His 99-take performance specificity is entirely dependent on actors — don't try to prompt that

### Prompt Vocabulary
`controlled shadow`, `single source light from screen / lamp`, `deep teal shadows`, `clinical color grade`, `face carved by sidelight`, `80% darkness 20% precise illumination`, `flat lens rendering`, `cold blue-green atmosphere`, `obsessive framing`, `everything outside the light source invisible`

---

## Denis Villeneuve

**Key DPs:** Roger Deakins (Prisoners, Blade Runner 2049, Sicario), Bradford Young (Arrival), Greig Fraser (Dune)

### Lenses
- Arrival / Bradford Young: Panavision Panaspeed anamorphic, often 75–150mm equivalent. Telephoto compression isolates figures from environment
- Blade Runner 2049 / Deakins: ARRI Alexa 65 with Hasselblad lenses. The large format creates a sense of scale that 35mm can't
- Dune / Greig Fraser: ARRI Alexa LF, custom glass. Wide and telephoto used in deliberate opposition — wide for scale (desert), long for isolation (face)
- Anamorphic throughout — the oval bokeh and horizontal flares are signature

### Lighting Philosophy
Villeneuve and his DPs use available light as an organizational principle, then sculpt around it.
- **Overcast as default:** High soft diffuse light removes drama but adds weight. The world feels real
- **Hard light for confrontation:** When a scene turns violent or revealing, a single hard source appears
- Deakins' approach: find the most interesting existing light source in the location, then match and enhance it
- Bradford Young: adds dimension through motivated practicals. In Arrival, the alien heptapod room uses diffuse white light from no visible source — the aliens define the light
- **Scale management:** In wide shots, humans are small and light is architectural. In close-ups, a single face catches a directional source

### Camera Movement + Pacing
- Villeneuve's average shot length is 8–12 seconds, roughly 3x the Hollywood average
- Camera movements are slow and inevitable, not reactive — the camera knows where it's going before the subject moves
- He uses silence as a structural element — audiences are conditioned to fill silent voids with their own anxiety
- Frequent use of aerial / high wide establishing shots before descending to human level
- **The Villeneuve hold:** camera arrives at composition and stays while the scene breathes

### Editing Style
- Editor: Joe Walker (Arrival, Blade Runner 2049, Dune)
- Non-linear time structures used not as a twist device but as an emotional one (Arrival's entire structure)
- Sound design-driven edits — the cut happens on a specific sound frequency, not a visual beat
- Refuses coverage — he doesn't shoot 8 angles and let the editor figure it out. The coverage is minimal and intentional

### Color Signature
- Arrival: Overcast grey-blue exterior / warm amber interior. Color temperature as world-building
- Blade Runner 2049: Three distinct zones — Las Vegas (yellow monochrome), Los Angeles (grey-teal), farmstead (desaturated green)
- Sicario: Mexican border = bleached yellow sand, US side = grey-blue institutional
- **Full prompt string for Arrival aesthetic:** `color grade: overcast grey-blue exterior, soft diffuse light, muted cool midtones, fog-filtered atmosphere, pale skin tones, no direct sunlight, every surface reads as slightly desaturated`

### Iconic Sequences

**Prisoners — Kidnapping Aftermath (2013)**
- Pennsylvania in November: grey sky, dead grass, wood-frame houses. Color is the color of grief
- Roger Deakins shoots wide static compositions. Characters are small in frame, environment is dominant
- Prompt reference: "wide static composition, overcast grey Pennsylvania, wood-frame house, bare trees, small figure in large landscape, grey-blue color grade, no warmth"

**Arrival — Heptapod Room (2016)**
- Bradford Young's masterpiece: diffuse white light from below the water surface, fog filling the upper third
- The aliens exist in a different color space than the humans — cooler, more diffuse, less defined
- Prompt reference: "diffuse white light from below, dense fog in upper frame, figures silhouetted against bright floor, cold blue-white atmosphere, alien scale"

**Blade Runner 2049 — Las Vegas Sequence (2017)**
- All color removed except amber/ochre. The world is a single color temperature
- Deakins uses sand particles in the air as a practical diffuser — everything slightly soft, slightly obscured
- Prompt reference: "monochrome amber environment, thick haze in air, every surface same warm ochre tone, figures moving through sandstorm, desaturated except yellow-orange"

### What Works in Generation
✓ Overcast diffuse lighting — Gemini generates this naturally when asked
✓ Wide telephoto compression — "telephoto lens, background compressed, figure isolated, soft bokeh"
✓ Environmental scale (small figure, large landscape)
✓ Color-blocked environments (the monochrome amber desert works well)
✗ The slow deliberate camera movement — describe the frozen composition
✗ His non-linear time structures — these are editorial, not visual

### Prompt Vocabulary
`telephoto compression`, `figure isolated by depth`, `overcast diffuse light`, `landscape dwarfing subject`, `anamorphic oval bokeh`, `monochromatic environment`, `fog-filtered atmosphere`, `silence as composition`, `slow inevitable movement`, `architectural light sources`

---

## Park Chan-wook

**Key DP:** Chung Chung-hoon (Oldboy, The Handmaiden, Stoker, Decision to Leave)

### Lenses
- Uses the full focal length spectrum intentionally and within single sequences — a scene may move from 18mm to 200mm to disorient
- Oldboy corridor fight: 18mm spherical, camera at waist height. Ultra-wide creates peripheral distortion that mirrors the character's disorientation
- The Handmaiden: Beautiful anamorphic — 40-50mm equivalent, everything slightly compressed, slightly unreal
- Decision to Leave: Long telephoto surveillance framing as a thematic device (watching/being watched)

### Lighting Philosophy
Light is moral in Park's films — where someone stands relative to light defines their soul in that moment.
- **Fluorescent institutional:** Cold overhead tubes for prison, interrogation, places of control
- **Amber warmth before betrayal:** His most dangerous scenes often begin in warm, inviting light
- **Saturated practicals:** Unlike Fincher's controlled sources, Park lets colored practicals influence the frame — neon blues, orange lamps
- Rarely underexposed — he wants you to see everything, because the horror is in the detail

### Camera Movement + Pacing
- Chapter-based film structure: acts behave like self-contained theatrical scenes
- Within chapters: long deliberate takes with precise blocking (very theatrical, character movements are choreographed)
- Between chapters: abrupt temporal jumps, sometimes years
- Slow zooms to signal revelations — not fast, not subtle, a 10-second creep into a face
- **Symmetrical compositions with one deliberately broken element** — this creates pervasive unease

### Editing Style
- Editor: Kim Sang-bum
- Cuts feel inevitable rather than hidden — Park wants you to feel the structure
- His revenge narratives are constructed like arguments: premise, development, devastating conclusion
- Uses parallel editing not for suspense but for irony — two things happening simultaneously that illuminate each other's wrongness

### Color Signature
- Saturated but purposeful: red = violence/desire, blue = grief/betrayal, green = memory/confusion
- The Handmaiden: lush period palette — deep greens, warm paper tones, gold
- Oldboy: institutional grey-blue with pops of saturated red
- Decision to Leave: controlled muted palette broken by single saturated color per scene
- **Full prompt string for Oldboy aesthetic:** `color grade: institutional grey-blue shadows, desaturated midtones, single saturated element in frame, overhead fluorescent quality, cold and controlled, compression without warmth`

### Iconic Sequences

**Oldboy — Corridor Fight (2003)**
- One continuous take, the corridor is 2.4m wide
- The camera is at waist height, 18mm lens, pushing left with the action
- The fight is deliberately exhausted and unglamorous — not choreography, desperation
- Prompt reference: "narrow industrial corridor, single figure vs. crowd, waist-height camera, ultra-wide lens distortion, overhead fluorescent lights, grey concrete, exhaustion not heroism"

**The Handmaiden — Memory Reveal (2016)**
- The same scene shown twice from two perspectives — the second viewing rewrites the first entirely
- Prompt reference: "period interior, warm amber lantern light, rich silk textures, intimate framing, beautiful and dangerous simultaneously, anamorphic compression"

**Stoker — Opening Sequence (2013)**
- Shot in Tennessee with American suburban architecture
- Prompt reference: "symmetrical composition one element off-center, beautiful color poisoned by framing, sunny exterior turned sinister by stillness"

### What Works in Generation
✓ Symmetrical compositions — easy to describe and Gemini handles well
✓ Fluorescent institutional environments
✓ Saturated single-color dominance in a scene
✗ The theatrical blocking and deliberate staging — needs specific description
✗ His slow revelation zooms — not a static composition technique

### Prompt Vocabulary
`symmetrical composition one element off-center`, `institutional fluorescent overhead`, `saturated single color element`, `narrow compressed space`, `extreme wide angle at waist height`, `cold grey-blue shadows`, `theatrical staging`, `beautiful before dangerous`, `overhead overhead surveillance`

---

## Barry Jenkins

**Key DP:** James Laxton (Moonlight, If Beale Street Could Talk, The Underground Railroad)

### Lenses
- 35mm spherical throughout — nothing exotic. The intimacy comes from proximity, not glass
- Works predominantly in the 35–85mm range
- Gets extremely close to faces — often within arm's reach — with a 50mm. This creates both intimacy and a slight dimensional distortion of the face that reads as emotional truth
- The "Jenkins close-up" is a specific shot: tight on the face, eyes catching a single light source, subject looking directly into the lens

### Lighting Philosophy
Laxton's lighting philosophy: find the emotional state first, then find the light that creates that state.
- **The catch light:** Every emotional close-up has a specific small light positioned to create a reflection in the iris. This single point of light carries the entire scene
- **Cool moonlight vs. warm domestic:** Outdoor night scenes are blue-white. Indoor scenes are amber. This opposition repeats throughout Moonlight
- **Eye-level practical:** Lights positioned at eye level, never above, to prevent the overhead harsh shadow that reads as harsh or criminal
- **Lifted blacks:** Shadows in Jenkins' films retain detail — dark skin is beautifully exposed, never lost to shadow

### Camera Movement + Pacing
- Mostly locked off for the iconic close-ups
- When he moves the camera, it's with the subject — very slow lateral drifts that feel like breathing
- **Direct address:** Characters look directly into the camera in moments of peak vulnerability. This is never accidental — it's the most powerful moment in the scene
- Shot length: Jenkins holds close-ups for 8–15 seconds, longer than most directors are comfortable with. The discomfort becomes intimacy

### Editing Style
- Editor: Joi McMillon, Nat Sanders (Moonlight won the Oscar)
- Moonlight is structured in three acts that each feel like a different film — a different visual language for Chiron as a child, teenager, adult
- Cuts happen on breath, not dialogue
- Music (Nicholas Britell's score) determines edit timing in key scenes — the score was written before the scenes were shot

### Color Signature
- Moonlight: Act 1 (Little) — harsh cool blue; Act 2 (Chiron) — warm amber; Act 3 (Black) — teal
- If Beale Street: Warm golden-amber throughout, skin tones at their richest
- The Underground Railroad: Desaturated documentary until moments of grace, which bloom warm
- Laxton's skin tone rendering is exceptional — melanin-rich skin is lit to show its full range
- **Full prompt string:** `color grade: rich warm amber midtones, lifted shadow detail, cool moonlight accent, natural skin tones fully exposed, golden-hour intimacy, deep but not crushed blacks`

### Iconic Sequences

**Moonlight — Swimming Scene (2016, Act 1)**
- Golden hour at Miami beach. Boy learning to float, man teaching him
- Available ocean light, sky at 45° past golden hour, water as a mirror
- Prompt reference: "ocean golden hour, boy being held in water by adult figure, horizontal composition, warm amber sky reflected in water, intimate and monumental simultaneously"

**Moonlight — Diner Scene (2016, Act 3)**
- Two adults across a diner table. The entire scene is close-ups. The camera never pulls back to establish
- The light: a single practical table lamp creating the catch light in both actors' eyes
- Prompt reference: "diner booth, intimate close-up, warm lamp light, single catch light in eyes, glistening eyes without tears, direct gaze, two people rediscovering each other"

**If Beale Street Could Talk — Family Dinner (2018)**
- The warmest scene in the film: six people at a table, practical overhead, warm amber
- Jenkins and Laxton use overlapping dialogue and quick cuts within the warmth
- Prompt reference: "family dinner table, warm overhead light, rich amber skin tones, people talking over each other, joy without sentimentality"

### What Works in Generation
✓ The catch light close-up — this is one of the best techniques that translates to generation
✓ Cool moonlight / warm interior opposition — easy to specify
✓ Lifted shadow detail on dark skin — specify "fully exposed skin tones, no crushed shadows"
✓ Direct gaze into camera — "subject looking directly at camera lens, slight vulnerability"
✗ The specific three-act color arc — editorial, not single-image
✗ The exact performance intimacy — describe the physical state instead

### Prompt Vocabulary
`single catch light in eye`, `direct gaze into camera`, `lifted shadow detail`, `warm amber practical lamp`, `cool moonlight exterior`, `glistening eyes not crying`, `35mm at close range`, `skin tones fully exposed`, `intimate distance`, `emotional restraint in stillness`

---

## Wong Kar-wai

**Key DP:** Christopher Doyle (Chungking Express, In the Mood for Love, 2046), Mark Lee Ping-bing (In the Mood for Love, 2046)

### Lenses
- Wide lenses positioned very close to subjects — 21–28mm at arm's reach. This creates background environmental compression while distorting the face very slightly
- Anamorphic throughout — the oval bokeh is intrinsic to the WKW aesthetic
- Camera held low or at odd angles — rarely eye level, almost never

### Lighting Philosophy
Doyle's rule: one strong color source per scene. Everything else is darkness or ambient.
- **Practical-only philosophy:** Neon signs, table lamps, TVs. No augmentation of the practical — the color bleeding across faces IS the light design
- **Color as emotional coding:** Green = memory, Red = desire, Blue = longing, Amber = domesticity about to be disrupted
- **Underexposure:** WKW films are often half a stop to a full stop underexposed. This makes colors deeper and faces more mysterious
- Shallow depth of field in almost every shot — environment is always impressionistic blur

### Camera Movement + Pacing
- **Step-printing / skip-frame:** This is the defining technical signature. Film shot at overcranked speeds (48–72fps), then printed on every other frame (or third frame) for projection. The result: motion that stutters and smears, time that feels unstable
- Handheld throughout — but not documentary handheld. Deliberate, seeking, slightly restless
- He shoots without a script (or with fragments). Scenes are improvised and discovered, not executed
- **The slow zoom:** A 10–20 second zoom into a face that you barely perceive until you realize you're now in close-up
- Average shot length: 5–6 seconds, but individual shots can run 30+ seconds without cuts

### Editing Style
- WKW spent 15 months editing Chungking Express. He doesn't have an editorial plan going in
- Non-linear temporal structures, voice-over as emotional counterpoint to what's shown (character says one thing, does another)
- Music determines scene length — he cuts until the song ends
- Often shoots a film, edits it, then goes back and shoots new material to fit the emerging shape

### Color Signature
- Deep, saturated, color-coded by emotion
- In the Mood for Love: deep green walls, red cheongsam, amber lamplight. The entire film is a single palette
- Chungking Express: neon urban — hot pink, yellow, dirty white fluorescent
- 2046: cold blue future, warm amber past
- **Full prompt string for In the Mood for Love:** `color grade: deep emerald green walls, rich warm amber lamp light, saturated red accent, underexposed shadows with retained color, 1960s Hong Kong interior, lush and suffocating warmth`

### Iconic Sequences

**In the Mood for Love — Staircase Slow Motion (2000)**
- The recurring sequence: woman in cheongsam descending stairs to buy noodles, step-printed to slow motion
- Shallow depth of field, green-painted stairwell, single amber lamp
- Prompt reference: "narrow stairwell, woman in fitted dress, step-printed slow motion blur, single amber lamp overhead, deep green walls, shallow depth, motion smear on fabric"

**Chungking Express — Night Chase (1994)**
- Step-printed handheld through neon-lit Kowloon streets
- Prompt reference: "Hong Kong neon street night, step-printed motion blur, neon signs casting pink-yellow light on wet pavement, handheld chase, smeared motion streaks"

**2046 — Train Corridor (2004)**
- Future science fiction corridor: cold blue, geometric, isolated figures
- Prompt reference: "futuristic train corridor, cold blue light, lone figure in stylized clothing, high contrast, geometric line leading to vanishing point"

### What Works in Generation
✓ The strong single-color practical source — describe the neon or lamp color and let it do the work
✓ Shallow depth of field with environmental color bleed
✓ Deep saturated room environments (green walls, amber light)
✗ Step-printing is a temporal technique — can't be in a static image. Describe the frozen smear: "motion blur on fabric, sense of arrested movement"
✗ His improvisational energy — the results come from process, not composition alone

### Prompt Vocabulary
`single neon source casting colored light`, `deep emerald walls`, `amber practical lamp`, `anamorphic oval bokeh`, `underexposed atmosphere`, `color bleeding across face`, `motion smear on fabric`, `shallow focus with colored environment`, `lush and suffocating color`, `one strong color per scene`

---

## Darren Aronofsky

**Key DP:** Matthew Libatique (Pi, Requiem for a Dream, Black Swan, mother!, The Whale)

### Lenses
- **The opposition:** Ultra-wide (14–18mm) handheld for subjective POV/psychological breakdown, then cuts to long telephoto for surveillance and objectification
- This lens opposition within a single scene is Aronofsky's visual argument about self-perception vs. external perception
- Pi: Super 16mm, grainy, handheld, 14mm. The math obsession feels like a closed system
- Requiem for a Dream: 14–18mm body-mount camera ("Snorricam") + extreme long lens for media montages

### Lighting Philosophy
Light tracks psychological state, not time of day.
- **Degradation lighting:** Overhead fluorescent or harsh toplight for scenes of addiction, delusion, self-destruction. The light attacks downward
- **Connection lighting:** When characters experience genuine human contact (rare in Aronofsky), warm practicals appear
- **Black Swan's visual logic:** Cold blue-grey backstage/mirror world vs. brief warm stage light (the only warmth is performance, which is false)
- Libatique overexposes highlights slightly — faces blow out rather than fall to shadow

### Camera Movement + Pacing
- **The Snorricam:** Camera mounted directly to actor's body. The actor is stationary in frame while the world spins and lurches around them. Used for moments of dissociation
- Handheld throughout but not observational — the camera is as trapped as the character
- Rapid montage sequences (the addiction sequences in Requiem) are precisely timed to specific BPM
- **Split-screen:** Requiem uses multi-screen to show parallel deterioration — several characters fragmenting simultaneously

### Editing Style
- Editor: Andrew Weisblum (Black Swan, The Grand Budapest Hotel — he works across directors)
- The montage sequences in Requiem are essentially music videos embedded in the narrative
- Aronofsky uses rhythmic repetition with variation — the same event shown multiple times, each iteration more degraded
- Sound design is inseparable from editing — Clint Mansell's scores are built into the editorial rhythm

### Color Signature
- Pi: Blown-out black and white, Bergman-influenced
- Requiem: 16mm supersaturation pushed in lab processing, then blown to 35mm. Colors are wrong — too saturated, slightly nauseating
- Black Swan: Cool grey-blue throughout with one exception — the final performance, lit in warm stage light
- **Full prompt string for Black Swan aesthetic:** `color grade: cool desaturated grey-blue, cold backstage fluorescent, skin tones slightly sickly, single warm accent on performance stage, psychological tension in color temperature`

### Iconic Sequences

**Requiem for a Dream — Split-Screen Montage (2000)**
- Multiple aspect ratios in the same frame, each showing a different character's parallel descent
- Shot on 16mm, pushed in processing, then upscaled
- Prompt reference: "extreme close-up on face, 16mm grain texture, supersaturated colors pushed to sickly, overhead harsh light, dissociation in eyes"

**Black Swan — Mirror Sequence (2010)**
- Nina examining her reflection, reflection begins to move independently
- Prompt reference: "dancer reflected in full-length mirror, cool grey-blue backstage, single overhead harsh light, face caught between reflection and reality, psychological instability"

**The Wrestler — Ram's Eye View (2008)**
- Handheld camera at shoulder height, following behind the actor. We're always slightly behind, never seeing the face
- Prompt reference: "handheld following behind figure, corridor environment, slightly behind shoulder, never seeing face, immediate and documentary"

### What Works in Generation
✓ The harsh overhead fluorescent degradation look — works well in prompts
✓ Cool grey-blue with single warm accent
✓ The "face in mirror" framing
✗ The Snorricam effect (body-mount spinning world) — this is motion, can only approximate in static: "world slightly tilted around a static face"
✗ The split-screen multi-image format — editorial tool

### Prompt Vocabulary
`harsh overhead fluorescent toplight`, `cool grey-blue atmosphere`, `dissociation in stillness`, `face partly in mirror partly in reality`, `16mm grain texture`, `sickly supersaturated`, `psychological color temperature`, `world tilted around static subject`, `single warm stage light against cold surroundings`

---

## Terrence Malick

**Key DPs:** Emmanuel Lubezki (The New World, The Tree of Life, To the Wonder, Knight of Cups, Song to Song), Jack Fisk (production designer, not DP — but his sets create Malick's visual world)

### Lenses
- Ultra-wide, always: 14–21mm spherical, often with visible lens flares
- Gets within inches of subjects — faces are slightly distorted by proximity, creating intimacy and unreality simultaneously
- The 14mm lens at 18 inches from a face: this is the Malick close-up. Background completely alien.
- **No telephoto:** Malick almost never uses a long lens. Everything is immediate, proximate, too-close

### Lighting Philosophy
Lubezki's defining rule: available natural light only, or light that behaves like available natural light.
- **Magic hour worship:** Malick has been known to shoot for 45 minutes a day — the window between sunset and dark, when light is warm and directionless. Everything else is cover shots
- **Green filter on daylight:** Lubezki often uses diffusion and light-green filters to push daylight toward an otherworldly warmth
- **No units, no flags:** The camera goes where the light is. Location scouts are light scouts
- **God light:** Shafts of light through canopy, windows, doorways. Light from above as spiritual geometry

### Camera Movement + Pacing
- The camera is a consciousness, not an observer. It moves like a curious mind — drifting, turning, sometimes abandoning a subject to find something else
- **The Lubezki 360°:** Camera rotates around two figures in an emotional moment. This has been copied so widely it's become a cliché, but Malick invented it
- Malick throws away the script — actors improvise within situations, and the camera follows what happens
- **No master shots:** Malick doesn't do coverage. Each shot is a complete thought
- Average shot length: very long (8–20 seconds) but with constant gentle movement

### Editing Style
- Editor: Billy Weber, Mark Yoshikawa — but Malick himself is the real editor
- The Tree of Life was assembled over three years
- Voice-over as interior consciousness, not narrative — characters speak in half-completed thoughts and questions
- Editing as poetry: cutting on emotional rhyme, not logical continuation
- Nature inserts (wind in grass, water over rocks) as emotional punctuation between human moments

### Color Signature
- The Tree of Life: golden-amber 1950s Texas; cold blue-grey modern sequences
- The New World: available-light softness, everything slightly over-green
- To the Wonder: Oklahoma flatlands — warm ochre earth, overcast sky, both simultaneously
- **Full prompt string for Tree of Life aesthetic:** `color grade: golden amber sunlight, lifted warm shadows, soft film halation around edges, 1950s Texas summer, overexposed highlights in direct sun, green grass catching afternoon light`

### Iconic Sequences

**The Tree of Life — Creation Sequence (2011)**
- 20-minute wordless sequence: nebulae, microscopic cellular life, dinosaurs, geological formations
- Prompt reference: "cosmic scale, microscopic detail, natural light on geological surface, time made visible, wonder without explanation"

**Badlands — Running Through Wheat (1973)**
- Malick's debut: two young killers in love, late afternoon Kansas flatlands
- Prompt reference: "late afternoon golden wheat fields, two figures running through tall grass, golden backlighting, freedom before consequence"

**The New World — Meeting Sequence (2005)**
- First contact between English settlers and Powhatan people
- Prompt reference: "available natural river light, forest canopy filtering sunlight, ultra-wide at ground level, faces turned upward toward light, wonder and fear simultaneously"

### What Works in Generation
✓ Magic hour light (golden, warm, directionless) — Gemini generates this naturally
✓ Light shafts through canopy or windows
✓ Ultra-wide intimate face shots with distorted background
✓ Nature as emotional state (wind in grass, water over rocks)
✗ His camera movement as consciousness — describe the frozen moment only
✗ His three-year editorial structure — single image

### Prompt Vocabulary
`magic hour golden light`, `shaft of light through canopy`, `ultra-wide intimate face`, `slightly overexposed in direct sun`, `wind in tall grass`, `available natural light`, `warm amber late afternoon`, `ground level looking up`, `consciousness observing not recording`, `nature as punctuation`

---

## Stanley Kubrick

**Key DPs:** John Alcott (A Clockwork Orange, Barry Lyndon, The Shining), Larry Smith (Eyes Wide Shut), Douglas Milsome (Full Metal Jacket)

### Lenses
- **Barry Lyndon: f/0.7** — NASA-developed lens originally built to photograph the moon from Earth. Kubrick licensed it from NASA/Zeiss to shoot by candlelight only. Scenes lit by 3 candles on a table. This has never been replicated in cinema
- **The Shining: Steadicam** — Kubrick essentially invented the Steadicam aesthetic. Garrett Brown's technology meets Kubrick's geometry
- **2001: Custom front-projection lenses** — specialized wide-angle glass for the Star Gate sequence
- **Eyes Wide Shut: Zoom lenses** — the dream-like quality of zoom optics, slightly softening edges

### Lighting Philosophy
Kubrick is the only director on this list who truly lit from scratch — he rejected available light entirely.
- **Barry Lyndon's candlelight:** Every interior scene is lit only by candles visible in the frame. The f/0.7 lens makes this possible. The result is a painting — literally, Kubrick was replicating the exact light quality of period paintings
- **The Shining's overhead:** The Overlook Hotel is lit by fluorescent tubes that created a uniform, institutional, slightly wrong daylight. Nothing casts a natural shadow
- **Clinical vs. warmth:** His clinical spaces (A Clockwork Orange's milk bar, the Overlook's corridors) are perfectly even. His intimate spaces (Barry Lyndon's interiors) are pools of warm darkness
- **Never motivated:** Kubrick doesn't care where the light "comes from." He cares how it divides the frame

### Camera Movement + Pacing
- **Symmetry as grammar:** One-point perspective with vanishing point dead center. This creates an unsettling sense of control and inevitability. You feel trapped looking at a Kubrick corridor
- **The Kubrick zoom:** A slow mechanical zoom, 10–30 seconds, into a face or object. Not subtle. Deliberately ominous
- **The Steadicam glide:** At child height through the Overlook — the smoothness is the horror. Nothing this smooth should exist in a real hotel
- **Extremely long takes interrupted by match cuts:** He'll hold a scene for minutes, then cut with geometric precision
- Average shot length: varies wildly. He'll hold a static composition for 90 seconds, then cut 15 times in 20 seconds

### Editing Style
- Editor: Ray Lovejoy (The Shining), 2001 largely self-edited
- Music-driven throughout — Kubrick uses classical and pre-existing music, and the edit serves the music
- 2001's cut from bone to spacecraft is the most famous match cut in cinema history: 4 million years in a single frame
- The Shining has a 25% longer director's cut — Kubrick personally went to theaters in London and removed 25 minutes after opening

### Color Signature
- Barry Lyndon: candlelit amber on one side, darkness on the other. Warm skin tones in shadow
- The Shining: institutional fluorescent daylight inside vs. deep blue-black night outside
- A Clockwork Orange: Kubrick white — cold, clinical, slightly sickly white with pops of primary color (red, orange, white)
- Eyes Wide Shut: warm amber interiors, cold blue-grey exterior night
- **Full prompt string for Barry Lyndon candlelight:** `color grade: deep amber candlelight on one side, absolute darkness on other side, warm orange skin tones, painted-portrait quality, only light sources are visible candles, 18th century interior atmosphere, rich chiaroscuro`

### Iconic Sequences

**Barry Lyndon — Candlelit Gambling Scene (1975)**
- Three candles on a green baize table. Five men. The f/0.7 lens opens wide enough to gather that candlelight
- Prompt reference: "three candles on table center frame, five faces lit by candle only, deep darkness surrounding, warm amber orange skin tones, painted portrait quality, 18th century interior"

**The Shining — Steadicam Corridor (1980)**
- Danny on tricycle, camera at 18 inches from floor, following at constant speed
- The hotel's carpet pattern becomes disorienting; the symmetrical corridors never reveal what's ahead
- Prompt reference: "hotel corridor, perfect one-point perspective, symmetrical vanishing point, overhead fluorescent light, slightly wrong even illumination, nothing in frame except corridor and distance"

**2001 — Docking Sequence (1968)**
- The Blue Danube. White and silent space. Geometric choreography between machines
- Prompt reference: "pure white spacecraft against black void, geometric shapes rotating, classical proportion, perfect symmetry, no atmosphere, cold white light, human-made objects in inhuman scale"

### What Works in Generation
✓ One-point perspective symmetry — very responsive in generation
✓ Candlelight as sole source — works well with the right prompt
✓ The Kubrick stare (direct into camera, slightly below eye level) — works
✓ Clinical even fluorescent light with no shadows
✗ The f/0.7 lens quality is technically describable but results vary
✗ His Steadicam movement — static image only; describe the corridor, not the movement

### Prompt Vocabulary
`one-point perspective symmetry`, `vanishing point centered`, `candlelight as sole source`, `warm amber one side absolute darkness other side`, `institutional overhead fluorescent`, `nothing casts a natural shadow`, `painted portrait quality`, `Kubrick stare below eye level`, `geometric precision`, `human figure small in symmetrical space`

---

## Cross-Reference: Techniques by Use Case

### For UGC / Talking Head Videos
| Director | Technique | Why It Works |
|----------|-----------|--------------|
| Barry Jenkins | Catch light close-up, direct gaze | Intimacy at consumer scale |
| Fincher | Screen light in dark room | Discovery, information |
| Kubrick | Centered stare slightly below eye level | Authority, directness |
| Villeneuve | Telephoto compression | Isolation, seriousness |

### For Social Content / Cinematic B-Roll
| Director | Technique | Why It Works |
|----------|-----------|--------------|
| Malick | Magic hour, light through canopy | Aspirational, organic |
| Wong Kar-wai | Neon practical, shallow focus | Urban, emotional |
| Jenkins | Warm amber interior | Warmth, belonging |
| Villeneuve | Wide landscape, small figure | Scale, transformation |

### For Dramatic / VSL Sequences
| Director | Technique | Why It Works |
|----------|-----------|--------------|
| Fincher | Shadow-dominant, one lit element | Stakes, obsession |
| Aronofsky | Overhead harsh fluorescent | Desperation, stakes |
| Park Chan-wook | Symmetry broken by one element | Moral imbalance |
| Kubrick | One-point corridor | Inevitability, dread |

---

## Prompt Template

Use this structure for any director reference prompt:

```
[composition from director's vocabulary] + [specific lens description] + [lighting technique] + [color grade string] + [negative prompt: no exaggerated expressions, natural skin texture, no stock lighting]
```

**Example (Jenkins close-up):**
`intimate portrait, 50mm at close range, single catch light in eye, subject looking directly into camera, warm amber practical lamp in background, soft natural skin texture, lifted shadow detail — no dramatic makeup, no theatrical expression, natural skin texture`

**Example (Fincher reveal):**
`face illuminated by screen light in dark room, 85mm flat rendering, deep teal shadows surrounding single lit face, cold blue-white screen glow on skin, everything else in darkness — no ambient fill, no natural light, only screen source`

---

## File References

| Document | Relationship |
|----------|-------------|
| `INSPIRATION_GUIDE.md` | Emotion → technique lookup (opposite direction) |
| `VISUAL_TRANSLATION_LAYER.md` | 31 classified VTL cues these techniques map to |
| `UNIFIED_VIDEO_PIPELINE_SPEC.md` | Where visual language feeds into the 10-stage pipeline |
| `STORYFINDING_INTEGRATION.md` | Muse emotional beats that trigger director references |
