import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyzePressure, practiceFromGap } from "../src/lib/analysis/pressure-checker.mjs";
import { buildFrameIndex } from "../src/lib/analysis/build-frame-index.mjs";
const idx = buildFrameIndex(JSON.parse(fs.readFileSync(new URL("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json", import.meta.url), "utf8")), JSON.parse(fs.readFileSync(new URL("../src/data/character-videos/character-ids.json", import.meta.url), "utf8")));
const ryu = (idx.characters ?? idx).ryu;
const mv = (n) => ryu.moves.find((m) => m.name.startsWith(n)).key;
const base = (extra = {}) => ({ attacker: "ryu", defender: "ken", steps: [{ moveKey: mv("立ち弱P") }, { moveKey: mv("立ち弱K"), ...extra }] });

test("gap G = next startup - attacker advantage", () => {
  const r = analyzePressure(idx, base());
  assert.equal(r.gaps[0].G.worst, 6);
  assert.equal(r.gaps[0].status, "FRAME_GAP_CLEAN");
});
test("cancel joint is never a gap", () => {
  const r = analyzePressure(idx, base({ joint: "cancel" }));
  assert.equal(r.gaps[0].status, "CANCEL");
  assert.equal(r.verdict, "ALL_TIGHT");
});
test("needs 2+ steps; unknown move throws", () => {
  assert.throws(() => analyzePressure(idx, { attacker: "ryu", defender: "ken", steps: [{ moveKey: mv("立ち弱P") }] }));
  assert.throws(() => analyzePressure(idx, { attacker: "ryu", defender: "ken", steps: [{ moveKey: "x" }, { moveKey: "y" }] }));
});
test("practice menu lists unverified items", () => {
  const r = analyzePressure(idx, base());
  assert.ok(practiceFromGap(r, 0).unverified.length > 0);
});
