// Approval ledger (Lab design candidate). Every negative case must fail closed; the positive control proves the checks are not vacuous.
import test from "node:test";
import assert from "node:assert/strict";
import { createApprovalLedger, buildApprovalRecord, rulesetDigest, observationDigest, GENESIS, APPROVER_ROLE } from "../src/lib/analysis/approval-ledger.mjs";
import { checkVerificationRecord, registerTrustedApprovals, trustedApprovalCount } from "../src/lib/analysis/combo-calc.mjs";

const PATCH = "2026-11-15 (Ver.X)";
const rs = { hitScalingPercent: [100, 80, 70], rounding: "floor" };
const obs = [{ id: "o1", character: "ryu", steps: [{ damage: 100 }, { damage: 100 }], observedDamage: 180 }, { id: "o2", character: "ryu", steps: [{ damage: 100 }], observedDamage: 100 }];
const PEOPLE = [{ id: "rev-1", roles: [APPROVER_ROLE], validFrom: "2026-11-01T00:00:00Z", validTo: null }, { id: "rev-2", roles: [APPROVER_ROLE] }, { id: "viewer-1", roles: ["viewer"] }, { id: "old-1", roles: [APPROVER_ROLE], validTo: "2026-11-10T00:00:00Z" }];
const AT = "2026-11-20T09:00:00Z", NOW = "2026-11-21T00:00:00Z";
const rec = (o = {}) => buildApprovalRecord({ approvalId: "AP-1", patch: PATCH, ruleset: rs, observations: obs, reporter: "player-9", approver: "rev-1", approvedAt: AT, evidenceRefs: ["replay-001"], ...o });
const ledgerWith = (o) => { const l = createApprovalLedger({ authorizedApprovers: PEOPLE }); l.append(rec(o)); return l; };
const withVerification = (extra = {}) => ({ ...rs, verification: { approvalId: "AP-1", patch: PATCH, rulesetHash: rec().rulesetHash, observationSetHash: rec().observationSetHash, ...extra } });

test("positive control: an authorised, patch-bound approval is returned and satisfies checkVerificationRecord", () => {
  const l = ledgerWith();
  const { approvals, reason } = l.activeApprovals({ dataPatch: PATCH, asOf: NOW });
  assert.equal(reason, null);
  assert.equal(approvals.length, 1);
  assert.deepEqual(Object.keys(approvals[0]).sort(), ["id", "observationSetHash", "patch", "rulesetHash"]);
  assert.equal(checkVerificationRecord(withVerification(), PATCH, approvals).ok, true);
  assert.equal(l.verifyChain().ok, true);
  assert.ok(l.bindingMatches("AP-1", rs, obs));
});

test("an empty ledger approves nothing, and the same record is rejected by checkVerificationRecord", () => {
  const l = createApprovalLedger({ authorizedApprovers: PEOPLE });
  assert.deepEqual(l.activeApprovals({ dataPatch: PATCH, asOf: NOW }).approvals, []);
  const r = checkVerificationRecord(withVerification(), PATCH, []);
  assert.equal(r.ok, false); assert.ok(r.missing.some((m) => m.includes("信頼済み承認")));
});

test("authority: unknown approver, wrong role and out-of-validity approver are refused", () => {
  for (const approver of ["ghost", "viewer-1", "old-1"]) assert.throws(() => ledgerWith({ approver }), /権限/, approver);
  assert.throws(() => ledgerWith({ approver: "rev-1", approvedAt: "2026-10-01T00:00:00Z" }), /権限/, "before validFrom");
  assert.equal(ledgerWith({ approver: "rev-2" }).size(), 1, "rev-2 (no validity bounds) is accepted");
});

test("self-approval is refused (reporter === approver)", () => assert.throws(() => ledgerWith({ reporter: "rev-1" }), /自己承認/));

test("record validation: unknown patch, missing evidence, bad times, short digests, duplicate id", () => {
  for (const patch of ["UNCONFIRMED", "", "未確認", "unknown"]) assert.throws(() => ledgerWith({ patch }), /Patch/, patch);
  for (const evidenceRefs of [[], undefined, [""], [null], "replay"]) assert.throws(() => ledgerWith({ evidenceRefs }), /evidenceRefs/);
  assert.throws(() => ledgerWith({ approvedAt: "yesterday" }), /approvedAt/);
  assert.throws(() => ledgerWith({ expiresAt: "2026-11-19T00:00:00Z" }), /expiresAt/, "expires before approval");
  assert.throws(() => createApprovalLedger({ authorizedApprovers: PEOPLE }).append({ ...rec(), rulesetDigest: "abc" }), /SHA-256/);
  const l = ledgerWith(); assert.throws(() => l.append(rec()), /重複/);
});

