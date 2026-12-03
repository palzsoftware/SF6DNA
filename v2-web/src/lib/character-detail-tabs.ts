export const CHARACTER_DETAIL_TABS = [
  { key: "overview", label: "概要" },
  { key: "moves", label: "技一覧" },
  { key: "combos", label: "コンボ" },
  { key: "setplay", label: "セットプレイ" },
  { key: "sequences", label: "連携" },
  { key: "counters", label: "対策" },
  { key: "players", label: "選手" },
  { key: "videos", label: "動画" },
] as const;
export type CharacterDetailTab = (typeof CHARACTER_DETAIL_TABS)[number]["key"];

/** Unknown / missing values fall back to the overview. */
export function normalizeCharacterTab(value: string | string[] | undefined): CharacterDetailTab {
  const raw = Array.isArray(value) ? value[0] : value;
  return CHARACTER_DETAIL_TABS.find((tab) => tab.key === raw)?.key ?? "overview";
}

/** Old in-page anchors (one long page) -> the tab that now contains them. */
export const LEGACY_ANCHOR_TAB: Readonly<Record<string, CharacterDetailTab>> = {
  "character-first-steps": "overview",
  "pilot-overview": "overview",
  sources: "overview",
  "pilot-moves": "moves",
  "pilot-combos": "combos",
  "pilot-setplay": "setplay",
  "pilot-sequences": "sequences",
  "pilot-counters": "counters",
  "character-players": "players",
  "character-videos": "videos",
};
