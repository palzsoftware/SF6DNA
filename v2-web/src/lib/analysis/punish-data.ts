import "server-only";
import canon from "@/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json";
import ids from "@/data/character-videos/character-ids.json";
import { buildFrameIndex } from "./build-frame-index.mjs";

let cached: ReturnType<typeof buildFrameIndex> | null = null;

/** Official-TXT frame index. Arjun stays out until the public guard is lifted. */
export function getFrameIndex() {
  if (cached) return cached;
  const index = buildFrameIndex(canon, ids);
  delete index.characters.arjun;
  cached = index;
  return index;
}

export function characterOptions() {
  return (Object.values(getFrameIndex().characters) as { slug: string; name: string }[]).map((c) => ({ slug: c.slug, name: c.name }));
}
