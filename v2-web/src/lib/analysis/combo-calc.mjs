// Combo Damage Calculator — standalone candidate for Ver.1.3. Pure functions.
//
// What is confirmed (official frame table, captured 2026-10-23) and used as-is:
//   per-move base damage, the move's own correction *notes* (始動/コンボ/即時/乗算補正 + percent, as written),
//   Super minimum-guarantee damage ("最低保障ダメージN%"), SA stock cost (SA1/2/3), CA condition.
// What is NOT in the official data and therefore NOT built in:
//   the per-hit scaling curve, how 始動/コンボ/即時/乗算補正 combine, the rounding rule, OD gauge cost.
// So the calculator has three honest modes (result.status):
//   UNSCALED_ONLY  : no ruleset. Sum of official base damages (an upper bound, NOT the in-game damage).
//   USER_RULESET   : a ruleset the caller supplies (unverified). The mechanism is exact; the numbers are only as good as the ruleset.
//   VERIFIED       : the ruleset reproduced training-mode observations (verifyRuleset) and a human marked it verified.
// Nothing here claims a correction rule is "the game's".

import { validateGauge, validateNumber, validateInteger, resolveOdCostEvidence, patchKnown, LIMITS, ROUNDING_MODES } from "./input-validate.mjs";

export const STATUS = { UNSCALED_ONLY: "UNSCALED_ONLY", USER_RULESET: "USER_RULESET", CANDIDATE: "CANDIDATE", VERIFIED: "VERIFIED" };
// No OD drive-cost default: the official table has no OD cost, so an OD move without per-move evidence (odCostsByMove) is "unknown", never 1 bar.
export const DEFAULT_GAUGE_ASSUMPTIONS = Object.freeze({ odDriveBars: null });

/** Deterministic 32-bit FNV-1a over canonical JSON (pure JS, usable inside the inlined UI). Identifies a ruleset / observation set; NOT a security hash. */
function fnv1a(text) { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); }
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));
/** Hash of the numeric definition of a ruleset (status/verification fields excluded). */
export function rulesetHash(rs) { return fnv1a(canon({ hitScalingPercent: rs?.hitScalingPercent ?? [100], starterPercent: rs?.starterPercent ?? null, rounding: rs?.rounding ?? "floor" })); }
/** Hash of the de-duplicated observation set (ids + conditions + observed damage). */
export function observationSetHash(observations) { return fnv1a(canon((observations ?? []).map((o) => ({ id: o.id ?? null, character: o.character, steps: (o.steps ?? []).map((x) => x.moveKey ?? x.token ?? x.damage ?? null), observedDamage: o.observedDamage })).sort((a, b) => String(a.id).localeCompare(String(b.id))))); }

// Host-owned registry of human approvals. NOT part of any user input object: the default is EMPTY, so VERIFIED is unreachable until the integrator registers approvals.
// An approval = { id, patch, rulesetHash, observationSetHash }. Only the host application calls registerTrustedApprovals(); user rulesets / UI code never do.
let TRUSTED_APPROVALS = [];
export function registerTrustedApprovals(list) {
  if (!Array.isArray(list)) throw new Error("信頼済み承認は配列で渡してください（invalid approvals）");
  const next = list.map((a, i) => {
    for (const k of ["id", "patch", "rulesetHash", "observationSetHash"]) if (typeof a?.[k] !== "string" || !a[k].trim()) throw new Error(`信頼済み承認${i + 1}番目の ${k} が不正です`);
    if (!patchKnown(a.patch)) throw new Error(`信頼済み承認${i + 1}番目のPatchが不明です`);
    return Object.freeze({ id: a.id, patch: a.patch, rulesetHash: a.rulesetHash, observationSetHash: a.observationSetHash });
  });
  TRUSTED_APPROVALS = Object.freeze(next);
  return TRUSTED_APPROVALS.length;
}
export const trustedApprovalCount = () => TRUSTED_APPROVALS.length;

