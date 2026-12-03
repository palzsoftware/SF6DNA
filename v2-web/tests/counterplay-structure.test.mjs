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
test("verified_punish needs in-game verification and full conditions", () => {
  assert.ok(validateEntry({ ...base(), kind: "verified_punish" }).length > 0);
  const ok = { ...base(), kind: "verified_punish", verification: "in_game_verified", sources: ["s"], patch: "2026-08-03", distance: "近距離", position: "画面中央", gauge: "不要" };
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
