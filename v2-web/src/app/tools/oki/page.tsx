import type { Metadata } from "next";
import { AdZone } from "@/components/ad-zone";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions, getFrameIndex } from "@/lib/analysis/punish-data";
import { toolReturnLinks } from "@/lib/character-analysis-links";
import Link from "next/link";
import { findOki } from "@/lib/analysis/oki-finder.mjs";
import { AnalysisHero, CharSelect, Notes, PATCH_NOTE, num, one, type SP } from "../_components/analysis";

export const metadata: Metadata = { title: "起き攻め検索（プレビュー）", robots: { index: false, follow: false } };

export default async function OkiPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; // read first so the route is always dynamic
  assertAnalysisPreview();
  const index = getFrameIndex();
  const attacker = one(sp.attacker), wake = one(sp.wake);
  let result: any = null, error: string | null = null;
  if (attacker && index.characters[attacker] && wake !== "") {
    try { result = findOki(index, { attacker, wakeFrame: num(wake), maxDelay: num(one(sp.delay)), includeSpecial: one(sp.special) === "1" }); }
    catch (e) { error = e instanceof Error ? e.message : "入力を確認してください"; }
  }
  return (
    <div className="site-shell page-stack">
      <AnalysisHero tag="OKI FINDER" title="起き攻め検索" held={index.held.length}>
        相手の起き上がりフレームに持続を重ねられる技と、待つフレーム数の候補を探します。起き上がりのタイミング（W）は公式データにないため、トレーニングで測った値を自分で入力してください。{PATCH_NOTE}
      </AnalysisHero>
      <form method="get" className="info-panel" style={{ display: "grid", gap: 12 }}>
        <CharSelect name="attacker" label="攻めるキャラ" value={attacker} options={characterOptions()} />
        <label>起き上がりフレーム W（整数・実測値）<input name="wake" type="number" step="1" min="1" max="120" defaultValue={wake} required /></label>
        <label>待つフレームの上限（0〜120、任意）<input name="delay" type="number" step="1" min="0" max="120" defaultValue={one(sp.delay)} /></label>
        <label><input name="special" type="checkbox" value="1" defaultChecked={one(sp.special) === "1"} /> 必殺技も含める</label>
        <button type="submit" className="inline-button">検索</button>
      </form>
      {error ? <p role="alert" className="info-panel">入力エラー: {error}</p> : null}
      {result ? (
        <section className="info-panel" aria-live="polite">
          <h2>候補 {result.results.length} 件（入力: 起き上がり {result.wakeFrame}F）</h2>
          {result.results.length === 0 ? <p>この条件で重ねられる技は見つかりませんでした。起き上がりフレーム・待つフレームの上限・「必殺技も含める」を変えて試してください。</p> : null}
          <ol>{result.results.map((r: any) => (
            <li key={r.key}><strong>{r.name}</strong> {r.command ?? ""} — 発生{r.startup}F・持続{r.active.a1}〜{r.active.a2}<br />
              待つフレーム {r.delayRange.min}〜{r.delayRange.max}F ／ 重なる深さ {r.depthRange.min}〜{r.depthRange.max}
              {r.blockAdvantageApprox ? ` ／ ガード有利の近似 ${r.blockAdvantageApprox.min}〜${r.blockAdvantageApprox.max}F` : ""}（近似・要実機確認）<br />{r.note}</li>
          ))}</ol>
          <Notes items={result.warnings} />
          <p>{toolReturnLinks("oki", attacker).map((l, n) => <span key={l.href}>{n ? "　" : ""}<Link href={l.href}>{l.label} →</Link></span>)}</p>
        </section>
      ) : null}
      <AdZone page="analysis-tools" slot="tools-bottom" />
    </div>
  );
}
