import type { Metadata } from "next";
import Link from "next/link";
import { AddToCollectionButton } from "@/components/add-to-collection-button";
import { AdZone } from "@/components/ad-zone";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions } from "@/lib/analysis/punish-data";
import { createComboFinder, toSearchSource } from "@/lib/analysis/combo-finder.mjs";
import { comboFacets, DEFAULT_COMBO_SEARCH, matchesComboSearch, parseComboSearchParams, sortComboResults, starterLabel, starterOptions } from "@/lib/combo-search";
import { listStrategyResearchCards } from "@/lib/strategy-research-contract";
import { AnalysisHero, CharSelect, Notes, one, type SP } from "../_components/analysis";

export const metadata: Metadata = { title: "コンボ検索（プレビュー）", robots: { index: false, follow: false } };
const finder = createComboFinder({ comboFacets, matchesComboSearch, sortComboResults, DEFAULT_COMBO_SEARCH });

export default async function ComboFinderPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; // read first so the route is always dynamic
  assertAnalysisPreview();
  const chars = characterOptions();
  const character = one(sp.character);
  const params = parseComboSearchParams(sp);
  let out: any = null;
  let starters: Array<{ value: string; count: number }> = [];
  if (character && chars.some((c) => c.slug === character)) {
    const cards = listStrategyResearchCards(character, "combo") as any[];
    starters = starterOptions(cards.map((c) => comboFacets(toSearchSource(c))), 12);
    out = finder.search(cards, { ...params, character, requireNumbers: one(sp.numbers) === "1" });
  }
  return (
    <div className="site-shell page-stack">
      <AnalysisHero tag="COMBO FINDER" title="コンボ検索">
        参考攻略カード（実機未検証）を、始動・位置・PC/CH・成立条件で絞り込みます。数値が空欄のカードは「未記載」で、存在しないという意味ではありません。
      </AnalysisHero>
      <form method="get" className="info-panel" style={{ display: "grid", gap: 12 }}>
        <CharSelect name="character" label="キャラ" value={character} options={chars} />
        <label>始動技（例: 2中K）<input name="starter" defaultValue={params.starter === "all" ? "" : params.starter} maxLength={40} /></label>
        <label>位置<select name="position" defaultValue={params.position}><option value="all">指定なし</option><option value="center">画面中央</option><option value="corner">画面端</option></select></label>
        <label>ヒット種別<select name="hit" defaultValue={params.hit}><option value="all">指定なし</option><option value="pc">パニッシュカウンター</option><option value="ch">カウンター</option></select></label>
        <label>操作タイプ<select name="control" defaultValue={params.control}><option value="all">指定なし</option><option value="classic">クラシック</option><option value="modern">モダン</option></select></label>
        <label>並び順<select name="sort" defaultValue={params.sort}><option value="default">標準</option><option value="damage-desc">ダメージが高い順</option><option value="damage-asc">ダメージが低い順</option></select></label>
        <label><input name="numbers" type="checkbox" value="1" defaultChecked={one(sp.numbers) === "1"} /> ダメージ記載があるものだけ</label>
        <button type="submit" className="inline-button">検索</button>
      </form>
      {out && starters.length ? (
        <nav className="info-panel" aria-label="始動技の候補">
          <p>このキャラで多い始動技（押すとその始動で絞り込みます。表記はカードの記載のままで、同じ技でも書き方が違うと別の候補になります）</p>
          <p>{starters.map((o) => <span key={o.value}><Link href={`/tools/combo-finder?character=${encodeURIComponent(character)}&starter=${encodeURIComponent(o.value)}`}>{starterLabel(o.value)}（{o.count}）</Link>{"　"}</span>)}</p>
        </nav>
      ) : null}
      {out ? (
        <section className="info-panel" aria-live="polite">
          <h2>{out.count} / {out.total} 件</h2>
          <p>データの充足: ダメージ {out.coverage.withDamage}件・位置 {out.coverage.withPosition}件・Patch確認 {out.coverage.patchConfirmed}件（全{out.coverage.total}件中）</p>
          <ol>{out.results.map((r: any) => (
            <li key={r.id}><strong>{r.title}</strong>（{r.card.controlLabel}）<br />{r.commandJapanese ?? r.command}<br />
              条件: {r.card.condition || "未記載"}{r.facets.damage !== null ? ` ／ ダメージ ${r.facets.damage}（${r.damageSource === "verified" ? "検証済み" : "報告値"}）` : ""}
              ／ 参照版: {r.patch.referenceDate ?? "未確認"} ／ 難度: {r.difficulty.level}
              {r.missing.length ? <><br />未記載: {r.missing.join("・")}</> : null}
              <br /><em>{r.notice ?? "参考攻略・実機未検証"}</em><br /><AddToCollectionButton kind="combo" refId={String(r.id)} label={String(r.title).slice(0, 80)} /></li>
          ))}</ol>
          {out.count === 0 ? <Notes items={["該当なし。空欄が多いデータのため、条件を減らして再検索してください。"]} /> : null}
        </section>
      ) : <p className="info-panel">キャラを選んで検索してください。</p>}
      <AdZone page="analysis-tools" slot="tools-bottom" />
    </div>
  );
}
