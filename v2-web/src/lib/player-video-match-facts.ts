import rawFacts from "../data/player-research/video-match-facts.json";

/**
 * Confirmed per-match facts for a player's video. This is the ONLY source for the opponent-character search:
 * nothing here is inferred from a title or a free-text reason. A fact is accepted only with a confirmation basis
 * that someone actually checked in the video (or the on-screen overlay). Title-only / metadata-only rows are rejected.
 * Own character and opponent character are separate fields so they can be searched independently.
 */
export const ACCEPTED_FACT_BASES = ["video_confirmed", "official_overlay", "official_metadata"] as const;
export type MatchFactBasis = (typeof ACCEPTED_FACT_BASES)[number];
/**
 * official_metadata = an OFFICIAL channel's single-match title names both players and both characters. It is NOT video-confirmed:
 * it is stored and shown as its own tier. It needs the exact title text (titleEvidence), the opponent's name, and exactly one fact per video.
 */
export const BASIS_LABEL: Record<MatchFactBasis, string> = {
  video_confirmed: "映像で確認済み", official_overlay: "公式画面表示で確認済み", official_metadata: "公式の題名で確認（映像は未確認）",
};
export const OFFICIAL_CHANNELS: readonly string[] = ["Capcom Fighters JP"];
export type PlayerVideoCategory = "ranked_replay" | "tournament" | "sfl" | "long_set" | "guide" | "stream_archive";

export type PlayerVideoMatchFact = {
  youtubeId: string;
  playerSlug: string;
  /** Character the player used in THIS match (not the player's current main). */
  playerCharacterSlug: string;
  opponentCharacterSlug: string;
  opponentName?: string;
  tournament?: string;
  /** e.g. 「チーム戦 中堅」「先取3」 */
  format?: string;
  patch?: string;
  /** YYYY-MM-DD of the match itself (not the upload date). */
  recordedOn?: string;
  /** Start of this match inside the video, confirmed in the video. Omit when unconfirmed. */
  startSeconds?: number;
  category?: PlayerVideoCategory;
  basis: MatchFactBasis;
  /** official_metadata only: the exact official title the fact was read from. */
  titleEvidence?: string;
  confirmedOn: string;
  approval: "APPROVED" | "PENDING";
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9-]+$/;

export function isAcceptedFact(f: unknown): f is PlayerVideoMatchFact {
  if (!f || typeof f !== "object") return false;
  const x = f as Record<string, unknown>;
  return typeof x.youtubeId === "string" && YOUTUBE_ID.test(x.youtubeId)
    && typeof x.playerSlug === "string" && SLUG.test(x.playerSlug)
    && typeof x.playerCharacterSlug === "string" && SLUG.test(x.playerCharacterSlug)
    && typeof x.opponentCharacterSlug === "string" && SLUG.test(x.opponentCharacterSlug)
    && (ACCEPTED_FACT_BASES as readonly unknown[]).includes(x.basis)
    && typeof x.confirmedOn === "string" && DATE.test(x.confirmedOn)
    && x.approval === "APPROVED"
    && (x.basis !== "official_metadata" || (typeof x.titleEvidence === "string" && x.titleEvidence.length > 0 && typeof x.opponentName === "string" && x.opponentName.length > 0 && x.startSeconds === undefined))
    && (x.recordedOn === undefined || (typeof x.recordedOn === "string" && DATE.test(x.recordedOn)))
    && (x.startSeconds === undefined || (Number.isInteger(x.startSeconds) && (x.startSeconds as number) > 0 && (x.startSeconds as number) < 86400));
}

/** Server-side: approved + confirmed facts of one player, grouped by YouTube ID. Everything else is dropped here. */
export function matchFactsForPlayer(playerSlug: string, source: readonly unknown[] = rawFacts as unknown[]): Map<string, PlayerVideoMatchFact[]> {
  const map = new Map<string, PlayerVideoMatchFact[]>();
  for (const f of source) {
    if (!isAcceptedFact(f) || f.playerSlug !== playerSlug) continue;
    map.set(f.youtubeId, [...(map.get(f.youtubeId) ?? []), f]);
  }
  // A title-only fact is valid only for a single-match clip: if the video has more than one fact, the title cannot say which match it is.
  for (const [id, list] of map) if (list.some(f => f.basis === "official_metadata") && list.length > 1) map.delete(id);
  return map;
}
