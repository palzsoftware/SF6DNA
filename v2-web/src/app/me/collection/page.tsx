import type { Metadata } from "next";
import { PersonalExtrasManager } from "@/components/personal-extras-manager";
import { MyNav } from "@/components/my-ui";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { collectionStrategyIndex } from "@/lib/collection-strategy-index";
import { listCharacters } from "@/lib/characters";

export const metadata: Metadata = { title: "苦手キャラとコレクション（プレビュー）", robots: { index: false, follow: false } };

export default async function CollectionPage() {
  assertAnalysisPreview();
  const characters = await listCharacters();
  return (
    <div className="site-shell page-stack">
      <section className="hero">
        <p className="eyebrow">MY LIBRARY · PREVIEW</p>
        <h1>苦手キャラとコレクション</h1>
        <p>自分専用の攻略ライブラリです。保存した攻略へすぐ戻れます。</p>
        <p className="muted">この端末のブラウザにだけ保存します（ログイン中はアカウントごとに分けて保存しますが、端末間では同期されません）。お気に入り・マイキャラ・ランク記録のデータは変更しません。</p>
      </section>
      <MyNav current="/me/collection" showMe />
      <PersonalExtrasManager characters={characters.map((c) => ({ slug: c.slug, name: c.name, nameEn: c.nameEn, imageUrl: c.imageUrl }))} strategyIndex={collectionStrategyIndex()} />
    </div>
  );
}
