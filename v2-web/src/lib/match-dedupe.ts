/**
 * Same-match duplicate detection (pure logic, no I/O). Not wired into any page or DB yet.
 * A YouTube video ID identifies a video, not a match: one video may hold several matches (segments), and one match may be
 * re-uploaded by several channels. Matches are therefore keyed `${videoId}#${segment}` and compared on match facts.
 * Outcomes: SAME (same video+segment) | DUPLICATE (confirmed same match) | HOLD (possible duplicate, needs review) | DIFFERENT.
 * Never merges on name+character+date alone: that is HOLD, because one player can play several matches on one day.
 */
export type MatchSide = { name: string; character: string };
export type MatchRound = { winner: string };
export type MatchRecord = {
  videoId: string; segment: number; channelId: string; publishedAt: string;
  a: MatchSide; b: MatchSide;
  replayId?: string; matchDate?: string; winner?: string; rounds?: MatchRound[]; durationSec?: number; matchesInVideo?: number;
};
export type Verdict = "SAME" | "DUPLICATE" | "HOLD" | "DIFFERENT";

const CHARACTER_ALIASES: Record<string, string> = {
  cviper: "c-viper", cヴァイパー: "c-viper", cバイパー: "c-viper", ccviper: "c-viper", "c.viper": "c-viper", キャミィ: "cammy", キャミイ: "cammy",
  aki: "aki", "a.k.i.": "aki", アキ: "aki", deejay: "deejay", ディージェイ: "deejay", ehonda: "e-honda", "e.honda": "e-honda", 本田: "e-honda", エドモンド本田: "e-honda",
  mbison: "m-bison", ベガ: "m-bison", bison: "m-bison", vega: "m-bison", リュウ: "ryu", ケン: "ken", ルーク: "luke", ガイル: "guile", ザンギエフ: "zangief",
  豪鬼: "akuma", 春麗: "chun-li", chunli: "chun-li", ジェイミー: "jamie", エド: "ed", 舞: "mai", 不知火舞: "mai", ダルシム: "dhalsim", ブランカ: "blanka",
  サガット: "sagat", テリー: "terry", アルジュン: "arjun", ラシード: "rashid", ジュリ: "juri", ジェイピー: "jp", jp: "jp", マノン: "manon", リリー: "lily",
  マリーザ: "marisa", キンバリー: "kimberly", エレナ: "elena", ヤスミン: "yasmine", イングリッド: "ingrid", アレックス: "alex", alex: "alex",
};

