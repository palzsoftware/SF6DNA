"use client";

import { useMemo } from "react";
import { VideoCard } from "@/components/video-card";
import { Empty, MY_STYLES as s } from "@/components/my-ui";
import type { VideoSummary } from "@/lib/event-media";
import { useOwnedVideoPreferences } from "@/lib/use-owned-video-preferences";

/** Favorite videos of this owner, rendered with the shared VideoCard. `videos` is a lean server-side list; only favorited ids are shown. */
export function FavoriteVideos({ videos }: { videos: VideoSummary[] }) {
  const preferences = useOwnedVideoPreferences();
  const favorites = preferences.favorites;
  const shown = useMemo(() => videos.filter((v) => favorites.has(v.id)), [videos, favorites]);
  if (preferences.status === "loading") return <p className={s.muted} role="status">お気に入り動画を読み込んでいます。</p>;
  if (preferences.status === "error") return <p role="alert" className={s.note}>動画の保存設定を確認できません。ページを開き直してください。</p>;
  const missing = favorites.size - shown.length;
  return <>
    {shown.length ? <div className="video-card-grid">{shown.map((video) => <VideoCard key={video.id} video={video} publishedDate={video.publishedAt ? video.publishedAt.slice(0, 10) : null} compact />)}</div>
      : <Empty icon="video" title="お気に入りの動画はまだありません" body="動画一覧のカードの☆から追加できます。「ライブラリ」の見かたで、保存した動画だけを表示することもできます。" cta={{ href: "/videos", label: "動画を探す" }} />}
    {missing > 0 && shown.length > 0 ? <p className={s.muted}>ほかに、現在の動画一覧に載っていない保存済みの動画が{missing}件あります。</p> : null}
    {missing > 0 && shown.length === 0 ? <p className={s.muted}>保存済みの動画が{missing}件ありますが、現在の動画一覧に見つかりません。</p> : null}
    {preferences.message ? <p role="status" className={s.muted}>{preferences.message}</p> : null}
  </>;
}
