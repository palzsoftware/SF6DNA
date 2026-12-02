// Pressure Checker (連係への割り込み) — standalone candidate for Ver.1.4 (stage 2). Pure functions, no I/O.
//
// Question answered: the opponent (attacker) strings moves together and I (defender) block. Between two moves, can I interrupt?
// Frame rule (official frame table only). Let A = the attacker's advantage on block after step i (official block_frame, + = attacker plus),
// S = startup of the attacker's next move, G = S - A.
//   - my move with startup D hits first when D < G, trades when D = G, loses when D > G
//   - G <= 0: the next move arrives while I am still in block stun -> no gap at all
//   - a reversal with invulnerability window [from,to] (counted from its first frame) covers the arrival frame when from <= G <= to
// Not in the official data and therefore NOT decided here: hit-box reach, pushback/spacing, whether the next move actually connects,
// Drive Impact/parry interaction, throw tech windows, human reaction. Cancels are treated as "no gap" (a cancel happens before block stun ends).

import { disadvantageOf, getCharacter } from "./punish-finder.mjs";
import { patchKnown } from "./input-validate.mjs";

export const GAP_LABEL = {
  NO_GAP: "隙なし（次の技が硬直中に届く）",
  FRAME_GAP_CLEAN: "割り込み可（フレーム上、先に当たる技がある）",
  FRAME_GAP_TRADE_ONLY: "相打ち止まり（同じフレームで当たる技まで）",
  NO_INTERRUPT: "隙はあるが、最速の技でも間に合わない",
  FRAME_GAP_RANGE_DEPENDENT: "条件つき（ガード時フレームの幅により、隙なしにも隙ありにもなる）",
  CANCEL: "キャンセル（隙なし・公式データのキャンセル可否に依存）",
  CANCEL_UNVERIFIED: "キャンセル可否が公式データに記載なし（隙なしとは判定しない）",
  UNKNOWN: "判定不能（ガード時フレームまたは発生が公式データにない）",
};
export const OPTION_LABEL = {
  CLEAN: "先に当たる（フレーム上）",
  TRADE: "相打ち",
  INVULN: "無敵で通過（フレーム上）",
  INVULN_STRIKE_THROW: "打撃・投げ無敵で通過（飛び道具は未確認）",
  SITUATIONAL: "ガード位置などで変わる（最小の有利だと不可）",
};

const isGround = (m) => m.type === "NORMAL" || m.type === "SPECIAL" || m.type === "SUPER";
// Reference frame (PR-01): 0 = the first frame the defender can act. G = arrival frame of the next hit on that axis.
//   G < 0 : arrives while still in block stun (before the defender can act)  /  G = 0 : arrives on the SAME frame the defender first acts  /  G > 0 : the defender has G frames of lead.
export const ARRIVAL_LABEL = { BEFORE_ACTIONABLE: "行動できる前に届く", SAME_FRAME: "行動できる最初のフレームと同じフレームに届く（先に動けるとは限らない）", AFTER_ACTIONABLE: "行動できた後に届く" };
const arrivalOf = (g) => (g < 0 ? "BEFORE_ACTIONABLE" : g === 0 ? "SAME_FRAME" : "AFTER_ACTIONABLE");
const hasCancelEvidence = (m) => Boolean(m?.cancel) || (m?.notes ?? []).some((n) => /キャンセル/.test(String(n)));
const reversalLike = (m) => m.windows?.some((w) => (w.kind === "full-invuln" || w.kind === "strike-throw-invuln") && w.from <= 4);

/** Advantage of the attacker after a blocked move (official block_frame). null when not readable. */
export function advantageOf(move) {
  if (!move?.block) return null;
  const d = disadvantageOf(move.block);
  // attacker advantage range: [block.min, block.max] ; defender can rely on the LARGEST advantage as the worst case
  return { worst: move.block.max, best: move.block.min, varies: move.block.min !== move.block.max, conditional: typeof move.blockRaw === "string" && move.blockRaw.includes("※") };
}

function classifyOption(opt, gWorst, gBest, nextMove) {
  // gWorst: gap when the attacker has the largest advantage (hardest for me); gBest: gap when smallest advantage.
  const out = [];
  if (opt.startup !== null) {
    if (opt.startup < gWorst) out.push("CLEAN");
    else if (opt.startup === gWorst) out.push("TRADE");
    else if (opt.startup < gBest) out.push("SITUATIONAL");
  }
  for (const w of opt.windows ?? []) {
    const cover = (g) => w.from <= g && g <= w.to;
    if (w.kind === "full-invuln" && cover(gWorst) && cover(gBest)) { out.push("INVULN"); break; }
    if (w.kind === "strike-throw-invuln" && cover(gWorst) && cover(gBest)) { out.push(/弾/.test(nextMove?.attribute ?? "") ? "SITUATIONAL" : "INVULN_STRIKE_THROW"); break; }
  }
  return out;
}

