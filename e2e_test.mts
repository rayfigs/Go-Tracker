/**
 * Multi-shot pipeline (Gemini story gen → Gemini images → Veo video)
 * Updated: shot list schema, scene-context wardrobe rule, Robert brief
 */

import * as fs from "fs";
import * as https from "https";
import { GoogleGenerativeAI } from "@google/generative-ai";

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY!;

// ─── Shared cinematic direction system ──────────────────────────────────────

const CINEMATIC_SYSTEM = `You are directing a short film. Every image prompt must use specific cinematic technique vocabulary — no generic descriptions.

WARDROBE RULE (critical): Wardrobe is dictated by SCENE CONTEXT (time of day, location), never by occupation.
- 2am at home → cotton sleep shirt, loose pants, bare feet. NOT scrubs.
- At work during shift → occupation-appropriate.
- Off duty, weekend → casual clothes.
If a character is a nurse but the scene is her kitchen at 2am, she wears pajamas. Full stop.

SHOT STRUCTURE: Every scene returns 2-4 shots as a shot list. Not a single imagePrompt.
- "environment" shots: describe only the space, objects, light. No character description needed.
- "detail" shots: ECU of a specific object or body part (hands, feet, a note on a mirror). No full-body character description.
- "character" shots: describe the visible person with wardrobe appropriate to the scene. Omit occupation/job title.

EMOTION → TECHNIQUE:
- Isolation/Loneliness: negative space framing, single source lighting (screen/window/fridge), wide shot subject in lower third
- Tension/Suppressed Anger: profile silhouette against bright background, tight framing with headroom crush
- Fear/Anxiety: dutch angle, macro hands on surface, empty frame with subject at edge
- Sadness/Grief: glistening eyes (NEVER "tears"), hand near cheek, back to camera
- Hope/Relief: grade shift cold→warm, morning light, slightly wider composition
- Determination: slight low angle, direct gaze, centered symmetry, purposeful posture

COLOR GRADES — always use the full string:
- Hook/Conflict: "color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks"
- Initiation/Journey: "color grade: soft warm shadows with lifted blacks, natural amber midtones, gentle golden highlights, balanced saturation, clear contrast, hopeful atmosphere"
- Resolution/Jab: "color grade: rich earthy shadows, inviting golden midtones, soft blooming highlights, rich natural saturation, soft cinematic contrast, peaceful warm atmosphere"

ANTI-PATTERNS:
- Never "tears" → "glistening eyes"
- Never motion verbs → describe the frozen pose
- Never vague lighting → use full grade string
- Always append to face shots: "no exaggerated expressions, no dramatic makeup, natural skin texture"`;

// ─── Brief: Exodus Strong (Maria) ────────────────────────────────────────────