/**
 * VERIFIED needs a human approval record, not a caller-supplied status string.
 * ruleset.verification = { approvalId, patch, rulesetHash, observationSetHash } must satisfy ALL of:
 *   approvalId non-empty; patch known AND equal to the data patch (index.patch); rulesetHash equals rulesetHash(ruleset); observationSetHash non-empty.
 * Returns { ok, missing[] }. verifyRuleset never produces this record.
 */
export function checkVerificationRecord(rs, dataPatch, trusted = TRUSTED_APPROVALS) {
  const v = rs?.verification; const missing = [];
  if (!v || typeof v !== "object") return { ok: false, missing: ["承認記録ID", "適用Patch", "ルールハッシュ", "観測セット"] };
  if (typeof v.approvalId !== "string" || !v.approvalId.trim()) missing.push("承認記録ID");
  if (!patchKnown(v.patch) || !patchKnown(dataPatch) || v.patch !== dataPatch) missing.push("適用Patch（資料のPatchと一致）");
  if (v.rulesetHash !== rulesetHash(rs)) missing.push("ルールハッシュ（補正表と一致）");
  if (typeof v.observationSetHash !== "string" || !v.observationSetHash.trim()) missing.push("観測セット");
  // A self-consistent record inside the user's own ruleset proves nothing: it must also be registered by the host (registerTrustedApprovals), outside the user input.
  if (!trusted.some((a) => a.id === v.approvalId && a.patch === v.patch && a.rulesetHash === v.rulesetHash && a.observationSetHash === v.observationSetHash)) missing.push("信頼済み承認の登録（ホストが登録した承認と一致）");
  return { ok: missing.length === 0, missing };
}

const norm = (s) => String(s ?? "").normalize("NFKC").replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, "");

/** Minimum-guarantee percent written in the official notes, e.g. "最低保障ダメージ30％". Null when not written. */
export function minGuaranteePercent(move) {
  for (const n of move.notes ?? []) { const m = /最低保障ダメージ\s*(\d+)\s*[%％]/.exec(String(n).normalize("NFKC")); if (m) return Number(m[1]); }
  return null;
}

function buildLookup(index, character) {
  const ch = index.characters[character];
  if (!ch) throw new Error(`unknown character: ${character}`);
  const byName = new Map();
  for (const m of ch.moves) { const k = norm(m.name); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(m); }
  return { ch, byName };
}

const POSTURE = { 5: "立ち", 2: "しゃがみ", J: "ジャンプ", j: "ジャンプ" };
/** Best-effort token -> move. Returns {ok:true,move} only when exactly one official move matches; otherwise candidates are listed. */
export function resolveToken(index, character, token) {
  const { ch, byName } = buildLookup(index, character);
  let t = String(token ?? "").normalize("NFKC").replace(/\s+/g, "");
  const m = /^([52Jj])([弱中強][PK])$/u.exec(t);
  if (m) t = POSTURE[m[1]] + m[2];
  const exact = byName.get(t) ?? [];
  const forms = exact.filter((x) => !x.cost.form);
  if (forms.length === 1) return { ok: true, move: forms[0], token };
  if (forms.length > 1) return { ok: false, reason: "ambiguous", candidates: forms.map((x) => x.key), token };
  if (exact.length === 1) return { ok: true, move: exact[0], token };
  const part = ch.moves.filter((x) => norm(x.name).includes(t) && t.length >= 3);
  return { ok: false, reason: part.length ? "ambiguous" : "not-found", candidates: part.slice(0, 8).map((x) => x.key), token };
}

/** "2中K→強昇龍拳" -> steps. Unresolved tokens are returned (never silently dropped). */
export function parseComboString(index, character, text) {
  const tokens = String(text ?? "").normalize("NFKC").split(/→|>|＞|⇒|,|、/).map((s) => s.trim()).filter(Boolean);
  const steps = []; const unresolved = [];
  for (const tok of tokens) { const r = resolveToken(index, character, tok); if (r.ok) steps.push({ moveKey: r.move.key, token: tok }); else { unresolved.push(r); steps.push({ unresolved: true, token: tok }); } }
  return { steps, unresolved };
}

