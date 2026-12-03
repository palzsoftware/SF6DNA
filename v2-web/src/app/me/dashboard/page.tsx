import type { Metadata } from "next";
import Link from "next/link";
import { characterOptions } from "@/lib/analysis/punish-data";
import { MyDashboardSummary } from "@/components/my-dashboard-summary";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";

export const metadata: Metadata = { title: "マイダッシュボード（プレビュー）", robots: { index: false, follow: false } };
const links = [
  { href: "/me/training", title: "今日の15分練習" }, { href: "/me/training/history", title: "練習履歴" },
  { href: "/improve", title: "上達ループ（対戦ログ・振り返り）" }, { href: "/my-characters", title: "マイキャラ" },
  { href: "/favorites", title: "お気に入り" }, { href: "/rank-tracker", title: "ランク記録" },
  { href: "/diagnosis/history", title: "診断履歴" }, { href: "/characters/ryu/learn", title: "学習ロードマップ（キャラごとに /characters/（キャラ）/learn）" },
];

export default async function MyDashboardPage() {
  await Promise.resolve();
  assertAnalysisPreview();
  return (
    <div className="site-shell page-stack">
      <section className="hero">
        <p className="eyebrow">MY DASHBOARD · PREVIEW</p>
        <h1>マイダッシュボード</h1>
        <p>既存のマイ機能への入口です。ここでは保存データを読むだけで、新しく保存するものはありません。</p>
      </section>
      <MyDashboardSummary names={Object.fromEntries(characterOptions().map((c) => [c.slug, c.name]))} />
      <section className="tool-card-grid">{links.map((l) => <Link className="info-panel tool-link-card" href={l.href} key={l.href}><h2>{l.title}</h2></Link>)}</section>
    </div>
  );
}