const MARIA_STORY_PROMPT = `Create a cinematic storyboard for "Exodus Strong" (health supplement) using this Muse DNA:

CHARACTER: Maria — Latina woman, early 40s, dark circles, hair in practical bun. 44-year-old nurse, 3 kids. At home she wears a faded cotton sleep shirt and loose flannel pants. Her floor has kids' toys on it.
STORY KEYWORDS: FEELING="HEAVY" (drives lighting), ACTION="BREATHE" (final frame)
HOME DETAILS: crayon drawings taped to the fridge, a sippy cup on the counter, legos on the tile floor, sticky notes on the bathroom mirror.

SECTIONS (60s total):
1. HOOK (3s): Maria at 2am, fridge light only, tile floor cold
2. CONFLICT (9s): Catches reflection in hospital microwave (work scene)
3. INITIATION (18s): Daughter's sticky note on bathroom mirror: "Mom you look sad"
4. JOURNEY (42s): First real sleep, energy returning — grade shifting warm
5. RESOLUTION (51s): Same kitchen 2am, closes fridge, goes to bed
6. JAB (60s): Couch with daughter, Sunday afternoon, not checking phone

RULES:
- Each scene returns a shots array (2-4 shots). NOT a single imagePrompt.
- shot.subject = "environment" | "detail" | "character"
- Environment/detail shots: describe only the space or object. No character needed.
- Character shots: Latina woman early 40s + SCENE-APPROPRIATE wardrobe. No job title.
- Use director vocabulary in every prompt. Include full color grade string.
- Return ONLY valid JSON.

{
  "sections": [
    {
      "name": "HOOK",
      "scenes": [{
        "sceneNumber": 1,
        "dialog": "...",
        "duration": 3,
        "shots": [
          { "shotType": "establishing", "subject": "environment", "prompt": "cinematic 35mm, wide shot, dark kitchen 2am, fridge door open casting blue-white light across cold tile floor, lego pieces visible on floor, crayon drawing on fridge door barely visible in shadow. color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks." },
          { "shotType": "ECU", "subject": "detail", "prompt": "cinematic 100mm macro, extreme close-up of bare feet on cold tile floor, lego brick in frame, harsh fridge light from off-screen right. color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks." },
          { "shotType": "medium", "subject": "character", "prompt": "cinematic 50mm, medium shot, Latina woman early 40s in faded cotton sleep shirt and loose flannel pants, dark circles under eyes, hair in loose bun, standing in fridge light, negative space dominant left, lower third composition. color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks. no exaggerated expressions, no dramatic makeup, natural skin texture." }
        ]
      }]
    },
    { "name": "CONFLICT", "scenes": [{ "sceneNumber": 2, "dialog": "...", "duration": 6, "shots": [] }] },
    { "name": "INITIATION", "scenes": [{ "sceneNumber": 3, "dialog": "...", "duration": 9, "shots": [] }] },
    { "name": "JOURNEY", "scenes": [{ "sceneNumber": 4, "dialog": "...", "duration": 24, "shots": [] }] },
    { "name": "RESOLUTION", "scenes": [{ "sceneNumber": 5, "dialog": "...", "duration": 9, "shots": [] }] },
    { "name": "JAB", "scenes": [{ "sceneNumber": 6, "dialog": "...", "duration": 9, "shots": [] }] }
  ]
}`;

// ─── Brief: Robert Strazzarino (SOP Coach) ───────────────────────────────────

const ROBERT_STORY_PROMPT = `Create a cinematic storyboard for "SOP Coach" (dental practice SOP software) using this Muse DNA:

CHARACTER: Mark — male, 50s, dental practice owner. White collared shirt, sleeves rolled up, reading glasses pushed up on forehead. His office is a dental practice after closing — patient charts on the desk, a worn three-ring training binder, sticky notes everywhere.
STORY KEYWORDS: FEELING="TRAPPED" (same problem, different hire), ACTION="WRITE IT DOWN ONCE"
OFFICE DETAILS: Post-it notes layered on the monitor, a handwritten FAQ sheet that is visibly photocopied many times, a new hire's confused face in the background.

SECTIONS (30s total):
1. HOOK (3s): End of day. Mark reads a new hire's question — it's the exact same one from six months ago.
2. CONFLICT (10s): He opens the training binder. It's a mess — crossed-out sections, handwritten patches, printed pages stapled to other pages.
3. RESOLUTION (20s): Clean interface on screen. One documented SOP. Mark watching a new hire handle it without asking anyone.
4. JAB (30s): Mark locks up and leaves on time. First time in months.

RULES:
- Each scene returns 2-3 shots. NOT a single imagePrompt.
- shot.subject = "environment" | "detail" | "character"
- Environment/detail shots: describe only the space or object, no character.
- Character shots: describe only what is visible — wardrobe, posture, expression. No job title in prompt.
- Style: realistic-film. Grounded, observational, no dramatic lighting — just a real office.
- Return ONLY valid JSON.

{
  "sections": [
    {
      "name": "HOOK",
      "scenes": [{
        "sceneNumber": 1,
        "dialog": "...",
        "duration": 3,
        "shots": [
          { "shotType": "establishing", "subject": "environment", "prompt": "cinematic 35mm, wide shot, dental practice reception end of day, overhead lights off, desk lamp on, patient folders stacked, sticky notes covering monitor edge, post-it reading 'how do we handle insurance re-billing?' visible. color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks." },
          { "shotType": "ECU", "subject": "detail", "prompt": "cinematic 100mm macro, extreme close-up of a handwritten sticky note: 'ask Mark about insurance rebilling' — same handwriting as one below it dated 6 months earlier. desk lamp light from left. color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks." },
          { "shotType": "medium", "subject": "character", "prompt": "cinematic 50mm, medium shot, male in his 50s, white collared shirt sleeves rolled, reading glasses on forehead, holding two sticky notes side by side comparing them, slight exasperation in jaw, no exaggerated expressions, natural skin texture. color grade: cool deep blue shadows, muted sterile midtones, harsh fluorescent highlights, desaturated, high contrast, clinical atmosphere, crushed blacks." }
        ]
      }]
    },
    { "name": "CONFLICT", "scenes": [{ "sceneNumber": 2, "dialog": "...", "duration": 7, "shots": [] }] },
    { "name": "RESOLUTION", "scenes": [{ "sceneNumber": 3, "dialog": "...", "duration": 10, "shots": [] }] },
    { "name": "JAB", "scenes": [{ "sceneNumber": 4, "dialog": "...", "duration": 10, "shots": [] }] }
  ]
}`;