/** Validate the ruleset definition. Throws (never defaults) on NaN / out-of-range / unknown rounding. */
export function validateRuleset(rs) {
  if (rs === null || typeof rs !== "object") throw new Error("補正表が不正です（invalid ruleset）");
  const rounding = rs.rounding === undefined ? "floor" : rs.rounding;
  if (!ROUNDING_MODES.includes(rounding)) throw new Error(`端数の扱いが不正です（invalid rounding: ${String(rs.rounding)}。floor / round / ceil のいずれか）`);
  let curve = [100];
  if (rs.hitScalingPercent !== undefined) {
    if (!Array.isArray(rs.hitScalingPercent) || rs.hitScalingPercent.length === 0) throw new Error("ヒットごとの補正率が不正です（invalid: 1つ以上の数値の配列）");
    curve = rs.hitScalingPercent.map((x, i) => {
      if (typeof x !== "number") throw new Error(`補正率${i + 1}番目が不正です（invalid: 有限の数値）`);
      return validateNumber(x, `補正率${i + 1}番目`, LIMITS.scalingPercent);
    });
  }
  const starterPercent = rs.starterPercent === undefined || rs.starterPercent === null ? null : validateNumber(rs.starterPercent, "2手目以降の補正率", LIMITS.scalingPercent);
  return { rounding, curve, starterPercent };
}

function applyRounding(x, mode) { return mode === "ceil" ? Math.ceil(x) : mode === "round" ? Math.round(x) : Math.floor(x); }

/**
 * @param input { character, steps:[{moveKey?|damage?, label?, hits?}], gauge?:{driveBars,saStocks,healthPercent} }
 * @param ruleset optional { id, label, status, hitScalingPercent:number[], starterPercent?:number, rounding?:"floor"|"round"|"ceil" }
 *   step i (0-based) damage = base * hitScalingPercent[min(i, len-1)]/100 * (i>0 && starterPercent ? starterPercent/100 : 1)
 *   Supers: never below the official minimum guarantee. The formula is the ruleset's definition, not a statement about the game.
 */