test("patch binding: an approval for another patch, or an unknown data patch, is not returned", () => {
  const l = ledgerWith();
  assert.deepEqual(l.activeApprovals({ dataPatch: "2026-12-01 (Ver.Y)", asOf: NOW }).approvals, []);
  const bad = l.activeApprovals({ dataPatch: "UNCONFIRMED", asOf: NOW }); assert.deepEqual(bad.approvals, []); assert.ok(bad.reason);
});

test("time: not yet approved, expired and exactly-at-expiry approvals are not returned", () => {
  const l = ledgerWith({ expiresAt: "2026-11-25T00:00:00Z" });
  assert.equal(l.activeApprovals({ dataPatch: PATCH, asOf: "2026-11-19T00:00:00Z" }).approvals.length, 0, "before approvedAt");
  assert.equal(l.activeApprovals({ dataPatch: PATCH, asOf: "2026-11-24T23:59:59Z" }).approvals.length, 1);
  assert.equal(l.activeApprovals({ dataPatch: PATCH, asOf: "2026-11-25T00:00:00Z" }).approvals.length, 0, "expiry is exclusive");
  assert.deepEqual(l.activeApprovals({ dataPatch: PATCH, asOf: "soon" }).approvals, []);
});

test("revocation: a revoked approval stops being returned, only an authorised person can revoke, reason required", () => {
  const l = ledgerWith();
  assert.throws(() => l.revoke({ approvalId: "AP-1", by: "viewer-1", at: NOW, reason: "x" }), /権限/);
  assert.throws(() => l.revoke({ approvalId: "AP-1", by: "rev-2", at: NOW, reason: "" }), /理由/);
  assert.throws(() => l.revoke({ approvalId: "NOPE", by: "rev-2", at: NOW, reason: "x" }), /対象/);
  l.revoke({ approvalId: "AP-1", by: "rev-2", at: "2026-11-22T00:00:00Z", reason: "別Patchで再現せず" });
  assert.equal(l.activeApprovals({ dataPatch: PATCH, asOf: "2026-11-21T12:00:00Z" }).approvals.length, 1, "before the revocation time it was still valid");
  assert.equal(l.activeApprovals({ dataPatch: PATCH, asOf: "2026-11-22T00:00:00Z" }).approvals.length, 0);
  assert.equal(checkVerificationRecord(withVerification(), PATCH, l.activeApprovals({ dataPatch: PATCH, asOf: "2026-11-23T00:00:00Z" }).approvals).ok, false);
});

test("tamper evidence: editing, deleting, reordering or re-linking any entry breaks the chain and fails closed", () => {
  // The host's storage (store) is the attack surface: it is outside the ledger, so tampering there must be detected on every read.
  const mk = () => { const store = []; const l = createApprovalLedger({ authorizedApprovers: PEOPLE, store }); l.append(rec()); l.append(rec({ approvalId: "AP-2", evidenceRefs: ["replay-002"] })); l.append(rec({ approvalId: "AP-3", evidenceRefs: ["replay-003"] })); return { l, store }; };
  assert.equal(mk().l.verifyChain().ok, true);
  const edit = mk(); edit.store[1] = { ...edit.store[1], patch: "2099-01-01 (forged)" };
  assert.deepEqual(edit.l.verifyChain(), { ok: false, brokenAt: 2 });
  const del = mk(); del.store.splice(0, 1);
  assert.equal(del.l.verifyChain().ok, false);
  const swap = mk(); const [a, b] = swap.store.slice(0, 2); swap.store[0] = b; swap.store[1] = a;
  assert.equal(swap.l.verifyChain().ok, false);
  const relink = mk(); relink.store[2] = { ...relink.store[2], prevHash: GENESIS };
  assert.equal(relink.l.verifyChain().ok, false);
  for (const { l } of [edit, del, swap, relink]) {
    const r = l.activeApprovals({ dataPatch: PATCH, asOf: NOW }); assert.deepEqual(r.approvals, []); assert.match(r.reason, /連鎖/);
    assert.throws(() => l.append(rec({ approvalId: "AP-9", evidenceRefs: ["x"] })), /連鎖/, "no append on top of a broken chain");
  }
});

