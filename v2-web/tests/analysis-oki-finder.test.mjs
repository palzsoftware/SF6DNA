import { buildFrameIndex } from "../src/lib/analysis/build-frame-index.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { findOki, verifyWakeup, parseActive, practiceFromOki } from "../src/lib/analysis/oki-finder.mjs";
const idx = buildFrameIndex(JSON.parse(fs.readFileSync(new URL("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json", import.meta.url), "utf8")), JSON.parse(fs.readFileSync(new URL("../src/data/character-videos/character-ids.json", import.meta.url), "utf8")));

test("parseActive", () => {
  assert.deepEqual(parseActive("6-9"), { a1: 6, a2: 9 });
  assert.deepEqual(parseActive("4"), { a1: 4, a2: 4 });
  assert.equal(parseActive("-"), null);
});
test("meaty window: ryu 5MP active 6-9 vs W=10 -> delay 1..4, depth 0..3", () => {
  const r = findOki(idx, { attacker: "ryu", wakeFrame: 10 });
  const mp = r.results.find((x) => x.name.startsWith("立ち中P"));
  assert.deepEqual(mp.delayRange, { min: 1, max: 4 });
  assert.deepEqual(mp.depthRange, { min: 0, max: 3 });
  assert.equal(mp.blockAdvantageApprox.max, -1 + 3);
  assert.equal(r.status, "USER_INPUT");
});
test("W too small for slow moves excludes them", () => {
  const r = findOki(idx, { attacker: "ryu", wakeFrame: 3 });
  assert.ok(r.results.every((x) => x.active.a1 <= 3));
});
test("invalid wakeFrame / character throws", () => {
  assert.throws(() => findOki(idx, { attacker: "ryu", wakeFrame: 0 }));
  assert.throws(() => findOki(idx, { attacker: "nobody", wakeFrame: 5 }));
});
test("verifyWakeup never VERIFIED", () => {
  assert.equal(verifyWakeup([]).status, "USER_INPUT");
  assert.equal(verifyWakeup([20, 20, 20]).status, "USER_INPUT");
  // CHANGED (phase5): bare numbers are one anonymous session; identical repeats from one session never reach CANDIDATE.
  assert.equal(verifyWakeup([20, 20, 20, 20, 20]).status, "USER_INPUT");
  const two = [1, 2, 3, 4, 5].map((n) => ({ id: `m${n}`, frame: 20, session: n <= 3 ? "s1" : "s2", patch: "P", condition: "c" }));
  assert.equal(verifyWakeup(two).status, "CANDIDATE");
  assert.equal(verifyWakeup([20, 21, 20, 20, 20]).status, "USER_INPUT");
});
test("practice menu has unverified list", () => {
  const r = findOki(idx, { attacker: "ryu", wakeFrame: 10 });
  assert.ok(practiceFromOki(r, r.results[0]).unverified.length >= 3);
});
