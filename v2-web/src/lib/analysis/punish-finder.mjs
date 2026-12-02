// Punish Finder (確反検索) — standalone candidate for Ver.1.2. Pure functions, no I/O, no dependencies.
//
// Two separate questions are answered for every move of the attacker's own character:
//   1. frame     : does the move's startup fit inside the opponent's disadvantage on block? (official numbers only)
//   2. practical : does it also hold with distance, gauge and form/health conditions?
// Anything the official table does not state (reach / distance, OD gauge cost) is reported as UNVERIFIED, never guessed.

import { validateGauge, validateBlockFrame, validateApproachFrames, resolveOdCostEvidence, patchKnown } from "./input-validate.mjs";

/** Assumptions that are NOT in the official table. Callers may override; the result echoes what was used. */
export const DEFAULT_ASSUMPTIONS = Object.freeze({
  caNeedsHealthPercent: 25, // from the official command text "体力25%以下で"
  // Approach frames per distance label. The official table has no range data, so only "contact" is treated as 0F.
  // "near/mid/far" are NOT turned into frames unless the caller supplies approachFrames.
  approach: Object.freeze({ contact: 0 }),
});

export const DISTANCES = ["contact", "near", "mid", "far"];
export const DISTANCE_LABEL = { contact: "密着", near: "近距離", mid: "中距離", far: "遠距離" };

const EXCLUDED_TYPES = new Set(["PARRY", "DRIVE_STEP", "F_DASH", "B_DASH"]);
const TIER_RANK = { GUARANTEED: 0, DISTANCE_ADJUSTED: 1, DISTANCE_UNVERIFIED: 2, SITUATIONAL: 3, RESOURCE_UNVERIFIED: 4, RESOURCE_SHORT: 5, CONDITION_NOT_MET: 6, NOT_FEASIBLE: 9 };
export const TIER_LABEL = {
  GUARANTEED: "確反候補・フレーム上で間に合う",
  DISTANCE_ADJUSTED: "確反候補・入力した移動時間でも間に合う",
  DISTANCE_UNVERIFIED: "確反候補・距離未確認",
  SITUATIONAL: "確反候補・成立条件を要確認",
  RESOURCE_UNVERIFIED: "確反候補・ゲージ条件未確認",
  RESOURCE_SHORT: "確反候補・入力した条件ではゲージ不足",
  CONDITION_NOT_MET: "確反候補・発動条件を要確認",
  NOT_FEASIBLE: "間に合わない",
};

/** Opponent disadvantage on block. Negative block value = attacker is at disadvantage. */
export function disadvantageOf(block) {
  if (!block || !Number.isFinite(block.min) || !Number.isFinite(block.max)) return null;
  // block range [min,max]: the *smallest* disadvantage (max) is what a punish can rely on; the largest (min) is best case.
  return { guaranteed: Math.max(0, -block.max), bestCase: Math.max(0, -block.min), varies: block.min !== block.max, block };
}

export function getCharacter(index, slug) {
  const ch = index.characters[slug];
  if (!ch) throw new Error(`unknown character: ${slug}`);
  return ch;
}

/** Opponent moves that are unsafe on block (official numbers), most unsafe first. */
export function listUnsafeMoves(index, defenderSlug, { minDisadvantage = 1 } = {}) {
  return getCharacter(index, defenderSlug).moves
    .map((m) => ({ move: m, d: disadvantageOf(m.block) }))
    .filter((x) => x.d && x.d.guaranteed >= minDisadvantage)
    .sort((a, b) => b.d.guaranteed - a.d.guaranteed || a.move.key.localeCompare(b.move.key))
    .map((x) => ({ key: x.move.key, name: x.move.name, command: x.move.command, block: x.move.block, guaranteed: x.d.guaranteed, bestCase: x.d.bestCase, varies: x.d.varies, type: x.move.type }));
}

/** Resolve the opponent disadvantage from a move key or a manual block value. */
export function resolveOpponent(index, { defender, defenderMoveKey, blockFrame }) {
  const bf = validateBlockFrame(blockFrame); // throws on 1.5 / NaN / "abc" / out of range; undefined = not provided
  if (bf !== undefined) {
    const block = { min: bf, max: bf };
    return { source: "manual", name: "手入力のガード時フレーム", block, d: disadvantageOf(block) };
  }
  if (!defenderMoveKey) throw new Error("defenderMoveKey or blockFrame is required");
  const ch = getCharacter(index, defender);
  const move = ch.moves.find((m) => m.key === defenderMoveKey);
  if (!move) throw new Error(`unknown opponent move: ${defenderMoveKey}`);
  return { source: "official", name: move.name, command: move.command, block: move.block, d: disadvantageOf(move.block), move };
}

