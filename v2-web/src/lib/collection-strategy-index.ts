import "server-only";
import cards from "@/lib/strategy-research-cards-20261118.json";
import type { StrategyCategory, StrategyIndex } from "@/lib/collection-view";

/** id -> character + category for the reviewed strategy cards (small, server-built, passed to the client as plain data). */
export function collectionStrategyIndex(): StrategyIndex {
  const out: Record<string, { characterSlug: string; category: StrategyCategory }> = {};
  for (const c of cards as { id: string; characterSlug: string; category: StrategyCategory }[]) out[c.id] = { characterSlug: c.characterSlug, category: c.category };
  return out;
}
