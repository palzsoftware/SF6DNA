import type { PlayerSummary } from "@/types/player";
import candidates from "@/data/player-research/profile-publication-candidates.json";
import characterNames from "@/data/SF6DNA_WS5_LOCAL_CHARACTER_NAMES_20261026.json";

/**
 * Adapter: the 48 publication candidates -> PlayerSummary, so the existing directory UI can be previewed with them.
 * Used ONLY by the administrator-only Preview page. It reads no DB, writes nothing, and never feeds the public /players list.
 * SFL-registered characters use the role "sfl_registered" (pre-season official registration), never "main": the current main is unconfirmed.
 */
type Candidate = {
  playerSlug: string; displayName: string;
  proposedPublic: { hometown: { value: string }; sflTeam: { value: string }; sflRegisteredCharacters: { value: string } };
};
const NAME_ALIASES: Record<string, string> = { 舞: "mai" };
/** The character table (and character pages) use "dee-jay"; the WS5 names file keys it "deejay". Players must link to the table slug. */
const DB_SLUG: Record<string, string> = { deejay: "dee-jay" };

export function characterSlugFromName(name: string, names: Record<string, string> = characterNames as Record<string, string>): string | null {
  if (NAME_ALIASES[name]) return NAME_ALIASES[name];
  const hit = Object.entries(names).find(([, ja]) => ja === name);
  return hit ? (DB_SLUG[hit[0]] ?? hit[0]) : null;
}

export function candidatePlayerSummaries(source: readonly Candidate[] = candidates as unknown as Candidate[]): PlayerSummary[] {
  return source.map((c) => {
    const characters = c.proposedPublic.sflRegisteredCharacters.value.split("・").map((n) => n.trim()).filter(Boolean).flatMap((n) => {
      const slug = characterSlugFromName(n);
      return slug ? [{ characterId: `candidate:${slug}`, characterSlug: slug, characterName: n, role: "sfl_registered" }] : [];
    });
    return {
      id: `candidate:${c.playerSlug}`, slug: c.playerSlug, displayName: c.displayName, playerType: "pro",
      teamName: c.proposedPublic.sflTeam.value.trim() || null, countryCode: null, region: c.proposedPublic.hometown.value.trim() || null,
      imageUrl: null, aliases: [], characters,
    };
  });
}