export function calculateCombo(index, input, ruleset = null, assumptions = DEFAULT_GAUGE_ASSUMPTIONS, trusted = TRUSTED_APPROVALS) {
  const { ch } = buildLookup(index, input.character);
  if (!Array.isArray(input.steps)) throw new Error("コンボの手順が不正です（invalid: steps must be an array）");
  const warnings = [];
  const steps = [];
  let saNeeded = 0, driveNeeded = 0, needsCaHealth = false, odMoves = 0, odUnknown = 0;
  const gaugeHave = validateGauge(input.gauge); // throws on invalid manual gauge
  const evidenceQuery = { odCostsByMove: input.odCostsByMove, targetPatch: input.targetPatch, controlType: input.controlType };
  input.steps.forEach((s, i) => {
    let move = null;
    if (s.moveKey) { move = ch.moves.find((x) => x.key === s.moveKey) ?? null; if (!move) throw new Error(`unknown move: ${s.moveKey}`); }
    const manualDamage = validateInteger(s.damage, `${i + 1}手目の基礎ダメージ`, LIMITS.baseDamage); // throws on NaN / 1.5 / negative / absurd
    const base = manualDamage !== undefined ? manualDamage : move?.damage ?? null;
    const row = { index: i, key: move?.key ?? null, name: move?.name ?? s.label ?? s.token ?? "(未指定の技)", base, baseSource: manualDamage !== undefined ? "manual" : move ? "official" : "none",
      corrections: move?.corrections ?? [], conditionalDamage: Boolean(move?.damageNote), minGuaranteePercent: move ? minGuaranteePercent(move) : null, type: move?.type ?? null, cost: move?.cost ?? null, scaledPercent: null, damage: null };
    if (base === null) warnings.push(`${i + 1}手目「${row.name}」の基礎ダメージが公式データにありません（手入力してください）。`);
    if (row.conditionalDamage) warnings.push(`${i + 1}手目「${row.name}」のダメージは条件つきの値（※）です。条件を満たした値として扱っています。`);
    if (row.corrections.some((c) => c.kind === "unparsed")) warnings.push(`${i + 1}手目「${row.name}」に読み取れない補正の記載があります（原文のまま表示）。`);
    if (move) {
      saNeeded += move.cost.sa; if (move.cost.ca) needsCaHealth = true;
      if (move.cost.od) { odMoves++; const od = resolveOdCostEvidence(move, evidenceQuery); row.odCost = od; if (od.bars === null) { odUnknown++; warnings.push(`${i + 1}手目「${row.name}」はOD技ですが、Dゲージ消費量の根拠（odCostsByMove）がないため必要本数は未確定です。`); } else driveNeeded += od.bars; }
    }
    steps.push(row);
  });
  const known = steps.filter((x) => x.base !== null);
  const baseTotal = known.reduce((n, x) => n + x.base, 0);
  const out = {
    character: input.character, status: STATUS.UNSCALED_ONLY, steps, baseTotal, total: baseTotal, totalKind: "補正前の基礎ダメージの合計（実際のダメージより大きい上限値）",
    complete: known.length === steps.length, warnings,
    gauge: gaugeCheck(gaugeHave, { saNeeded, driveNeeded, needsCaHealth, odMoves, odUnknown }),
    officialCorrectionNotes: steps.flatMap((x) => x.corrections.map((c) => ({ step: x.index + 1, move: x.name, text: c.text, kind: c.kind, percent: c.percent ?? null }))),
    unverified: ["ヒットごとの補正率", "始動補正・コンボ補正・即時補正・乗算補正の合わさり方", "端数の丸め方", "OD技のゲージ消費量"],
    inputValidation: { ok: true },
    ruleset: null,
  };
  out.warnings.push("公式データに補正の計算式がないため、補正は適用していません。公式の補正の記載は『公式の補正の記載』欄にそのまま表示します。");
  if (!ruleset) return out;

  const rs = ruleset;
  const v = validateRuleset(rs);
  const mode = v.rounding; const curve = v.curve;
  let total = 0; let all = true;
  for (const row of steps) {
    if (row.base === null) { all = false; continue; }
    const pct = curve[Math.min(row.index, curve.length - 1)];
    const sp = row.index > 0 && v.starterPercent !== null ? v.starterPercent : 100;
    row.scaledPercent = (pct * sp) / 100;
    // integer numerator / 10000: avoids float drift such as 100 * 0.07 = 7.000000000000001 turning a ceil into +1
    let d = applyRounding((row.base * pct * sp) / 10000, mode);
    if (row.type === "SUPER" && row.minGuaranteePercent !== null) { const floor = applyRounding((row.base * row.minGuaranteePercent) / 100, mode); if (d < floor) { d = floor; row.floored = true; } }
    row.damage = d; total += d;
  }
  out.total = total; out.complete = all && out.complete;
  // A caller-supplied status string is never trusted for VERIFIED: it needs an approval record that matches this ruleset and the data patch.
  const rec = checkVerificationRecord(rs, input.dataPatch ?? index.patch, trusted);
  out.status = rs.status === "VERIFIED" && rec.ok ? STATUS.VERIFIED : rs.status === "CANDIDATE" ? STATUS.CANDIDATE : STATUS.USER_RULESET;
  out.verification = { requested: rs.status === "VERIFIED", accepted: out.status === STATUS.VERIFIED, missing: rs.status === "VERIFIED" ? rec.missing : [] };
  if (rs.status === "VERIFIED" && !rec.ok) out.warnings.push(`VERIFIED の指定は受け付けていません（不足: ${rec.missing.join("、")}）。検証済みには人の承認記録が必要です。`);
  out.totalKind = out.status === STATUS.VERIFIED ? "検証済みの補正表による計算値" : `補正表「${rs.label ?? rs.id ?? "(無名)"}」による計算値（未検証・ゲーム内のダメージと一致する保証はありません）`;
  out.ruleset = { id: rs.id ?? null, label: rs.label ?? null, status: out.status, rounding: mode, hitScalingPercent: curve, starterPercent: v.starterPercent, rulesetHash: rulesetHash(rs) };
  out.warnings = out.warnings.filter((w) => !w.startsWith("公式データに補正の計算式がないため"));
  if (out.status !== STATUS.VERIFIED) out.warnings.push("この補正表はまだ検証されていません。トレーニングの実測で verifyRuleset を通すまで、結果は参考値です。");
  return out;
}