/**
 * @param q { attacker, defender, steps:[{moveKey, joint?: "link"|"cancel"}], includeAir?, activeForms?: [] }
 *   joint describes how THIS step connects from the previous one (ignored for step 0).
 */
export function analyzePressure(index, q) {
  const atk = getCharacter(index, q.attacker), def = getCharacter(index, q.defender);
  if (!Array.isArray(q.steps) || q.steps.length < 2) throw new Error("steps needs at least 2 moves");
  const steps = q.steps.map((s) => { const m = atk.moves.find((x) => x.key === s.moveKey); if (!m) throw new Error(`unknown attacker move: ${s.moveKey}`); return { ...s, move: m }; });
  const defOptions = def.moves.filter((m) => isGround(m) && m.startup !== null && !(m.cost.form && !(q.activeForms ?? []).includes(m.cost.form)) && !(m.cost.conditional && !/ガード/.test(m.cost.conditional)));
  const fastest = defOptions.filter((m) => m.type === "NORMAL").reduce((a, m) => (a === null || m.startup < a ? m.startup : a), null);
  const gaps = [];
  const warnings = [];
  for (let i = 0; i < steps.length - 1; i++) {
    const cur = steps[i].move, next = steps[i + 1].move, joint = steps[i + 1].joint ?? "link";
    const adv = advantageOf(cur);
    const gap = { from: i + 1, to: i + 2, fromMove: cur.name, toMove: next.name, joint, advantage: adv, nextStartup: next.startup, status: null, G: null, options: [], notes: [] };
    if (joint === "cancel") {
      // PR-03: a cancel joint never uses the non-cancel block advantage (no G / options are computed for it).
      if (hasCancelEvidence(cur)) { gap.status = "CANCEL"; gap.notes.push(cur.cancel ? `公式のキャンセル欄: ${cur.cancel}` : `公式の注記: ${(cur.notes ?? []).filter((n) => /キャンセル/.test(String(n))).join(" / ")}`); }
      else { gap.status = "CANCEL_UNVERIFIED"; gap.notes.push("公式データにキャンセル可の記載がありません。キャンセルできるか・その窓は未確認のため、隙なしとは判定しません。"); }
      gap.notes.push("キャンセルの窓・ヒットストップはこの判定に含みません（ガード時フレームは使っていません）。");
    } else if (!adv || next.startup === null) {
      gap.status = "UNKNOWN"; if (!adv) gap.notes.push(`「${cur.name}」のガード時フレームが公式データにありません`); if (next.startup === null) gap.notes.push(`「${next.name}」の発生が公式データにありません`);
    } else {
      const gWorst = next.startup - adv.worst, gBest = next.startup - adv.best;
      gap.G = { worst: gWorst, best: gBest };
      gap.arrival = { worst: arrivalOf(gWorst), best: arrivalOf(gBest), label: ARRIVAL_LABEL[arrivalOf(gWorst)] };
      for (const mv of [cur, next]) if (/,/.test(String(mv.active ?? ""))) gap.notes.push(`「${mv.name}」は持続が複数区間（${mv.active}）です。多段の最終ガードで有利が定義されるか・どの段をガードするかは公式データになく、判定していません（保留）。`);
      if (adv.conditional) gap.notes.push("ガード時フレームに注記（※）があります。段・持続・距離で値が変わる可能性があり、表の値を確定として扱いません。");
      if (gWorst === 0) gap.notes.push("G=0: 次の打撃は、防御側が行動できる最初のフレームと同じフレームに届きます（G=-1の『行動前に届く』、G=1の『行動後に届く』とは別です）。");
      if (gWorst <= 0 && gBest <= 0) gap.status = "NO_GAP";
      else if (gWorst <= 0) {
        // PR-B: the advantage RANGE straddles tight (G<=0) and open (G>0). Neither "no gap" nor "gap" is established -> conditional, never NO_GAP.
        gap.status = "FRAME_GAP_RANGE_DEPENDENT";
        gap.notes.push(`ガード時フレームが ${adv.best}〜${adv.worst} と幅があり、最大有利では隙なし（G=${gWorst}）、最小有利では隙あり（G=${gBest}）になります。どちらになるかは公式データから確定できないため、隙なしとは判定せず、割り込み候補も出しません。`);
      } else {
        for (const o of defOptions) { const kinds = classifyOption(o, gWorst, gBest, next); if (kinds.length) gap.options.push({ key: o.key, name: o.name, command: o.command, startup: o.startup, kinds, kind: kinds[0], cost: o.cost, defensiveInput: o.cost.conditional ?? null }); }
        const clean = gap.options.some((o) => o.kinds.includes("CLEAN") || o.kinds.includes("INVULN") || o.kinds.includes("INVULN_STRIKE_THROW"));
        const trade = gap.options.some((o) => o.kinds.includes("TRADE"));
        gap.status = clean ? "FRAME_GAP_CLEAN" : trade ? "FRAME_GAP_TRADE_ONLY" : gBest > 0 && gap.options.length ? "FRAME_GAP_CLEAN" : "NO_INTERRUPT";
        if (gap.status === "FRAME_GAP_CLEAN" && !gap.options.some((o) => o.kinds.some((k) => ["CLEAN", "INVULN", "INVULN_STRIKE_THROW"].includes(k)))) gap.status = "NO_INTERRUPT";
        if (adv.varies) gap.notes.push(`ガード時フレームが ${adv.best}〜${adv.worst} と幅があります。確実に使えるのは最大の有利（${adv.worst}）を前提にした判定です。`);
        if (gap.options.some((o) => o.defensiveInput)) gap.notes.push("ドライブリバーサルなどガード中の入力は、Dゲージの消費量が公式データにないため『ゲージがあれば』という条件つきです。");
      }
    }
    gaps.push(gap);
  }
  const verdict = gaps.every((g) => g.status === "NO_GAP" || g.status === "CANCEL") ? "ALL_TIGHT" : gaps.some((g) => g.status === "UNKNOWN" || g.status === "CANCEL_UNVERIFIED" || g.status === "FRAME_GAP_RANGE_DEPENDENT") ? "PARTIAL" : "HAS_GAP";
  if (gaps.some((g) => g.status === "FRAME_GAP_RANGE_DEPENDENT")) warnings.push("ガード時フレームの幅によって隙の有無が変わるつなぎ目があります（条件つき）。全体の判定は一部判定不能（PARTIAL）です。");
  if (gaps.some((g) => g.status === "UNKNOWN")) warnings.push("公式データに値がなく判定できないつなぎ目があります。手入力の値で再判定してください。");
  const dataPatch = patchKnown(index.patch) ? index.patch : null;
  const patchVerified = dataPatch !== null && patchKnown(q.targetPatch) && dataPatch === q.targetPatch;
  if (!patchVerified) warnings.push("フレーム資料のPatchが未照合です（参考タイミング／資料の版未照合）。操作タイプ・Patchを確認してください。");
  warnings.push("『先に当たる』はフレーム上の比較です。判定の強さ・優先関係・無敵・リーチは公式データになく、勝ちを確定しません。多段の最終ガード・持続の先端・距離や姿勢の変化も別に確認が必要です。");
  warnings.push("リーチ・押し返し・ヒット確認は公式データにありません。フレーム上の割り込み可否であり、実戦で必ず通る保証ではありません。");
  return { attacker: q.attacker, defender: q.defender, patch: { data: dataPatch, target: q.targetPatch || null, verified: patchVerified }, defenderFastestNormal: fastest, steps: steps.map((s) => ({ key: s.move.key, name: s.move.name, command: s.move.command, startup: s.move.startup, block: s.move.block, joint: s.joint ?? "link" })), gaps, verdict, warnings };
}