// ─── Core functions ───────────────────────────────────────────────────────────

async function generateStory(brief: string, label: string): Promise<any> {
  console.log(`\n━━━ STORY: ${label} ━━━\n`);
  const model = "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GOOGLE_API_KEY}`;
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: CINEMATIC_SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: brief }] }],
    generationConfig: { responseMimeType: "application/json" }
  });

  const resp = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body });
  if (!resp.ok) throw new Error(`Story gen failed: ${resp.status} ${await resp.text()}`);
  const data: any = await resp.json();
  const text: string = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("No JSON in story response:\n" + text.substring(0, 500));
  const story = JSON.parse(jsonMatch[0]);

  // Log shot breakdown
  let totalShots = 0;
  for (const section of story.sections) {
    for (const scene of (section.scenes || [])) {
      const shots = scene.shots || [];
      totalShots += shots.length;
      console.log(`  [${section.name}] ${shots.length} shots:`);
      for (const shot of shots) {
        console.log(`    ${shot.shotType} / ${shot.subject}: ${shot.prompt?.substring(0, 80)}...`);
      }
    }
  }

  // Vocabulary check across all shot prompts
  const allText = story.sections
    .flatMap((s: any) => s.scenes || [])
    .flatMap((sc: any) => sc.shots || [])
    .map((sh: any) => sh.prompt || "")
    .join(" ").toLowerCase();

  const vocabTerms = ["color grade:", "glistening", "silhouette", "headroom", "negative space", "no exaggerated", "natural skin texture"];
  const hits = vocabTerms.filter(t => allText.includes(t));
  const wardrobeOk = !allText.includes("scrubs") && !allText.includes("nurse") && !allText.includes("dentist");
  console.log(`\n  Vocab hits: ${hits.join(", ") || "none"}`);
  console.log(`  Wardrobe leak check: ${wardrobeOk ? "CLEAN ✅" : "OCCUPATION LEAKED ⚠️"}`);
  console.log(`  Total shots: ${totalShots}`);

  return story;
}

async function generateImage(prompt: string, label: string): Promise<string | null> {
  const genAI = new GoogleGenerativeAI(GOOGLE_API_KEY);
  const model = genAI.getGenerativeModel({ model: process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image" });
  try {
    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: `Generate a single cinematic still image. Do not return multiple images, collages, or contact sheets. ${prompt}` }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
    } as any);
    const parts = (result as any).response?.candidates?.[0]?.content?.parts ?? [];
    const img = parts.find((p: any) => p.inlineData?.data);
    if (!img) { console.log(`  ${label}: no image data`); return null; }
    const path = `/tmp/e2e_${label.toLowerCase().replace(/[\s/]+/g, "_")}.png`;
    fs.writeFileSync(path, Buffer.from(img.inlineData.data, "base64"));
    const sizeMB = (fs.statSync(path).size / 1024 / 1024).toFixed(2);
    console.log(`  ${label}: ${path} (${sizeMB}MB) ✅`);
    return path;
  } catch (e: any) {
    console.log(`  ${label}: FAILED — ${e.message.substring(0, 100)}`);
    return null;
  }
}

