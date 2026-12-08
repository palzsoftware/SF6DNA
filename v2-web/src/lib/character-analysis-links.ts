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
  return null;
}

export type ToolReturnLink = { href: string; label: string };

/**
 * Links shown under an analysis-tool result: back to the character tab the result relates to, and on to the 15-minute practice.
 * Navigation only: no data is added. The tool pages themselves are Preview/Development only, so these links never appear in Production.
 */
export function toolReturnLinks(kind: "punish" | "combo", slug: string): ToolReturnLink[] {
  if (!SLUG.test(slug)) return [];
  const s = encodeURIComponent(slug);
  const tab = kind === "punish" ? "counters" : "combos";
  const tabLabel = kind === "punish" ? "このキャラの対策ページを見る" : "このキャラのコンボページを見る";
  return [{ href: `/characters/${s}?tab=${tab}`, label: tabLabel }, { href: "/me/training", label: "15分練習で試す" }];
}
