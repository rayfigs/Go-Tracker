#!/usr/bin/env npx tsx
/**
 * Higgsfield Browser Automation
 * Uses Playwright with a persistent Chrome profile to interact with
 * higgsfield.ai using your subscription credits (not API credits).
 *
 * First run: opens browser for manual login. After that, reuses the session.
 *
 * Usage:
 *   npx tsx scripts/higgsfield-browser.ts login          # Open browser to log in manually
 *   npx tsx scripts/higgsfield-browser.ts speak <image> <audio> [prompt]  # Lip-sync generation
 *   npx tsx scripts/higgsfield-browser.ts video <image> [prompt]          # Image-to-video (DoP)
 *   npx tsx scripts/higgsfield-browser.ts status          # Check credit balance
 */

import { chromium, type BrowserContext, type Page } from "playwright";
import path from "path";
import fs from "fs";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

// Support multiple profiles for parallel execution
const PROFILE_INDEX = process.env.HIGGS_PROFILE_INDEX || "0";
const PROFILE_DIR = path.resolve(
  process.env.HOME || "~",
  `.higgsfield-playwright-profile-${PROFILE_INDEX}`
);
const CREATE_URL = "https://higgsfield.ai/create/video";
const BASE_URL = "https://higgsfield.ai";
const DOWNLOAD_DIR = path.resolve(
  import.meta.dirname,
  "..",
  "test-outputs",
  "higgsfield-downloads"
);

// Ensure download dir exists
fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Browser helpers
// ---------------------------------------------------------------------------

async function launchBrowser(
  headless = false
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless,
    channel: "chrome",  // Use system Chrome (better for Google SSO login)
    viewport: { width: 1440, height: 900 },
    args: [
      "--disable-blink-features=AutomationControlled",
      "--no-sandbox",
      "--start-maximized",
    ],
    ignoreHTTPSErrors: true,
  });

  const page = context.pages()[0] || (await context.newPage());
  return { context, page };
}

