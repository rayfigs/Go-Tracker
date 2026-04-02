import test from "node:test";
import assert from "node:assert/strict";

import { buildBrandDirective, buildBrandImagePrefix, normalizeBrandContext } from "./brand-kit";

test("normalizes common brand kit fields", () => {
  const brand = normalizeBrandContext(
    {
      client_name: "Acme Health",
      colors: { primary: "#111111", accent: "#ff5500" },
      typography: { social: { heading: "Montserrat", body: "Inter" } },
      tone: ["credible", "direct"],
      imagery_guidelines: ["clean product photography", "warm skin tones"],
      compliance_rules: ["Avoid medical guarantees"],
    },
    "client-123",
    "brand_kits",
  );

  assert.equal(brand.clientId, "client-123");
  assert.equal(brand.clientName, "Acme Health");
  assert.equal(brand.colors?.primary, "#111111");
  assert.equal(brand.typography?.headingFont, "Montserrat");
  assert.deepEqual(brand.tone, ["credible", "direct"]);
  assert.deepEqual(brand.complianceRules, ["Avoid medical guarantees"]);
});

test("builds concise script and image brand directives", () => {
  const brand = normalizeBrandContext(
    {
      name: "Northstar",
      primary_color: "#101820",
      accent_color: "#f95d2d",
      heading_font: "Oswald",
      body_font: "Source Sans Pro",
      brand_tone: "assertive, grounded",
      visual_guidelines: "clean contrast, documentary realism",
      compliance: "Do not promise guaranteed outcomes",
    },
    "client-456",
  );

  assert.match(buildBrandDirective(brand), /BRAND CONTEXT/);
  assert.match(buildBrandDirective(brand), /Do not promise guaranteed outcomes/);
  assert.match(buildBrandImagePrefix(brand), /Brand palette/);
  assert.match(buildBrandImagePrefix(brand), /documentary realism/);
});
