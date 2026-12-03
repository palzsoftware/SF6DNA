/**
 * Status of the official frame table used by the analysis tools, and which outputs may be shown as plain facts.
 * The table carries NO patch/version field: only the capture date. The patch is therefore UNCONFIRMED.
 * (Third-party trackers suggest the last balance change before the capture was 2026-10-12 "2.05", with no later balance patch found by 2026-11-04.
 *  This is an inference, not a confirmation: compare with Capcom's official patch notes before changing the status.)
 */
export const FRAME_TABLE = {
  captureDate: "2026-10-23",
  source: "streetfighter.com 公式フレーム表",
  patch: "UNCONFIRMED",
  patchInference: "2.05（2026-10-12）以降・未確認",
} as const;

export type ToolClass = "official_values" | "derived_reference" | "user_input_only" | "hold";

/** What each tool may claim. Only official_values may be presented as the official numbers (with capture date). */
export const TOOL_CLASS: Record<string, { cls: ToolClass; claim: string }> = {
  frames: { cls: "official_values", claim: "公式表の数値の絞り込み・比較（取得日を併記。Patch未確認の注記つき）" },
  search: { cls: "official_values", claim: "名称・コマンドの検索（数値は公式表）" },
  punish: { cls: "derived_reference", claim: "反撃の候補（発生≦ガード時不利）。成立は断定しない" },
  matchup: { cls: "derived_reference", claim: "反撃候補の一覧。成立は断定しない" },
  pressure: { cls: "derived_reference", claim: "割り込み候補。成立は断定しない" },
  oki: { cls: "user_input_only", claim: "入力した起き上がりフレームでの重ね候補" },
  "combo-finder": { cls: "derived_reference", claim: "参考攻略カードの絞り込み（実機未検証）" },
  "combo-calc": { cls: "hold", claim: "補正率は公式データなし。入力した表の参考値のみ。公開しない" },
};