async function generateImages(story: any, sections: string[]): Promise<void> {
  console.log(`\n━━━ IMAGES: ${sections.join(", ")} (all shots) ━━━\n`);
  for (const name of sections) {
    const section = story.sections.find((s: any) => s.name?.toUpperCase() === name);
    const shots = section?.scenes?.[0]?.shots ?? [];
    if (!shots.length) { console.log(`  ${name}: no shots`); continue; }
    // Run shots in parallel
    await Promise.all(shots.map((shot: any, i: number) =>
      generateImage(shot.prompt, `${name}_${shot.shotType}`)
    ));
  }
}

async function generateVeoClip(prompt: string, outputPath: string): Promise<void> {
  console.log(`\n━━━ VEO: ${outputPath} ━━━\n`);
  console.log(`  Prompt: ${prompt.substring(0, 120)}...`);

  const body = JSON.stringify({
    instances: [{ prompt }],
    parameters: { sampleCount: 1, aspectRatio: "16:9" }
  });

  const opName = await new Promise<string>((resolve, reject) => {
    const opts = {
      hostname: "generativelanguage.googleapis.com",
      path: `/v1beta/models/veo-3.0-generate-001:predictLongRunning?key=${GOOGLE_API_KEY}`,
      method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) }
    };
    const req = https.request(opts, res => {
      let d = ""; res.on("data", c => d += c); res.on("end", () => {
        const op = JSON.parse(d);
        if (op.error) { reject(new Error(JSON.stringify(op.error))); return; }
        if (!op.name) { reject(new Error("No op name: " + d)); return; }
        console.log(`  Operation: ${op.name}`);
        resolve(op.name);
      });
    });
    req.on("error", reject); req.write(body); req.end();
  });

  for (let i = 0; i < 24; i++) {
    await new Promise(r => setTimeout(r, 10000));
    const url = `https://generativelanguage.googleapis.com/v1beta/${opName}?key=${GOOGLE_API_KEY}`;
    const data: any = await new Promise((resolve, reject) => {
      https.get(url, res => { let d = ""; res.on("data", c => d += c); res.on("end", () => resolve(JSON.parse(d))); }).on("error", reject);
    });
    process.stdout.write(`  Poll ${i + 1}: done=${data.done ?? false}  \r`);
    if (data.error) { console.log("\n  Error:", data.error); return; }
    if (data.done) {
      console.log("\n  Complete ✅");
      const videoUri = data.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
      if (!videoUri) { console.log("  No video URI"); return; }
      const dlResp = await fetch(`${videoUri}&key=${GOOGLE_API_KEY}`);
      if (!dlResp.ok) throw new Error(`Download failed: ${dlResp.status}`);
      const buf = Buffer.from(await dlResp.arrayBuffer());
      fs.writeFileSync(outputPath, buf);
      console.log(`  Saved: ${outputPath} (${(buf.length / 1024 / 1024).toFixed(2)}MB) ✅`);
      return;
    }
  }
  console.log("\n  Timed out");
}

// ─── Run: Robert clip ─────────────────────────────────────────────────────────

async function runRobert() {
  const story = await generateStory(ROBERT_STORY_PROMPT, "SOP Coach (Robert)");

  // Generate all 3 hook shots
  await generateImages(story, ["HOOK"]);

  // Veo clip from the establishing shot (sets the scene, no character wardrobe issue)
  const hookShots = story.sections.find((s: any) => s.name === "HOOK")?.scenes?.[0]?.shots ?? [];
  const establishingShot = hookShots.find((sh: any) => sh.shotType === "establishing") ?? hookShots[0];
  if (establishingShot?.prompt) {
    await generateVeoClip(establishingShot.prompt, "/tmp/robert_hook.mp4");
  }

  // Also generate ECU detail shot as a second clip
  const detailShot = hookShots.find((sh: any) => sh.subject === "detail");
  if (detailShot?.prompt) {
    await generateVeoClip(detailShot.prompt, "/tmp/robert_ecu.mp4");
  }

  console.log("\n━━━ ROBERT COMPLETE ━━━\n");
}

runRobert().catch(e => { console.error("\nFailed:", e.message); process.exit(1); });
