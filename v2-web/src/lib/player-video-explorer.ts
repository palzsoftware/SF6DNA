import type { VideoSummary } from "@/lib/event-media";
import { BASIS_LABEL, OFFICIAL_CHANNELS, type PlayerVideoCategory, type PlayerVideoMatchFact } from "@/lib/player-video-match-facts";

export const CATEGORY_LABEL: Record<PlayerVideoCategory, string> = {
  ranked_replay: "ランクマリプレイ", tournament: "大会対戦", sfl: "SFL", long_set: "長期戦", guide: "攻略解説", stream_archive: "配信アーカイブ",
};
export type ExplorerCriteria = {
  q: string; category: string; ownCharacter: string; opponentCharacter: string;
  tournament: string; year: string; patch: string; format: string; basis: string;
};
export const EMPTY_CRITERIA: ExplorerCriteria = { q: "", category: "", ownCharacter: "", opponentCharacter: "", tournament: "", year: "", patch: "", format: "", basis: "" };
export type ExplorerRow = { video: VideoSummary; facts: PlayerVideoMatchFact[]; category: PlayerVideoCategory | null };
export type Option = { value: string; label: string; count: number };

/** Category label of the video itself. SFL is recognised from the video title only as a type label, never for characters. */
export function categoryOf(video: VideoSummary, facts: readonly PlayerVideoMatchFact[]): PlayerVideoCategory | null {
  const explicit = facts.find(f => f.category)?.category;
  if (explicit) return explicit;
  if (/SFL|ストリートファイターリーグ/i.test(video.title)) return "sfl";
  if (video.videoType === "explainer") return "guide";
  if (video.videoType === "ranked_replay") return "ranked_replay";
  if (video.videoType === "match") return "tournament";
  return null;
}
/** An official_metadata fact counts only while the live video still has the same official channel and the exact title it was read from (same match, same video). */
export function trustedFacts(video: VideoSummary, facts: readonly PlayerVideoMatchFact[]): PlayerVideoMatchFact[] {
  return facts.filter(f => f.basis !== "official_metadata"
    || (OFFICIAL_CHANNELS.includes(video.channelName ?? "") && video.title === f.titleEvidence && video.title.includes(f.opponentName ?? "\0")));
}
export const toRows = (videos: readonly VideoSummary[], factsByYoutubeId: ReadonlyMap<string, PlayerVideoMatchFact[]>, youtubeIdOf: (v: VideoSummary) => string | null): ExplorerRow[] =>
  videos.map(video => { const id = youtubeIdOf(video); const facts = id ? trustedFacts(video, factsByYoutubeId.get(id) ?? []) : []; return { video, facts, category: categoryOf(video, facts) }; });

const norm = (s: string) => s.normalize("NFKC").toLowerCase();
const yearOf = (f: PlayerVideoMatchFact) => f.recordedOn?.slice(0, 4);

/** Own and opponent character must be satisfied by the SAME confirmed match fact, so a combined search never mixes two matches. */
export function filterRows(rows: readonly ExplorerRow[], c: ExplorerCriteria, characterNames: Readonly<Record<string, string>> = {}): ExplorerRow[] {
  const q = norm(c.q.trim());
  return rows.filter(row => {
    if (c.category && row.category !== c.category) return false;
    if (q) {
      const hay = norm([row.video.title, row.video.channelName ?? "", ...row.facts.flatMap(f => [f.opponentName ?? "", f.tournament ?? "", characterNames[f.opponentCharacterSlug] ?? "", characterNames[f.playerCharacterSlug] ?? ""])].join(" "));
      if (!hay.includes(q)) return false;
    }
    const needsFact = c.ownCharacter || c.opponentCharacter || c.tournament || c.year || c.patch || c.format || c.basis;
    if (!needsFact) return true;
    return row.facts.some(f => (!c.ownCharacter || f.playerCharacterSlug === c.ownCharacter) && (!c.opponentCharacter || f.opponentCharacterSlug === c.opponentCharacter)
      && (!c.tournament || f.tournament === c.tournament) && (!c.year || yearOf(f) === c.year) && (!c.patch || f.patch === c.patch) && (!c.format || f.format === c.format) && (!c.basis || f.basis === c.basis));
  });
}

const tally = (values: Array<[string, string]>): Option[] => {
  const m = new Map<string, Option>();
  for (const [value, label] of values) { const o = m.get(value) ?? { value, label, count: 0 }; o.count++; m.set(value, o); }
  return [...m.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ja"));
};
/** Options come only from confirmed facts / categories that exist, so a selectable value always has at least one video. */
export function facetOptions(rows: readonly ExplorerRow[], characterNames: Readonly<Record<string, string>> = {}) {
  const facts = rows.flatMap(r => r.facts);
  return {
    category: tally(rows.flatMap(r => r.category ? [[r.category, CATEGORY_LABEL[r.category]] as [string, string]] : [])),
    ownCharacter: tally(facts.map(f => [f.playerCharacterSlug, characterNames[f.playerCharacterSlug] ?? f.playerCharacterSlug])),
    opponentCharacter: tally(facts.map(f => [f.opponentCharacterSlug, characterNames[f.opponentCharacterSlug] ?? f.opponentCharacterSlug])),
    tournament: tally(facts.flatMap(f => f.tournament ? [[f.tournament, f.tournament] as [string, string]] : [])),
    year: tally(facts.flatMap(f => yearOf(f) ? [[yearOf(f)!, `${yearOf(f)}年`] as [string, string]] : [])),
    patch: tally(facts.flatMap(f => f.patch ? [[f.patch, f.patch] as [string, string]] : [])),
    format: tally(facts.flatMap(f => f.format ? [[f.format, f.format] as [string, string]] : [])),
    basis: tally(facts.map(f => [f.basis, BASIS_LABEL[f.basis]])),
  };
}

export type EmptyReason = { kind: "none-registered" | "no-match" | "unconfirmed-excluded"; message: string };
/** Why a search returned 0 rows: nothing registered at all, conditions do not match, or matching videos exist but their match facts are unconfirmed. */
export function explainEmpty(rows: readonly ExplorerRow[], c: ExplorerCriteria): EmptyReason {
  if (!rows.length) return { kind: "none-registered", message: "この選手の公開済み動画はまだ登録されていません。" };
  const factFilter = Boolean(c.ownCharacter || c.opponentCharacter || c.tournament || c.year || c.patch || c.format || c.basis);
  const unconfirmed = rows.filter(r => !r.facts.length).length;
  if (factFilter && unconfirmed > 0) return { kind: "unconfirmed-excluded", message: `条件に合う確認済みの動画はありません。使用キャラ・対戦相手などの試合情報が未確認の動画が${unconfirmed}件あり、これらは本人・相手キャラ等の検索の対象外です（条件に合わないのではなく、未確認のため判定できません）。` };
  return { kind: "no-match", message: "条件に合う動画はありません。条件を減らすか、別の条件でお試しください（登録済みの動画は条件に合わなかっただけです）。" };
}

/** YouTube ID of a video summary: registered rows use `youtube:<id>`; DB rows fall back to the stored URL. */
export function youtubeIdOf(video: VideoSummary): string | null {
  if (video.id.startsWith("youtube:")) return video.id.slice(8);
  try {
    const u = new URL(video.url);
    const id = u.hostname === "youtu.be" ? u.pathname.slice(1) : ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(u.hostname) ? u.searchParams.get("v") : null;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
