import type { Metadata } from "next";
import { PersonalExtrasManager } from "@/components/personal-extras-manager";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions } from "@/lib/analysis/punish-data";

export const metadata: Metadata = { title: "苦手キャラとコレクション（プレビュー）", robots: { index: false, follow: false } };

export default async function CollectionPage() {
  await Promise.resolve();
  assertAnalysisPreview();
  return (
    <div className="site-shell page-stack">
      <section className="hero">
        <p className="eyebrow">COLLECTION · PREVIEW</p>
        <h1>苦手キャラとコレクション</h1>
        <p>この端末のブラウザにだけ保存します。お気に入り・マイキャラ・ランク記録のデータは変更しません。</p>
      </section>
      <PersonalExtrasManager characters={characterOptions()} />
    </div>
  );
}
