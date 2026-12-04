import type { PublicSource } from "@/lib/public-sources";

/** Display-only grouping of sources that already passed the public boundary (list_public_sources). It never adds or reveals a source. */
export const SOURCE_GROUPS = [
  { key: "capcom", label: "CAPCOM公式情報", desc: "カプコンが公開している公式サイト・ガイド・お知らせです。" },
  { key: "frame", label: "フレームデータ", desc: "技の発生・硬直・有利不利などを掲載している資料です。" },
  { key: "command", label: "コマンドリスト", desc: "技の入力方法（コマンド）を掲載している資料です。" },
  { key: "update", label: "アップデート情報", desc: "パッチノートなど、ゲームの変更点の資料です。" },
  { key: "tournament", label: "大会公式情報", desc: "大会の運営元・公式配信などの資料です。" },
  { key: "guide", label: "攻略情報・参考動画", desc: "攻略記事や参考動画です。公式情報ではなく、内容の検証は別途行います。" },
  { key: "other", label: "その他の参照先", desc: "上のどれにも当てはまらない参照先です。" },
] as const;
export type SourceGroupKey = (typeof SOURCE_GROUPS)[number]["key"];

const TOURNAMENT = /SFL|CAPCOM CUP|Capcom Pro Tour|\bCPT\b|\bEVO\b|Red Bull Kumite|大会|トーナメント|Tournament/i;

export function sourceGroupOf(s: Pick<PublicSource, "sourceType" | "reliabilityLevel" | "title" | "publisher">): SourceGroupKey {
  const t = s.sourceType;
  const official = s.reliabilityLevel === "official" || s.reliabilityLevel === "primary" || t.startsWith("official");
  if (t === "official_patch" || t === "official_patch_notes") return "update";
  if (t === "official_movelist") return "command";
  if (t === "official_frame_data" || t === "frame_data" || t === "frame_database" || t === "community_frame_database") return "frame";
  if (official && TOURNAMENT.test(`${s.title} ${s.publisher ?? ""}`)) return "tournament";
  if (t === "official" || t === "official_guide") return "capcom";
  if (/guide|article|note|video|community|wiki/.test(t)) return "guide";
  return "other";
}

export function groupPublicSources(list: readonly PublicSource[]) {
  const by = new Map<SourceGroupKey, PublicSource[]>();
  for (const s of list) by.set(sourceGroupOf(s), [...(by.get(sourceGroupOf(s)) ?? []), s]);
  return SOURCE_GROUPS.filter(g => by.has(g.key)).map(g => ({ ...g, sources: by.get(g.key)! }));
}
