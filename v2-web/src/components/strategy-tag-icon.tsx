import type { StrategyTagId } from "@/lib/strategy-tags";

// Small inline SVG glyphs (no dependency, no external asset). Decorative: the Japanese label is always shown next to it.
const PATHS: Record<StrategyTagId, string> = {
  throw: "M4 12h10M10 7l5 5-5 5M18 6v12",
  strike: "M12 3l2.2 6.4L21 12l-6.8 2.6L12 21l-2.2-6.4L3 12l6.8-2.6z",
  shimmy: "M3 12h4l2-5 3 10 3-10 2 5h4",
  vjump: "M12 20V6M7 11l5-5 5 5",
  overhead: "M4 8h16M12 8v10M8 14l4 4 4-4",
  low: "M4 16h16M12 6v10M8 10l4-4 4 4",
  fuzzy: "M5 18c0-6 4-10 14-10M15 4l4 4-4 4",
  wait: "M12 6v6l4 2M12 3a9 9 0 100 18 9 9 0 000-18z",
  antiMash: "M5 5l14 14M19 5L5 19",
  pressure: "M4 6h16M4 12h16M4 18h16",
  mixup: "M5 8h10l-3-3M19 16H9l3 3",
  fShiki: "M6 5h12M6 5v14M6 12h8",
  meter: "M4 16a8 8 0 0116 0M12 16l4-6M6 20h12",
  guard: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  parry: "M5 12a7 7 0 0114 0M5 12h14M12 5v14",
  justParry: "M12 3l2 5 5 .5-4 3.5 1.3 5L12 14.4 7.7 17l1.3-5L5 8.5 10 8z",
  punish: "M13 3L5 14h6l-1 7 8-11h-6z",
  interrupt: "M12 3v18M4 12h16M7 7l10 10",
  antiAir: "M12 21V8M6 13l6-7 6 7",
  projectile: "M3 12h10M13 7l5 5-5 5M19 5v14",
  cornerEscape: "M20 4v16M4 12h12M11 7l5 5-5 5",
};

export function StrategyTagIcon({ id, size = 16 }: { id: StrategyTagId; size?: number }) {
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}><path d={PATHS[id]} /></svg>;
}
