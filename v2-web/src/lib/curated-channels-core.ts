/**
 * Curated-channel acquisition (pure logic). Only channels with status "adopted" are fetched; channel approval is a source
 * approval, not approval to publish a video. Uses the uploads playlist (playlistItems.list, 1 quota unit) instead of search.list (100).
 */
import { normalizeLatestHits, type LatestVideoHit } from "@/lib/latest-youtube-core";

export type ChannelKind = "official" | "personal";
export type CuratedChannel = { channelId: string; name: string; tier: string; status: string; kind?: string };
const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;

export function adoptedChannels(data: { channels: readonly CuratedChannel[] }): CuratedChannel[] {
  const seen = new Set<string>();
  return data.channels.filter((c) => {
    if (c.status !== "adopted" || !CHANNEL_ID.test(c.channelId) || seen.has(c.channelId)) return false;
    seen.add(c.channelId);
    return true;
  });
}

/** A channel's uploads playlist ID is its channel ID with the "UC" prefix replaced by "UU". */
export function uploadsPlaylistId(channelId: string): string | null {
  return CHANNEL_ID.test(channelId) ? `UU${channelId.slice(2)}` : null;
}

export function playlistItemsUrl(channelId: string, maxResults = 15): string | null {
  const playlist = uploadsPlaylistId(channelId);
  if (!playlist) return null;
  const params = new URLSearchParams({ part: "snippet,contentDetails,status", playlistId: playlist, maxResults: String(Math.min(50, Math.max(1, maxResults))) });
  return `https://www.googleapis.com/youtube/v3/playlistItems?${params.toString()}`;
}

/** Title must name Street Fighter 6 (channel uploads may include other games). Evidence is the public title only. */
const SF6_TITLE = /(?:SF\s?6|SFVI|スト\s?6|ストリートファイター\s?6|ストリートファイターVI|street\s*fighter\s*(?:6|vi))/i;
export function isSf6Title(title: string | null | undefined): boolean {
  return typeof title === "string" && SF6_TITLE.test(title.normalize("NFKC"));
}
/**
 * Official channels only: SF6 league/tournament uploads often omit "SF6" from the title. A generic word such as "Division" or
 * "Team Match" never qualifies by itself; only a named official event does.
 */