function gaugeCheck(have, need) {
  const issues = [];
  if (need.saNeeded > 0) { if (have.saStocks === null) issues.push({ kind: "sa", level: "unknown", text: `SAゲージを合計${need.saNeeded}本使います（現在値が未指定）` }); else if (have.saStocks < need.saNeeded) issues.push({ kind: "sa", level: "short", text: `SAゲージが足りません（必要${need.saNeeded}本・現在${have.saStocks}本）` }); }
  // OD cost: only evidence-backed bars are summed. Any OD move without evidence makes the total "unknown" (null) -- never assumed 1 bar.
  const driveTotal = need.odUnknown > 0 ? null : need.odMoves > 0 ? need.driveNeeded : 0;
  if (need.odUnknown > 0) issues.push({ kind: "drive", level: "unknown", text: `OD技${need.odUnknown}手のDゲージ消費量は根拠がないため未確定です（必要本数・合計は不明）` });
  else if (driveTotal > 0) { if (have.driveBars === null) issues.push({ kind: "drive", level: "unknown", text: `OD技でDゲージを合計${driveTotal}本使います（根拠つき・現在値が未指定）` }); else if (have.driveBars < driveTotal) issues.push({ kind: "drive", level: "short", text: `Dゲージが足りません（必要${driveTotal}本・現在${have.driveBars}本）` }); }
  if (need.needsCaHealth && (have.healthPercent === null || have.healthPercent > 25)) issues.push({ kind: "health", level: have.healthPercent === null ? "unknown" : "short", text: "CAは体力25%以下で使えます（公式のコマンド表記）" });
  return { need: { saStocks: need.saNeeded, driveBars: driveTotal, driveBarsStatus: need.odMoves === 0 ? "none" : need.odUnknown > 0 ? "unknown" : "known", odMoves: need.odMoves, odUnknown: need.odUnknown, driveBarsAssumed: false }, have, ok: issues.every((i) => i.level !== "short"), complete: issues.length === 0, issues };
}

/**
 * Check a ruleset against in-game observations (training mode with the damage display).
 * @param observations [{ id, character, steps, observedDamage, source? }]
 * @returns { tested, matched, mismatches[], recommendation } — "CANDIDATE" needs >= minObservations exact matches and >= minDistinctStarters starters.
 *   VERIFIED is never assigned automatically: a person must review the report and set the ruleset status.
 */
