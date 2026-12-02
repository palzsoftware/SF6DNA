// Phase 6: VERIFIED forgery. A ruleset.verification record supplied inside the user's own input is never enough;
// the host must register the approval (registerTrustedApprovals). Default registry is EMPTY.
import test from "node:test";
import assert from "node:assert/strict";
import { calculateCombo, verifyRuleset, rulesetHash, observationSetHash, registerTrustedApprovals, trustedApprovalCount } from "../src/lib/analysis/combo-calc.mjs";

const move = { key: "n", name: "n", command: "5LP", startup: 5, damage: 101, type: "NORMAL", cost: { od: false, sa: 0 } };
const index = { patch: "fixture-A", characters: { dummy: { moves: [move, { ...move, key: "n2" }, { ...move, key: "n3" }] } } };
const rs = { hitScalingPercent: [100], rounding: "floor" };
const obs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ id: `o${n}`, character: "dummy", steps: [{ moveKey: ["n", "n2", "n3"][n % 3] }], observedDamage: 101 }));
const obsHash = observationSetHash(obs);
const rec = { approvalId: "APR-9", patch: "fixture-A", rulesetHash: rulesetHash(rs), observationSetHash: obsHash };
const calc = (record, r = rs) => calculateCombo(index, { character: "dummy", steps: [{ damage: 101 }] }, { ...r, status: "VERIFIED", verification: record });
const approval = { id: "APR-9", patch: "fixture-A", rulesetHash: rec.rulesetHash, observationSetHash: obsHash };
const reset = () => registerTrustedApprovals([]);

test("registry default is empty and a self-consistent user record stays USER_RULESET", () => {
  assert.equal(trustedApprovalCount(), 0);
  const r = calc(rec);
  assert.equal(r.status, "USER_RULESET");
  assert.equal(r.verification.accepted, false);
  assert.ok(r.verification.missing.some((m) => m.includes("信頼済み承認")));
  assert.ok(r.warnings.some((w) => w.includes("VERIFIED の指定は受け付けていません")));
});
test("empty registry after reset also rejects", () => {
  registerTrustedApprovals([approval]); reset();
  assert.equal(trustedApprovalCount(), 0);
  assert.equal(calc(rec).status, "USER_RULESET");
});
test("positive: a host-registered approval matching id, patch, rulesetHash and observationSetHash is accepted", () => {
  try {
    assert.equal(registerTrustedApprovals([approval]), 1);
    const r = calc(rec);
    assert.equal(r.status, "VERIFIED");
    assert.equal(r.verification.accepted, true);
    const v = verifyRuleset(index, { ...rs, verification: rec }, obs);
    assert.equal(v.recommendation, "CANDIDATE");
    assert.equal(v.status, "VERIFIED");
  } finally { reset(); }
});
test("negative: wrong id / patch / rulesetHash / observationSetHash against the registry are rejected", () => {
  try {
    registerTrustedApprovals([approval]);
    for (const bad of [{ approvalId: "APR-OTHER" }, { patch: "fixture-B" }, { rulesetHash: "00000000" }, { observationSetHash: "ffffffff" }]) {
      assert.notEqual(calc({ ...rec, ...bad }).status, "VERIFIED", JSON.stringify(bad));
    }
    // registered approval for a different ruleset does not cover a changed ruleset
    assert.notEqual(calc(rec, { hitScalingPercent: [90], rounding: "floor" }).status, "VERIFIED");
  } finally { reset(); }
});
test("negative: registry entry with another patch than the data patch never verifies", () => {
  try {
    registerTrustedApprovals([{ ...approval, patch: "fixture-B" }]);
    assert.notEqual(calc({ ...rec, patch: "fixture-B" }).status, "VERIFIED");
  } finally { reset(); }
});
test("negative: a user object cannot inject trust (extra fields, trustedApprovals on input/ruleset are ignored)", () => {
  const forged = { ...rs, status: "VERIFIED", verification: rec, trustedApprovals: [approval] };
  const r = calculateCombo(index, { character: "dummy", steps: [{ damage: 101 }], trustedApprovals: [approval] }, forged);
  assert.equal(r.status, "USER_RULESET");
  assert.notEqual(verifyRuleset(index, { ...rs, verification: rec, trustedApprovals: [approval] }, obs).status, "VERIFIED");
});
test("verifyRuleset: registered approval but mismatching observations is not VERIFIED", () => {
  try {
    registerTrustedApprovals([approval]);
    const bad = obs.map((o, i) => (i === 0 ? { ...o, observedDamage: 100 } : o));
    assert.notEqual(verifyRuleset(index, { ...rs, verification: rec }, bad).status, "VERIFIED");
    assert.notEqual(verifyRuleset(index, { ...rs, verification: rec }, obs.slice(0, 5)).status, "VERIFIED");
  } finally { reset(); }
});
test("registerTrustedApprovals validates entries and only accepts arrays", () => {
  assert.throws(() => registerTrustedApprovals(null));
  assert.throws(() => registerTrustedApprovals([{ id: "", patch: "p", rulesetHash: "a", observationSetHash: "b" }]));
  assert.throws(() => registerTrustedApprovals([{ id: "x", patch: "UNCONFIRMED", rulesetHash: "a", observationSetHash: "b" }]));
  assert.equal(trustedApprovalCount(), 0);
});
