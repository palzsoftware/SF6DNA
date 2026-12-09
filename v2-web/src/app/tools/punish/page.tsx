import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { AdZone } from "@/components/ad-zone";
import type { Metadata } from "next";
import Link from "next/link";
import { toolReturnLinks } from "@/lib/character-analysis-links";
import { HeldNote } from "../_components/analysis";
import { getFrameIndex } from "@/lib/analysis/punish-data";
import { DISTANCES, DISTANCE_LABEL, findPunishes, listUnsafeMoves } from "@/lib/analysis/punish-finder.mjs";

export const metadata: Metadata = {
  title: "確反検索（プレビュー）",
  description: "公式フレーム表の数値から、相手の技をガードした後に間に合う反撃候補を探します。",
  robots: { index: false, follow: false },
};

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
const num = (v: string) => (v === "" ? undefined : Number(v));

export default async function PunishFinderPage({ searchParams }: { searchParams: Promise<Params> }) {
  // Preview-only until the release gate (Patch confirmation) is approved.
  const sp = await searchParams; // read first so the route is always dynamic
  assertAnalysisPreview();
  const index = getFrameIndex();
  const chars = Object.values(index.characters) as { slug: string; name: string }[];
  const attacker = one(sp.attacker), defender = one(sp.defender);
  const defenderMoveKey = one(sp.move), controlType = one(sp.control) || "classic";
  const distance = DISTANCES.includes(one(sp.distance)) ? one(sp.distance) : "contact";
  const manual = one(sp.block);
  const unsafe = defender && index.characters[defender] ? listUnsafeMoves(index, defender) : [];

  let result: any = null, error: string | null = null;
  if (attacker && index.characters[attacker] && ((defender && defenderMoveKey) || manual)) {
    try {
      result = findPunishes(index, {
        attacker, defender: defender || attacker, defenderMoveKey: manual ? undefined : defenderMoveKey,
        blockFrame: manual ? num(manual) : undefined, controlType, distance,
        approachFrames: num(one(sp.approach)),
        gauge: { saStocks: num(one(sp.sa)), driveBars: num(one(sp.drive)), healthPercent: num(one(sp.hp)) },
      });
    } catch (e) { error = e instanceof Error ? e.message : "入力を確認してください"; }
  }

  return (
    <div className="site-shell page-stack">
      <section className="hero">
        <p className="eyebrow">PUNISH FINDER · PREVIEW</p>
        <h1>確反検索</h1>
        <p>公式フレーム表（2026-10-23取得）の発生・ガード時フレームから、間に合う反撃候補を比較します。<strong>資料の対応パッチは未確認</strong>のため、結果は参考タイミングです。</p>
        <HeldNote count={index.held.length} />
      </section>
      <form method="get" className="info-panel" style={{ display: "grid", gap: 12 }}>
        <label>自分のキャラ<select name="attacker" defaultValue={attacker}><option value="">選択</option>{chars.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
        <label>相手のキャラ<select name="defender" defaultValue={defender}><option value="">選択</option>{chars.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
        {unsafe.length ? <label>相手の技（ガードして不利になる技）<select name="move" defaultValue={defenderMoveKey}><option value="">選択</option>{unsafe.map((m: any) => <option key={m.key} value={m.key}>{m.name}（{m.block.min === m.block.max ? m.block.min : `${m.block.min}〜${m.block.max}`}F）</option>)}</select></label> : <p>相手のキャラを選んで「検索」を押すと、技の候補が表示されます。</p>}
        <label>またはガード時フレームを手入力（整数）<input name="block" type="number" step="1" defaultValue={manual} placeholder="例: -9" /></label>
        <label>操作タイプ<select name="control" defaultValue={controlType}><option value="classic">クラシック</option><option value="modern">モダン</option></select></label>
        <label>距離<select name="distance" defaultValue={distance}>{DISTANCES.map((d: string) => <option key={d} value={d}>{DISTANCE_LABEL[d]}</option>)}</select></label>
        <label>移動フレーム（密着以外・任意）<input name="approach" type="number" step="1" min="0" defaultValue={one(sp.approach)} /></label>
        <label>SAゲージ（本・任意）<input name="sa" type="number" step="1" min="0" max="3" defaultValue={one(sp.sa)} /></label>
        <label>Dゲージ（本・任意）<input name="drive" type="number" step="0.5" min="0" max="6" defaultValue={one(sp.drive)} /></label>
        <label>体力%（任意）<input name="hp" type="number" step="1" min="0" max="100" defaultValue={one(sp.hp)} /></label>
        <button type="submit" className="inline-button">検索</button>
      </form>
      {error ? <p role="alert" className="info-panel">入力エラー: {error}</p> : null}
      {result ? (
        <section className="info-panel" aria-live="polite">
          <h2>{result.opponent.name}（ガード時 {result.opponent.blockRaw ?? "未記載"}）</h2>
          {result.warnings.length ? <ul>{result.warnings.map((w: string) => <li key={w}>{w}</li>)}</ul> : null}
          <p>候補 {result.counts.shown} 件。{result.note}</p>
          <ol>{result.results.map((r: any) => (
            <li key={r.key}><strong>{r.name}</strong> {controlType === "modern" ? (r.commandModern ?? "") : (r.command ?? "")} — 発生{r.startup}F・余裕{r.margin}F・ダメージ{r.damage ?? "?"}<br />{r.tierLabel}（参考。実機での確認が必要）</li>
          ))}</ol>
          {defender && index.characters[defender] ? <p>{toolReturnLinks("punish", defender).map((l, n) => <span key={l.href}>{n ? "　" : ""}<Link href={l.href}>{l.label} →</Link></span>)}</p> : null}
        </section>
      ) : null}
      <AdZone page="analysis-tools" slot="tools-bottom" />
    </div>
  );
}