function isThrow(m) { return m.attribute === "投" || /投げ/.test(m.name); }

/** Why a move cannot be offered as a punish at all (before frame math). */
export function exclusionReason(m, { activeForms = [], includeAir = false, includeConditional = false, controlType } = {}) {
  if (m.type === null) return "種別が公式データにない";
  if (EXCLUDED_TYPES.has(m.type)) return "移動・パリィ系は確反の対象外";
  if (m.type === "AIR" && !includeAir) return "ジャンプ攻撃は確反の対象外（設定で含められる）";
  if (!Number.isInteger(m.startup)) return "発生フレームが公式データにない（数値でない・範囲・未記載）";
  const command = controlType === "modern" ? m.commandModern : m.command;
  if (controlType && (!command?.trim() || /^[-ー—－]+$/.test(command.trim()))) return "指定した操作タイプの入力が公式データにない";
  if (!includeConditional && m.cost.conditional && !m.cost.ca) return `入力条件つきの技（${m.cost.conditional}）`;
  if (!includeConditional && m.cost.form && !activeForms.includes(m.cost.form)) return `特定の状態が必要（${m.cost.form}）`;
  return null;
}

const hasFootnote = (value) => typeof value === "string" && value.includes("※");

const resolveOdCost = (move, q) => resolveOdCostEvidence(move, q);

/**
 * Compare timing, resources and conditions. Results have no in-game verification evidence.
 * Optional per-move OD inputs are keyed by move ID and matched by requested patch and control type.
 */
