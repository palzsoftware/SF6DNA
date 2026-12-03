import type { Metadata } from "next";
import Link from "next/link";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions, getFrameIndex } from "@/lib/analysis/punish-data";
import { parseFrameValue } from "@/lib/analysis/frame-parse.mjs";
import { buildRows, emptyState, runSearch } from "@/lib/analysis/frame-search-core.mjs";
import { searchAcrossContent } from "@/lib/search";
import { listStrategyResearchCards } from "@/lib/strategy-research-contract";
import { AnalysisHero, one, type SP } from "../_components/analysis";

export const metadata: Metadata = { title: "高度検索（プレビュー）", robots: { index: false, follow: false } };
const TYPE_LABELS: Record<string, string> = { character: "キャラクター", player: "プレイヤー", tournament: "大会", video: "動画" };
const LIMIT = 10;
let rowsCache: any[] | null = null;
const rows = () => (rowsCache ??= buildRows(getFrameIndex(), parseFrameValue));

export default async function AdvancedSearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  assertAnalysisPreview();
  const q = one(sp.q).slice(0, 60);
  let content: any[] = [], unavailable = false, moves: any[] = [], combos: any[] = [];
  if (q) {
    // Public content: reuse the existing site search (already applies the public boundary).
    content = await searchAcrossContent(q).catch(() => { unavailable = true; return []; });
    const res = runSearch(rows(), { ...emptyState(), txt: q });
    moves = res.blocked ? [] : res.list;
    const needle = q.toLowerCase();
    for (const c of characterOptions()) {
      for (const card of listStrategyResearchCards(c.slug, "combo") as any[]) {
        const hay = `${card.title ?? ""} ${card.command ?? ""} ${card.commandJapanese ?? ""}`.toLowerCase();
        if (hay.includes(needle)) combos.push({ character: c, card });
      }
    }
  }
  const groups = (["character", "player", "tournament", "video"] as const).map((t) => ({ t, items: content.filter((i) => i.type === t) })).filter((g) => g.items.length);
  return (
    <div className="site-shell page-stack">
      <AnalysisHero tag="ADVANCED SEARCH" title="高度検索">
        キャラ・Player・大会・動画（既存の検索）に加えて、技（フレーム表）とコンボ（参考攻略カード・実機未検証）を1回で探します。
      </AnalysisHero>
      <form method="get" className="info-panel" style={{ display: "grid", gap: 12 }}>
        <label>キーワード<input name="q" defaultValue={q} maxLength={60} /></label>
        <button type="submit" className="inline-button">検索</button>
      </form>
      {q ? (
        <>
          {unavailable ? <p role="alert" className="info-panel">既存の検索が一時的に使えません。技とコンボの結果のみ表示しています。</p> : null}
          {groups.map((g) => (
            <section className="info-panel" key={g.t}><h2>{TYPE_LABELS[g.t]}（{g.items.length}）</h2>
              <ul>{g.items.slice(0, LIMIT).map((i: any) => <li key={`${g.t}${i.href}`}><Link href={i.href}>{i.title}</Link></li>)}</ul></section>
          ))}
          <section className="info-panel"><h2>技（{moves.length}）</h2>
            <p><small>公式フレーム表（2026-10-23取得）の名称・コマンドです。対応Patchは未確認のため、数値は参考値として扱ってください。</small></p>
            <ul>{moves.slice(0, LIMIT).map((m: any) => <li key={m.id}>{m.charName} {m.name}（{m.command}）</li>)}</ul>
            {moves.length > LIMIT ? <Link href={`/tools/frames?txt=${encodeURIComponent(q)}`}>フレーム検索で全{moves.length}件を見る</Link> : null}
            {moves.length === 0 ? <p>該当なし</p> : null}</section>
          <section className="info-panel"><h2>コンボ（{combos.length}）</h2>
            <ul>{combos.slice(0, LIMIT).map((c) => <li key={c.card.id}>{c.character.name}: {c.card.title}<br /><em>参考攻略・実機未検証</em></li>)}</ul>
            {combos.length === 0 ? <p>該当なし</p> : <Link href="/tools/combo-finder">コンボ検索で絞り込む</Link>}</section>
        </>
      ) : <p className="info-panel">キーワードを入力してください。</p>}
    </div>
  );
}
