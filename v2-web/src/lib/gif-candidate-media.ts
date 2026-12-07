import type { DevicePreviewMoveMotionMedia } from "@/lib/device-preview";

export type GifCandidateRow = { characterSlug: string; moveId: string; moveSlug: string; officialKey: string; file: string; sha256: string; bytes: number; qa: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SAFE_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.gif$/;

/** The base URL must be https (or loopback) with no credentials, query or fragment. */
export function candidateBaseUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(loopback && url.protocol === "http:")) return null;
    if (url.username || url.password || url.search || url.hash) return null;
    return `${url.origin}${url.pathname.replace(/\/$/, "")}`;
  } catch { return null; }
}

/**
 * Preview-only candidate media for move cards. Rows are existing QA-passed clips (not published, no approval; rights reply pending).
 * Shown only when VERCEL_ENV=preview or a loopback dev host AND GIF_CANDIDATE_BASE_URL is configured; never in Production.
 * Only exact moveId + moveSlug matches are used; nothing is matched by name.
 */
export function gifCandidateMedia(
  rows: readonly GifCandidateRow[], characterSlug: string, moves: ReadonlyArray<{ id: string; slug: string }>,
  env: Record<string, string | undefined>,
): Map<string, DevicePreviewMoveMotionMedia> {
  const result = new Map<string, DevicePreviewMoveMotionMedia>();
  if (env.VERCEL_ENV === "production") return result;
  if (env.VERCEL_ENV && env.VERCEL_ENV !== "preview") return result;
  const base = candidateBaseUrl(env.GIF_CANDIDATE_BASE_URL);
  if (!base || !/^[a-z0-9-]+$/.test(characterSlug)) return result;
  const slugById = new Map(moves.map((m) => [m.id, m.slug]));
  for (const row of rows) {
    if (row.characterSlug !== characterSlug || result.has(row.moveId)) continue;
    if (!UUID.test(row.moveId) || slugById.get(row.moveId) !== row.moveSlug) continue;
    if (!SAFE_FILE.test(row.file) || !/^[a-f0-9]{64}$/.test(row.sha256)) continue;
    result.set(row.moveId, {
      id: `gif-candidate-${row.moveId}`, moveId: row.moveId, mediaType: "gif",
      mediaUrl: `${base}/${row.characterSlug}/${row.file}`, posterUrl: null, sourceUrl: null, sourceLabel: null,
      status: "candidate_unapproved", displayOrder: null,
    });
  }
  return result;
}