const OFFICIAL_EVENT_TITLE = /(?:(?<![A-Za-z])SFL(?![A-Za-z])|street\s*fighter\s*league|ストリートファイターリーグ|world\s*warrior|capcom\s*cup|CAPCOM\s*Pro\s*Tour|ストリートファイター\s*リーグ)/i;
/** Other games, chatter and unboxing/merch content stay excluded even on official channels. */
const NON_SF6_CONTENT = /(?:monster\s*hunter|モンスターハンター|モンハン|resident\s*evil|バイオハザード|devil\s*may\s*cry|onimusha|鬼武者|dragon'?s\s*dogma|pragmata|ぷらぐまた|開封|unboxing|雑談|movie|映画|trailer\s*for\s*the\s*movie|figure|フィギュア|amiibo)/i;
/** Explicit earlier-title markers (SFV/SF5/SFIV/SFIII/SF2/Alpha/ストV...). Re-uploads dated after the SF6 launch must not pass on an event word alone. */
const OLD_GAME_TITLE = /(?:(?<![A-Za-z0-9])SF\s?(?:5|V|4|IV|3|III|2|II)(?![A-Za-z0-9])|street\s*fighter\s*(?:5|v|4|iv|3|iii|2|ii|alpha|zero|x\s*tekken)(?![A-Za-z0-9])|ストリートファイター\s*(?:5|v|4|iv|3|iii|2|ii|zero|ゼロ|alpha|アルファ)(?![A-Za-z0-9])|スト\s?(?:5|v|4|iv|3|iii|2|ii)(?![A-Za-z0-9])|ultra\s*street\s*fighter|3rd\s*strike|サードストライク|(?<![A-Za-z])(?:ssf2|usf4|sfv|sfiv|sf5|sf4)(?![A-Za-z0-9]))/i;
export function isAllowedTitle(title: string | null | undefined, kind: ChannelKind = "personal"): boolean {
  if (typeof title !== "string") return false;
  const t = title.normalize("NFKC");
  if (NON_SF6_CONTENT.test(t) && !SF6_TITLE.test(t)) return false;
  if (OLD_GAME_TITLE.test(t) && !SF6_TITLE.test(t)) return false;
  if (SF6_TITLE.test(t)) return !/(?:開封|unboxing)/i.test(t);
  return kind === "official" && OFFICIAL_EVENT_TITLE.test(t);
}

/** SF6 launched 2023-06-02. A named-event title with no SF6 wording (e.g. "Street Fighter League", "World Warrior") published earlier belongs to an older game. */
export const SF6_RELEASE_MS = Date.parse("2023-06-02T00:00:00Z");
export function isEventOnlyTitle(title: string | null | undefined): boolean {
  return typeof title === "string" && !SF6_TITLE.test(title.normalize("NFKC"));
}

type PlaylistItem = { snippet?: { title?: string; videoOwnerChannelTitle?: string; videoOwnerChannelId?: string; resourceId?: { videoId?: string } }; contentDetails?: { videoId?: string; videoPublishedAt?: string }; status?: { privacyStatus?: string } };

/** Keeps only public items whose owner channel is the requested channel. Never reads anything user-specific. */
export function parsePlaylistItems(json: unknown, channelId: string, kind: ChannelKind = "personal"): LatestVideoHit[] {
  const items = (json as { items?: PlaylistItem[] } | null)?.items;
  if (!Array.isArray(items)) return [];
  return normalizeLatestHits(items.flatMap((item) => {
    const videoId = item.contentDetails?.videoId ?? item.snippet?.resourceId?.videoId ?? "";
    const owner = item.snippet?.videoOwnerChannelId;
    if (owner && owner !== channelId) return [];
    if (!isAllowedTitle(item.snippet?.title, kind)) return [];
    // Event-only titles (no SF6 wording) must be dated on/after the SF6 launch; missing or invalid dates fail closed.
    if (isEventOnlyTitle(item.snippet?.title) && !(Date.parse(item.contentDetails?.videoPublishedAt ?? "") >= SF6_RELEASE_MS)) return [];
    return [{ videoId, title: item.snippet?.title ?? null, channelTitle: item.snippet?.videoOwnerChannelTitle ?? null, publishedAt: item.contentDetails?.videoPublishedAt ?? null, availability: item.status?.privacyStatus === "public" ? "PUBLIC" : "NOT_PUBLIC" }];
  }), new Set(), 50);
}

/** videos.list status check (1 unit per call, up to 50 ids): keep only public, processed, embeddable videos. */
/** videos.list takes at most 50 ids per call; returns one URL per chunk (1 unit each). */
export function videosStatusUrls(ids: readonly string[]): string[] {
  const valid = [...new Set(ids.filter((id) => /^[A-Za-z0-9_-]{11}$/.test(id)))];
  const urls: string[] = [];
  for (let i = 0; i < valid.length; i += 50) { const u = videosStatusUrl(valid.slice(i, i + 50)); if (u) urls.push(u); }
  return urls;
}
export function videosStatusUrl(ids: readonly string[]): string | null {
  const list = ids.filter((id) => /^[A-Za-z0-9_-]{11}$/.test(id)).slice(0, 50);
  return list.length ? `https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: "status", id: list.join(","), maxResults: "50" }).toString()}` : null;
}
export function applyVideoStatus(hits: readonly LatestVideoHit[], json: unknown): LatestVideoHit[] {
  const items = (json as { items?: { id?: string; status?: { privacyStatus?: string; embeddable?: boolean; uploadStatus?: string } }[] } | null)?.items;
  if (!Array.isArray(items)) return [];
  const ok = new Set(items.filter((i) => i.id && i.status?.privacyStatus === "public" && i.status.embeddable === true && (i.status.uploadStatus ?? "processed") === "processed").map((i) => i.id as string));
  return hits.filter((h) => ok.has(h.videoId));
}

/**
 * Merge several channels' hits, de-duplicated, newest first. Each channel is guaranteed a minimum share of the shelf
 * (floor(limit / channels), at least 1) so a prolific channel cannot push every other channel off the list; the rest is filled newest-first.
 */
export const CHANNEL_FRESH_DAYS = 30;
export const CHANNEL_SHELF_LIMIT = 12; // equals what the page renders, so the cached selection is exactly what is shown
export function mergeChannelHits(groups: readonly (readonly LatestVideoHit[])[], limit = CHANNEL_SHELF_LIMIT, now: number = Date.now()): LatestVideoHit[] {
  const byDate = (a: LatestVideoHit, b: LatestVideoHit) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  const seen = new Set<string>();
  const sorted = groups.map((g) => [...g].sort(byDate));
  const freshSince = now - CHANNEL_FRESH_DAYS * 86400000;
  const isFresh = (h: LatestVideoHit) => Date.parse(h.publishedAt) >= freshSince;
  // The guaranteed share applies to fresh uploads only: a channel with nothing new is never padded with its old videos.
  const active = sorted.filter((g) => g.some(isFresh)).length;
  const quota = Math.max(1, Math.floor(limit / Math.max(1, active)));
  const picked: LatestVideoHit[] = [];
  for (const g of sorted) {
    let n = 0;
    for (const h of g) { if (n >= quota || !isFresh(h)) break; if (seen.has(h.videoId)) continue; seen.add(h.videoId); picked.push(h); n += 1; }
  }
  const rest = sorted.flat().filter((h) => !seen.has(h.videoId)).sort(byDate);
  for (const h of rest) { if (picked.length >= limit) break; if (seen.has(h.videoId)) continue; seen.add(h.videoId); picked.push(h); }
  return picked.sort(byDate).slice(0, limit);
}

export function curatedChannelShelfEnabled(env: Record<string, string | undefined>): boolean {
  return env.CURATED_CHANNEL_SHELF === "1";
}
