import { buildFrameIndex } from "../src/lib/analysis/build-frame-index.mjs";
// Phase 6: OK-A (grounded late active hit = 持続重ね, never 詐欺飛び) and the OK-03 / PR-04 HOLD contract.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { findOki, practiceFromOki, OKI_HOLDS } from "../src/lib/analysis/oki-finder.mjs";

const idx = buildFrameIndex(JSON.parse(fs.readFileSync(new URL("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json", import.meta.url), "utf8")), JSON.parse(fs.readFileSync(new URL("../src/data/character-videos/character-ids.json", import.meta.url), "utf8")));
const mv = (key, f = {}) => ({ key, name: key, command: "5MP", type: "NORMAL", startup: 4, cost: {}, active: "4-6", block: { min: 0, max: 0 }, ...f });
const fx = (...moves) => ({ characters: { atk: { moves } } });

test("OK-A: late active hit of a grounded move is labelled 持続重ね and never 詐欺飛び", () => {
  const r = findOki(fx(mv("ground")), { attacker: "atk", wakeFrame: 5 });
  const row = r.results[0];
  assert.ok(row.depthRange.max > 0);
  assert.match(row.note, /持続重ね/);
  assert.doesNotMatch(row.note, /詐欺飛び/);
  assert.doesNotMatch(JSON.stringify(row), /詐欺飛び/);
  assert.doesNotMatch(JSON.stringify(practiceFromOki(r, row)), /詐欺飛び/);
});
test("OK-A: the fastest (depth 0) form is not a meaty label", () => {
  const row = findOki(fx(mv("ground", { active: "5-5" })), { attacker: "atk", wakeFrame: 5 }).results[0];
  assert.equal(row.depthRange.max, 0);
  assert.doesNotMatch(row.note, /持続重ね/);
});
test("OK-03 HOLD: safe jump is documented as HOLD in every result; air attacks are never offered", () => {
  const air = mv("jump-hit", { type: "AIR", active: "3-10", startup: 3 });
  const r = findOki(fx(mv("ground"), air), { attacker: "atk", wakeFrame: 6, includeSpecial: true });
  assert.deepEqual(r.results.map((x) => x.key), ["ground"]);
  assert.equal(r.holds, OKI_HOLDS);
  assert.ok(r.warnings.includes(OKI_HOLDS.safeJump));
  assert.match(OKI_HOLDS.safeJump, /保留（HOLD）/);
  assert.equal(r.status, "USER_INPUT"); // no verdict
  for (const row of findOki(idx, { attacker: "ryu", wakeFrame: 20, includeSpecial: true }).results) assert.notEqual(row.type, "AIR");
});
test("OK-03 HOLD: official data has no landing-guard or reversal-arrival field to support a safe-jump contract", () => {
  const moves = Object.values(idx.characters).flatMap((c) => c.moves);
  for (const k of ["landingGuard", "landing", "reversalArrival", "knockdownAdvantage", "wakeup"]) assert.ok(moves.every((m) => !(k in m)), k);
  // AIR rows only have a free-text recovery such as "着地後3" (string, not a guard-able frame) -> nothing to compute from
  const air = moves.filter((m) => m.type === "AIR" && typeof m.recovery === "string");
  assert.ok(air.length > 0);
  assert.ok(air.every((m) => m.total === null || typeof m.total === "number"));
});
test("PR-04/OK-03 HOLD: multi-segment active strings are skipped, counted, warned about, and never judged", () => {
  const r = findOki(fx(mv("multi", { active: "11-13, 23-25", startup: 11 }), mv("ground")), { attacker: "atk", wakeFrame: 12 });
  assert.equal(r.skipped.multiSegment, 1);
  assert.ok(r.results.some((x) => x.key === "ground"));
  assert.ok(!r.results.some((x) => x.key === "multi"));
  assert.ok(r.warnings.some((w) => w.includes("複数区間") && w.includes("保留")));
  assert.match(OKI_HOLDS.multiSegment, /保留（HOLD）/);
  const real = findOki(idx, { attacker: "ryu", wakeFrame: 10 });
  assert.ok(real.skipped.multiSegment >= 1, "the real index has multi-segment moves that stay on HOLD");
  assert.ok(real.warnings.some((w) => w.includes("複数区間")));
});
