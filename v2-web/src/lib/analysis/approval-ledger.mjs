// Approval ledger — Lab-side reference implementation / design candidate (host side, Node). NOT connected to any product DB.
// Purpose: produce the `trusted` list that combo-calc's registerTrustedApprovals() / checkVerificationRecord() consume, from an append-only,
// tamper-evident log of human approvals. VERIFIED can only be reached for an approval that is: authorised, not self-approved, patch-bound,
// content-bound (SHA-256), unexpired, unrevoked, and in an intact hash chain. Any doubt => the approval is not returned (fail closed).
// A real deployment replaces the default in-memory store with the product's own append-only storage; the rules below are the contract
// (see lab/docs/APPROVAL_LEDGER_DESIGN.md).
// R5 (2026-12-02, independent audit R4 items 10-12):
//  10 the approver roster is validated when the ledger is created; a malformed person (bad UTC time, inverted period, missing id/roles,
//     duplicate id) is never authorised and is reported by rosterErrors().
//  11 observationDigest/rulesetDigest follow a versioned content contract that covers the whole observation (position, controlType, ... ),
//     and verifiedApprovals() — the registration path for the host — requires the current content to match the approved SHA-256.
//  12 entries handed to callers are deep copies, deep-frozen; no reference to the internal log is exported. Tamper tests use a host-owned store.
import { createHash } from "node:crypto";
import { rulesetHash, observationSetHash } from "./combo-calc.mjs";
import { patchKnown } from "./input-validate.mjs";

const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const iso = (s) => (typeof s === "string" && ISO_RE.test(s) ? Date.parse(s) : NaN);
const nonEmpty = (s) => typeof s === "string" && s.trim() !== "";
const deepFreeze = (o) => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };
const deepCopy = (o) => (o === undefined ? o : JSON.parse(JSON.stringify(o)));
export const APPROVER_ROLE = "combo-approver";
export const GENESIS = "0".repeat(64);
/** Version of the content contract hashed by rulesetDigest/observationDigest. Changing what is hashed requires a new version. */
export const CONTENT_CONTRACT = "sf6dna-approval-content-v2";

/** Full SHA-256 over the numeric definition of a ruleset (same projection as combo-calc.rulesetHash, plus the contract version). */
export const rulesetDigest = (rs) => sha256(canon({ contract: CONTENT_CONTRACT, hitScalingPercent: rs?.hitScalingPercent ?? [100], starterPercent: rs?.starterPercent ?? null, rounding: rs?.rounding ?? "floor" }));
/**
 * Full SHA-256 over the de-duplicated observation set. Every field of an observation is part of the reproduction conditions
 * (position, controlType, counter state, opponent, ...), so the WHOLE observation object is hashed (canonical key order), not a projection.
 * Duplicate ids collapse to the first occurrence.
 */
export function observationDigest(observations) {
  const seen = new Map(); for (const o of observations ?? []) if (!seen.has(o?.id ?? null)) seen.set(o?.id ?? null, o);
  return sha256(canon({ contract: CONTENT_CONTRACT, observations: [...seen.values()].map((o) => deepCopy(o)).sort((a, b) => String(a?.id).localeCompare(String(b?.id))) }));
}

/** Build a ledger record from the actual ruleset + observations so the stored hashes cannot drift from the content. */
export function buildApprovalRecord({ approvalId, patch, ruleset, observations, reporter, approver, approvedAt, expiresAt = null, evidenceRefs }) {
  return { approvalId, patch, rulesetHash: rulesetHash(ruleset), observationSetHash: observationSetHash(observations), rulesetDigest: rulesetDigest(ruleset), observationDigest: observationDigest(observations), contentContract: CONTENT_CONTRACT, reporter, approver, approvedAt, expiresAt, evidenceRefs };
}

