import { buildFrameIndex } from "../src/lib/analysis/build-frame-index.mjs";
// Phase 6: OD gauge evidence. Replaces the vacuous-capable phase-4 check; every case asserts its row count > 0 first.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { findPunishes } from "../src/lib/analysis/punish-finder.mjs";
import { resolveOdCostEvidence } from "../src/lib/analysis/input-validate.mjs";

const idx = buildFrameIndex(JSON.parse(fs.readFileSync(new URL("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json", import.meta.url), "utf8")), JSON.parse(fs.readFileSync(new URL("../src/data/character-videos/character-ids.json", import.meta.url), "utf8")));
const moves = Object.fromEntries(idx.characters.ryu.moves.map((m) => [m.key, m]));
const base = { attacker: "ryu", defender: "ken", blockFrame: -20, distance: "contact", includeOd: true, gauge: { driveBars: 6 } };
const rowsOf = (extra) => findPunishes(idx, { ...base, controlType: "classic", ...extra }).results;
const odRows = (rows) => rows.filter((x) => moves[x.key].cost.od);
const target = odRows(rowsOf({}))[0];
const ev = (extra = {}) => ({ bars: 2, patch: "P-TEST", controlType: "classic", source: "fixture", ...extra });
const withEvidence = (entry, extra = {}) => rowsOf({ targetPatch: "P-TEST", odCostsByMove: { [target.key]: entry }, ...extra });
const needsOf = (rows) => rows.find((x) => x.key === target.key).needs;

test("fixture: real data has OD rows and non-OD rows", () => {
  const rows = rowsOf({});
  assert.ok(odRows(rows).length > 0);
  assert.ok(rows.length > odRows(rows).length);
});
test("no evidence: every OD row has driveBars null (and non-OD rows are never given a bar cost)", () => {
  const rows = rowsOf({});
  const od = odRows(rows);
  assert.ok(od.length > 0);
  for (const row of od) { assert.equal(row.needs.driveBars, null); assert.equal(row.needs.driveBarsSource, null); }
  const plain = rows.filter((x) => !moves[x.key].cost.od);
  assert.ok(plain.length > 0);
  for (const row of plain) assert.notEqual(row.needs.driveBars, 2);
});
test("positive: matching evidence {bars,patch,controlType,source} + matching targetPatch/controlType -> needs.driveBars === bars", () => {
  const rows = withEvidence(ev());
  assert.ok(odRows(rows).length > 0);
  assert.equal(needsOf(rows).driveBars, 2);
  assert.equal(needsOf(rows).driveBarsSource, "fixture");
  // other OD rows without evidence stay unknown
  const others = odRows(rows).filter((x) => x.key !== target.key);
  assert.ok(others.length > 0);
  for (const row of others) assert.equal(row.needs.driveBars, null);
});
test("negative: wrong controlType, wrong patch, missing patch/target, malformed bars, empty source -> null", () => {
  const cases = [
    ["evidence controlType differs", withEvidence(ev({ controlType: "modern" }))],
    ["query controlType differs", withEvidence(ev(), { controlType: "modern" })],
    ["evidence patch differs", withEvidence(ev({ patch: "P-OTHER" }))],
    ["query targetPatch differs", withEvidence(ev(), { targetPatch: "P-OTHER" })],
    ["no targetPatch", withEvidence(ev(), { targetPatch: undefined })],
    ["unknown patch", withEvidence(ev({ patch: "UNCONFIRMED" }), { targetPatch: "UNCONFIRMED" })],
    ["bars 0", withEvidence(ev({ bars: 0 }))],
    ["bars negative", withEvidence(ev({ bars: -1 }))],
    ["bars > 6", withEvidence(ev({ bars: 7 }))],
    ["bars NaN", withEvidence(ev({ bars: NaN }))],
    ["bars string", withEvidence(ev({ bars: "2" }))],
    ["bars null", withEvidence(ev({ bars: null }))],
    ["empty source", withEvidence(ev({ source: " " }))],
    ["no source", withEvidence({ bars: 2, patch: "P-TEST", controlType: "classic" })],
  ];
  for (const [label, rows] of cases) {
    assert.ok(odRows(rows).length > 0, label);
    assert.equal(needsOf(rows).driveBars, null, label);
  }
});
test("evidence for a non-OD move is ignored; resolveOdCostEvidence returns bars 0 for non-OD", () => {
  const plain = rowsOf({}).find((x) => !moves[x.key].cost.od);
  const rows = rowsOf({ targetPatch: "P-TEST", odCostsByMove: { [plain.key]: ev() } });
  assert.notEqual(rows.find((x) => x.key === plain.key).needs.driveBars, 2);
  assert.deepEqual(resolveOdCostEvidence(moves[plain.key], { odCostsByMove: { [plain.key]: ev() }, targetPatch: "P-TEST", controlType: "classic" }), { bars: 0, source: null });
});