export function normalizeName(name: string): string {
  return name.normalize("NFKC").toLowerCase().replace(/[\s._\-・｜|/()（）[\]【】「」"'`~!?！？:：]+/g, "");
}
export function normalizeCharacter(name: string): string {
  const n = name.normalize("NFKC").toLowerCase().trim();
  const compact = n.replace(/[\s_\-・]+/g, "");
  return CHARACTER_ALIASES[n] ?? CHARACTER_ALIASES[compact] ?? CHARACTER_ALIASES[compact.replace(/\./g, "")] ?? compact.replace(/\./g, "");
}
const sideKey = (s: MatchSide) => `${normalizeName(s.name)}@${normalizeCharacter(s.character)}`;
/** Order-independent pair key (players may be swapped left/right between uploads). */
export function pairKey(m: Pick<MatchRecord, "a" | "b">): string { return [sideKey(m.a), sideKey(m.b)].sort().join("|"); }
export function matchKey(m: Pick<MatchRecord, "videoId" | "segment">): string { return `${m.videoId}#${m.segment}`; }

const day = (iso?: string) => (iso && !Number.isNaN(Date.parse(iso)) ? iso.slice(0, 10) : undefined);
const winnerName = (m: MatchRecord) => (m.winner ? normalizeName(m.winner) : undefined);
const roundSeq = (m: MatchRecord) => (m.rounds?.length ? m.rounds.map((r) => normalizeName(r.winner)).join(">") : undefined);

export function compareMatches(x: MatchRecord, y: MatchRecord, durationToleranceSec = 3): Verdict {
  if (x.videoId === y.videoId) return x.segment === y.segment ? "SAME" : "DIFFERENT"; // different segments of one video are different matches
  if (x.replayId && y.replayId) return x.replayId === y.replayId ? "DUPLICATE" : "DIFFERENT";
  if (pairKey(x) !== pairKey(y)) return "DIFFERENT";
  const dx = day(x.matchDate), dy = day(y.matchDate);
  if (dx && dy && dx !== dy) return "DIFFERENT";
  const wx = winnerName(x), wy = winnerName(y);
  if (wx && wy && wx !== wy) return "DIFFERENT";
  const rx = roundSeq(x), ry = roundSeq(y);
  if (rx && ry && rx !== ry) return "DIFFERENT";
  const durKnown = x.durationSec !== undefined && y.durationSec !== undefined;
  const durFar = durKnown && Math.abs((x.durationSec as number) - (y.durationSec as number)) > durationToleranceSec;
  const durNear = durKnown && !durFar;
  const multi = (x.matchesInVideo ?? 1) > 1 || (y.matchesInVideo ?? 1) > 1;
  // Strong evidence: same pair, no contradicting fact, and at least two independent matching facts (date/winner/rounds/duration).
  const facts = [Boolean(dx && dy), Boolean(wx && wy), Boolean(rx && ry), durNear && !multi].filter(Boolean).length;
  if (facts >= 3 || (facts >= 2 && (dx && dy))) return durFar && !multi ? "HOLD" : "DUPLICATE";
  return "HOLD"; // same pair but not enough evidence (e.g. same player, same day, no result): needs review, never auto-dropped
}

export type MatchGroup = { representative: MatchRecord; duplicates: MatchRecord[]; holds: MatchRecord[] };
/** Cluster by confirmed duplicates; representative = earliest published (tie: smaller key). Holds stay separate cards pending review. */
export function groupMatches(records: readonly MatchRecord[]): MatchGroup[] {
  const sorted = [...records].sort((p, q) => Date.parse(p.publishedAt) - Date.parse(q.publishedAt) || matchKey(p).localeCompare(matchKey(q)));
  const groups: MatchGroup[] = [];
  for (const rec of sorted) {
    let placed = false;
    for (const g of groups) {
      const v = compareMatches(g.representative, rec);
      if (v === "SAME" || v === "DUPLICATE") { if (v === "DUPLICATE") g.duplicates.push(rec); placed = true; break; }
      if (v === "HOLD") { g.holds.push(rec); placed = true; break; }
    }
    if (!placed) groups.push({ representative: rec, duplicates: [], holds: [] });
  }
  return groups;
}

/** Existing favorites / watched / collections are keyed by videoId: every merged ID still resolves, to the representative. */
export function buildAliasMap(groups: readonly MatchGroup[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const g of groups) { map.set(g.representative.videoId, g.representative.videoId); for (const d of g.duplicates) if (!map.has(d.videoId)) map.set(d.videoId, g.representative.videoId); }
  return map;
}
/** One shared structure for Player / character / video-search views. */
export function indexMatches(records: readonly MatchRecord[]) {
  const byPlayer = new Map<string, MatchRecord[]>(), byCharacter = new Map<string, MatchRecord[]>(), byVideo = new Map<string, MatchRecord[]>();
  const push = (m: Map<string, MatchRecord[]>, k: string, r: MatchRecord) => { const l = m.get(k); if (l) l.push(r); else m.set(k, [r]); };
  for (const r of records) {
    for (const s of [r.a, r.b]) { push(byPlayer, normalizeName(s.name), r); push(byCharacter, normalizeCharacter(s.character), r); }
    push(byVideo, r.videoId, r);
  }
  return { byPlayer, byCharacter, byVideo };
}