/** Practice link (SF6DNA original): record the opponent's string and practise one interrupt. */
export function practiceFromGap(analysis, gapIndex = 0, optionKey = null) {
  const g = analysis.gaps[gapIndex]; if (!g) return null;
  const opt = g.options.find((o) => o.key === optionKey) ?? g.options.find((o) => ["CLEAN", "INVULN", "INVULN_STRIKE_THROW"].includes(o.kind)) ?? null;
  return {
    menuId: "drive_rush_defense_or_defense", title: `${g.fromMove} → ${g.toMove} の間で割り込む`,
    steps: [
      `トレーニングで相手キャラを選び、「${g.fromMove}」→「${g.toMove}」の連続をレコードに1つ記録する（公式マニュアル：レコード設定は8個まで）`,
      "そのスロットだけをONにして再生し、1回目をガードする",
      opt ? `2つ目が出る前に「${opt.name}」（${opt.command ?? "コマンド未記載"}）を入れて、先に当たるか確認する` : "割り込める技が見つからない場合は、ガードを続けて次の隙を探す",
    ],
    success: "10回中8回（15分練習の仮目標を踏襲。公式の目標値ではありません）",
    verify: g.G ? `フレーム上の隙は ${g.G.worst}F（最小 ${g.G.best}F）です。実戦での成否は距離とあなたの入力で必ず確認してください。` : "フレーム上の判定はできていません。",
    unverified: ["トレーニングの機種別ボタン名・メニュー階層（実機未確認）", "ガード後の間合い（押し返し）"],
  };
}
