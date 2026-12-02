// Oki Finder (起き攻め検索) — standalone candidate. Pure functions, no I/O.
//
// The official frame table has NO knockdown/wake-up timing. This tool therefore needs one USER-MEASURED number per setup:
//   W = the frame (counted from the attacker's first actionable frame = frame 1) on which the defender's wake-up attack/guard can first be hit.
// Nothing here ships a built-in W; verifyWakeup() turns repeated measurements into a status like combo-calc's verifyRuleset (never VERIFIED automatically).
//
// For an attacker move with active frames [a1,a2] (official "active", absolute from the move's first frame) started after waiting d frames:
//   it can hit the wake-up frame when a1+d <= W <= a2+d.
//   depth = W-(a1+d) (0 = first active frame; >=1 = "meaty", the hit lands later in the active window)
//   on block the official block frame assumes the first active frame, so a meaty block advantage ≈ block + depth (APPROXIMATION, flagged).

import { validateWakeFrame, validateInteger } from "./input-validate.mjs";

export const OKI_STATUS = { USER_INPUT: "USER_INPUT", CANDIDATE: "CANDIDATE", VERIFIED: "VERIFIED" };

/**
 * Explicit HOLD items (OK-03 / PR-04). Nothing here is decided or implemented; results carry the text so no verdict is implied.
 *  - safeJump: 詐欺飛び needs an AIR attack (landing guard-able frame) plus the defender reversal arrival; the official table has neither -> HOLD.
 *    A late active hit of a GROUNDED move is a 持続重ね (meaty) and is never called 詐欺飛び.
 */
export const OKI_HOLDS = Object.freeze({
  safeJump: "詐欺飛び（空中技を重ねて着地後にガードする形）は保留（HOLD）です。公式データに着地後に防御できる時点と、相手の無敵技が実際に届くフレームがないため、この検索では判定しません。地上技の持続重ねを詐欺飛びとは呼びません。",
  multiSegment: "持続が複数区間の技は保留（HOLD）です。区間ごとのガード有利・多段の最終ガードは公式データにありません。",
});

export function parseActive(raw) {
  if (typeof raw !== "string") return null;
  const m = raw.match(/^(\d+)(?:-(\d+))?$/);
  if (!m) return null;
  const a1 = Number(m[1]), a2 = m[2] ? Number(m[2]) : a1;
  return a2 >= a1 ? { a1, a2 } : null;
}

/** @param q { attacker, wakeFrame:W, maxDelay?:30, includeSpecial?:false, minDepth?:0 } */
export function findOki(index, q) {
  const ch = (index.characters ?? index)[q.attacker];
  if (!ch) throw new Error(`unknown character: ${q.attacker}`);
  const W = validateWakeFrame(q.wakeFrame); // integer only, throws (整数) on 5.5 / NaN / out of range
  if (W === undefined || W < 1) throw new Error("wakeFrame must be a positive integer (user-measured)・起き上がりフレームは1以上の整数で入力してください");
  const maxDelay = validateInteger(q.maxDelay, "待ちフレーム上限", { min: 0, max: 120 }) ?? 30;
  const results = [], skipped = { noActive: 0, noStartup: 0, multiSegment: 0 };
  for (const m of ch.moves) {
    if (!(m.type === "NORMAL" || (q.includeSpecial && m.type === "SPECIAL"))) continue;
    if (m.cost?.form || m.cost?.conditional) continue;
    const act = parseActive(m.active);
    if (!act) { if (/,/.test(String(m.active ?? ""))) skipped.multiSegment++; else skipped.noActive++; continue; } // multi-segment "a-b, c-d" is HOLD (see OKI_HOLDS)
    if (m.startup === null) { skipped.noStartup++; continue; }
    // smallest delay d>=0 such that the move is active on W; also the latest (deepest) one
    const dMin = Math.max(0, W - act.a2), dMax = W - act.a1;
    if (dMax < 0 || dMin > dMax || dMin > maxDelay) continue;
    const depthMin = W - (act.a1 + Math.min(dMax, maxDelay)), depthMax = W - (act.a1 + dMin);
    if (depthMax < (q.minDepth ?? 0)) continue;
    const blk = m.block ? { min: m.block.min + depthMin, max: m.block.max + depthMax } : null;
    results.push({
      key: m.key, name: m.name, command: m.command, startup: m.startup, active: act,
      delayRange: { min: dMin, max: Math.min(dMax, maxDelay) }, depthRange: { min: depthMin, max: depthMax },
      blockAdvantageApprox: blk, damage: m.damage ?? null,
      // OK-01: delay < delayRange.min => the active window ends before W (too early); delay > delayRange.max => it starts after W (too late).
      timing: { tooEarlyIfDelayBelow: dMin, tooLateIfDelayAbove: Math.min(dMax, maxDelay), reference: "起き上がり側の最初のフレーム基準（W）" },
      approximate: true, distanceVerified: false, // OK-02: duration is not distance; reach / hitbox / position-dependent travel are not judged.
      note: depthMax >= 1 ? "遅らせて持続に重ねる（持続重ね・地上技）" : "最速で重ねる形",
    });
  }
  results.sort((a, b) => (b.blockAdvantageApprox?.max ?? -99) - (a.blockAdvantageApprox?.max ?? -99));
  return {
    attacker: q.attacker, wakeFrame: W, status: OKI_STATUS.USER_INPUT, results, skipped, holds: OKI_HOLDS,
    warnings: [
      "起き上がりのタイミング W は公式データになく、入力された実測値です。キャラ・ダウンの種類・受け身の有無で変わります。",
      "遅らせて当てた場合のガード有利は『公式ガード時フレーム＋当たりの深さ』の近似です。実機で確認してください。",
      "技のリーチ、移動距離、相手のリバーサル・投げ抜けは判定していません。所要フレームと実際の距離は別です（中央／端・受け身の種類・前ステップや移動技・相手の立ち位置で変わります）。",
      "『持続重ね』は時間上の候補です。ゲーム内では通常ガードと、指定のリバーサルの両方で確認してください。無敵技の種類・範囲・発生が違えば結果も変わります。",
      OKI_HOLDS.safeJump,
      ...(skipped.multiSegment ? [`${skipped.multiSegment}件の技は持続が複数区間（例: 11-13, 23-25）のため、この検索では扱いません（保留: 区間ごとのガード有利・多段の最終ガードは公式データにありません）。`] : []),
    ],
  };
}

