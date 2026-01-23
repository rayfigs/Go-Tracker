import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import Anthropic from "@anthropic-ai/sdk";
import { generateElementsRequestSchema, generateScriptRequestSchema, generateStoryboardRequestSchema } from "@shared/schema";
import type { VSLElements, Script, StoryboardSection, Scene } from "@shared/schema";
import { randomUUID } from "crypto";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Generate VSL Elements from business description
  app.post("/api/vsl/elements", async (req: Request, res: Response) => {
    try {
      const parsed = generateElementsRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { businessDescription, productName } = parsed.data;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const prompt = `You are a world-class VSL (Video Sales Letter) copywriter. Analyze the following business description and extract the key VSL elements.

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

Think through each element carefully, making them as specific and emotionally compelling as possible. Return ONLY the JSON object, no additional text.`;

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
        // Find the outermost JSON object
        const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const elements = JSON.parse(jsonMatch[0]) as VSLElements;
          res.write(`data: ${JSON.stringify({ elements })}\n\n`);
        } else {
          console.error("No JSON found in response");
          res.write(`data: ${JSON.stringify({ error: "Failed to extract VSL elements. Please try again." })}\n\n`);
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

  // Generate VSL Script from elements
  app.post("/api/vsl/script", async (req: Request, res: Response) => {
    try {
      const parsed = generateScriptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { elements, scriptLength, productName } = parsed.data;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const wordCount = scriptLength === "5" ? 750 : scriptLength === "10" ? 1500 : 4500;

      const prompt = `You are a world-class VSL (Video Sales Letter) copywriter who has studied the V4 framework extensively. Create a ${scriptLength}-minute VSL script (approximately ${wordCount} words) for ${productName}.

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

      const stream = anthropic.messages.stream({
        model: "claude-sonnet-4-5",
        max_tokens: 8192,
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
          const script = JSON.parse(jsonMatch[0]) as Script;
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

  // Generate Storyboard from script
  app.post("/api/vsl/storyboard", async (req: Request, res: Response) => {
    try {
      const parsed = generateStoryboardRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const { script, visualStyle, productName } = parsed.data;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const styleGuidance = {
        "talking-head": "Direct to camera shots, intimate close-ups, authentic feel, natural lighting",
        "cinematic": "Film-style shots, dramatic lighting, sweeping camera moves, high production value",
        "motion-graphics": "Animated text, infographics, dynamic transitions, clean modern aesthetic",
        "ugc": "User-generated content style, phone footage, raw authentic feel, testimonial style",
      };

      const prompt = `You are a professional video storyboard artist and VSL director. Create a detailed storyboard for a ${visualStyle} style VSL for ${productName}.

VISUAL STYLE: ${visualStyle}
STYLE GUIDANCE: ${styleGuidance[visualStyle]}

SCRIPT SECTIONS:
${JSON.stringify(script, null, 2)}

Create a storyboard with 2-4 scenes per script section. Each scene should include:
- Shot type (Close-up, Medium shot, Wide shot, etc.)
- Camera movement (Static, Pan, Zoom, Dolly, etc.)
- Dialog excerpt (the spoken words for this scene)
- Visual description (what we see on screen)
- Duration in seconds
- Image generation prompt (detailed prompt for AI image generation)

Return the storyboard in this JSON format:
{
  "sections": [
    {
      "name": "Hook",
      "description": "Opening sequence description",
      "scenes": [
        {
          "id": "unique-id",
          "sectionName": "Hook",
          "sceneNumber": 1,
          "shotType": "Close-up",
          "cameraMovement": "Slow zoom in",
          "dialog": "Exact dialog for this scene...",
          "visualDescription": "What we see...",
          "duration": 5,
          "imagePrompt": "Detailed prompt for image generation..."
        }
      ]
    }
  ]
}

Make the visual descriptions vivid and specific. Image prompts should be detailed enough for AI image generation. Return ONLY the JSON object.`;

      const stream = anthropic.messages.stream({
        model: "claude-sonnet-4-5",
        max_tokens: 8192,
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
          const parsed = JSON.parse(jsonMatch[0]);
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
      const { prompt, provider, apiKey } = req.body;

      if (!prompt || !provider || !apiKey) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      let imageUrl: string;

      switch (provider) {
        case "fal":
          imageUrl = await generateImageWithFal(prompt, apiKey);
          break;
        case "openai":
          imageUrl = await generateImageWithOpenAI(prompt, apiKey);
          break;
        case "stability":
          imageUrl = await generateImageWithStability(prompt, apiKey);
          break;
        case "replicate":
          imageUrl = await generateImageWithReplicate(prompt, apiKey);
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

  return httpServer;
}

// Image generation helper functions
async function generateImageWithFal(prompt: string, apiKey: string): Promise<string> {
  const response = await fetch("https://fal.run/fal-ai/flux/schnell", {
    method: "POST",
    headers: {
      "Authorization": `Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt,
      image_size: "landscape_16_9",
      num_inference_steps: 4,
      num_images: 1,
      enable_safety_checker: true,
    }),
  });

  if (!response.ok) {
    throw new Error(`fal.ai API error: ${response.status}`);
  }

  const data = await response.json();
  return data.images?.[0]?.url || "";
}

async function generateImageWithOpenAI(prompt: string, apiKey: string): Promise<string> {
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
      size: "1792x1024",
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.data?.[0]?.url || "";
}

async function generateImageWithStability(prompt: string, apiKey: string): Promise<string> {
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
        height: 576,
        width: 1024,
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

async function generateImageWithReplicate(prompt: string, apiKey: string): Promise<string> {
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
        width: 1024,
        height: 576,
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
