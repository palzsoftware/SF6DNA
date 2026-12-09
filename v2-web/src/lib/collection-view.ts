import type { CollectionItem } from "@/lib/personal-extras";

/**
 * Display-only organisation of saved Collection items. Nothing is written and no id is changed:
 * every strategy child route is saved as kind "combo" with the strategy card id; the card's own category decides the group.
 */
export type StrategyCategory = "combo" | "setplay" | "pressure" | "counter";
export type StrategyIndex = Readonly<Record<string, { characterSlug: string; category: StrategyCategory }>>;
export const STRATEGY_TAB: Record<StrategyCategory, string> = { combo: "combos", setplay: "setplay", pressure: "sequences", counter: "counters" };

export const COLLECTION_GROUPS = [
  { key: "combo", label: "コンボ" }, { key: "setplay", label: "セットプレイ" }, { key: "pressure", label: "連携" }, { key: "counter", label: "対策" },
  { key: "move", label: "技" }, { key: "video", label: "動画" }, { key: "player", label: "Player" }, { key: "character", label: "キャラクター" },
] as const;
export type CollectionGroupKey = (typeof COLLECTION_GROUPS)[number]["key"];
export type CollectionEntry = { item: CollectionItem; href: string | null; hint: string | null };

const SLUG = /^[a-z0-9-]+$/;
const MOVE_REF = /^[a-z0-9-]+:(web|sha):[a-z0-9]{1,40}$/;
const ROUTE_ID = /^[A-Za-z0-9:_.-]{1,120}$/;
export function entryFor(item: CollectionItem, index: StrategyIndex): { group: CollectionGroupKey; href: string | null; hint: string | null } {
  if (item.kind === "combo") {
    const card = index[item.ref];
    if (!card) return { group: "combo", href: null, hint: null };
    // The saved child route is opened directly: ?tab=<category tab>#route-<id> selects that child on arrival.
    const href = SLUG.test(card.characterSlug) && ROUTE_ID.test(item.ref) ? `/characters/${card.characterSlug}?tab=${STRATEGY_TAB[card.category]}#route-${encodeURIComponent(item.ref)}` : null;
    return { group: card.category, href, hint: card.characterSlug };
  }
  if (item.kind === "character" && SLUG.test(item.ref)) return { group: "character", href: `/characters/${item.ref}`, hint: item.ref };
  if (item.kind === "player" && SLUG.test(item.ref)) return { group: "player", href: `/players/${item.ref}`, hint: null };
  if (item.kind === "video" && SLUG.test(item.ref)) return { group: "video", href: `/videos/${item.ref}`, hint: null };
  // Saved from the Preview-only frame table: open that row in the comparison view (the page is 404 in Production, where such items cannot be created).
  if (item.kind === "move" && MOVE_REF.test(item.ref)) return { group: "move", href: `/tools/frames?cmp=${encodeURIComponent(item.ref)}`, hint: item.ref.split(":")[0] };
  return { group: item.kind, href: null, hint: null };
}

/** Groups in the fixed display order; empty groups are omitted. Items keep newest-first order inside a group. */
export function collectionGroups(items: readonly CollectionItem[], index: StrategyIndex) {
  const sorted = [...items].sort((a, b) => (b.addedAt > a.addedAt ? 1 : b.addedAt < a.addedAt ? -1 : 0));
  const byGroup = new Map<CollectionGroupKey, CollectionEntry[]>();
  for (const item of sorted) {
    const e = entryFor(item, index);
    byGroup.set(e.group, [...(byGroup.get(e.group) ?? []), { item, href: e.href, hint: e.hint }]);
  }
  return COLLECTION_GROUPS.filter((g) => byGroup.has(g.key)).map((g) => ({ ...g, entries: byGroup.get(g.key)! }));
}