/**
 * Turn repeated wake-up measurements into a status. Never VERIFIED automatically.
 * Each entry is a frame number (legacy) or { frame, id?, session?, patch?, condition?, result?: "success"|"fail" }.
 *  - entries with the same id are one observation (exact repeats are ignored; a conflicting repeat is reported)
 *  - bare numbers all belong to ONE anonymous session; identical repeats from a single session never reach CANDIDATE
 *  - entries are grouped by (patch, condition); only a group with >=5 distinct observations from >=2 sessions all equal can be CANDIDATE
 *  - a failure entry (result:"fail") is kept separately and blocks CANDIDATE for its own group; groups are never mixed
 */
export function verifyWakeup(obs) {
  const entries = (obs ?? []).map((o, i) => (typeof o === "number" ? { frame: o, session: "(anonymous)", anon: true, n: i } : { ...o, n: i }))
    .filter((e) => Number.isInteger(e.frame) && e.frame >= 1);
  if (entries.length === 0) return { status: OKI_STATUS.USER_INPUT, wakeFrame: null, reason: "実測がありません" };
  const seen = new Map(); const duplicates = []; const conflicts = [];
  for (const e of entries) {
    if (e.id === undefined || e.id === null) { seen.set(`#${e.n}`, e); continue; }
    const prev = seen.get(`id:${e.id}`);
    if (!prev) seen.set(`id:${e.id}`, e);
    else if (prev.frame === e.frame && (prev.session ?? null) === (e.session ?? null) && (prev.result ?? "success") === (e.result ?? "success")) duplicates.push(e.id);
    else conflicts.push(e.id);
  }
  const unique = [...seen.values()];
  const groups = new Map();
  for (const e of unique) { const k = `${e.patch ?? "?"}|${e.condition ?? "?"}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
  const mixed = groups.size > 1;
  const perGroup = [...groups.entries()].map(([key, es]) => {
    const fails = es.filter((e) => e.result === "fail").length;
    const ok = es.filter((e) => e.result !== "fail");
    const counts = new Map(); for (const x of ok) counts.set(x.frame, (counts.get(x.frame) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    const sessions = new Set(ok.map((e) => e.session ?? "(anonymous)")).size;
    return { key, observations: es.length, successes: ok.length, failures: fails, sessions, mode: top ? top[0] : null, modeCount: top ? top[1] : 0, allSame: top ? top[1] === ok.length : false };
  });
  const main = [...perGroup].sort((a, b) => b.observations - a.observations)[0];
  const base = { wakeFrame: main.mode, groups: perGroup, duplicateIdsIgnored: duplicates, idConflicts: conflicts, independentObservations: unique.length };
  const incomplete = unique.some((e) => !(typeof e.patch === "string" && e.patch.trim() !== "" && typeof e.condition === "string" && e.condition.trim() !== ""));
  const candidate = !incomplete && !mixed && conflicts.length === 0 && main.failures === 0 && main.successes >= 5 && main.allSame && main.sessions >= 2;
  if (candidate) return { ...base, status: OKI_STATUS.CANDIDATE, reason: `${main.successes}回すべて同じ値（${main.sessions}セッション）。この条件だけの候補で、公式の確認ではありません（VERIFIEDは手動）` };
  const why = incomplete ? "Patchと条件（対象キャラ・相手・ダウン技・受け身・位置など）が記録されていない実測は、候補にしません" : mixed ? "Patch・条件が異なる実測が混ざっています（グループごとに別に扱います）" : conflicts.length ? "同じIDで内容が異なる実測があります" : main.failures ? "失敗の実測があります（別条件のリバーサル等と混ぜずに記録してください）"
    : main.successes < 5 ? "5回未満のため候補にしません" : main.sessions < 2 ? "同一セッションの繰り返しだけでは候補にしません（別セッションでの再現が必要）" : `値がばらついています（最頻値 ${main.modeCount}/${main.successes}）`;
  return { ...base, status: OKI_STATUS.USER_INPUT, reason: why };
}

export function practiceFromOki(r, item) {
  return {
    menuId: "setplay_oki", title: `${item.name} を起き攻めで重ねる`,
    steps: [
      "トレーニングでダウンさせる状況を作る（再現できる技・位置を固定）",
      `起き上がりに合わせて「${item.name}」（${item.command ?? "コマンド未記載"}）を、発生後${item.delayRange.min}〜${item.delayRange.max}F待って出す`,
      "ガード/ヒットで当たりの深さ（有利フレーム）が想定通りか表示で確認する",
    ],
    success: "10回中8回（仮目標。公式の目標値ではありません）",
    verify: `想定: 起き上がり ${r.wakeFrame}F目に当たる深さ ${item.depthRange.min}〜${item.depthRange.max}F`,
    unverified: ["起き上がりフレームの実測", "リーチ・間合い", "相手のリバーサル"],
  };
}