test("content binding: changing a hit-scaling value or an observation after approval is detected (SHA-256), even though only 32-bit ids are matched elsewhere", () => {
  const l = ledgerWith();
  assert.equal(l.bindingMatches("AP-1", rs, obs), true);
  assert.equal(l.bindingMatches("AP-1", { ...rs, hitScalingPercent: [100, 80, 71] }, obs), false);
  assert.equal(l.bindingMatches("AP-1", { ...rs, rounding: "ceil" }, obs), false);
  assert.equal(l.bindingMatches("AP-1", rs, [...obs, { id: "o3", character: "ryu", steps: [{ damage: 5 }], observedDamage: 5 }]), false);
  assert.equal(l.bindingMatches("AP-1", rs, obs.map((o) => ({ ...o, observedDamage: o.observedDamage + 1 }))), false);
  assert.equal(l.bindingMatches("AP-404", rs, obs), false);
  assert.equal(observationDigest([...obs, { ...obs[0] }]), observationDigest(obs), "a duplicated observation id does not change the digest");
  assert.notEqual(rulesetDigest(rs), rulesetDigest({ ...rs, hitScalingPercent: [100] }));
});

test("user input cannot create approval: a self-made verification object, or a copied id with other hashes, is rejected", () => {
  const trusted = ledgerWith().activeApprovals({ dataPatch: PATCH, asOf: NOW }).approvals;
  assert.equal(checkVerificationRecord(withVerification({ approvalId: "AP-FORGED" }), PATCH, trusted).ok, false);
  assert.equal(checkVerificationRecord(withVerification({ observationSetHash: "deadbeef" }), PATCH, trusted).ok, false);
  assert.equal(checkVerificationRecord(withVerification({ patch: "2026-12-01 (Ver.Y)" }), PATCH, trusted).ok, false);
  assert.equal(checkVerificationRecord({ ...rs, hitScalingPercent: [100, 80, 69], verification: withVerification().verification }, PATCH, trusted).ok, false, "ruleset changed after approval");
  assert.equal(checkVerificationRecord({ ...rs, status: "VERIFIED" }, PATCH, trusted).ok, false);
});

test("the ledger is configured by the host only: a missing/invalid approver list throws, and the approvers list cannot be extended afterwards", () => {
  assert.throws(() => createApprovalLedger(), /authorizedApprovers/);
  assert.throws(() => createApprovalLedger({ authorizedApprovers: "rev-1" }), /authorizedApprovers/);
  const people = [{ id: "rev-1", roles: [APPROVER_ROLE] }]; const l = createApprovalLedger({ authorizedApprovers: people });
  people.push({ id: "mallory", roles: [APPROVER_ROLE] }); people[0].roles.push("x");
  assert.throws(() => l.append(rec({ approver: "mallory" })), /権限/, "later mutation of the caller's array has no effect");
});

// ---- R5: independent audit (2026-12-02) R4 items 10-12 ----
test("R5-10 roster: malformed validity dates, inverted periods, missing roles and duplicate ids are never authorised (fail closed, reported)", () => {
  const bad = [
    { id: "rev-1", roles: [APPROVER_ROLE], validTo: "INVALID" },
    { id: "rev-2", roles: [APPROVER_ROLE], validFrom: "2026-11-01" },
    { id: "rev-3", roles: [APPROVER_ROLE], validFrom: "2026-11-30T00:00:00Z", validTo: "2026-11-01T00:00:00Z" },
    { id: "rev-4" },
    { id: "rev-5", roles: [APPROVER_ROLE] }, { id: "rev-5", roles: [APPROVER_ROLE] },
    { id: "rev-6", roles: [APPROVER_ROLE], validFrom: "2026-11-01T00:00:00+09:00" },
  ];
  const l = createApprovalLedger({ authorizedApprovers: bad });
  for (const approver of ["rev-1", "rev-2", "rev-3", "rev-4", "rev-5", "rev-6"]) assert.throws(() => l.append(rec({ approver })), /権限/, approver);
  assert.equal(l.size(), 0);
  assert.equal(l.rosterErrors().length, 7, l.rosterErrors().join("\n"));
  // a valid person next to invalid ones still works (the bad rows do not poison the roster)
  const mixed = createApprovalLedger({ authorizedApprovers: [...bad, { id: "ok-1", roles: [APPROVER_ROLE], validFrom: "2026-11-01T00:00:00Z", validTo: "2026-12-01T00:00:00Z" }] });
  assert.equal(mixed.append(rec({ approver: "ok-1" })).seq, 1);
  // revocation by a malformed approver is refused too
  assert.throws(() => mixed.revoke({ approvalId: "AP-1", by: "rev-1", at: NOW, reason: "x" }), /権限/);
});