export function verifyRuleset(index, ruleset, observations, { minObservations = 10, minDistinctStarters = 3, trusted = TRUSTED_APPROVALS } = {}) {
  validateRuleset(ruleset); // throws on invalid ruleset instead of reporting numbers from it
  const sig = (ob) => `${ob.character}|${(ob.steps ?? []).map((x) => x.moveKey ?? x.token ?? `d${x.damage}`).join(">")}`;
  const mismatches = []; let matched = 0; const starters = new Set(); const conditions = new Set();
  // De-duplicate by observation id (a missing id falls back to condition+damage). Repeats of the same id are NOT independent observations:
  // identical repeats are counted as reproducibility; a same-id entry that differs is an id conflict (mismatch), never an extra observation.
  const seen = new Map(); let duplicateRepeats = 0; const idConflicts = [];
  for (const ob of observations) {
    const id = ob.id ?? `${sig(ob)}#${ob.observedDamage}`;
    const prev = seen.get(id);
    if (!prev) { seen.set(id, { ob, repeats: 0 }); continue; }
    if (sig(prev.ob) === sig(ob) && prev.ob.observedDamage === ob.observedDamage) { prev.repeats++; duplicateRepeats++; }
    else { idConflicts.push(id); mismatches.push({ id, reason: "id-conflict", predicted: null, observed: ob.observedDamage }); }
  }
  const unique = [...seen.values()].map((x) => x.ob);
  for (const ob of unique) {
    if (!Number.isInteger(ob.observedDamage) || ob.observedDamage < 0) { mismatches.push({ id: ob.id, reason: "invalid-observation", predicted: null, observed: ob.observedDamage }); continue; }
    const r = calculateCombo(index, { character: ob.character, steps: ob.steps }, { ...ruleset, status: "USER" });
    if (!r.complete) { mismatches.push({ id: ob.id, reason: "incomplete", predicted: null, observed: ob.observedDamage }); continue; }
    if (r.total === ob.observedDamage) { matched++; starters.add(`${ob.character}:${ob.steps[0]?.moveKey ?? ob.steps[0]?.token ?? ""}`); conditions.add(sig(ob)); }
    else mismatches.push({ id: ob.id, reason: "damage-differs", predicted: r.total, observed: ob.observedDamage, diff: r.total - ob.observedDamage });
  }
  // Independent observations = unique ids; independentConditions = distinct (character, steps) among matches. Repeats only raise reproducibility.
  const enough = unique.length >= minObservations && starters.size >= minDistinctStarters;
  const recommendation = mismatches.length === 0 && enough ? "CANDIDATE" : mismatches.length ? "REJECT_OR_ADJUST" : "NEED_MORE_OBSERVATIONS";
  // VERIFIED only when the host registry holds an approval for exactly this ruleset + observation set + data patch AND nothing mismatched.
  const obsHash = observationSetHash(unique), rsHash = rulesetHash(ruleset);
  const approved = mismatches.length === 0 && trusted.some((a) => a.id === ruleset?.verification?.approvalId && a.patch === index.patch && patchKnown(a.patch) && a.rulesetHash === rsHash && a.observationSetHash === obsHash);
  return {
    status: approved ? STATUS.VERIFIED : recommendation === "CANDIDATE" ? STATUS.CANDIDATE : STATUS.USER_RULESET,
    tested: unique.length, submitted: observations.length, matched, mismatches, distinctStarters: starters.size, recommendation,
    independentObservations: unique.length, independentConditions: conditions.size,
    reproducibility: { duplicateRepeats, idConflicts },
    rulesetHash: rsHash, observationSetHash: obsHash,
    note: "VERIFIED は自動では付きません。報告を確認した人の承認記録（承認記録ID・適用Patch・ルールハッシュ・観測セット）を、ホストが registerTrustedApprovals で登録し、全て一致した場合だけ検証済みになります（ユーザー入力の記録だけでは不可）。",
  };
}

/** Result -> practice (SF6DNA original): link a combo to the existing 15-minute 'execution' menu, with the gauge precondition spelled out. */
export function practiceFromCombo(result) {
  const names = result.steps.map((s) => s.name).join(" → ");
  const needs = [];
  if (result.gauge.need.saStocks) needs.push(`SAゲージ${result.gauge.need.saStocks}本`);
  if (result.gauge.need.driveBars) needs.push(`Dゲージ${result.gauge.need.driveBars}本以上（技別の根拠つき）`);
  else if (result.gauge.need.driveBarsStatus === "unknown") needs.push("Dゲージ（OD技の消費量が未確認のため、必要本数は不明）");
  return {
    menuId: "execution", title: `コンボを安定させる: ${names}`,
    steps: [
      needs.length ? `トレーニングの設定で、ゲージを用意する（${needs.join("、")}）` : "ゲージの準備は不要です",
      "相手を棒立ちにして、始動技から最後まで通して入力する",
      "ダメージ表示（トレーニング）の数値を記録し、毎回同じになるか確認する",
    ],
    success: "10回中8回（既存の15分練習『コンボの完走』の仮目標を踏襲。公式の目標値ではありません）",
    verify: result.status === STATUS.VERIFIED ? "計算値とトレーニングの数値を見比べる" : "計算値は未検証です。トレーニングの数値を verifyRuleset の観測データとして残すと、補正表の検証に使えます。",
  };
}
