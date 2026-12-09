import type { CharacterDetailTab } from "@/lib/character-detail-tabs";

export type CharacterAnalysisLink = { href: string; label: string; note: string };

const SLUG = /^[a-z0-9-]{1,40}$/;

/**
 * Preview-only shortcut from a character tab to the matching analysis tool, pre-filled with the character.
 * Returns null unless the analysis preview is allowed (never in Production) and the slug is a plain slug.
 * Results of the tools are reference values (frame table Patch unconfirmed); no strategy data is added here.
 */
export function characterAnalysisLink(tab: CharacterDetailTab, slug: string, previewAllowed: boolean): CharacterAnalysisLink | null {
  if (!previewAllowed || !SLUG.test(slug)) return null;
  const s = encodeURIComponent(slug);
  if (tab === "counters") return { href: `/tools/punish?defender=${s}`, label: "このキャラの技への確定反撃を検索（プレビュー）", note: "公式フレーム表の数値から反撃候補を比較します。対応Patchは未確認で、結果は参考値です。" };
  if (tab === "combos") return { href: `/tools/combo-calc?character=${s}`, label: "このキャラのコンボダメージを計算（プレビュー）", note: "公式表の基礎ダメージの合計を出します。補正率は未検証の参考値です。" };
  if (tab === "setplay") return { href: `/tools/oki?attacker=${s}`, label: "このキャラの起き攻めを検索（プレビュー）", note: "起き上がりフレームを自分で入力して、重ねられる技を探します。結果は参考値で、実機での確認が必要です。" };
  if (tab === "sequences") return { href: `/tools/pressure?attacker=${s}`, label: "このキャラの連携の隙を調べる（プレビュー）", note: "技を2手以上選び、つなぎ目に相手が割り込める隙があるかを調べます。結果は参考値です。" };
  return null;
}

export type ToolReturnLink = { href: string; label: string };

/**
 * Links shown under an analysis-tool result: back to the character tab the result relates to, and on to the 15-minute practice.
 * Navigation only: no data is added. The tool pages themselves are Preview/Development only, so these links never appear in Production.
 */
export function toolReturnLinks(kind: "punish" | "combo" | "oki" | "pressure", slug: string): ToolReturnLink[] {
  if (!SLUG.test(slug)) return [];
  const s = encodeURIComponent(slug);
  const TABS = { punish: ["counters", "このキャラの対策ページを見る"], combo: ["combos", "このキャラのコンボページを見る"], oki: ["setplay", "このキャラのセットプレイページを見る"], pressure: ["sequences", "このキャラの連携ページを見る"] } as const;
  const [tab, tabLabel] = TABS[kind];
  return [{ href: `/characters/${s}?tab=${tab}`, label: tabLabel }, { href: "/me/training", label: "今日の15分練習を見る（診断にもとづく練習）" }];
}