export function findPunishes(index, q, assumptions = DEFAULT_ASSUMPTIONS) {
  const distance = DISTANCES.includes(q.distance) ? q.distance : "contact";
  const controlType = ["classic", "modern"].includes(q.controlType) ? q.controlType : null;
  const gauge = validateGauge(q.gauge);
  const opp = resolveOpponent(index, q);
  const warnings = [];
  const approachInput = validateApproachFrames(q.approachFrames); // throws on 1.5 / NaN / negative; undefined = not provided
  const approach = distance === "contact" ? 0 : approachInput !== undefined ? approachInput : null;
  const opponentConditional = hasFootnote(opp.move?.blockRaw) || Boolean(opp.move?.cost?.conditional || opp.move?.cost?.form);
  const dataPatch = patchKnown(index.patch) ? index.patch : null;
  const patchMismatch = dataPatch !== null && patchKnown(q.targetPatch) && dataPatch !== q.targetPatch;
  // Timing is "verified against a patch" only when the data patch is known AND equals the requested target patch.
  // Unknown data patch / missing target / mismatch => the frame numbers are shown as reference only (参考タイミング／資料の版未照合).
  const patchVerified = dataPatch !== null && patchKnown(q.targetPatch) && dataPatch === q.targetPatch;
  if (distance !== "contact") warnings.push("移動時間はフレーム比較の参考（approachFrames）です。リーチとガード後の押し戻しは接触位置で確認してください。");
  if (opponentConditional) warnings.push("相手のガード時フレームに注記や発動条件があります。ガードした段、持続の当たり方、距離、姿勢を実機で確認してください。");
  if (opp.source === "official" && !opp.d) warnings.push("この技のガード時フレームが公式データにありません。手入力（blockFrame）で指定してください。");
  if (!dataPatch) warnings.push("フレーム資料の対応パッチは未確認です。");
  else if (!patchVerified && !patchMismatch) warnings.push("調べたいパッチが未入力のため、資料の版との照合ができていません。");
  else if (patchMismatch) warnings.push("対象パッチとフレーム資料のパッチが異なります。");
  if (!controlType) warnings.push("入力方式は未指定です。使用するコマンドを確認してください。");
  const base = {
    attacker: q.attacker, defender: q.defender, distance, approachFrames: approach, controlType, patch: { data: dataPatch, target: q.targetPatch || null, mismatch: patchMismatch, verified: patchVerified },
    opponent: { source: opp.source, name: opp.name, command: opp.command ?? null, block: opp.block, blockRaw: opp.move?.blockRaw ?? null, conditional: opponentConditional, notes: opp.move?.notes ?? [], guaranteedDisadvantage: opp.d?.guaranteed ?? null, bestCaseDisadvantage: opp.d?.bestCase ?? null, varies: opp.d?.varies ?? false },
    assumptions: { unverified: ["OD技ごとの消費量", "技のリーチ・押し戻し"] },
    warnings,
  };
  if (!opp.d) return { ...base, results: [], excluded: [], counts: { candidates: 0, shown: 0, frameFits: 0, frameFitsPatchUnverified: 0, verified: 0 } };

  const me = getCharacter(index, q.attacker);
  const results = [];
  const excluded = [];
  for (const m of me.moves) {
    const why = exclusionReason(m, { ...q, controlType });
    if (why) { excluded.push({ key: m.key, name: m.name, reason: why }); continue; }
    if (q.includeOd === false && m.cost.od) { excluded.push({ key: m.key, name: m.name, reason: "OD技を除外する設定" }); continue; }
    if (q.includeSuper === false && m.cost.sa > 0) { excluded.push({ key: m.key, name: m.name, reason: "スーパーアーツを除外する設定" }); continue; }

    const startup = m.startup;
    const frameFits = startup <= opp.d.guaranteed;
    const frameBest = startup <= opp.d.bestCase;
    const frameConditional = opponentConditional || hasFootnote(m.startupRaw) || patchMismatch;
    const od = resolveOdCost(m, { ...q, controlType });
    const needs = {
      saStocks: m.cost.sa,
      driveBars: od.bars,
      driveBarsSource: od.source,
      healthPercent: m.cost.ca ? assumptions.caNeedsHealthPercent : null,
      form: m.cost.form,
      inputCondition: m.cost.conditional,
    };
    const reasons = [];
    const unknown = ["技のリーチとガード後の押し戻し", "持続・多段時のガード位置", "ゲーム内での成立"];
    if (!dataPatch) unknown.push("フレーム資料の対応パッチ");
    if (!controlType) unknown.push("入力方式");
    if (m.cost.od && od.bars === null) unknown.push("OD技ごとのDゲージ消費量");
    if (m.cost.form) unknown.push(`構え・状態: ${m.cost.form}`);
    if (m.cost.conditional) unknown.push(`入力・派生条件: ${m.cost.conditional}`);
    if (m.cost.sa > 0) unknown.push("SAの発動条件・ストック");
    if (m.type === "AIR") unknown.push("ジャンプ移行中の時間と当たる高さ");
    const approachMargin = approach !== null && distance !== "contact" ? opp.d.guaranteed - startup - approach : null;
    const resourceShort = (needs.saStocks > 0 && gauge.saStocks !== null && gauge.saStocks < needs.saStocks) ||
      (needs.driveBars > 0 && gauge.driveBars !== null && gauge.driveBars < needs.driveBars);
    const resourceUnknown = (needs.saStocks > 0 && gauge.saStocks === null) ||
      (m.cost.od && (needs.driveBars === null || gauge.driveBars === null));
    const condition = (needs.healthPercent !== null && (gauge.healthPercent === null || gauge.healthPercent > needs.healthPercent)) ||
      (needs.form && !q.activeForms?.includes(needs.form)) || (needs.inputCondition && !m.cost.ca);

    if (!frameBest) reasons.push(`発生${startup}Fは、不利${opp.d.bestCase}Fを超えています。`);
    if (!frameFits && frameBest) reasons.push(`ガード位置などでフレームが変わる技です（不利 ${opp.d.guaranteed}〜${opp.d.bestCase}F）。最小の不利だと間に合いません。`);
    if (frameConditional) reasons.push("表の値に注記・発動条件・版の差があります。該当条件で比較してください。");
    if (condition) reasons.push("入力した状態で発動できるか確認してください。");
    if (needs.healthPercent !== null) reasons.push(`CAは体力${needs.healthPercent}%以下が必要です。`);
    if (needs.saStocks > 0) reasons.push(`SAゲージ${needs.saStocks}本が必要です。`);
    if (m.cost.od) reasons.push(od.bars === null ? "このOD技の消費量は未確認です。" : `入力したOD消費量は${od.bars}本です。`);
    if (resourceShort) reasons.push("入力した現在のゲージでは不足します。");
    if (approachMargin !== null) reasons.push(`入力した移動${approach}Fを加えた場合の余裕は${approachMargin}Fです。`);
    if (isThrow(m)) reasons.push("投げ間合いは公式表にありません。密着でも相手の状態と届く距離を要確認です。");

    let tier;
    if (!frameBest) tier = "NOT_FEASIBLE";
    else if (!frameFits || frameConditional) tier = "SITUATIONAL";
    else if (condition) tier = "CONDITION_NOT_MET";
    else if (resourceShort) tier = "RESOURCE_SHORT";
    else if (resourceUnknown) tier = "RESOURCE_UNVERIFIED";
    else if (distance === "contact") tier = "GUARANTEED";
    else if (approachMargin !== null && approachMargin >= 0) tier = "DISTANCE_ADJUSTED";
    else tier = "DISTANCE_UNVERIFIED";
    const tags = [];
    if (isThrow(m)) tags.push("throw");
    if (/弾/.test(m.attribute ?? "")) tags.push("projectile");
    results.push({
      key: m.key, name: m.name, command: m.command, commandModern: m.commandModern, strength: m.strength, type: m.type, attribute: m.attribute,
      startup, startupRaw: m.startupRaw ?? null, margin: opp.d.guaranteed - startup, approachMargin, tier, tierLabel: TIER_LABEL[tier], needs, damage: m.damage, tags, reasons,
      frameVerdict: !frameBest ? "DOES_NOT_FIT" : !frameFits || frameConditional ? "CONDITIONAL" : "FITS",
      inGameVerdict: "UNVERIFIED",
      timingBasis: patchVerified ? "PATCH_MATCHED" : "REFERENCE_ONLY", // REFERENCE_ONLY = 参考タイミング／資料の版未照合
      unverified: unknown,
      notes: m.notes ?? [],
      comboStarter: starterFromName(m.name),
      onBlock: m.block, onHit: m.hit,
    });
  }
  const sort = q.sort ?? "default";
  const cmp = {
    default: (a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || (b.damage ?? -1) - (a.damage ?? -1) || a.startup - b.startup,
    damage: (a, b) => (b.damage ?? -1) - (a.damage ?? -1) || a.startup - b.startup,
    startup: (a, b) => a.startup - b.startup || (b.damage ?? -1) - (a.damage ?? -1),
    margin: (a, b) => b.margin - a.margin,
  }[sort] ?? null;
  if (cmp) results.sort(cmp);
  const visible = results.filter((r) => r.tier !== "NOT_FEASIBLE");
  return {
    ...base,
    results: visible,
    infeasible: results.length - visible.length,
    excluded,
    counts: {
      candidates: results.length,
      // frameFits = timing fits AND the data patch was matched to the requested patch. Unverified-patch fits are counted separately.
      frameFits: visible.filter((r) => r.frameVerdict === "FITS" && r.timingBasis === "PATCH_MATCHED").length,
      frameFitsPatchUnverified: visible.filter((r) => r.frameVerdict === "FITS" && r.timingBasis === "REFERENCE_ONLY").length,
      verified: 0, shown: visible.length,
    },
    note: "ダメージは技単発の公式値です（コンボ込みではありません）。実戦での確定は、距離・入力の余裕・相手の動きを含めて別に確認してください。",
  };
}

/** Same shape as the product's normalizeStarter(): "立ち中K（横蹴り）" -> "5中K". Null when the name is not a plain normal. */
export function starterFromName(name) {
  const s = String(name ?? "").normalize("NFKC").replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, "");
  const m = /^(立ち|しゃがみ|ジャンプ)([弱中強][PK])$/.exec(s);
  if (!m) return null;
  return { 立ち: "5", しゃがみ: "2", ジャンプ: "J" }[m[1]] + m[2];
}

/** Practice link (SF6DNA original): turns one result into a training-mode recipe for the existing 15-minute "punish" menu. */
export function practiceFrom(result, opp, controlType) {
  if (!result) return null;
  const command = controlType === "modern" ? result.commandModern : result.command;
  return {
    menuId: "punish",
    title: `${opp.name} に対する ${result.name} の成立確認`,
    steps: [
      `トレーニングで相手キャラを選び、「${opp.name}」をレコードに1つ記録する（公式マニュアル：レコード設定は8個まで）`,
      "再生設定で、そのスロットだけをONにして「レコード再生開始」で再生する",
      `ガードしたら、すぐ「${result.name}」（${command ?? "コマンド未記載"}）で反撃する`,
      "同じ技をガードした後、ダミーがガードを続ける記録でも確認する。位置を変える場合は別の結果として記録する。",
    ],
    success: "10回中8回（既存の15分練習『確定反撃』の仮目標を踏襲。公式の目標値ではありません）",
    verify: `フレーム上の余裕は${result.margin}Fです。実戦で確定するかは、距離とあなたの入力で必ず確認してください。`,
    unverified: ["トレーニングの機種別ボタン名・メニュー階層（実機未確認）"],
  };
}
