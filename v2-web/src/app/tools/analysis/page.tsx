import type { Metadata } from "next";
import Link from "next/link";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";

export const metadata: Metadata = { title: "分析ツール（プレビュー）", robots: { index: false, follow: false } };
const tools = [
  { href: "/tools/punish", title: "確反検索", body: "相手の技をガードした後に間に合う反撃候補を探します。" },
  { href: "/tools/pressure", title: "連携の隙チェック", body: "相手の連携の技の間に割り込める隙があるかを比較します。" },
  { href: "/tools/combo-finder", title: "コンボ検索", body: "参考攻略カードを始動・位置・条件で絞り込みます。" },
  { href: "/tools/combo-calc", title: "コンボダメージ計算", body: "基礎ダメージの合計とゲージ必要量を計算します。補正は入力した表のみ（未検証）。" },
  { href: "/tools/oki", title: "起き攻め検索", body: "実測した起き上がりフレームに持続を重ねる技を探します。" },
  { href: "/me/collection", title: "苦手キャラとコレクション", body: "苦手キャラのメモと、技・コンボ・動画・Playerのコレクション。この端末内だけに保存。" },
  { href: "/me/dashboard", title: "マイダッシュボード", body: "お気に入り・マイキャラ・ランク・学習の保存状況と、既存マイ機能への入口。読み取り専用。" },
  { href: "/tools/gif-candidates", title: "技GIF候補の確認", body: "切り出し確認済みで未承認のGIF候補をPreviewで確認します。公開カードには未接続。" },
  { href: "/tools/matchup", title: "キャラ対策ガイド", body: "自分と相手のキャラから、ガードして反撃できる技と反撃されやすい技を並べます。" },
  { href: "/tools/search", title: "高度検索", body: "キャラ・Player・大会・動画・技・コンボをまとめて探します。" },
  { href: "/tools/frames", title: "フレームデータ検索", body: "全キャラの技を発生・ガード時有利不利・持続で絞り込み、最大4技を比較します。" },
  { href: "/characters/ryu/learn", title: "学習ロードマップ（例: リュウ）", body: "覚える技・基本コンボ・チェック項目を段階で整理します。各キャラの /characters/（キャラ）/learn で開けます。" },
];

export default function AnalysisIndexPage() {
  assertAnalysisPreview();
  return (
    <div className="site-shell page-stack">
      <section className="hero">
        <p className="eyebrow">ANALYSIS TOOLS · PREVIEW</p>
        <h1>分析ツール</h1>
        <p>公式フレーム表（2026-10-23取得）をもとにした比較ツールです。資料の対応Patchは未確認のため、結果は参考値です。公開前の確認用ページです。</p>
      </section>
      <section className="tool-card-grid">{tools.map((t) => (
        <Link className="info-panel tool-link-card" href={t.href} key={t.href}><h2>{t.title}</h2><p>{t.body}</p></Link>
      ))}</section>
    </div>
  );
}
