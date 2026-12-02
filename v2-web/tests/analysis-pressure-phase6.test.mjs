import { buildFrameIndex } from "../src/lib/analysis/build-frame-index.mjs";
// Phase 6: PR-B (range-straddling advantage), cancel evidence, invulnerability-window coverage, multi-segment HOLD. Fixtures are synthetic.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyzePressure, GAP_LABEL } from "../src/lib/analysis/pressure-checker.mjs";

const mv = (key, f = {}) => ({ key, name: key, command: "5LP", type: "NORMAL", attribute: "中", startup: 4, cost: {}, windows: [], notes: [], ...f });
const run = ({ block, joint = "link", first = {}, next = {}, defender = [mv("jab")] }) => analyzePressure(
  { characters: { atk: { moves: [mv("first", { block, ...first }), mv("next", next)] }, def: { moves: defender } } },
  { attacker: "atk", defender: "def", steps: [{ moveKey: "first" }, { moveKey: "next", joint }] });

test("PR-B: advantage range straddling tight and open is FRAME_GAP_RANGE_DEPENDENT, not NO_GAP; verdict PARTIAL; no interrupt options asserted", () => {
  const r = run({ block: { min: -2, max: 4 } });
  const g = r.gaps[0];
  assert.deepEqual(g.G, { worst: 0, best: 6 });
  assert.equal(g.status, "FRAME_GAP_RANGE_DEPENDENT");
  assert.deepEqual(g.options, []);
  assert.ok(g.notes.some((n) => n.includes("幅があり")));
  assert.equal(r.verdict, "PARTIAL");
  assert.ok(r.warnings.some((w) => w.includes("条件つき")));
  assert.ok(GAP_LABEL.FRAME_GAP_RANGE_DEPENDENT.includes("条件つき"));
});
test("PR-B: worst G < 0 with best G > 0 is also conditional; both <= 0 stays NO_GAP; both > 0 stays decided", () => {
  assert.equal(run({ block: { min: 0, max: 8 } }).gaps[0].status, "FRAME_GAP_RANGE_DEPENDENT"); // G -4..4
  assert.equal(run({ block: { min: 4, max: 6 } }).gaps[0].status, "NO_GAP"); // G -2..0
  assert.equal(run({ block: { min: 0, max: 0 } }).gaps[0].status, "FRAME_GAP_TRADE_ONLY"); // G 4, jab startup 4 -> trade only
  assert.equal(run({ block: { min: 0, max: 0 }, next: { startup: 9 } }).gaps[0].status, "FRAME_GAP_CLEAN"); // G 9 > jab 4
});
test("PR-B: a decided single value is unchanged", () => {
  const r = run({ block: { min: 0, max: 0 }, next: { startup: 8 }, defender: [mv("jab", { startup: 4 })] });
  assert.equal(r.gaps[0].status, "FRAME_GAP_CLEAN");
  assert.equal(r.verdict, "HAS_GAP");
  const tight = run({ block: { min: 6, max: 6 } });
  assert.equal(tight.gaps[0].status, "NO_GAP");
  assert.equal(tight.verdict, "ALL_TIGHT");
});
test("PR-B: a range-dependent link keeps the whole verdict PARTIAL even next to a clean gap", () => {
  const a = analyzePressure({ characters: { atk: { moves: [mv("m1", { block: { min: -2, max: 4 } }), mv("m2", { block: { min: 0, max: 0 } }), mv("m3", { startup: 9 })] }, def: { moves: [mv("jab")] } } },
    { attacker: "atk", defender: "def", steps: [{ moveKey: "m1" }, { moveKey: "m2" }, { moveKey: "m3" }] });
  assert.deepEqual(a.gaps.map((g) => g.status), ["FRAME_GAP_RANGE_DEPENDENT", "FRAME_GAP_CLEAN"]);
  assert.equal(a.verdict, "PARTIAL");
});

test("cancel joint without cancel evidence is inconclusive (CANCEL_UNVERIFIED, no G, verdict PARTIAL), whatever the block range is", () => {
  for (const block of [{ min: 0, max: 0 }, { min: -2, max: 4 }, { min: 9, max: 9 }, null]) {
    const r = run({ block, joint: "cancel" });
    assert.equal(r.gaps[0].status, "CANCEL_UNVERIFIED");
    assert.equal(r.gaps[0].G, null);
    assert.equal(r.verdict, "PARTIAL");
  }
});
test("cancel evidence: an unrelated note is not evidence; a cancel field or a キャンセル note is", () => {
  assert.equal(run({ block: { min: 0, max: 0 }, joint: "cancel", first: { notes: ["ガード、空振り時硬直2F増加"] } }).gaps[0].status, "CANCEL_UNVERIFIED");
  assert.equal(run({ block: { min: 0, max: 0 }, joint: "cancel", first: { cancel: "必殺技" } }).gaps[0].status, "CANCEL");
  assert.equal(run({ block: { min: 0, max: 0 }, joint: "cancel", first: { notes: ["必殺技キャンセル可"] } }).gaps[0].status, "CANCEL");
});
test("cancel evidence never reads the (range-straddling) block advantage: G stays null, no options", () => {
  const r = run({ block: { min: -2, max: 4 }, joint: "cancel", first: { cancel: "必殺技" } });
  assert.equal(r.gaps[0].G, null);
  assert.deepEqual(r.gaps[0].options, []);
  assert.equal(r.verdict, "ALL_TIGHT"); // existing contract: documented cancel (official evidence) is tight; absent evidence is PARTIAL
});

test("invulnerability window must cover BOTH ends of the G range (range-straddling windows are not INVULN)", () => {
  // attacker block 0..2, next startup 8 -> G worst 6, best 8. Defender reversal startup 9 cannot beat G by startup.
  const rev = (from, to) => mv("rev", { startup: 9, windows: [{ kind: "full-invuln", from, to }] });
  const only = (w) => run({ block: { min: 0, max: 2 }, next: { startup: 8 }, defender: [w] }).gaps[0];
  assert.deepEqual(only(rev(1, 7)).options, []); // covers 6, not 8
  assert.deepEqual(only(rev(7, 12)).options, []); // covers 8, not 6
  const covered = only(rev(5, 8));
  assert.equal(covered.options.length, 1);
  assert.deepEqual(covered.options[0].kinds, ["INVULN"]);
});

test("PR-04 HOLD: multi-segment active strings add a no-verdict note; official data has no multi-hit last-guard field", () => {
  const r = run({ block: { min: 0, max: 0 }, first: { active: "11-13, 23-25" }, next: { startup: 8 } });
  assert.ok(r.gaps[0].notes.some((n) => n.includes("複数区間") && n.includes("保留")));
  assert.ok(r.warnings.some((w) => w.includes("多段の最終ガード")));
  const idx = buildFrameIndex(JSON.parse(fs.readFileSync(new URL("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json", import.meta.url), "utf8")), JSON.parse(fs.readFileSync(new URL("../src/data/character-videos/character-ids.json", import.meta.url), "utf8")));
  const moves = Object.values(idx.characters).flatMap((c) => c.moves);
  for (const k of ["lastGuard", "hits", "multiHit", "stance", "tipActive"]) assert.ok(moves.every((m) => !(k in m)), k);
});