/** Validate the host roster once. Returns { people (valid only, frozen), errors[] }. Invalid people are dropped => never authorised (fail closed). */
function loadRoster(list) {
  const errors = []; const people = [];
  const ids = new Map(); for (const p of list) if (nonEmpty(p?.id)) ids.set(p.id, (ids.get(p.id) ?? 0) + 1);
  list.forEach((p, i) => {
    const e = [];
    if (!p || typeof p !== "object") e.push("オブジェクトではありません");
    else {
      if (!nonEmpty(p.id)) e.push("id が空です"); else if (ids.get(p.id) > 1) e.push(`id「${p.id}」が重複しています`);
      if (!Array.isArray(p.roles) || !p.roles.every(nonEmpty)) e.push("roles は空でない文字列の配列が必要です");
      const from = p.validFrom == null ? null : iso(p.validFrom); const to = p.validTo == null ? null : iso(p.validTo);
      if (p.validFrom != null && Number.isNaN(from)) e.push("validFrom はUTCのISO時刻が必要です");
      if (p.validTo != null && Number.isNaN(to)) e.push("validTo はUTCのISO時刻が必要です");
      if (from !== null && to !== null && !Number.isNaN(from) && !Number.isNaN(to) && from >= to) e.push("validFrom は validTo より前にしてください");
    }
    if (e.length) { errors.push(`名簿${i + 1}番目${nonEmpty(p?.id) ? `（${p.id}）` : ""}: ${e.join(" / ")}`); return; }
    people.push(Object.freeze({ id: p.id, roles: Object.freeze([...p.roles]), from: p.validFrom == null ? null : iso(p.validFrom), to: p.validTo == null ? null : iso(p.validTo) }));
  });
  return { people, errors: Object.freeze(errors) };
}

/**
 * @param {{authorizedApprovers: {id:string, roles:string[], validFrom?:string|null, validTo?:string|null}[], store?: object[]}} cfg
 *   authorizedApprovers: host-owned; never taken from user input. store: the host's append-only storage (default: private in-memory array).
 *   The ledger never trusts the store: every read re-verifies the hash chain.
 */
