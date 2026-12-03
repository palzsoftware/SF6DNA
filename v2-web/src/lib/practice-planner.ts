/**
 * Ver.1.1 Practice Planner の基礎（純粋関数）。
 *
 * 学習ロードマップと進捗から、1回分（既定15分）の練習メニューを最大3枠で組む。
 * - 既存の「今日の15分練習」（Daily15）と同じ15分・3枠の考え方を使うが、Daily15のデータや選び方は変更しない。
 * - 枠1: 診断の改善フォーカスに対応する区分の未完了項目（無ければ、まだ終わっていない最初の段の項目）。
 * - 枠2: 未完了の基本コンボ（無ければ、まだ終わっていない別の段の項目）。
 * - 枠3: 振り返り（固定の確認文。キャラ固有の攻略は書かない）。
 * - 未検証の項目は選ばない（確認用表示で並んでいても、練習メニューには入れない）。
 * - 乱数は使わない（同じ入力なら同じ結果）。
 */
import type { CharacterLearningRoadmap, LearningItem, GenericCheck, LearningStageId } from "@/lib/character-learning-roadmap";

export type PlannerBlock = {
  slot: number;
  minutes: number;
  /** 学習項目の key。振り返りは "review"。 */
  key: string;
  title: string;
  stageId: LearningStageId | "review";
  reason: string;
};

export type PracticePlan = { totalMinutes: number; blocks: PlannerBlock[]; note: string };

export const PLANNER_NOTE = "時間配分はSF6DNA独自の目安で、ゲーム公式の基準ではありません。";

type Candidate = { key: string; title: string; stageId: LearningStageId; area?: string };

function candidates(roadmap: CharacterLearningRoadmap, done: ReadonlySet<string>): Candidate[] {
  const list: Candidate[] = [];
  for (const stage of roadmap.stages) {
    for (const item of stage.items as LearningItem[]) {
      if (!item.unverified && !done.has(item.key)) list.push({ key: item.key, title: item.title, stageId: stage.id, area: item.area });
    }
    for (const g of (stage.generic ?? []) as GenericCheck[]) {
      if (!done.has(g.key)) list.push({ key: g.key, title: g.text, stageId: stage.id, area: g.area });
    }
  }
  return list;
}

export function planPracticeSession(roadmap: CharacterLearningRoadmap, done: ReadonlySet<string>, options: { minutes?: number } = {}): PracticePlan {
  const total = Math.min(60, Math.max(9, Math.round(options.minutes ?? 15)));
  const pool = candidates(roadmap, done);
  const used = new Set<string>();
  const take = (pred: (c: Candidate) => boolean) => {
    const found = pool.find((c) => !used.has(c.key) && pred(c));
    if (found) used.add(found.key);
    return found ?? null;
  };

  const first = (roadmap.recommendedArea && take((c) => c.area === roadmap.recommendedArea))
    || (roadmap.recommendedStage && take((c) => c.stageId === roadmap.recommendedStage))
    || take(() => true);
  const second = take((c) => c.stageId === "basic_combos") || take((c) => c.stageId !== first?.stageId) || take(() => true);
  // 15分=2枠（従来どおり）、30分=3枠、60分=5枠。追加枠は未完了の項目を段階の異なるものから順に選ぶ。
  const mainSlots = total <= 20 ? 2 : total <= 40 ? 3 : 5;
  const picked = [first, second].filter((c): c is Candidate => c !== null);
  while (picked.length < mainSlots) {
    const next = take((c) => !picked.some((p) => p.stageId === c.stageId)) || take(() => true);
    if (!next) break;
    picked.push(next);
  }

  const reviewMinutes = Math.max(3, Math.round(total / 5));
  const mainMinutes = total - reviewMinutes;
  const each = picked.length ? Math.floor(mainMinutes / picked.length) : 0;

  const blocks: PlannerBlock[] = picked.map((c, i) => ({
    slot: i + 1,
    minutes: i === picked.length - 1 ? mainMinutes - each * (picked.length - 1) : each,
    key: c.key,
    title: c.title,
    stageId: c.stageId,
    reason: i === 0 && roadmap.recommendedArea && c.area === roadmap.recommendedArea
      ? "診断結果の優先課題に近い項目です"
      : c.stageId === "basic_combos" ? "まだ完了していない基本コンボです" : "まだ完了していない項目です",
  }));
  blocks.push({
    slot: picked.length + 1, minutes: picked.length ? reviewMinutes : total, key: "review", title: "できたこと・できなかったことを1つずつ書き出す",
    stageId: "review", reason: "次回の練習を決めるための振り返りです",
  });
  return { totalMinutes: total, blocks, note: PLANNER_NOTE };
}
