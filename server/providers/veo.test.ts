import test from "node:test";
import assert from "node:assert/strict";

import { buildVeoRequestBody, extractVideoUrlFromOperation, getVeoAspectRatio } from "./veo";

test("maps storyboard aspect ratios to Veo ratios", () => {
  assert.equal(getVeoAspectRatio("landscape"), "16:9");
  assert.equal(getVeoAspectRatio("portrait"), "9:16");
  assert.equal(getVeoAspectRatio("square"), "1:1");
});

test("builds a Veo request body for image-to-video generation", () => {
  const body = buildVeoRequestBody("abc123", "image/png", "slow cinematic push in", {
    duration: 6,
    motion: "slow cinematic push in",
    aspectRatio: "portrait",
  });

  assert.equal(body.instances[0].image.bytesBase64Encoded, "abc123");
  assert.equal(body.parameters.aspectRatio, "9:16");
  assert.equal(body.parameters.durationSeconds, 6);
});

test("extracts data URLs from Veo long-running operation responses", () => {
  const url = extractVideoUrlFromOperation({
    done: true,
    response: {
      videos: [
        {
          bytesBase64Encoded: "xyz987",
          mimeType: "video/mp4",
        },
      ],
    },
  });

  assert.equal(url, "data:video/mp4;base64,xyz987");
});
