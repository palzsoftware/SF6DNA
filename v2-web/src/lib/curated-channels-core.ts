/**
 * Curated-channel acquisition (pure logic). Only channels with status "adopted" are fetched; channel approval is a source
 * approval, not approval to publish a video. Uses the uploads playlist (playlistItems.list, 1 quota unit) instead of search.list (100).
 */
import { normalizeLatestHits, type LatestVideoHit } from "@/lib/latest-youtube-core";

export type CuratedChannel = { channelId: string; name: string; tier: string; status: string };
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

type PlaylistItem = { snippet?: { title?: string; videoOwnerChannelTitle?: string; videoOwnerChannelId?: string; resourceId?: { videoId?: string } }; contentDetails?: { videoId?: string; videoPublishedAt?: string }; status?: { privacyStatus?: string } };

/** Keeps only public items whose owner channel is the requested channel. Never reads anything user-specific. */
export function parsePlaylistItems(json: unknown, channelId: string): LatestVideoHit[] {
  const items = (json as { items?: PlaylistItem[] } | null)?.items;
  if (!Array.isArray(items)) return [];
  return normalizeLatestHits(items.flatMap((item) => {
    const videoId = item.contentDetails?.videoId ?? item.snippet?.resourceId?.videoId ?? "";
    const owner = item.snippet?.videoOwnerChannelId;
    if (owner && owner !== channelId) return [];
    if (!isSf6Title(item.snippet?.title)) return [];
    return [{ videoId, title: item.snippet?.title ?? null, channelTitle: item.snippet?.videoOwnerChannelTitle ?? null, publishedAt: item.contentDetails?.videoPublishedAt ?? null, availability: item.status?.privacyStatus === "public" ? "PUBLIC" : "NOT_PUBLIC" }];
  }), new Set(), 50);
}

/** Merge several channels' hits, de-duplicated, newest first. */
export function mergeChannelHits(groups: readonly (readonly LatestVideoHit[])[], limit = 24): LatestVideoHit[] {
  const seen = new Set<string>();
  return groups.flat().filter((h) => !seen.has(h.videoId) && seen.add(h.videoId)).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, limit);
}

export function curatedChannelShelfEnabled(env: Record<string, string | undefined>): boolean {
  return env.CURATED_CHANNEL_SHELF === "1";
}
