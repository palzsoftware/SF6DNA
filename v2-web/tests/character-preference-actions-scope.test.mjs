import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const src = readFileSync(new URL("../src/components/character-preference-actions.tsx", import.meta.url), "utf8");

test("character page favorite and status controls use the owner-scoped store, not the legacy shared key", () => {
  assert.ok(src.includes("@/lib/personalization-storage"));
  assert.ok(src.includes("usePersonalizationOwner"));
  assert.ok(!src.includes("local-user-tools"));
  assert.ok(!src.includes("sf6dna_v2_favorite_characters"));
});

test("nothing is written until the owner is known and still current", () => {
  assert.match(src, /disabled=\{!owner\}/);
  assert.match(src, /if \(!owner \|\| !isCurrent\(\)\) return;/);
});

test("a legacy shared-key favorite is never read or migrated by the owner-scoped store", () => {
  const storage = readFileSync(new URL("../src/lib/personalization-storage.ts", import.meta.url), "utf8");
  assert.ok(!storage.includes("sf6dna_v2_favorite_characters"));
  assert.ok(storage.includes("Legacy unscoped keys are never read"));
});
