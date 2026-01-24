import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import Anthropic from "@anthropic-ai/sdk";
import { generateElementsRequestSchema, generateScriptRequestSchema, generateStoryboardRequestSchema, insertProjectSchema, refinePromptRequestSchema } from "@shared/schema";
import type { VSLElements, CinematicElements, Script, CinematicScript, StoryboardSection, Scene } from "@shared/schema";
import { randomUUID } from "crypto";
import { storage } from "./storage";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);

  // Generate VSL/Cinematic Elements from description
  app.post("/api/vsl/elements", async (req: Request, res: Response) => {
    try {
      const parsed = generateElementsRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { businessDescription, productName, scriptFormat } = parsed.data;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      let prompt: string;

      if (scriptFormat === "cinematic") {
        prompt = `You are Hype Jet 8.2 — a Cinematic AI Scriptwriter & Story Marketing Strategist.

Analyze the following project description and extract cinematic story elements for a high-retention short film.

Project Name: ${productName}

Description:
${businessDescription}

Extract and return the following elements in JSON format:
{
  "genre": "The genre/tone (thriller, drama, dark comedy, romance, sci-fi, inspirational, etc.)",
  "mainCharacter": "Main character description - who they are, their flaw, their superpower",
  "setting": "The visual setting - place, time of day, atmosphere",
  "coreDesire": "What the character/audience deeply wants",
  "worstFear": "What they dread or fear most",
  "emotionalCore": "The core emotion driving the story (rage, grief, euphoria, hope, etc.)",
  "visualStyle": "Visual approach (gritty, inspirational, premium, raw, etc.)",
  "targetAudience": "Who this resonates with (optional)",
  "offer": "What's being offered if commercial (optional)",
  "callToAction": "The desired action (optional)"
}

Think cinematically. Focus on VISUAL storytelling, emotional impact, and retention. Return ONLY the JSON object.`;
      } else {
        prompt = `You are a world-class VSL (Video Sales Letter) copywriter. Analyze the following business description and extract the key VSL elements.

Business/Product Name: ${productName}

Business Description:
${businessDescription}

Extract and return the following elements in JSON format:
{
  "targetAudience": "Detailed description of the ideal customer",
  "problem": "The core problem your audience faces",
  "agitation": "How to agitate and amplify the problem emotionally",
  "solution": "Your product/service as the solution",
  "uniqueMechanism": "What makes your solution different and why it works",
  "benefits": ["Benefit 1", "Benefit 2", "Benefit 3", ...],
  "socialProof": "Testimonials, case studies, or credibility builders",
  "offer": "What's included in the offer",
  "guarantee": "Risk reversal / guarantee",
  "callToAction": "The specific action you want them to take",
  "urgency": "Why they should act now"
}

Think through each element carefully, making them as specific and emotionally compelling as possible. Return ONLY the JSON object.`;
      }

      const stream = anthropic.messages.stream({
        model: "claude-sonnet-4-5",
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      });

      let fullResponse = "";

      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          const content = event.delta.text;
          if (content) {
            fullResponse += content;
            res.write(`data: ${JSON.stringify({ content })}\n\n`);
          }
        }
      }

      // Parse the JSON response
      try {
        const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const elements = JSON.parse(jsonMatch[0]);
          res.write(`data: ${JSON.stringify({ elements })}\n\n`);
        } else {
          console.error("No JSON found in response");
          res.write(`data: ${JSON.stringify({ error: "Failed to extract elements. Please try again." })}\n\n`);
        }
      } catch (parseError) {
        console.error("Failed to parse elements JSON:", parseError);
        res.write(`data: ${JSON.stringify({ error: "Failed to parse response. Please try again." })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating elements:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate elements" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to generate elements" })}\n\n`);
        res.end();
      }
    }
  });

  // Generate Script from elements
  app.post("/api/vsl/script", async (req: Request, res: Response) => {
    try {
      const parsed = generateScriptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { elements, scriptLength, productName, scriptFormat } = parsed.data;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      let prompt: string;

      if (scriptFormat === "cinematic") {
        // Cinematic format (Hype Jet 8.2 style)
        const durationSeconds = parseInt(scriptLength);
        const isShort = durationSeconds <= 90;
        
        prompt = `You are Hype Jet 8.2 — a Cinematic AI Scriptwriter specializing in high-retention narrative films.

Create a ${durationSeconds}-second cinematic script for "${productName}".

STORY ELEMENTS:
${JSON.stringify(elements, null, 2)}

RETENTION ENGINE RULES (MANDATORY):
1. 0–2s STIMULATION: Pattern interrupt - immediate visual shock, confession, or event. NO exposition.
2. 2–6s CAPTIVATION: Curiosity + stakes. Viewer must understand topic fast AND need the answer.
3. 6–${Math.floor(durationSeconds * 0.7)}s ANTICIPATION: Escalation with micro-turns every 5-7 seconds. Include misdirection, setbacks, reveals, unexpected choices.
4. ${Math.floor(durationSeconds * 0.7)}–${Math.floor(durationSeconds * 0.85)}s VALIDATION: Payoff/reveal. Foreshadowed elements pay off here.
5. ${Math.floor(durationSeconds * 0.85)}–${durationSeconds}s AFFECTION + REVELATION: Emotional imprint + future value. Leave them changed.
6. IMPLIED CURIOSITY (Optional): Hook for what comes next.

RULES:
- NO exposition in first 6 seconds. Start with an EVENT.
- Micro-turn every 5-7 seconds (new info, reversal, higher stakes)
- Simple, modern language. Short sentences. High comprehension.
- Visual > dialogue. Show don't tell.
- If this includes a brand/offer: delay mention until after payoff, CTA only at the end.

Return the script in this JSON format:
{
  "stimulation": "0-2s: The pattern interrupt opening. Pure visual/action. [Write the actual script content here]",
  "captivation": "2-6s: Curiosity hook + stakes established. [Write the actual script content here]",
  "anticipation": "6-${Math.floor(durationSeconds * 0.7)}s: The escalation with micro-turns. [Write the full script content with multiple beats here]",
  "validation": "${Math.floor(durationSeconds * 0.7)}-${Math.floor(durationSeconds * 0.85)}s: The payoff/reveal. [Write the actual script content here]",
  "affectionRevelation": "${Math.floor(durationSeconds * 0.85)}-${durationSeconds}s: Emotional imprint + future value. [Write the actual script content here]",
  "impliedCuriosity": "Optional: Hook for what's next. [Write if applicable]"
}

Write VISUALLY. Each section should include both what we SEE and what we HEAR. Make it cinematic, not explanatory. Return ONLY the JSON object.`;
      } else {
        // VSL format
        const wordCount = scriptLength === "5" ? 750 : scriptLength === "10" ? 1500 : 4500;

        prompt = `You are a world-class VSL (Video Sales Letter) copywriter who has studied the V4 framework extensively. Create a ${scriptLength}-minute VSL script (approximately ${wordCount} words) for ${productName}.

VSL ELEMENTS TO USE:
${JSON.stringify(elements, null, 2)}

V4 FRAMEWORK REQUIREMENTS:
1. VISCERAL HOOK: Start with a pattern interrupt that creates immediate emotional engagement
2. PROBLEM AGITATION: Use nested loops and open loops to keep viewers engaged
3. SOLUTION INTRODUCTION: Introduce the solution with hope and possibility
4. UNIQUE MECHANISM: Create a sticky metaphor that explains why this works differently
5. BENEFITS STACK: Stack benefits with proof and mini-stories
6. SOCIAL PROOF: Weave in testimonials and credibility naturally
7. OFFER STACK: Present an irresistible offer with value stacking
8. GUARANTEE: Strong risk reversal
9. GUIDED VISUALIZATION CLOSE: Paint the future picture vividly
10. URGENCY CLOSE: Create legitimate urgency

Return the script in this JSON format:
{
  "hook": "The visceral hook section...",
  "problemAgitation": "Problem and agitation section...",
  "solutionIntro": "Solution introduction...",
  "mechanismExplanation": "Unique mechanism explanation...",
  "benefitsStack": "Benefits with proof...",
  "socialProof": "Testimonials and credibility...",
  "offerStack": "The irresistible offer...",
  "guarantee": "Risk reversal section...",
  "closeWithVisualization": "Guided visualization close...",
  "urgencyClose": "Urgency and final CTA..."
}

Write compelling, conversational copy that sounds natural when spoken. Include emotional triggers, sensory language, and specific details. Return ONLY the JSON object.`;
      }

      const stream = anthropic.messages.stream({
        model: "claude-sonnet-4-5",
        max_tokens: 16384,
        messages: [{ role: "user", content: prompt }],
      });

      let fullResponse = "";

      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          const content = event.delta.text;
          if (content) {
            fullResponse += content;
            res.write(`data: ${JSON.stringify({ content })}\n\n`);
          }
        }
      }

      // Parse the JSON response
      try {
        const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const script = JSON.parse(jsonMatch[0]);
          res.write(`data: ${JSON.stringify({ script })}\n\n`);
        } else {
          console.error("No JSON found in script response");
          res.write(`data: ${JSON.stringify({ error: "Failed to extract script. Please try again." })}\n\n`);
        }
      } catch (parseError) {
        console.error("Failed to parse script JSON:", parseError);
        res.write(`data: ${JSON.stringify({ error: "Failed to parse script. Please try again." })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating script:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate script" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to generate script" })}\n\n`);
        res.end();
      }
    }
  });

  // Generate a single storyboard section
  app.post("/api/vsl/storyboard-section", async (req: Request, res: Response) => {
    try {
      const { sectionName, sectionContent, visualStyle, productName, scriptFormat, scriptLength, sectionIndex, totalSections, location, aspectRatio } = req.body;

      // Calculate timing allocation for this section
      let targetDurationSeconds: number;
      if (scriptFormat === "cinematic") {
        targetDurationSeconds = scriptLength ? parseInt(scriptLength) : 60;
      } else {
        targetDurationSeconds = scriptLength ? parseInt(scriptLength) * 60 : 300;
      }
      
      // Estimate section duration (divide total by expected sections, with some buffer)
      const estimatedSections = totalSections || 5;
      const sectionDuration = Math.floor(targetDurationSeconds / estimatedSections);

      const styleGuidance: Record<string, string> = {
        "talking-head": "Direct to camera shots, intimate close-ups, authentic feel, natural lighting",
        "cinematic": "Film-style shots, dramatic lighting, sweeping camera moves, high production value, 35mm film look",
        "motion-graphics": "Animated text, infographics, dynamic transitions, clean modern aesthetic",
        "ugc": "User-generated content style, phone footage, raw authentic feel, testimonial style",
        "realistic-film": "Realistic 35mm film photography, natural colors, cinematic depth of field",
        "oil-painting": "Oil painting artistic style, rich textures, dramatic brushstrokes",
        "stop-motion": "Stop frame animation style, tactile materials, handcrafted feel",
        "comic-book": "90s comic book art style, bold lines, dynamic action poses, vibrant colors",
        "storybook": "Storybook illustration style, warm and inviting, narrative visual storytelling",
      };

      const aspectRatioGuidance: Record<string, string> = {
        "landscape": "16:9 horizontal/landscape composition - wide shots work well, emphasize horizontal space",
        "portrait": "9:16 vertical/portrait composition - close-ups and vertical subjects work well, emphasize vertical space",
        "square": "1:1 square composition - centered subjects, balanced framing",
      };

      const locationContext = location 
        ? `\nLOCATION CONTEXT: This project is set at a REAL location: ${location}. All visuals must be grounded in this actual place. Reference real architectural features, local scenery, nearby landmarks, and the authentic character of this location. For any exterior shots, imagine what this specific address and its surroundings actually look like. Include regional details that would be authentic to this area.`
        : "";

      // For cinematic format, calculate precise scene counts based on Hype Jet 8.2 framework
      let sceneCount: number;
      let sceneDurationGuidance: string;
      let sectionGuidance: string;
      let targetSectionDuration: number = sectionDuration; // Default to generic, override for cinematic
      
      if (scriptFormat === "cinematic") {
        // Hype Jet 8.2 timing allocation:
        // Stimulation: 0-2s (2s), Captivation: 2-6s (4s), Anticipation: 6-70%, Validation: 70-83%, Affection: 83-100%
        const stimulationDuration = 2;
        const captivationDuration = 4;
        const anticipationEnd = Math.floor(targetDurationSeconds * 0.7);
        const anticipationDuration = anticipationEnd - 6;
        const validationEnd = Math.floor(targetDurationSeconds * 0.83);
        const validationDuration = validationEnd - anticipationEnd;
        const affectionDuration = targetDurationSeconds - validationEnd;
        
        // Set scene count and guidance based on section type
        const sectionLower = sectionName.toLowerCase();
        if (sectionLower.includes("stimulation")) {
          sceneCount = 1;
          targetSectionDuration = stimulationDuration;
          sceneDurationGuidance = `Create exactly 1 scene of ${stimulationDuration} seconds. This is the PATTERN INTERRUPT that stops the scroll.`;
          sectionGuidance = "Make this an unexpected, attention-grabbing moment that creates instant curiosity.";
        } else if (sectionLower.includes("captivation")) {
          sceneCount = 1;
          targetSectionDuration = captivationDuration;
          sceneDurationGuidance = `Create exactly 1 scene of ${captivationDuration} seconds. This establishes curiosity and stakes.`;
          sectionGuidance = "The viewer must NEED to know what happens next. Create compelling stakes.";
        } else if (sectionLower.includes("anticipation")) {
          // CRITICAL: Micro-turns every 5-7 seconds
          sceneCount = Math.max(4, Math.ceil(anticipationDuration / 6));
          targetSectionDuration = anticipationDuration;
          const perSceneDuration = Math.round(anticipationDuration / sceneCount);
          sceneDurationGuidance = `Create ${sceneCount} scenes, each approximately ${perSceneDuration} seconds (5-7s each). Total: ${anticipationDuration} seconds.`;
          sectionGuidance = `**MICRO-TURNS EVERY 5-7 SECONDS**: Each scene must have a distinct BEAT - a revelation, twist, setback, or emotional shift. Build tension through escalation. Dialog should be punchy, direct, and emotionally resonant. Each scene advances the story with something NEW.`;
        } else if (sectionLower.includes("validation")) {
          sceneCount = Math.max(2, Math.ceil(validationDuration / 5));
          targetSectionDuration = validationDuration;
          const perSceneDuration = Math.round(validationDuration / sceneCount);
          sceneDurationGuidance = `Create ${sceneCount} scenes, each approximately ${perSceneDuration} seconds. Total: ${validationDuration} seconds.`;
          sectionGuidance = "This is the PAYOFF that rewards viewer attention. Show transformation or solution in action.";
        } else if (sectionLower.includes("affection") || sectionLower.includes("revelation")) {
          sceneCount = Math.max(2, Math.ceil(affectionDuration / 5));
          targetSectionDuration = affectionDuration;
          const perSceneDuration = Math.round(affectionDuration / sceneCount);
          sceneDurationGuidance = `Create ${sceneCount} scenes, each approximately ${perSceneDuration} seconds. Total: ${affectionDuration} seconds.`;
          sectionGuidance = "Create an emotional imprint with clear call-to-action. End with lasting connection.";
        } else {
          // Default for any unrecognized section
          sceneCount = Math.max(2, Math.ceil(sectionDuration / 6));
          targetSectionDuration = sectionDuration;
          sceneDurationGuidance = `Create ${sceneCount} scenes totaling ${sectionDuration} seconds. Each scene should be 5-7 seconds.`;
          sectionGuidance = "Maintain engagement with clear beats and emotional resonance.";
        }
      } else {
        // VSL format - standard 2-3 scenes per section
        sceneCount = 3;
        targetSectionDuration = sectionDuration;
        sceneDurationGuidance = `Create 2-3 scenes totaling approximately ${sectionDuration} seconds. Each scene should be 3-8 seconds.`;
        sectionGuidance = "Keep dialog concise so it can be naturally spoken within each scene's duration.";
      }

      const prompt = `You are a professional ${scriptFormat === "cinematic" ? "cinematic storyboard artist specializing in HIGH-RETENTION video content" : "video storyboard artist"}. Create detailed scenes for this section of a ${visualStyle} style video for "${productName}".

SECTION: ${sectionName}
SECTION CONTENT: ${sectionContent}
VISUAL STYLE: ${visualStyle}
STYLE GUIDANCE: ${styleGuidance[visualStyle] || styleGuidance.cinematic}
ASPECT RATIO: ${aspectRatioGuidance[aspectRatio] || aspectRatioGuidance.landscape}${locationContext}

**CRITICAL TIMING**: ${sceneDurationGuidance}

**SECTION GUIDANCE**: ${sectionGuidance}

**DIALOG REQUIREMENTS**:
- Every scene MUST have impactful dialog that advances the story
- Use direct, conversational language that connects emotionally  
- Each line should create tension, reveal something new, or evoke emotion
- Dialog should be speakable within the scene duration (~2-3 words per second)
- Use pattern interrupts: rhetorical questions, surprising statements, relatable moments

Create exactly ${sceneCount} scene(s) for this section. Each scene should include:
- Shot type (Close-up, Medium shot, Wide shot, etc.)
- Camera movement (Static, Slow push, Rack focus, Tracking, etc.)
- Dialog (EXACT words to be spoken - punchy, emotional, direct)
- Visual description (specific, cinematic details - grounded in real location if provided)
- Duration in seconds
- Image generation prompt (detailed ${visualStyle} style prompt with aspect ratio framing)

Return ONLY this JSON:
{
  "name": "${sectionName}",
  "description": "Brief description of this section's role in the narrative",
  "scenes": [
    {
      "sceneNumber": 1,
      "shotType": "Close-up",
      "cameraMovement": "Slow push in",
      "dialog": "Punchy, engaging dialog...",
      "visualDescription": "Cinematic visual description...",
      "duration": 5,
      "imagePrompt": "Detailed ${visualStyle} style prompt..."
    }
  ]
}`;

      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-5",
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      });

      const text = response.content[0].type === "text" ? response.content[0].text : "";
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        // Calculate total scene duration from AI response
        const rawScenes = parsed.scenes || [];
        const totalRawDuration = rawScenes.reduce((sum: number, s: any) => sum + (s.duration || 5), 0);
        
        // Normalize durations to fit within sectionDuration
        // This guarantees the section matches its allocated time
        const scaleFactor = targetSectionDuration > 0 && totalRawDuration > 0 
          ? targetSectionDuration / totalRawDuration 
          : 1;
        
        console.log(`Section "${sectionName}": raw ${totalRawDuration}s, target ${targetSectionDuration}s, scaling by ${scaleFactor.toFixed(2)}`);
        
        // First pass: scale durations with minimum constraint
        const minDuration = 2;
        const scaledDurations: number[] = rawScenes.map((scene: any) => {
          const rawDuration = scene.duration || 5;
          return Math.max(minDuration, Math.round(rawDuration * scaleFactor));
        });
        
        // Reconciliation: iteratively adjust to hit exact target duration
        let scaledTotal = scaledDurations.reduce((sum: number, d: number) => sum + d, 0);
        let delta = targetSectionDuration - scaledTotal;
        
        // Distribute delta across scenes (positive = add time, negative = remove time)
        while (delta !== 0 && scaledDurations.length > 0) {
          const step = delta > 0 ? 1 : -1;
          let adjusted = false;
          
          for (let i = scaledDurations.length - 1; i >= 0 && delta !== 0; i--) {
            const newDuration = scaledDurations[i] + step;
            if (newDuration >= minDuration) {
              scaledDurations[i] = newDuration;
              delta -= step;
              adjusted = true;
            }
          }
          
          // If we couldn't adjust any scene, break to prevent infinite loop
          if (!adjusted) break;
        }
        
        const finalTotal = scaledDurations.reduce((sum: number, d: number) => sum + d, 0);
        console.log(`Section "${sectionName}": final total ${finalTotal}s (target was ${targetSectionDuration}s, delta remaining: ${delta})`);
        
        const section: StoryboardSection = {
          name: parsed.name || sectionName,
          description: parsed.description || "",
          scenes: rawScenes.map((scene: any, idx: number) => ({
            id: randomUUID(),
            sectionName: parsed.name || sectionName,
            sceneNumber: scene.sceneNumber || idx + 1,
            shotType: scene.shotType || "Medium shot",
            cameraMovement: scene.cameraMovement || "Static",
            dialog: scene.dialog || "",
            visualDescription: scene.visualDescription || "",
            duration: scaledDurations[idx],
            imagePrompt: scene.imagePrompt || "",
          })),
        };
        res.json({ section, sectionIndex });
      } else {
        res.status(500).json({ error: "Failed to parse section" });
      }
    } catch (error) {
      console.error("Error generating section:", error);
      res.status(500).json({ error: "Failed to generate section" });
    }
  });

  // Generate Storyboard from script (legacy - still available)
  app.post("/api/vsl/storyboard", async (req: Request, res: Response) => {
    try {
      const parsed = generateStoryboardRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { script, visualStyle, productName, scriptFormat, scriptLength, location, aspectRatio } = parsed.data;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      // Calculate target duration for storyboard
      let targetDurationSeconds: number;
      if (scriptFormat === "cinematic") {
        // Cinematic uses seconds directly
        targetDurationSeconds = scriptLength ? parseInt(scriptLength) : 60;
      } else {
        // VSL uses minutes - convert to seconds
        targetDurationSeconds = scriptLength ? parseInt(scriptLength) * 60 : 300;
      }

      const styleGuidance: Record<string, string> = {
        "talking-head": "Direct to camera shots, intimate close-ups, authentic feel, natural lighting",
        "cinematic": "Film-style shots, dramatic lighting, sweeping camera moves, high production value, 35mm film look",
        "motion-graphics": "Animated text, infographics, dynamic transitions, clean modern aesthetic",
        "ugc": "User-generated content style, phone footage, raw authentic feel, testimonial style",
        "realistic-film": "Realistic 35mm film photography, natural colors, cinematic depth of field",
        "oil-painting": "Oil painting artistic style, rich textures, dramatic brushstrokes",
        "stop-motion": "Stop frame animation style, tactile materials, handcrafted feel",
        "comic-book": "90s comic book art style, bold lines, dynamic action poses, vibrant colors",
        "storybook": "Storybook illustration style, warm and inviting, narrative visual storytelling",
      };

      const aspectRatioGuidance: Record<string, string> = {
        "landscape": "16:9 horizontal/landscape composition",
        "portrait": "9:16 vertical/portrait composition",
        "square": "1:1 square composition",
      };

      const locationContext = location 
        ? `\nLOCATION: This project is set at ${location}. Ground all visuals in this actual location with authentic details.`
        : "";

      let sectionNames: string[];
      let prompt: string;
      
      if (scriptFormat === "cinematic") {
        sectionNames = ["Stimulation", "Captivation", "Anticipation", "Validation", "Affection + Revelation"];
        
        // Calculate precise timing for Hype Jet 8.2 framework
        // Stimulation: 0-2s (2s), Captivation: 2-6s (4s), Anticipation: 6-70% (variable), 
        // Validation: 70-83% (variable), Affection + Revelation: 83-100% (variable)
        const stimulationDuration = 2;
        const captivationDuration = 4;
        const anticipationEnd = Math.floor(targetDurationSeconds * 0.7);
        const anticipationDuration = anticipationEnd - 6;
        const validationEnd = Math.floor(targetDurationSeconds * 0.83);
        const validationDuration = validationEnd - anticipationEnd;
        const affectionDuration = targetDurationSeconds - validationEnd;
        
        // Calculate scene counts (5-7 seconds per scene is ideal for engagement)
        const stimulationScenes = 1; // One powerful pattern interrupt
        const captivationScenes = 1; // One curiosity-building moment
        const anticipationScenes = Math.max(4, Math.ceil(anticipationDuration / 6)); // Micro-turns every 5-7 seconds
        const validationScenes = Math.max(2, Math.ceil(validationDuration / 5));
        const affectionScenes = Math.max(2, Math.ceil(affectionDuration / 5));
        
        prompt = `You are a professional cinematic storyboard artist specializing in HIGH-RETENTION video content using the Hype Jet 8.2 framework. Create an engaging storyboard for a ${visualStyle} style video for "${productName}".

VISUAL STYLE: ${visualStyle}
STYLE GUIDANCE: ${styleGuidance[visualStyle] || styleGuidance.cinematic}
ASPECT RATIO: ${aspectRatioGuidance[aspectRatio] || aspectRatioGuidance.landscape}${locationContext}

**CRITICAL: HYPE JET 8.2 TIMING STRUCTURE** (Total: ${targetDurationSeconds} seconds)

The Hype Jet 8.2 framework creates maximum viewer retention through rapid-fire emotional beats:

1. **STIMULATION (0-2s)** - ${stimulationDuration}s total, ${stimulationScenes} scene
   - Pattern interrupt that STOPS the scroll
   - Unexpected visual or statement that creates instant curiosity
   - Duration: ${stimulationDuration} seconds

2. **CAPTIVATION (2-6s)** - ${captivationDuration}s total, ${captivationScenes} scene
   - Establish curiosity + stakes immediately
   - Make viewer NEED to know what happens next
   - Duration: ${captivationDuration} seconds

3. **ANTICIPATION (6-${anticipationEnd}s)** - ${anticipationDuration}s total, ${anticipationScenes} scenes
   **CRITICAL: MICRO-TURNS EVERY 5-7 SECONDS**
   - Each scene must have a BEAT: a revelation, twist, or emotional shift
   - Build tension through escalation, misdirection, setbacks, unexpected choices
   - Dialog should be punchy, direct, and emotionally resonant
   - Each scene: 5-7 seconds maximum
   - Scene count: ${anticipationScenes} scenes (one micro-turn per scene)

4. **VALIDATION (${anticipationEnd}-${validationEnd}s)** - ${validationDuration}s total, ${validationScenes} scenes
   - The payoff/reveal that rewards viewer attention
   - Show the transformation or solution in action
   - Duration per scene: ~${Math.round(validationDuration / validationScenes)} seconds

5. **AFFECTION + REVELATION (${validationEnd}-${targetDurationSeconds}s)** - ${affectionDuration}s total, ${affectionScenes} scenes
   - Emotional imprint that creates lasting connection
   - Clear call-to-action with emotional resonance
   - Duration per scene: ~${Math.round(affectionDuration / affectionScenes)} seconds

**DIALOG REQUIREMENTS - BEAT-BY-BEAT ENGAGEMENT**:
- Every scene MUST have impactful dialog that advances the story
- Use direct, conversational language that connects emotionally
- Each line should create tension, reveal something new, or evoke emotion
- Dialog should be speakable within the scene duration (aim for 10-15 words per 5s scene)
- Use pattern interrupts: rhetorical questions, surprising statements, relatable moments
- Build a narrative arc: setup → tension → resolution → action

**SCRIPT CONTENT TO ADAPT**:
${JSON.stringify(script, null, 2)}

Create scenes that break down the script into rapid, engaging beats. Each scene should include:
- Shot type (Close-up, Medium shot, Wide shot, Extreme close-up, etc.)
- Camera movement (Static, Slow push, Rack focus, Tracking, etc.)
- Dialog (EXACT words to be spoken - punchy, emotional, direct)
- Visual description (specific, cinematic details)
- Duration (5-7 seconds for Anticipation, as specified for other sections)
- Image prompt (detailed ${visualStyle} style prompt)

Return the storyboard in this JSON format:
{
  "sections": [
    {
      "name": "Section Name",
      "description": "Section purpose in the narrative arc",
      "scenes": [
        {
          "id": "unique-id",
          "sectionName": "Section Name",
          "sceneNumber": 1,
          "shotType": "Close-up",
          "cameraMovement": "Slow push in",
          "dialog": "Punchy, engaging dialog...",
          "visualDescription": "Cinematic visual description...",
          "duration": 5,
          "imagePrompt": "Detailed ${visualStyle} style prompt..."
        }
      ]
    }
  ]
}

**TOTAL SCENES REQUIRED**: Stimulation(${stimulationScenes}) + Captivation(${captivationScenes}) + Anticipation(${anticipationScenes}) + Validation(${validationScenes}) + Affection(${affectionScenes}) = ${stimulationScenes + captivationScenes + anticipationScenes + validationScenes + affectionScenes} scenes

Make every scene VIVID, SPECIFIC, and EMOTIONALLY ENGAGING. Return ONLY the JSON object.`;
      } else {
        sectionNames = ["Hook", "Problem Agitation", "Solution Intro", "Mechanism", "Benefits", "Social Proof", "Offer", "Guarantee", "Visualization Close", "Urgency Close"];
        
        prompt = `You are a professional video storyboard artist and VSL director. Create a detailed storyboard for a ${visualStyle} style video for "${productName}".

VISUAL STYLE: ${visualStyle}
STYLE GUIDANCE: ${styleGuidance[visualStyle] || styleGuidance.cinematic}
ASPECT RATIO: ${aspectRatioGuidance[aspectRatio] || aspectRatioGuidance.landscape}${locationContext}

**CRITICAL TIMING REQUIREMENT**: The total video duration MUST be exactly ${targetDurationSeconds} seconds.
- All scene durations MUST add up to exactly ${targetDurationSeconds} seconds total
- Plan your scenes so the combined duration equals this target
- Typical scenes are 5-10 seconds each

SCRIPT SECTIONS:
${JSON.stringify(script, null, 2)}

Create a storyboard with 2-3 scenes per script section.

Each scene should include:
- Shot type (Close-up, Medium shot, Wide shot, Extreme close-up, Over-the-shoulder, etc.)
- Camera movement (Static, Pan, Zoom, Dolly, Tracking, Crane, Handheld, etc.)
- Dialog excerpt (the spoken words or VO for this scene - keep CONCISE so it can be spoken within the scene duration)
- Visual description (what we see on screen - be specific and cinematic)
- Duration in seconds (IMPORTANT: ensure all durations sum to ${targetDurationSeconds} seconds)
- Image generation prompt (detailed prompt for AI image generation in ${visualStyle} style)

Return the storyboard in this JSON format:
{
  "sections": [
    {
      "name": "Section Name",
      "description": "Section description",
      "scenes": [
        {
          "id": "unique-id",
          "sectionName": "Section Name",
          "sceneNumber": 1,
          "shotType": "Close-up",
          "cameraMovement": "Slow zoom in",
          "dialog": "Exact dialog/VO for this scene...",
          "visualDescription": "Cinematic description of what we see...",
          "duration": 5,
          "imagePrompt": "Detailed ${visualStyle} style prompt for image generation..."
        }
      ]
    }
  ]
}

Make visuals VIVID and SPECIFIC. Image prompts should be detailed enough for AI image generation and include the ${visualStyle} style. Return ONLY the JSON object.`;
      }

      const stream = anthropic.messages.stream({
        model: "claude-sonnet-4-5",
        max_tokens: 16384,
        messages: [{ role: "user", content: prompt }],
      });

      let fullResponse = "";

      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          const content = event.delta.text;
          if (content) {
            fullResponse += content;
            res.write(`data: ${JSON.stringify({ content })}\n\n`);
          }
        }
      }

      // Parse the JSON response
      try {
        console.log("Storyboard full response length:", fullResponse.length);
        const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
        console.log("JSON match found:", !!jsonMatch);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          console.log("Parsed sections count:", parsed.sections?.length || 0);
          const storyboard: StoryboardSection[] = parsed.sections.map((section: any) => ({
            name: section.name,
            description: section.description || "",
            scenes: section.scenes.map((scene: any) => ({
              id: scene.id || randomUUID(),
              sectionName: scene.sectionName || section.name,
              sceneNumber: scene.sceneNumber || 1,
              shotType: scene.shotType || "Medium shot",
              cameraMovement: scene.cameraMovement || "Static",
              dialog: scene.dialog || "",
              visualDescription: scene.visualDescription || "",
              duration: scene.duration || 5,
              imagePrompt: scene.imagePrompt || "",
            })),
          }));
          console.log("Storyboard generated with", storyboard.length, "sections, sending to client");
          res.write(`data: ${JSON.stringify({ storyboard })}\n\n`);
        } else {
          console.error("No JSON found in storyboard response");
          res.write(`data: ${JSON.stringify({ error: "Failed to extract storyboard. Please try again." })}\n\n`);
        }
      } catch (parseError) {
        console.error("Failed to parse storyboard JSON:", parseError);
        res.write(`data: ${JSON.stringify({ error: "Failed to parse storyboard. Please try again." })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error generating storyboard:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate storyboard" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to generate storyboard" })}\n\n`);
        res.end();
      }
    }
  });

  // Generate image for a scene (placeholder - requires external API)
  app.post("/api/vsl/generate-image", async (req: Request, res: Response) => {
    try {
      const { prompt, provider, apiKey, aspectRatio = "landscape", referenceImageUrls = [] } = req.body;

      if (!prompt || !provider || !apiKey) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Enhance prompt with reference image context if available
      let enhancedPrompt = prompt;
      if (referenceImageUrls.length > 0) {
        enhancedPrompt = `${prompt}\n\n[Visual reference style from provided reference images should be incorporated]`;
      }

      let imageUrl: string;

      switch (provider) {
        case "fal":
          imageUrl = await generateImageWithFal(enhancedPrompt, apiKey, aspectRatio, referenceImageUrls);
          break;
        case "openai":
          imageUrl = await generateImageWithOpenAI(enhancedPrompt, apiKey, aspectRatio);
          break;
        case "stability":
          imageUrl = await generateImageWithStability(enhancedPrompt, apiKey, aspectRatio);
          break;
        case "replicate":
          imageUrl = await generateImageWithReplicate(enhancedPrompt, apiKey, aspectRatio);
          break;
        default:
          return res.status(400).json({ error: "Invalid provider" });
      }

      res.json({ imageUrl });
    } catch (error) {
      console.error("Error generating image:", error);
      res.status(500).json({ error: "Failed to generate image" });
    }
  });

  // Helper function to fetch image and convert to base64
  async function fetchImageAsBase64(url: string): Promise<{ base64: string; mediaType: string } | null> {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      
      const contentType = response.headers.get('content-type') || 'image/png';
      const arrayBuffer = await response.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      
      let mediaType = 'image/png';
      if (contentType.includes('jpeg') || contentType.includes('jpg')) {
        mediaType = 'image/jpeg';
      } else if (contentType.includes('gif')) {
        mediaType = 'image/gif';
      } else if (contentType.includes('webp')) {
        mediaType = 'image/webp';
      }
      
      return { base64, mediaType };
    } catch (error) {
      console.error('Failed to fetch image:', error);
      return null;
    }
  }

  // AI Prompt Refinement endpoint
  app.post("/api/vsl/refine-prompt", async (req: Request, res: Response) => {
    try {
      const parsed = refinePromptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { currentPrompt, feedback, characterProfiles, imageUrl, aspectRatio } = parsed.data;

      let characterContext = "";
      if (characterProfiles && characterProfiles.length > 0) {
        characterContext = `\n\nIMPORTANT - Use these consistent character descriptions in the refined prompt:\n${characterProfiles.map(c => 
          `- ${c.name}${c.role ? ` (${c.role})` : ''}: ${c.description}${c.age ? `, age ${c.age}` : ''}`
        ).join('\n')}`;
      }

      const aspectRatioGuidance: Record<string, string> = {
        "landscape": "16:9 horizontal/landscape composition - use wide shots, emphasize horizontal space, position subjects left-to-right",
        "portrait": "9:16 vertical/portrait composition - use close-ups and vertical framing, emphasize vertical space, position subjects top-to-bottom, tall narrow frame ideal for mobile viewing",
        "square": "1:1 square composition - use centered subjects, balanced framing, symmetrical layouts",
      };
      
      const currentAspectRatio = aspectRatio || "landscape";
      const aspectContext = `\n\nCRITICAL ASPECT RATIO REQUIREMENT: ${aspectRatioGuidance[currentAspectRatio]}
The prompt MUST be written specifically for ${currentAspectRatio} (${currentAspectRatio === 'portrait' ? '9:16 vertical' : currentAspectRatio === 'square' ? '1:1 square' : '16:9 horizontal'}) framing. Do NOT use horizontal/wide shot terminology for portrait format. For portrait, use vertical close-ups, top-to-bottom compositions, and subjects that work in a tall narrow frame.`;

      // Fetch image as base64 if URL provided
      let imageData: { base64: string; mediaType: string } | null = null;
      if (imageUrl) {
        imageData = await fetchImageAsBase64(imageUrl);
      }

      const hasImage = !!imageData;
      const textPrompt = `You are an expert image prompt engineer for AI image generation. Your task is to refine an existing image prompt based on user feedback.

Current image prompt:
"${currentPrompt}"

User feedback:
"${feedback}"
${characterContext}${aspectContext}

Instructions:
1. ${hasImage ? 'Look at the provided image carefully and understand what was generated from the current prompt' : 'Analyze the current prompt'}
2. Analyze the user's feedback and understand what changes they want
3. ${hasImage ? 'Based on what you see in the image and the user feedback, modify the prompt to address their concerns' : 'Modify the prompt accordingly while preserving the overall cinematic quality'}
4. If character profiles are provided, incorporate their descriptions exactly for consistency
5. Keep the prompt detailed and suitable for AI image generation
6. IMPORTANT: Ensure all framing, shot type, and composition terminology is appropriate for the ${currentAspectRatio} aspect ratio
7. Maintain the same style and format as the original prompt

Return ONLY the refined prompt text, nothing else. No explanations, no quotes, just the new prompt.`;

      type ImageMediaType = "image/png" | "image/jpeg" | "image/gif" | "image/webp";
      type MessageContent = 
        | { type: "text"; text: string } 
        | { type: "image"; source: { type: "base64"; media_type: ImageMediaType; data: string } };
      
      const messageContent: MessageContent[] = [];
      
      if (imageData) {
        messageContent.push({
          type: "image",
          source: {
            type: "base64",
            media_type: imageData.mediaType as ImageMediaType,
            data: imageData.base64,
          },
        });
      }
      
      messageContent.push({
        type: "text",
        text: textPrompt,
      });

      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-5",
        max_tokens: 1024,
        messages: [{ role: "user", content: messageContent }],
      });

      const refinedPrompt = response.content[0].type === "text" 
        ? response.content[0].text.trim()
        : currentPrompt;

      res.json({ refinedPrompt });
    } catch (error) {
      console.error("Error refining prompt:", error);
      res.status(500).json({ error: "Failed to refine prompt" });
    }
  });

  // Project management routes
  
  // Get all projects
  app.get("/api/projects", async (req: Request, res: Response) => {
    try {
      const projects = await storage.getProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ error: "Failed to fetch projects" });
    }
  });

  // Get single project
  app.get("/api/projects/:id", async (req: Request, res: Response) => {
    try {
      const project = await storage.getProject(req.params.id as string);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ error: "Failed to fetch project" });
    }
  });

  // Create new project
  app.post("/api/projects", async (req: Request, res: Response) => {
    try {
      const parsed = insertProjectSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const project = await storage.createProject(parsed.data);
      res.status(201).json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ error: "Failed to create project" });
    }
  });

  // Update project
  app.patch("/api/projects/:id", async (req: Request, res: Response) => {
    try {
      const project = await storage.updateProject(req.params.id as string, req.body);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(500).json({ error: "Failed to update project" });
    }
  });

  // Delete project
  app.delete("/api/projects/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteProject(req.params.id as string);
      if (!deleted) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ error: "Failed to delete project" });
    }
  });

  // Reference Images API
  app.get("/api/projects/:projectId/reference-images", async (req: Request, res: Response) => {
    try {
      const images = await storage.getReferenceImages(req.params.projectId as string);
      res.json(images);
    } catch (error) {
      console.error("Error fetching reference images:", error);
      res.status(500).json({ error: "Failed to fetch reference images" });
    }
  });

  app.post("/api/projects/:projectId/reference-images", async (req: Request, res: Response) => {
    try {
      const { objectPath, filename, contentType, category, linkedSceneIds } = req.body;
      if (!objectPath || !filename) {
        return res.status(400).json({ error: "Missing required fields: objectPath and filename" });
      }
      const image = await storage.createReferenceImage({
        projectId: req.params.projectId as string,
        objectPath,
        filename,
        contentType,
        category: category || "global",
        linkedSceneIds: linkedSceneIds || [],
      });
      res.status(201).json(image);
    } catch (error) {
      console.error("Error creating reference image:", error);
      res.status(500).json({ error: "Failed to create reference image" });
    }
  });

  // Update reference image (for linking/unlinking scenes)
  app.patch("/api/reference-images/:id", async (req: Request, res: Response) => {
    try {
      const { category, linkedSceneIds } = req.body;
      const image = await storage.updateReferenceImage(req.params.id as string, {
        category,
        linkedSceneIds,
      });
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error updating reference image:", error);
      res.status(500).json({ error: "Failed to update reference image" });
    }
  });

  // Link a reference image to a scene (legacy route)
  app.post("/api/reference-images/:id/link-scene/:sceneId", async (req: Request, res: Response) => {
    try {
      const image = await storage.linkReferenceToScene(req.params.id as string, req.params.sceneId as string);
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error linking reference to scene:", error);
      res.status(500).json({ error: "Failed to link reference to scene" });
    }
  });

  // Unlink a reference image from a scene (legacy route)
  app.delete("/api/reference-images/:id/link-scene/:sceneId", async (req: Request, res: Response) => {
    try {
      const image = await storage.unlinkReferenceFromScene(req.params.id as string, req.params.sceneId as string);
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error unlinking reference from scene:", error);
      res.status(500).json({ error: "Failed to unlink reference from scene" });
    }
  });

  // Link a reference image to a scene (project-scoped route)
  app.post("/api/projects/:projectId/reference-images/:id/link", async (req: Request, res: Response) => {
    try {
      const { sceneId } = req.body;
      if (!sceneId) {
        return res.status(400).json({ error: "sceneId is required" });
      }
      const image = await storage.linkReferenceToScene(req.params.id as string, sceneId);
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error linking reference to scene:", error);
      res.status(500).json({ error: "Failed to link reference to scene" });
    }
  });

  // Unlink a reference image from a scene (project-scoped route)
  app.post("/api/projects/:projectId/reference-images/:id/unlink", async (req: Request, res: Response) => {
    try {
      const { sceneId } = req.body;
      if (!sceneId) {
        return res.status(400).json({ error: "sceneId is required" });
      }
      const image = await storage.unlinkReferenceFromScene(req.params.id as string, sceneId);
      if (!image) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.json(image);
    } catch (error) {
      console.error("Error unlinking reference from scene:", error);
      res.status(500).json({ error: "Failed to unlink reference from scene" });
    }
  });

  app.delete("/api/reference-images/:id", async (req: Request, res: Response) => {
    try {
      const deleted = await storage.deleteReferenceImage(req.params.id as string);
      if (!deleted) {
        return res.status(404).json({ error: "Reference image not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting reference image:", error);
      res.status(500).json({ error: "Failed to delete reference image" });
    }
  });

  // Generate animatic video from scenes with images and audio
  // Helper function to run FFmpeg with timeout
  async function runFFmpegWithTimeout(
    args: string[],
    timeoutMs: number = 60000
  ): Promise<{ success: boolean; stderr: string }> {
    const { spawn } = await import("child_process");
    
    return new Promise((resolve) => {
      const ffmpeg = spawn("ffmpeg", args);
      let stderr = "";
      
      const timeout = setTimeout(() => {
        ffmpeg.kill("SIGKILL");
        resolve({ success: false, stderr: "FFmpeg operation timed out" });
      }, timeoutMs);
      
      ffmpeg.stderr.on("data", (data) => {
        stderr += data.toString();
      });
      
      ffmpeg.on("close", (code) => {
        clearTimeout(timeout);
        resolve({ success: code === 0, stderr });
      });
      
      ffmpeg.on("error", (err) => {
        clearTimeout(timeout);
        resolve({ success: false, stderr: err.message });
      });
    });
  }

  app.post("/api/vsl/generate-animatic", async (req: Request, res: Response) => {
    try {
      const { scenes, aspectRatio = "landscape" } = req.body;

      if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
        return res.status(400).json({ error: "Missing or empty scenes array" });
      }

      // Validate scenes have required data
      const validScenes = scenes.filter((scene: { imageUrl?: string; voiceUrl?: string; duration?: number }) => 
        scene.imageUrl && scene.duration
      );

      if (validScenes.length === 0) {
        return res.status(400).json({ error: "No scenes with images found" });
      }

      // Set up SSE for progress updates
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();
      
      const sendProgress = (step: string, current: number, total: number, detail?: string) => {
        try {
          const data = JSON.stringify({ type: "progress", step, current, total, detail });
          res.write(`data: ${data}\n\n`);
        } catch {}
      };
      
      const sendError = (error: string) => {
        try {
          const data = JSON.stringify({ type: "error", error });
          res.write(`data: ${data}\n\n`);
          res.end();
        } catch {}
      };
      
      const sendComplete = (videoUrl: string) => {
        try {
          // For large video URLs, send in smaller chunks to avoid SSE payload issues
          const data = JSON.stringify({ type: "complete", videoUrl });
          res.write(`data: ${data}\n\n`);
          res.end();
        } catch {}
      };

      // Log timing information for debugging
      const totalDuration = validScenes.reduce((sum: number, s: { duration?: number }) => sum + (s.duration || 0), 0);
      const scenesWithVoice = validScenes.filter((s: { voiceUrl?: string }) => s.voiceUrl).length;
      console.log(`Animatic generation: ${validScenes.length} scenes, ${totalDuration}s total, ${scenesWithVoice} with voice`);
      validScenes.forEach((s: { duration?: number; voiceUrl?: string }, i: number) => {
        console.log(`  Scene ${i + 1}: ${s.duration}s, voice: ${!!s.voiceUrl}`);
      });
      
      sendProgress("Preparing", 0, validScenes.length, "Initializing...");

      const { spawn } = await import("child_process");
      const fs = await import("fs/promises");
      const path = await import("path");
      const os = await import("os");

      // Create temp directory for processing
      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "animatic-"));
      const outputPath = path.join(tempDir, "animatic.mp4");

      // Get dimensions based on aspect ratio
      const dimensions = aspectRatio === "portrait" 
        ? { width: 1080, height: 1920 }
        : aspectRatio === "square"
        ? { width: 1080, height: 1080 }
        : { width: 1920, height: 1080 };

      try {
        // Create concat file for images
        const concatFile = path.join(tempDir, "concat.txt");
        const imageFiles: string[] = [];

        // Download/save images and create concat file entries
        let concatContent = "";
        for (let i = 0; i < validScenes.length; i++) {
          const scene = validScenes[i];
          const imageFile = path.join(tempDir, `image_${i}.png`);
          
          sendProgress("Downloading images", i + 1, validScenes.length, `Image ${i + 1} of ${validScenes.length}`);
          
          // Handle base64 or URL images
          if (scene.imageUrl.startsWith("data:")) {
            const base64Data = scene.imageUrl.split(",")[1];
            await fs.writeFile(imageFile, Buffer.from(base64Data, "base64"));
          } else {
            const imageResponse = await fetch(scene.imageUrl);
            const imageBuffer = await imageResponse.arrayBuffer();
            await fs.writeFile(imageFile, Buffer.from(imageBuffer));
          }
          
          imageFiles.push(imageFile);
          concatContent += `file '${imageFile}'\nduration ${scene.duration}\n`;
        }
        
        // Add last image again (required for concat demuxer)
        if (imageFiles.length > 0) {
          concatContent += `file '${imageFiles[imageFiles.length - 1]}'\n`;
        }
        
        await fs.writeFile(concatFile, concatContent);

        // Process audio for each scene - either voice or silence
        let hasAudio = false;
        const audioFile = path.join(tempDir, "combined_audio.aac");
        const anySceneHasAudio = validScenes.some((s: { voiceUrl?: string }) => s.voiceUrl);
        
        if (anySceneHasAudio) {
          // Process each scene's audio in order, generating silence for scenes without voice
          const normalizedAudioFiles: string[] = [];
          
          for (let i = 0; i < validScenes.length; i++) {
            const scene = validScenes[i];
            const normalizedAudioFile = path.join(tempDir, `audio_normalized_${i}.aac`);
            
            sendProgress("Processing audio", i + 1, validScenes.length, `Audio ${i + 1} of ${validScenes.length}`);
            
            if (scene.voiceUrl) {
              // Download the voice audio
              const rawAudioFile = path.join(tempDir, `audio_raw_${i}.mp3`);
              if (scene.voiceUrl.startsWith("data:")) {
                const base64Data = scene.voiceUrl.split(",")[1];
                await fs.writeFile(rawAudioFile, Buffer.from(base64Data, "base64"));
              } else {
                const audioResponse = await fetch(scene.voiceUrl);
                const audioBuffer = await audioResponse.arrayBuffer();
                await fs.writeFile(rawAudioFile, Buffer.from(audioBuffer));
              }
              
              // Normalize audio and PAD to match scene duration (30s timeout per scene)
              const sceneDuration = scene.duration || 5;
              console.log(`Scene ${i}: padding audio to ${sceneDuration}s`);
              
              const result = await runFFmpegWithTimeout([
                "-y",
                "-i", rawAudioFile,
                "-af", `aresample=44100,apad=whole_dur=${sceneDuration}`,
                "-c:a", "aac",
                "-ar", "44100",
                "-ac", "2",
                "-b:a", "128k",
                "-t", String(sceneDuration),
                normalizedAudioFile,
              ], 30000);
              
              if (!result.success) {
                console.error(`Audio padding failed for scene ${i}: ${result.stderr}`);
              }
            } else {
              // Generate silence for the scene duration (15s timeout)
              const result = await runFFmpegWithTimeout([
                "-y",
                "-f", "lavfi",
                "-i", `anullsrc=r=44100:cl=stereo`,
                "-t", String(scene.duration),
                "-c:a", "aac",
                "-b:a", "128k",
                normalizedAudioFile,
              ], 15000);
              
              if (!result.success) {
                console.error(`Silence generation failed for scene ${i}: ${result.stderr}`);
              }
            }
            
            // Check if the normalized file was created
            try {
              await fs.access(normalizedAudioFile);
              normalizedAudioFiles.push(normalizedAudioFile);
            } catch {
              // File doesn't exist, skip
            }
          }
          
          if (normalizedAudioFiles.length > 0) {
            sendProgress("Combining audio", 0, 1, "Merging audio tracks...");
            
            // Create concat file for normalized audio
            const audioConcatFile = path.join(tempDir, "audio_concat.txt");
            const audioConcatContent = normalizedAudioFiles
              .map(f => `file '${f}'`)
              .join("\n");
            await fs.writeFile(audioConcatFile, audioConcatContent);
            
            // Combine all audio files (60s timeout)
            const concatResult = await runFFmpegWithTimeout([
              "-y",
              "-f", "concat",
              "-safe", "0",
              "-i", audioConcatFile,
              "-c:a", "copy",
              audioFile,
            ], 60000);
            
            if (concatResult.success) {
              hasAudio = true;
            } else {
              console.error(`Audio concatenation failed: ${concatResult.stderr}`);
            }
          }
        }

        // Generate video with FFmpeg
        const ffmpegArgs = [
          "-y",
          "-f", "concat",
          "-safe", "0",
          "-i", concatFile,
        ];

        if (hasAudio) {
          ffmpegArgs.push("-i", audioFile);
        }

        ffmpegArgs.push(
          "-vf", `scale=${dimensions.width}:${dimensions.height}:force_original_aspect_ratio=decrease,pad=${dimensions.width}:${dimensions.height}:(ow-iw)/2:(oh-ih)/2,format=yuv420p`,
          "-c:v", "libx264",
          "-preset", "fast",
          "-crf", "23",
        );

        if (hasAudio) {
          ffmpegArgs.push("-c:a", "copy");
        }

        ffmpegArgs.push(outputPath);

        sendProgress("Rendering video", 0, 1, "Encoding video (this may take a minute)...");
        
        // Video encoding with 3 minute timeout (longer for complex videos)
        const videoResult = await runFFmpegWithTimeout(ffmpegArgs, 180000);
        
        if (!videoResult.success) {
          console.error("FFmpeg video error:", videoResult.stderr);
          sendError(`Video encoding failed: ${videoResult.stderr.slice(0, 200)}`);
          await fs.rm(tempDir, { recursive: true, force: true });
          return;
        }

        sendProgress("Finalizing", 0, 1, "Preparing video for download...");
        
        // Read the generated video and convert to base64
        const videoBuffer = await fs.readFile(outputPath);
        const base64Video = videoBuffer.toString("base64");
        const videoUrl = `data:video/mp4;base64,${base64Video}`;

        // Cleanup temp files
        await fs.rm(tempDir, { recursive: true, force: true });

        sendComplete(videoUrl);
      } catch (innerError) {
        // Cleanup on error
        try {
          const fs = await import("fs/promises");
          await fs.rm(tempDir, { recursive: true, force: true });
        } catch {}
        sendError(`Video generation failed: ${innerError instanceof Error ? innerError.message : "Unknown error"}`);
      }
    } catch (error) {
      console.error("Error generating animatic:", error);
      // Check if headers are already sent (SSE mode)
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to generate animatic video" });
      } else {
        res.write(`data: ${JSON.stringify({ type: "error", error: "Failed to generate animatic video" })}\n\n`);
        res.end();
      }
    }
  });

  // Helper function to clean dialog text for voice generation
  // Removes stage directions, audio descriptions, and voice labels
  function cleanDialogForVoice(text: string): { cleanedText: string; voiceStyle: string | null } {
    let cleaned = text;
    let voiceStyle: string | null = null;
    
    // Extract voice direction hints like (whispered, desperate) or (shouting)
    const voiceDirectionMatch = cleaned.match(/\(([^)]+)\)/);
    if (voiceDirectionMatch) {
      const direction = voiceDirectionMatch[1].toLowerCase();
      // Common voice directions that could inform delivery
      if (direction.includes('whisper') || direction.includes('soft') || direction.includes('quiet')) {
        voiceStyle = 'whisper';
      } else if (direction.includes('shout') || direction.includes('loud') || direction.includes('yell')) {
        voiceStyle = 'loud';
      } else if (direction.includes('sad') || direction.includes('melancholy') || direction.includes('somber')) {
        voiceStyle = 'sad';
      } else if (direction.includes('excited') || direction.includes('enthusiastic') || direction.includes('happy')) {
        voiceStyle = 'excited';
      } else if (direction.includes('angry') || direction.includes('furious')) {
        voiceStyle = 'angry';
      } else if (direction.includes('desperate') || direction.includes('urgent')) {
        voiceStyle = 'urgent';
      }
    }
    
    // Remove content in square brackets [Text overlay appears: ...]
    cleaned = cleaned.replace(/\[[^\]]*\]/g, '');
    
    // Remove content in parentheses (whispered, desperate) - these are stage directions
    cleaned = cleaned.replace(/\([^)]*\)/g, '');
    
    // Remove VOICEOVER: or VO: prefixes
    cleaned = cleaned.replace(/^(VOICEOVER|VO)\s*:\s*/gi, '');
    cleaned = cleaned.replace(/\b(VOICEOVER|VO)\s*:\s*/gi, '');
    
    // Remove AUDIO: descriptions (these are sound design notes, not spoken)
    cleaned = cleaned.replace(/AUDIO\s*:\s*[^.]*\.?/gi, '');
    
    // Remove SFX: or SOUND: descriptions
    cleaned = cleaned.replace(/(SFX|SOUND)\s*:\s*[^.]*\.?/gi, '');
    
    // Remove MUSIC: descriptions
    cleaned = cleaned.replace(/MUSIC\s*:\s*[^.]*\.?/gi, '');
    
    // Clean up extra whitespace and trim
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    
    return { cleanedText: cleaned, voiceStyle };
  }

  // Generate voiceover using ElevenLabs
  app.post("/api/vsl/generate-voice", async (req: Request, res: Response) => {
    try {
      const { text, apiKey, voiceId, modelId } = req.body;

      if (!text || !apiKey) {
        return res.status(400).json({ error: "Missing required fields: text and apiKey" });
      }

      // Clean the dialog text to remove stage directions
      const { cleanedText, voiceStyle } = cleanDialogForVoice(text);
      
      // If no speakable text remains after cleaning, return empty
      if (!cleanedText) {
        return res.json({ audioUrl: null, skipped: true, reason: "No speakable text after cleaning" });
      }

      // Default voice and model if not provided
      const voice = voiceId || "21m00Tcm4TlvDq8ikWAM"; // Rachel - default ElevenLabs voice
      const model = modelId || "eleven_multilingual_v2";
      
      // Adjust voice settings based on detected voice style
      let stability = 0.5;
      let similarity_boost = 0.75;
      let style = 0.0;
      
      if (voiceStyle === 'whisper') {
        stability = 0.8; // More stable for whispers
        style = 0.3;
      } else if (voiceStyle === 'loud' || voiceStyle === 'angry') {
        stability = 0.3; // More variation for intensity
        style = 0.6;
      } else if (voiceStyle === 'sad') {
        stability = 0.7;
        style = 0.4;
      } else if (voiceStyle === 'excited') {
        stability = 0.4;
        style = 0.5;
      } else if (voiceStyle === 'urgent') {
        stability = 0.4;
        style = 0.4;
      }

      const response = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voice}`,
        {
          method: "POST",
          headers: {
            "Accept": "audio/mpeg",
            "Content-Type": "application/json",
            "xi-api-key": apiKey,
          },
          body: JSON.stringify({
            text: cleanedText,
            model_id: model,
            voice_settings: {
              stability,
              similarity_boost,
              style,
              use_speaker_boost: true,
            },
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("ElevenLabs error:", errorText);
        return res.status(response.status).json({ 
          error: `ElevenLabs API error: ${response.statusText}`,
          details: errorText,
        });
      }

      // Convert audio to base64 data URL
      const audioBuffer = await response.arrayBuffer();
      const base64Audio = Buffer.from(audioBuffer).toString("base64");
      const audioUrl = `data:audio/mpeg;base64,${base64Audio}`;

      res.json({ audioUrl });
    } catch (error) {
      console.error("Error generating voice:", error);
      res.status(500).json({ error: "Failed to generate voiceover" });
    }
  });

  return httpServer;
}

// Helper function to get image dimensions for aspect ratio
function getImageDimensions(aspectRatio: string): { width: number; height: number } {
  switch (aspectRatio) {
    case "portrait":
      return { width: 576, height: 1024 };
    case "square":
      return { width: 1024, height: 1024 };
    case "landscape":
    default:
      return { width: 1024, height: 576 };
  }
}

// Helper to get fal.ai image size format
// fal.ai expects: 'square_hd', 'square', 'portrait_4_3', 'portrait_16_9', 'landscape_4_3', 'landscape_16_9'
function getFalImageSize(aspectRatio: string): string {
  switch (aspectRatio) {
    case "portrait":
      return "portrait_16_9";
    case "square":
      return "square";
    case "landscape":
    default:
      return "landscape_16_9";
  }
}

// Helper to get OpenAI image size format
function getOpenAIImageSize(aspectRatio: string): string {
  switch (aspectRatio) {
    case "portrait":
      return "1024x1792";
    case "square":
      return "1024x1024";
    case "landscape":
    default:
      return "1792x1024";
  }
}

// Image generation helper functions
async function generateImageWithFal(prompt: string, apiKey: string, aspectRatio: string, referenceImageUrls: string[] = []): Promise<string> {
  // Note: fal.ai flux/schnell doesn't natively support reference images via IP-adapter
  // Reference images are currently passed for future enhancement with IP-adapter models
  // The prompt has been enhanced with reference context on the calling side
  
  const response = await fetch("https://fal.run/fal-ai/flux/schnell", {
    method: "POST",
    headers: {
      "Authorization": `Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt,
      image_size: getFalImageSize(aspectRatio),
      num_inference_steps: 4,
      num_images: 1,
      enable_safety_checker: true,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("fal.ai error details:", errorText);
    throw new Error(`fal.ai API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.images?.[0]?.url || "";
}

async function generateImageWithOpenAI(prompt: string, apiKey: string, aspectRatio: string): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "dall-e-3",
      prompt,
      n: 1,
      size: getOpenAIImageSize(aspectRatio),
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.data?.[0]?.url || "";
}

async function generateImageWithStability(prompt: string, apiKey: string, aspectRatio: string): Promise<string> {
  const { width, height } = getImageDimensions(aspectRatio);
  const response = await fetch(
    "https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image",
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        text_prompts: [{ text: prompt, weight: 1 }],
        cfg_scale: 7,
        height,
        width,
        samples: 1,
        steps: 30,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Stability API error: ${response.status}`);
  }

  const data = await response.json();
  const base64 = data.artifacts?.[0]?.base64;
  return base64 ? `data:image/png;base64,${base64}` : "";
}

async function generateImageWithReplicate(prompt: string, apiKey: string, aspectRatio: string): Promise<string> {
  const { width, height } = getImageDimensions(aspectRatio);
  // Start prediction
  const response = await fetch("https://api.replicate.com/v1/predictions", {
    method: "POST",
    headers: {
      "Authorization": `Token ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      version: "39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b",
      input: {
        prompt,
        width,
        height,
        num_outputs: 1,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Replicate API error: ${response.status}`);
  }

  const prediction = await response.json();
  
  // Poll for result
  let result = prediction;
  while (result.status !== "succeeded" && result.status !== "failed") {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const pollResponse = await fetch(result.urls.get, {
      headers: { "Authorization": `Token ${apiKey}` },
    });
    result = await pollResponse.json();
  }

  if (result.status === "failed") {
    throw new Error("Replicate prediction failed");
  }

  return result.output?.[0] || "";
}