test("R5-11 content binding covers the whole observation (position, controlType, ...) and the host registration path requires it", () => {
  const ctxObs = [{ id: "c1", character: "ryu", steps: [{ moveKey: "a" }, { moveKey: "b" }], observedDamage: 180, position: "corner", controlType: "classic" }];
  const l = createApprovalLedger({ authorizedApprovers: PEOPLE }); l.append(rec({ observations: ctxObs }));
  assert.equal(l.bindingMatches("AP-1", rs, ctxObs), true);
  for (const change of [{ position: "midscreen" }, { controlType: "modern" }, { counter: "punish" }, { opponent: "ken" }]) assert.equal(l.bindingMatches("AP-1", rs, [{ ...ctxObs[0], ...change }]), false, JSON.stringify(change));
  assert.notEqual(observationDigest(ctxObs), observationDigest([{ ...ctxObs[0], controlType: "modern" }]));
  // verifiedApprovals: content is mandatory and must match; otherwise the approval is excluded
  assert.deepEqual(l.verifiedApprovals({ dataPatch: PATCH, asOf: NOW }).approvals, [], "no content function => nothing");
  const ok = l.verifiedApprovals({ dataPatch: PATCH, asOf: NOW, content: () => ({ ruleset: rs, observations: ctxObs }) });
  assert.equal(ok.approvals.length, 1);
  const moved = l.verifiedApprovals({ dataPatch: PATCH, asOf: NOW, content: () => ({ ruleset: rs, observations: [{ ...ctxObs[0], position: "midscreen" }] }) });
  assert.deepEqual(moved.approvals, []); assert.equal(moved.excluded.length, 1);
  assert.deepEqual(l.verifiedApprovals({ dataPatch: PATCH, asOf: NOW, content: () => { throw new Error("db down"); } }).approvals, [], "content lookup failure fails closed");
  assert.deepEqual(l.verifiedApprovals({ dataPatch: "2026-12-01 (Ver.Y)", asOf: NOW, content: () => ({ ruleset: rs, observations: ctxObs }) }).approvals, [], "patch filter still applies");
  // a record built under another contract version is refused
  assert.throws(() => createApprovalLedger({ authorizedApprovers: PEOPLE }).append({ ...rec(), contentContract: "sf6dna-approval-content-v1" }), /contentContract/);
});

test("R5-12 evidence handed to callers is a deep-frozen copy; mutating it changes nothing inside the ledger; no internal log reference is exported", () => {
  const l = createApprovalLedger({ authorizedApprovers: PEOPLE });
  const appended = l.append(rec());
  assert.equal(Object.isFrozen(appended), true); assert.equal(Object.isFrozen(appended.evidenceRefs), true);
  assert.throws(() => { "use strict"; appended.evidenceRefs.push("forged"); }, TypeError);
  const e1 = l.entries(); const e2 = l.entries();
  assert.notEqual(e1[0], e2[0]); assert.notEqual(e1[0].evidenceRefs, appended.evidenceRefs);
  assert.equal(Object.isFrozen(e1[0].evidenceRefs), true);
  const input = rec({ approvalId: "AP-2", evidenceRefs: ["replay-002"] }); l.append(input); input.evidenceRefs.push("late-edit");
  assert.deepEqual(l.entries()[1].evidenceRefs, ["replay-002"], "the caller's array is copied at append time");
  assert.equal(l.verifyChain().ok, true);
  assert.equal("_unsafeLogForTests" in l, false);
  assert.deepEqual(Object.keys(l).sort(), ["activeApprovals", "append", "bindingMatches", "entries", "revoke", "rosterErrors", "size", "verifiedApprovals", "verifyChain"]);
});

test("handing the ledger result to the host registry: VERIFIED path is reachable only through it, and an emptied registry closes it again", () => {
  const before = trustedApprovalCount();
  try {
    const l = ledgerWith();
    assert.equal(registerTrustedApprovals(l.verifiedApprovals({ dataPatch: PATCH, asOf: NOW, content: () => ({ ruleset: rs, observations: obs }) }).approvals), 1);
    assert.equal(checkVerificationRecord(withVerification(), PATCH).ok, true);
    l.revoke({ approvalId: "AP-1", by: "rev-2", at: "2026-11-22T00:00:00Z", reason: "取り消し" });
    registerTrustedApprovals(l.activeApprovals({ dataPatch: PATCH, asOf: "2026-11-23T00:00:00Z" }).approvals);
    assert.equal(checkVerificationRecord(withVerification(), PATCH).ok, false, "after revocation and re-registration the record no longer verifies");
  } finally { registerTrustedApprovals([]); }
  assert.equal(trustedApprovalCount(), 0); assert.ok(before >= 0);
});
