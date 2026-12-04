import type { Metadata } from "next";
import { MyDashboardSummary } from "@/components/my-dashboard-summary";
import { MyNav } from "@/components/my-ui";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { collectionStrategyIndex } from "@/lib/collection-strategy-index";
import { listCharacters } from "@/lib/characters";

export const metadata: Metadata = { title: "マイダッシュボード（プレビュー）", robots: { index: false, follow: false } };

export default async function MyDashboardPage() {
  assertAnalysisPreview();
  const characters = await listCharacters();
  return (
    <div className="site-shell page-stack">
      <section className="hero">
        <p className="eyebrow">MY DASHBOARD · PREVIEW</p>
        <h1>マイダッシュボード</h1>
        <p>練習・キャラクター・保存した攻略を、ここから一度に確認できます。</p>
      </section>
      <MyNav current="/me/dashboard" showMe />
      <MyDashboardSummary characters={characters.map(c => ({ slug: c.slug, name: c.name, nameEn: c.nameEn, imageUrl: c.imageUrl }))} strategyIndex={collectionStrategyIndex()} />
    </div>
  );
}
