import test from "node:test";
import assert from "node:assert/strict";

import {
  buildGeminiPrompt,
  extractImageDataUrlFromGeminiResponse,
  getGeminiAspectRatio,
} from "./gemini";

test("maps storyboard aspect ratios to Gemini ratios", () => {
  assert.equal(getGeminiAspectRatio("landscape"), "16:9");
  assert.equal(getGeminiAspectRatio("portrait"), "9:16");
  assert.equal(getGeminiAspectRatio("square"), "1:1");
});

test("builds a Gemini prompt with ratio and style instructions", () => {
  const prompt = buildGeminiPrompt("A founder in a bright office", {
    aspectRatio: "16:9",
    style: "cinematic realism",
  });

  assert.match(prompt, /Aspect ratio: 16:9\./);
  assert.match(prompt, /Visual style: cinematic realism\./);
  assert.match(prompt, /A founder in a bright office/);
});

test("extracts inline image data from Gemini responses", () => {
  const dataUrl = extractImageDataUrlFromGeminiResponse({
    candidates: [
      {
        content: {
          parts: [
            { text: "Generated image" },
            { inlineData: { mimeType: "image/png", data: "abc123" } },
          ],
        },
      },
    ],
  });

  assert.equal(dataUrl, "data:image/png;base64,abc123");
});

test("throws a useful error when Gemini returns no image", () => {
  assert.throws(
    () =>
      extractImageDataUrlFromGeminiResponse({
        candidates: [
          {
            content: {
              parts: [{ text: "Safety filters prevented output" }],
            },
          },
        ],
      }),
    /Safety filters prevented output/
  );
});
