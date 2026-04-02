import test from "node:test";
import assert from "node:assert/strict";

import { isServerManagedVideoProvider, resolveVideoApiKey } from "./video-provider";

test("marks Veo as a server-managed video provider", () => {
  assert.equal(isServerManagedVideoProvider("veo"), true);
  assert.equal(isServerManagedVideoProvider("runway"), false);
});

test("resolves Veo API keys from GOOGLE_API_KEY", () => {
  const previousGoogle = process.env.GOOGLE_API_KEY;
  const previousVeo = process.env.VEO_API_KEY;
  process.env.GOOGLE_API_KEY = "google-env-key";
  delete process.env.VEO_API_KEY;

  assert.equal(resolveVideoApiKey("veo"), "google-env-key");
  assert.equal(resolveVideoApiKey("runway", "runway-key"), "runway-key");

  if (previousGoogle === undefined) {
    delete process.env.GOOGLE_API_KEY;
  } else {
    process.env.GOOGLE_API_KEY = previousGoogle;
  }

  if (previousVeo === undefined) {
    delete process.env.VEO_API_KEY;
  } else {
    process.env.VEO_API_KEY = previousVeo;
  }
});
