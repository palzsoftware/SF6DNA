import candidates from "@/data/player-research/profile-publication-candidates.json";
import videos from "@/data/player-research/videos.json";
import officialFacts from "@/data/player-research/video-match-facts.official-metadata-candidates.json";

/**
 * Preview-only connection of the 48 candidates to (a) already-approved, relation-confirmed videos and (b) the 34 official-metadata
 * match candidates (approval PENDING, both sides). Pure data joins: no DB, no writes, not used by public pages.
 */
export type ConnectedVideo = { youtubeId: string; title: string; channelName: string; kind: string; sourceDate: string | null; reason: string };
export type OfficialMatchup = { youtubeId: string; title: string; opponentName: string; opponentSlug: string | null; ownCharacterSlug: string; opponentCharacterSlug: string; tournament: string; format: string; approval: string };

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
type RawVideo = { playerSlug: string; youtubeId: string; title: string; channelName: string; kind: string; sourceDate?: string; reason: string; relationConfirmed?: boolean; publicationApproval?: string };
type RawFact = { youtubeId: string; playerSlug: string; playerName: string; playerCharacterSlug: string; opponentName: string; opponentCharacterSlug: string; tournament: string; format: string; titleEvidence: string; approval: string };
const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s._\-・]+/g, "");
const slugByName = new Map((candidates as { playerSlug: string; displayName: string }[]).map((c) => [norm(c.displayName), c.playerSlug]));

/** Approved AND relation-confirmed only (PENDING videos are never shown). Newest first. */
export function approvedVideosForPlayer(slug: string, source: readonly RawVideo[] = videos as unknown as RawVideo[]): ConnectedVideo[] {
  return source
    .filter((v) => v.playerSlug === slug && v.relationConfirmed === true && v.publicationApproval === "APPROVED" && YT_ID.test(v.youtubeId))
    .map((v) => ({ youtubeId: v.youtubeId, title: v.title, channelName: v.channelName, kind: v.kind, sourceDate: v.sourceDate ?? null, reason: v.reason }))
    .sort((a, b) => (b.sourceDate ?? "").localeCompare(a.sourceDate ?? ""));
}

/** Matchups where the player is either side; perspective is normalised so "own" is always this player. */
export function officialMatchupsForPlayer(slug: string, source: readonly RawFact[] = (officialFacts as unknown as { candidates: RawFact[] }).candidates): OfficialMatchup[] {
  const out: OfficialMatchup[] = [];
  for (const f of source) {
    if (!YT_ID.test(f.youtubeId)) continue;
    const oppSlug = slugByName.get(norm(f.opponentName)) ?? null;
    if (f.playerSlug === slug) out.push({ youtubeId: f.youtubeId, title: f.titleEvidence, opponentName: f.opponentName, opponentSlug: oppSlug, ownCharacterSlug: f.playerCharacterSlug, opponentCharacterSlug: f.opponentCharacterSlug, tournament: f.tournament, format: f.format, approval: f.approval });
    else if (oppSlug === slug) out.push({ youtubeId: f.youtubeId, title: f.titleEvidence, opponentName: f.playerName, opponentSlug: f.playerSlug, ownCharacterSlug: f.opponentCharacterSlug, opponentCharacterSlug: f.playerCharacterSlug, tournament: f.tournament, format: f.format, approval: f.approval });
  }
  return out;
}
export const watchUrl = (youtubeId: string) => (YT_ID.test(youtubeId) ? `https://www.youtube.com/watch?v=${youtubeId}` : null);

export type MatchupSearchRow = { youtubeId: string; title: string; a: { name: string; slug: string | null; character: string }; b: { name: string; slug: string | null; character: string }; tournament: string; format: string; approval: "PENDING" };
export type MatchupSearchQuery = { player?: string; character?: string; opponentCharacter?: string };
const MAX_Q = 60;

/**
 * Preview 対面検索 over the 34 official-metadata match candidates (side-agnostic, PENDING only).
 * player: name/slug substring on either side. character: that character appears on either side.
 * character + opponentCharacter: the pair appears in either order (A vs B == B vs A). Bounded input, no DB, read-only.
 */
export function searchOfficialMatchups(query: MatchupSearchQuery = {}, source: readonly RawFact[] = (officialFacts as unknown as { candidates: RawFact[] }).candidates): MatchupSearchRow[] {
  const clean = (v?: string) => norm((v ?? "").slice(0, MAX_Q));
  const p = clean(query.player), c = clean(query.character), o = clean(query.opponentCharacter);
  const rows: MatchupSearchRow[] = [];
  for (const f of source) {
    if (!YT_ID.test(f.youtubeId)) continue;
    const a = { name: f.playerName, slug: f.playerSlug || null, character: f.playerCharacterSlug };
    const b = { name: f.opponentName, slug: slugByName.get(norm(f.opponentName)) ?? null, character: f.opponentCharacterSlug };
    if (p && ![a, b].some((s) => norm(s.name).includes(p) || norm(s.slug ?? "").includes(p))) continue;
    const ca = norm(a.character), cb = norm(b.character);
    if (c && o && !((ca === c && cb === o) || (ca === o && cb === c))) continue;
    if (c && !o && ca !== c && cb !== c) continue;
    if (!c && o && ca !== o && cb !== o) continue;
    rows.push({ youtubeId: f.youtubeId, title: f.titleEvidence, a, b, tournament: f.tournament, format: f.format, approval: "PENDING" });
  }
  return rows;
}