async function waitForLogin(page: Page): Promise<boolean> {
  // Navigate to the create page
  await page.goto(CREATE_URL, { waitUntil: "domcontentloaded", timeout: 30000 });

  // Wait a moment for any redirects
  await page.waitForTimeout(3000);

  // Check if we're logged in by looking for common auth indicators
  const currentUrl = page.url();

  // If redirected to login page, we're not authenticated
  if (
    currentUrl.includes("/login") ||
    currentUrl.includes("/signin") ||
    currentUrl.includes("/auth")
  ) {
    return false;
  }

  // Look for user avatar, profile icon, or credits display as login indicators
  try {
    await page.waitForSelector(
      '[data-testid="user-menu"], [class*="avatar"], [class*="profile"], [class*="credits"], [class*="user"]',
      { timeout: 5000 }
    );
    return true;
  } catch {
    // If we're on the create page and not redirected, assume logged in
    return currentUrl.includes("/create");
  }
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

async function cmdLogin() {
  console.log("Opening browser for manual login...");
  console.log(`Profile will be saved to: ${PROFILE_DIR}`);

  const { context, page } = await launchBrowser(false);

  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  console.log("\n=== Log in to Higgsfield in the browser window ===");
  console.log("Once logged in, navigate to the create page to verify.");
  console.log("Press Ctrl+C when done. Your session will be saved.\n");

  // Keep browser open until user closes it or Ctrl+C
  await new Promise<void>((resolve) => {
    context.on("close", resolve);
    process.on("SIGINT", async () => {
      console.log("\nSaving session and closing...");
      await context.close();
      resolve();
    });
  });

  console.log("Session saved. Future runs will reuse this login.");
}

async function cmdStatus() {
  const { context, page } = await launchBrowser(true);

  try {
    const loggedIn = await waitForLogin(page);
    if (!loggedIn) {
      console.error("Not logged in. Run: npx tsx scripts/higgsfield-browser.ts login");
      await context.close();
      process.exit(1);
    }

    // Navigate to profile/billing to check credits
    // Try common paths
    for (const creditPath of ["/profile", "/billing", "/settings", "/account"]) {
      try {
        await page.goto(`${BASE_URL}${creditPath}`, { waitUntil: "domcontentloaded", timeout: 10000 });

        // Look for credit/balance info
        const creditText = await page.evaluate(() => {
          const body = document.body.innerText;
          const creditMatch = body.match(/(\d+)\s*credits?/i);
          const balanceMatch = body.match(/balance[:\s]*\$?([\d.]+)/i);
          return {
            credits: creditMatch?.[0] || null,
            balance: balanceMatch?.[0] || null,
            text: body.substring(0, 1000),
          };
        });

        if (creditText.credits || creditText.balance) {
          console.log(`Credits: ${creditText.credits || "unknown"}`);
          console.log(`Balance: ${creditText.balance || "unknown"}`);
          await context.close();
          return;
        }
      } catch {
        continue;
      }
    }

    console.log("Could not find credit info. You may need to check manually.");
    console.log("Run with 'login' command to open the browser and check.");
  } finally {
    await context.close();
  }
}

async function cmdSpeak(imagePath: string, audioPath: string, prompt?: string) {
  if (!fs.existsSync(imagePath)) {
    console.error(`Image not found: ${imagePath}`);
    process.exit(1);
  }
  if (!fs.existsSync(audioPath)) {
    console.error(`Audio not found: ${audioPath}`);
    process.exit(1);
  }

  console.log(`Image: ${imagePath}`);
  console.log(`Audio: ${audioPath}`);
  console.log(`Prompt: ${prompt || "(default)"}`);

  const { context, page } = await launchBrowser(true);

  try {
    const loggedIn = await waitForLogin(page);
    if (!loggedIn) {
      console.error("Not logged in. Run: npx tsx scripts/higgsfield-browser.ts login");
      process.exit(1);
    }

    console.log("Logged in. Navigating to create page...");
    await page.goto(CREATE_URL, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(2000);

    // -----------------------------------------------------------------------
    // UI INTERACTION MAPPING
    // These selectors need to be discovered on first run with the actual page.
    // Run 'login' command, navigate to the speak/lip-sync tool, and note:
    //   1. The selector for "Speak" or "Lip Sync" tab/button
    //   2. The image upload area (file input or drag-drop zone)
    //   3. The audio upload area
    //   4. The prompt/text input field
    //   5. The generate/submit button
    //   6. The result/download area
    //
    // Then update the selectors below.
    // -----------------------------------------------------------------------

    // Step 1: Find and click the Speak/Lip-sync option
    // Try common button text patterns
    const speakButton = await page.$(
      'button:has-text("Speak"), ' +
      'a:has-text("Speak"), ' +
      '[data-tab="speak"], ' +
      'button:has-text("Lip Sync"), ' +
      'a:has-text("Lip Sync"), ' +
      'button:has-text("Talk"), ' +
      'a:has-text("Talk")'
    );

    if (speakButton) {
      await speakButton.click();
      console.log("Clicked Speak/Lip-sync tab");
      await page.waitForTimeout(1000);
    } else {
      console.log("WARNING: Could not find Speak tab. Trying to proceed anyway...");
      // Dump available buttons for debugging
      const buttons = await page.$$eval("button, a[role='tab'], [class*='tab']", (els) =>
        els.map((e) => ({ text: e.textContent?.trim(), tag: e.tagName })).slice(0, 20)
      );
      console.log("Available UI elements:", JSON.stringify(buttons, null, 2));
    }

    // Step 2: Upload image
    const imageInput = await page.$('input[type="file"][accept*="image"]');
    if (imageInput) {
      await imageInput.setInputFiles(imagePath);
      console.log("Image uploaded");
      await page.waitForTimeout(1000);
    } else {
      console.log("WARNING: No image file input found. Looking for drop zone...");
      // Try clicking a drop zone area and setting files
      const dropZones = await page.$$('[class*="upload"], [class*="drop"], [class*="drag"]');
      console.log(`Found ${dropZones.length} potential drop zones`);
    }

    // Step 3: Upload audio
    const audioInput = await page.$('input[type="file"][accept*="audio"]');
    if (audioInput) {
      await audioInput.setInputFiles(audioPath);
      console.log("Audio uploaded");
      await page.waitForTimeout(1000);
    } else {
      console.log("WARNING: No audio file input found.");
    }

    // Step 4: Set prompt if provided
    if (prompt) {
      const promptInput = await page.$(
        'textarea[placeholder*="prompt"], ' +
        'textarea[placeholder*="Prompt"], ' +
        'input[placeholder*="prompt"], ' +
        'textarea[class*="prompt"], ' +
        'textarea'
      );
      if (promptInput) {
        await promptInput.fill(prompt);
        console.log("Prompt set");
      }
    }

    // Step 5: Click generate
    const generateButton = await page.$(
      'button:has-text("Generate"), ' +
      'button:has-text("Create"), ' +
      'button:has-text("Submit"), ' +
      'button[type="submit"]'
    );

    if (generateButton) {
      await generateButton.click();
      console.log("Generation started. Waiting for result...");
    } else {
      console.log("WARNING: Could not find generate button.");
      const allButtons = await page.$$eval("button", (els) =>
        els.map((e) => e.textContent?.trim()).filter(Boolean)
      );
      console.log("Available buttons:", allButtons);
    }

    // Step 6: Wait for result and download
    // Look for a video element or download link to appear
    try {
      const videoEl = await page.waitForSelector(
        'video source, a[href*="download"], a[download], [class*="result"] video, [class*="output"] video',
        { timeout: 300000 } // 5 min timeout for generation
      );

      if (videoEl) {
        const videoUrl = await videoEl.getAttribute("src") || await videoEl.getAttribute("href");
        if (videoUrl) {
          console.log(`Video URL: ${videoUrl}`);

          // Download the video
          const timestamp = Date.now();
          const outputPath = path.join(DOWNLOAD_DIR, `speak-${timestamp}.mp4`);

          const response = await page.request.get(videoUrl);
          const buffer = await response.body();
          fs.writeFileSync(outputPath, buffer);

          console.log(`Downloaded to: ${outputPath} (${buffer.length} bytes)`);
        }
      }
    } catch (err) {
      console.error("Timed out or failed waiting for video result.");
      // Take a screenshot for debugging
      const screenshotPath = path.join(DOWNLOAD_DIR, `debug-${Date.now()}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      console.log(`Debug screenshot saved: ${screenshotPath}`);
    }
  } finally {
    await context.close();
  }
}

async function cmdVideo(imagePath: string, prompt?: string) {
  if (!fs.existsSync(imagePath)) {
    console.error(`Image not found: ${imagePath}`);
    process.exit(1);
  }

  console.log(`Image: ${imagePath}`);
  console.log(`Prompt: ${prompt || "(default motion)"}`);

  const { context, page } = await launchBrowser(true);

  try {
    const loggedIn = await waitForLogin(page);
    if (!loggedIn) {
      console.error("Not logged in. Run: npx tsx scripts/higgsfield-browser.ts login");
      process.exit(1);
    }

    await page.goto(CREATE_URL, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(2000);

    // Similar flow to speak but for image-to-video
    // Step 1: Find image-to-video tab
    const i2vButton = await page.$(
      'button:has-text("Image to Video"), ' +
      'a:has-text("Image to Video"), ' +
      'button:has-text("Animate"), ' +
      '[data-tab="image-to-video"]'
    );

    if (i2vButton) {
      await i2vButton.click();
      console.log("Clicked Image-to-Video tab");
      await page.waitForTimeout(1000);
    }

    // Step 2: Upload image
    const imageInput = await page.$('input[type="file"][accept*="image"]');
    if (imageInput) {
      await imageInput.setInputFiles(imagePath);
      console.log("Image uploaded");
      await page.waitForTimeout(1000);
    }

    // Step 3: Set prompt
    if (prompt) {
      const promptInput = await page.$("textarea, input[placeholder*='prompt']");
      if (promptInput) {
        await promptInput.fill(prompt);
        console.log("Prompt set");
      }
    }

    // Step 4: Generate
    const generateButton = await page.$(
      'button:has-text("Generate"), button:has-text("Create"), button[type="submit"]'
    );

    if (generateButton) {
      await generateButton.click();
      console.log("Generation started...");
    }

    // Step 5: Wait and download
    try {
      const videoEl = await page.waitForSelector(
        'video source, a[href*="download"], a[download], [class*="result"] video',
        { timeout: 300000 }
      );

      if (videoEl) {
        const videoUrl = await videoEl.getAttribute("src") || await videoEl.getAttribute("href");
        if (videoUrl) {
          const timestamp = Date.now();
          const outputPath = path.join(DOWNLOAD_DIR, `video-${timestamp}.mp4`);
          const response = await page.request.get(videoUrl);
          const buffer = await response.body();
          fs.writeFileSync(outputPath, buffer);
          console.log(`Downloaded to: ${outputPath} (${buffer.length} bytes)`);
        }
      }
    } catch {
      const screenshotPath = path.join(DOWNLOAD_DIR, `debug-${Date.now()}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      console.log(`Timed out. Debug screenshot: ${screenshotPath}`);
    }
  } finally {
    await context.close();
  }
}

async function cmdImage(prompt: string, outputName?: string) {
  console.log(`Prompt: ${prompt}`);
  console.log(`Output: ${outputName || "(auto-generated)"}`);

  const { context, page } = await launchBrowser(true);

  try {
    const loggedIn = await waitForLogin(page);
    if (!loggedIn) {
      console.error("Not logged in. Run: npx tsx scripts/higgsfield-browser.ts login");
      process.exit(1);
    }

    console.log("Logged in. Navigating to image generation page...");
    await page.goto("https://higgsfield.ai/ai-image", { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(2000);

    // Step 1: Find and click the image generation tab/option if needed
    // Look for tabs like "Generate", "Create", etc.
    const imageGenButton = await page.$(
      'button:has-text("Generate Image"), ' +
      'button:has-text("Create Image"), ' +
      'a:has-text("Generate"), ' +
      '[data-tab="generate"]'
    );

    if (imageGenButton) {
      await imageGenButton.click();
      console.log("Clicked image generation option");
      await page.waitForTimeout(1000);
    }

    // Step 2: Find prompt input and enter text
    const promptInput = await page.$(
      'textarea[placeholder*="prompt"], ' +
      'textarea[placeholder*="Prompt"], ' +
      'textarea[placeholder*="describe"], ' +
      'input[placeholder*="prompt"], ' +
      'textarea:visible'
    );

    if (promptInput) {
      await promptInput.fill(prompt);
      console.log("Prompt entered");
      await page.waitForTimeout(500);
    } else {
      console.log("WARNING: Could not find prompt input field");
    }

    // Step 3: Click generate button
    const generateButton = await page.$(
      'button:has-text("Generate"), ' +
      'button:has-text("Create"), ' +
      'button:has-text("Submit"), ' +
      'button[type="submit"]:visible'
    );

    if (generateButton) {
      await generateButton.click();
      console.log("Image generation started. Waiting for result...");
    } else {
      console.log("WARNING: Could not find generate button");
      const allButtons = await page.$$eval("button:visible", (els) =>
        els.map((e) => e.textContent?.trim()).filter(Boolean)
      );
      console.log("Available buttons:", allButtons);
    }

    // Step 4: Wait for image result
    try {
      const imageEl = await page.waitForSelector(
        'img[class*="result"], img[class*="generated"], img[class*="output"], ' +
        '[class*="result"] img, [class*="output"] img, a[download] img',
        { timeout: 180000 } // 3 min timeout
      );

      if (imageEl) {
        const imageUrl = await imageEl.getAttribute("src");
        if (imageUrl) {
          console.log(`Image URL: ${imageUrl}`);

          // Download the image
          const timestamp = Date.now();
          const filename = outputName || `image-${timestamp}.png`;
          const outputPath = path.join(DOWNLOAD_DIR, filename);

          // Handle data URLs or fetch from URL
          if (imageUrl.startsWith("data:")) {
            const base64Data = imageUrl.split(",")[1];
            const buffer = Buffer.from(base64Data, "base64");
            fs.writeFileSync(outputPath, buffer);
            console.log(`Downloaded to: ${outputPath} (${buffer.length} bytes)`);
          } else {
            const fullUrl = imageUrl.startsWith("http") ? imageUrl : `https://higgsfield.ai${imageUrl}`;
            const response = await page.request.get(fullUrl);
            const buffer = await response.body();
            fs.writeFileSync(outputPath, buffer);
            console.log(`Downloaded to: ${outputPath} (${buffer.length} bytes)`);
          }

          return outputPath;
        }
      }
    } catch (err) {
      console.error("Timed out or failed waiting for image result.");
      const screenshotPath = path.join(DOWNLOAD_DIR, `debug-image-${Date.now()}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      console.log(`Debug screenshot saved: ${screenshotPath}`);
    }
  } finally {
    await context.close();
  }
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

async function main() {
  const [, , command, ...args] = process.argv;

  switch (command) {
    case "login":
      await cmdLogin();
      break;

    case "speak":
      if (args.length < 2) {
        console.error("Usage: speak <image-path> <audio-path> [prompt]");
        process.exit(1);
      }
      await cmdSpeak(args[0], args[1], args.slice(2).join(" ") || undefined);
      break;

    case "video":
      if (args.length < 1) {
        console.error("Usage: video <image-path> [prompt]");
        process.exit(1);
      }
      await cmdVideo(args[0], args.slice(1).join(" ") || undefined);
      break;

    case "image":
      if (args.length < 1) {
        console.error("Usage: image <prompt> [output-name]");
        process.exit(1);
      }
      // Last arg is output name if it ends with .png, .jpg, etc.
      const lastArg = args[args.length - 1];
      const isOutputName = lastArg && /\.(png|jpg|jpeg|webp)$/i.test(lastArg);
      const imagePrompt = isOutputName ? args.slice(0, -1).join(" ") : args.join(" ");
      const outputName = isOutputName ? lastArg : undefined;
      await cmdImage(imagePrompt, outputName);
      break;

    case "status":
      await cmdStatus();
      break;

    default:
      console.log(`
Higgsfield Browser Automation

Commands:
  login                              Open browser to log in (saves session)
  speak <image> <audio> [prompt]     Lip-sync generation
  video <image> [prompt]             Image-to-video generation
  image <prompt> [output-name]       Static image generation
  status                             Check credit balance

Examples:
  npx tsx scripts/higgsfield-browser.ts login
  npx tsx scripts/higgsfield-browser.ts speak reference.png speech.wav "Natural speaking"
  npx tsx scripts/higgsfield-browser.ts video scene.png "Slow cinematic dolly forward"
  npx tsx scripts/higgsfield-browser.ts image "woman in bathing suit on pink LED mat" exodus-mat-01.png
`);
  }
}

main().catch((err) => {
  console.error("Fatal:", err.message);
  process.exit(1);
});
