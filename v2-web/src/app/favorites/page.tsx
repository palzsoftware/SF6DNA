import { FavoriteVideos } from "@/components/favorite-videos";
import { MyCharacterManager } from "@/components/my-character-manager";
import { MyNav, Section, MY_STYLES as s } from "@/components/my-ui";
import { listCharacters } from "@/lib/characters";
import { listVideosResult, type VideoSummary } from "@/lib/event-media";

export const metadata = {
  title: "お気に入り",
  robots: { index: false, follow: false, noarchive: true },
};

/** Lean copy for the favorites list: the card needs identity, link, thumbnail and labels only. */
function lean(video: VideoSummary): VideoSummary {
  return { ...video, description: null, entityRefs: undefined, matchBindings: undefined, viewCount: null, viewCountCheckedAt: null };
}

export default async function FavoritesPage() {
  const [characters, videos] = await Promise.all([listCharacters(), listVideosResult().catch(() => null)]);
  const videoItems = videos && (videos.state === "SUCCESS_WITH_RESULTS" || videos.state === "SUCCESS_EMPTY") ? videos.items.map(lean) : [];
  return (
    <div className="site-shell page-stack experience-return">
      <section className="hero">
        <p className="eyebrow">FAVORITES</p>
        <h1>お気に入り</h1>
        <p>よく見るキャラクターと動画に、すぐ戻れます。</p>
        <p className="muted">この端末のブラウザに保存します（ログイン中はアカウントごとに分けて保存しますが、端末間では同期されません）。技・コンボ・Playerなどをまとめる「コレクション」とは別の保存先です。</p>
      </section>
      <MyNav current="/favorites" />
      <Section id="saved-characters" title="キャラクター" more={{ href: "/my-characters", label: "マイキャラで設定" }}><MyCharacterManager characters={characters} favoritesOnly /></Section>
      <Section id="saved-videos" title="動画" more={{ href: "/videos", label: "動画を探す" }}><FavoriteVideos videos={videoItems} /></Section>
      <p className={s.muted}>キャラクターカードや動画カードの☆で、いつでも追加・解除できます。</p>
    </div>
  );
}
