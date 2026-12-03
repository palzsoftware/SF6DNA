import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateEntry, groupByKind, entriesFor } from "../src/lib/analysis/counterplay-schema.mjs";

// Synthetic fixtures only (not real strategy data).
const base = () => ({ id: "syn:1", myCharacter: "ryu", opponentCharacter: "ken", opponentMoveId: "ken:web:999", opponentVariantId: null, situation: "after-super-guard",
  kind: "frame_candidate", verification: "unverified_reference", defense: "synthetic", starter: { moveId: "ryu:web:104", label: "synthetic" }, comboId: null, comboRoute: null,
  conditions: [], distance: null, position: null, gauge: null, risk: null, patch: null, damage: null, sources: [] });

test("a complete synthetic entry validates; unknown values stay null", () => { assert.deepEqual(validateEntry(base()), []); });
test("damage must be null or fully sourced; no guessed numbers", () => {
  assert.ok(validateEntry({ ...base(), damage: 3000 }).length > 0);
  assert.deepEqual(validateEntry({ ...base(), damage: { value: 3000, sourceUrl: "https://example.test", patch: "2026-08-03" } }), []);
});
test("verified_punish needs in-game verification and full conditions; free-text distance is rejected", () => {
  assert.ok(validateEntry({ ...base(), distance: "近距離" }).length > 0);
  assert.ok(validateEntry({ ...base(), kind: "verified_punish" }).length > 0);
  const ok = { ...base(), kind: "verified_punish", verification: "in_game_verified", sources: ["s"], patch: "2026-08-03", distance: "near", position: "center", gauge: { sa: 0, drive: 0 } };
  assert.deepEqual(validateEntry(ok), []);
});
test("invalid entries never reach grouped output; kinds stay separated", () => {
  const g = groupByKind([base(), { ...base(), id: "syn:2", kind: "practical_option" }, { ...base(), id: "bad", situation: "nope" }]);
  assert.equal(g.frame_candidate.length, 1); assert.equal(g.practical_option.length, 1); assert.equal(g.verified_punish.length, 0);
});
test("entriesFor filters by matchup", () => { assert.equal(entriesFor([base()], "ryu", "ken").length, 1); assert.equal(entriesFor([base()], "ken", "ryu").length, 0); });
test("shipped data file is empty until reviewed data exists, and every entry validates", () => {
  const data = JSON.parse(readFileSync(new URL("../src/data/counterplay-entries.json", import.meta.url), "utf8"));
  for (const e of data) assert.deepEqual(validateEntry(e), [], e.id);
  assert.equal(data.length, 0);
});
test("panel renders nothing when empty and never invents values", () => {
  const src = readFileSync(new URL("../src/components/counterplay-panel.tsx", import.meta.url), "utf8");
  assert.match(src, /return null/); assert.match(src, /未確認/);
  assert.doesNotMatch(src, /おすすめ|最適|確定します|最大火力/);
});

import { matchConditions, applyConditions, routeSteps } from "../src/lib/analysis/counterplay-schema.mjs";
test("condition matching: mismatch excluded, unknown kept but flagged, never silently matched", () => {
  const e = { distance: "near", position: null, gauge: { sa: 1, drive: null } };
  assert.equal(matchConditions(e, { distance: "far" }), "mismatch");
  assert.equal(matchConditions(e, { distance: "near" }), "match");
  assert.equal(matchConditions(e, { position: "corner" }), "unknown");
  assert.equal(matchConditions(e, { sa: 0 }), "mismatch");
  assert.equal(matchConditions(e, { sa: 1 }), "match");
  assert.equal(matchConditions(e, { drive: 3 }), "unknown");
  assert.equal(matchConditions({ distance: null, position: null, gauge: null }, { distance: "near", sa: 2 }), "unknown");
  assert.equal(applyConditions([e, { ...e, distance: "far" }], { distance: "near" }).length, 1);
});
test("route steps split only what is given", () => {
  assert.deepEqual(routeSteps("5HP > 236P → SA1"), ["5HP", "236P", "SA1"]);
  assert.deepEqual(routeSteps(null), []);
});
test("shipped entries reference existing combo cards and official moves", () => {
  const data = JSON.parse(readFileSync(new URL("../src/data/counterplay-entries.json", import.meta.url), "utf8"));
  const cards = JSON.parse(readFileSync(new URL("../src/lib/strategy-research-cards-20261118.json", import.meta.url), "utf8"));
  const ids = new Set((Array.isArray(cards) ? cards : cards.cards).map((c) => c.id));
  const official = JSON.parse(readFileSync(new URL("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json", import.meta.url), "utf8"));
  for (const e of data) { assert.ok(official[e.opponentMoveId], `${e.id}: opponentMoveId`); if (e.comboId) assert.ok(ids.has(e.comboId), `${e.id}: comboId`); }
});

test("drive gauge condition: entry = required amount, want = what the player has, unknown stays unknown", () => {
  assert.equal(matchConditions({ gauge: { sa: null, drive: 2 } }, { drive: 1 }), "mismatch");
  assert.equal(matchConditions({ gauge: { sa: null, drive: 2 } }, { drive: 2 }), "match");
  assert.equal(matchConditions({ gauge: { sa: null, drive: null } }, { drive: 2 }), "unknown");
});