export function createApprovalLedger({ authorizedApprovers, store } = {}) {
  if (!Array.isArray(authorizedApprovers)) throw new Error("authorizedApprovers は配列で渡してください（ホスト側の設定）");
  if (store !== undefined && !Array.isArray(store)) throw new Error("store は配列（ホストの追記専用ストア）で渡してください");
  const roster = loadRoster(authorizedApprovers);
  const log = store ?? [];
  const authorised = (id, at) => {
    if (Number.isNaN(at)) return false;
    const p = roster.people.find((x) => x.id === id);
    if (!p || !p.roles.includes(APPROVER_ROLE)) return false;
    if (p.from !== null && at < p.from) return false;
    if (p.to !== null && at >= p.to) return false;
    return true;
  };
  const view = (entry) => deepFreeze(deepCopy(entry));
  const seal = (body) => { const prev = log.length ? log[log.length - 1].entryHash : GENESIS; const seq = log.length + 1; const entry = deepFreeze({ seq, prevHash: prev, ...deepCopy(body) }); const sealed = deepFreeze({ ...entry, entryHash: sha256(prev + canon({ seq, ...body })) }); log.push(sealed); return view(sealed); };

  function append(rec) {
    const e = [];
    if (!verifyChain().ok) e.push("台帳の連鎖が壊れているため追記できません");
    for (const k of ["approvalId", "patch", "rulesetHash", "observationSetHash", "reporter", "approver"]) if (!nonEmpty(rec?.[k])) e.push(`${k} が空です`);
    for (const k of ["rulesetDigest", "observationDigest"]) if (!/^[0-9a-f]{64}$/.test(rec?.[k] ?? "")) e.push(`${k} は64桁のSHA-256が必要です`);
    if ((rec?.contentContract ?? CONTENT_CONTRACT) !== CONTENT_CONTRACT) e.push(`contentContract が現行版（${CONTENT_CONTRACT}）ではありません`);
    if (!patchKnown(rec?.patch)) e.push("Patchが不明です");
    const at = iso(rec?.approvedAt); if (Number.isNaN(at)) e.push("approvedAt はUTCのISO時刻が必要です");
    const exp = rec?.expiresAt == null ? null : iso(rec.expiresAt); if (rec?.expiresAt != null && Number.isNaN(exp)) e.push("expiresAt が不正です"); else if (exp !== null && !Number.isNaN(at) && exp <= at) e.push("expiresAt は approvedAt より後にしてください");
    if (!Array.isArray(rec?.evidenceRefs) || rec.evidenceRefs.length === 0 || !rec.evidenceRefs.every(nonEmpty)) e.push("evidenceRefs は空でない文字列の配列が必要です");
    if (log.some((x) => x.type === "approval" && x.approvalId === rec?.approvalId)) e.push("approvalId が重複しています");
    if (nonEmpty(rec?.approver) && nonEmpty(rec?.reporter) && rec.approver === rec.reporter) e.push("報告者本人は承認できません（自己承認）");
    if (!Number.isNaN(at) && !authorised(rec?.approver, at)) e.push("承認者に権限がありません（未登録・役割なし・有効期間外・名簿の設定不正）");
    if (e.length) throw new Error("承認記録を追記できません: " + e.join(" / "));
    const { approvalId, patch, rulesetHash: rh, observationSetHash: oh, rulesetDigest: rd, observationDigest: od, reporter, approver, approvedAt, evidenceRefs } = rec;
    return seal({ type: "approval", approvalId, patch, rulesetHash: rh, observationSetHash: oh, rulesetDigest: rd, observationDigest: od, contentContract: CONTENT_CONTRACT, reporter, approver, approvedAt, expiresAt: rec.expiresAt ?? null, evidenceRefs: [...evidenceRefs] });
  }

  function revoke({ approvalId, by, at, reason }) {
    const e = []; const t = iso(at);
    if (!verifyChain().ok) e.push("台帳の連鎖が壊れているため追記できません");
    if (!log.some((x) => x.type === "approval" && x.approvalId === approvalId)) e.push("対象の承認記録がありません");
    if (Number.isNaN(t)) e.push("at はUTCのISO時刻が必要です"); else if (!authorised(by, t)) e.push("失効させる権限がありません");
    if (!nonEmpty(reason)) e.push("失効理由が必要です");
    if (e.length) throw new Error("失効を追記できません: " + e.join(" / "));
    return seal({ type: "revoke", approvalId, by, at, reason });
  }

  /** Recomputes every link. Returns { ok, brokenAt } — brokenAt is the first seq whose hash/link does not match. */
  function verifyChain(entries = log) {
    let prev = GENESIS;
    for (let i = 0; i < entries.length; i++) {
      const { entryHash, prevHash, seq, ...body } = entries[i] ?? {};
      if (prevHash !== prev || seq !== i + 1 || sha256(prev + canon({ seq, ...body })) !== entryHash) return { ok: false, brokenAt: seq ?? i + 1 };
      prev = entryHash;
    }
    return { ok: true, brokenAt: null };
  }

  /** Patch/time/authority/revocation filter. Lower-level listing; the host registers verifiedApprovals() instead. Fail closed on a broken chain. */
  function activeApprovals({ dataPatch, asOf }) {
    const t = iso(asOf);
    if (Number.isNaN(t) || !patchKnown(dataPatch)) return { approvals: [], reason: "asOf（UTC ISO）と既知のdataPatchが必要です" };
    if (!verifyChain().ok) return { approvals: [], reason: "台帳の連鎖が壊れています（改ざん・欠落の疑い）" };
    const revoked = new Set(log.filter((x) => x.type === "revoke" && iso(x.at) <= t).map((x) => x.approvalId));
    const approvals = log.filter((x) => x.type === "approval" && x.patch === dataPatch && !revoked.has(x.approvalId)
      && iso(x.approvedAt) <= t && (x.expiresAt === null || t < iso(x.expiresAt)) && authorised(x.approver, iso(x.approvedAt)))
      .map((x) => ({ id: x.approvalId, patch: x.patch, rulesetHash: x.rulesetHash, observationSetHash: x.observationSetHash }));
    return { approvals, reason: null };
  }

  /** Stronger than the 32-bit identifiers: the CURRENT ruleset/observations must still hash (SHA-256, current contract) to what the approver saw. */
  function bindingMatches(approvalId, ruleset, observations) {
    const x = log.find((e) => e.type === "approval" && e.approvalId === approvalId);
    return !!x && x.contentContract === CONTENT_CONTRACT && x.rulesetDigest === rulesetDigest(ruleset) && x.observationDigest === observationDigest(observations);
  }

  /**
   * The registration path for the host (registerTrustedApprovals). Same filter as activeApprovals PLUS mandatory full-SHA content binding:
   * content(approvalId) must return the CURRENT { ruleset, observations } the approval is used for. Missing content or any mismatch => excluded.
   */
  function verifiedApprovals({ dataPatch, asOf, content }) {
    if (typeof content !== "function") return { approvals: [], excluded: [], reason: "content（承認IDから現在の補正表・観測を返す関数）が必要です" };
    const base = activeApprovals({ dataPatch, asOf });
    if (base.reason) return { approvals: [], excluded: [], reason: base.reason };
    const approvals = []; const excluded = [];
    for (const a of base.approvals) {
      let c; try { c = content(a.id); } catch { c = null; }
      if (c && bindingMatches(a.id, c.ruleset, c.observations)) approvals.push(a); else excluded.push({ id: a.id, reason: "現在の補正表・観測が承認時のSHA-256と一致しません（または内容が渡されていません）" });
    }
    return { approvals, excluded, reason: null };
  }

  return { append, revoke, verifyChain, activeApprovals, verifiedApprovals, bindingMatches, rosterErrors: () => roster.errors, entries: () => log.map(view), size: () => log.length };
}
