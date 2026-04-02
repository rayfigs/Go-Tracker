import test from "node:test";
import assert from "node:assert/strict";

import { isServerManagedImageProvider, resolveImageApiKey } from "./image-provider";

test("marks Gemini as a server-managed provider", () => {
  assert.equal(isServerManagedImageProvider("gemini"), true);
  assert.equal(isServerManagedImageProvider("fal"), false);
});

test("resolves Gemini API keys from GOOGLE_API_KEY", () => {
  const previous = process.env.GOOGLE_API_KEY;
  process.env.GOOGLE_API_KEY = "google-env-key";

  assert.equal(resolveImageApiKey("gemini"), "google-env-key");
  assert.equal(resolveImageApiKey("fal", "fal-key"), "fal-key");

  if (previous === undefined) {
    delete process.env.GOOGLE_API_KEY;
  } else {
    process.env.GOOGLE_API_KEY = previous;
  }
});
