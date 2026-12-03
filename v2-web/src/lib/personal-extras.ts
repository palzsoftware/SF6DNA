/**
 * Weak matchups (苦手キャラ) and Collection — on-device personal data, additive to the existing contracts.
 *
 * - Separate keys, same owner scoping as personalization-storage:  sf6dna_v3_{guest|user_<uid>}_{weak_matchups|collection_items}
 * - favorite_characters / character_status / rank_history are NOT touched, read or migrated.
 * - Unreadable or malformed stored data is never overwritten by a write (same rule as readForMutation).
 * - No DB, no network.
 */
import type { PersonalOwner } from "@/lib/personalization-storage";

export const WEAK_KIND = "weak_matchups";
export const COLLECTION_KIND = "collection_items";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,79}$/;
export const MAX_NOTE = 200;
export const MAX_COLLECTION = 500;
export const COLLECTION_KINDS = ["character", "move", "combo", "video", "player"] as const;
export type CollectionKind = (typeof COLLECTION_KINDS)[number];

export type WeakMatchup = { note: string; updatedAt: string };
export type WeakMatchups = Record<string, WeakMatchup>;
export type CollectionItem = { id: string; kind: CollectionKind; ref: string; label: string; addedAt: string };

function keyFor(owner: PersonalOwner | null, kind: string): string | null {
  if (owner === "guest") return `sf6dna_v3_guest_${kind}`;
  const id = owner?.startsWith("uid:") ? owner.slice(4) : null;
  return id && UUID_RE.test(id) ? `sf6dna_v3_user_${id.toLowerCase()}_${kind}` : null;
}
function store(): Storage | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage; } catch { return null; }
}

export function parseWeakMatchups(raw: string | null): WeakMatchups | null {
  if (raw === null) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const out: WeakMatchups = {};
    for (const [slug, e] of Object.entries(v)) {
      const x = e as Partial<WeakMatchup> | null;
      if (!SLUG_RE.test(slug) || !x || typeof x.note !== "string" || x.note.length > MAX_NOTE || typeof x.updatedAt !== "string") return null;
      out[slug] = { note: x.note, updatedAt: x.updatedAt };
    }
    return out;
  } catch { return null; }
}

/** Page path for a saved item, or null when the kind has no plain-slug page (move/combo refs are not page slugs). */
export function collectionHref(kind: CollectionKind, ref: string): string | null {
  if (!/^[a-z0-9-]+$/.test(ref)) return null;
  if (kind === "character") return `/characters/${ref}`;
  if (kind === "player") return `/players/${ref}`;
  if (kind === "video") return `/videos/${ref}`;
  return null;
}

export function collectionItemId(kind: CollectionKind, ref: string) { return `${kind}:${ref}`; }
function isItem(x: unknown): x is CollectionItem {
  const i = x as Partial<CollectionItem> | null;
  return !!i && typeof i.id === "string" && (COLLECTION_KINDS as readonly string[]).includes(i.kind as string) && typeof i.ref === "string" &&
    i.ref.length > 0 && i.ref.length <= 120 && i.id === `${i.kind}:${i.ref}` && typeof i.label === "string" && i.label.length <= 80 && typeof i.addedAt === "string";
}
export function parseCollection(raw: string | null): CollectionItem[] | null {
  if (raw === null) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) && v.length <= MAX_COLLECTION && v.every(isItem) && new Set(v.map((i) => i.id)).size === v.length ? v : null;
  } catch { return null; }
}

export function readWeakMatchups(owner: PersonalOwner | null): WeakMatchups {
  const k = keyFor(owner, WEAK_KIND), s = store();
  return k && s ? parseWeakMatchups(s.getItem(k)) ?? {} : {};
}
export function setWeakMatchup(owner: PersonalOwner | null, slug: string, note: string | null, now: Date = new Date()): boolean {
  const k = keyFor(owner, WEAK_KIND), s = store();
  if (!k || !s || !SLUG_RE.test(slug) || (note !== null && (typeof note !== "string" || note.length > MAX_NOTE))) return false;
  const cur = parseWeakMatchups(s.getItem(k));
  if (!cur) return false; // unreadable data is never overwritten
  if (note === null) delete cur[slug]; else cur[slug] = { note, updatedAt: now.toISOString() };
  try { s.setItem(k, JSON.stringify(cur)); return true; } catch { return false; }
}

export function readCollection(owner: PersonalOwner | null): CollectionItem[] {
  const k = keyFor(owner, COLLECTION_KIND), s = store();
  return k && s ? parseCollection(s.getItem(k)) ?? [] : [];
}
export function toggleCollectionItem(owner: PersonalOwner | null, item: { kind: CollectionKind; ref: string; label: string }, now: Date = new Date()): "added" | "removed" | "error" {
  const k = keyFor(owner, COLLECTION_KIND), s = store();
  if (!k || !s) return "error";
  const cur = parseCollection(s.getItem(k));
  if (!cur) return "error";
  const id = collectionItemId(item.kind, item.ref);
  const exists = cur.some((i) => i.id === id);
  const next = exists ? cur.filter((i) => i.id !== id) : [...cur, { id, kind: item.kind, ref: item.ref, label: item.label.slice(0, 80), addedAt: now.toISOString() }];
  if (!exists && (!isItem(next[next.length - 1]) || next.length > MAX_COLLECTION)) return "error";
  try { s.setItem(k, JSON.stringify(next)); return exists ? "removed" : "added"; } catch { return "error"; }
}
