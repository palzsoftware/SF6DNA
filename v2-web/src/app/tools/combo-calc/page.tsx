import type { Metadata } from "next";
import Link from "next/link";
import { toolReturnLinks } from "@/lib/character-analysis-links";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions, getFrameIndex } from "@/lib/analysis/punish-data";
import { calculateCombo, parseComboString } from "@/lib/analysis/combo-calc.mjs";
import { AnalysisHero, CharSelect, Notes, PATCH_NOTE, num, one, type SP } from "../_components/analysis";

export const metadata: Metadata = { title: "コンボダメージ計算（プレビュー）", robots: { index: false, follow: false } };

export default async function ComboCalcPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; // read first so the route is always dynamic
  assertAnalysisPreview();
  const index = getFrameIndex();
  const character = one(sp.character), text = one(sp.combo).slice(0, 300);
  const curveText = one(sp.curve).slice(0, 200);
  const rounding = ["floor", "round", "ceil"].includes(one(sp.rounding)) ? one(sp.rounding) : "floor";
  let result: any = null, unresolved: any[] = [], error: string | null = null;
  if (character && index.characters[character] && text) {
    try {
      const parsed = parseComboString(index, character, text);
      unresolved = parsed.unresolved;
      const steps = parsed.steps.filter((s: any) => !s.unresolved);
      let ruleset: any = null;
      if (curveText) {
        const curve = curveText.split(/[,、\s]+/).filter(Boolean).map(Number);
        ruleset = { id: "user-input", label: "入力した補正表", status: "USER_RULESET", hitScalingPercent: curve, starterPercent: num(one(sp.starter)) ?? null, rounding };
      }
      if (steps.length) result = calculateCombo(index, {
        character, steps,
        gauge: { saStocks: num(one(sp.sa)), driveBars: num(one(sp.drive)), healthPercent: num(one(sp.hp)) },
      }, ruleset);
    } catch (e) { error = e instanceof Error ? e.message : "入力を確認してください"; }
  }
  return (
    <div className="site-shell page-stack">
      <AnalysisHero tag="COMBO CALCULATOR" title="コンボダメージ計算" held={index.held.length}>
        技を「→」でつないで入力すると、公式表の基礎ダメージの合計とゲージの必要量を表示します。補正率は公式データにないため、補正表を入力した場合も未検証の参考値です。{PATCH_NOTE}
      </AnalysisHero>
      <form method="get" className="info-panel" style={{ display: "grid", gap: 12 }}>
        <CharSelect name="character" label="キャラ" value={character} options={characterOptions()} />
        <label>コンボ（例: 2中K→強昇龍拳）<input name="combo" defaultValue={text} maxLength={300} /></label>
        <label>ヒットごとの補正率%（任意・カンマ区切り 例: 100,80,70,60）<input name="curve" defaultValue={curveText} /></label>
        <label>2手目以降の始動補正%（任意）<input name="starter" type="number" step="1" min="0" max="100" defaultValue={one(sp.starter)} /></label>
        <label>端数<select name="rounding" defaultValue={rounding}><option value="floor">切り捨て</option><option value="round">四捨五入</option><option value="ceil">切り上げ</option></select></label>
        <label>SAゲージ（本）<input name="sa" type="number" step="1" min="0" max="3" defaultValue={one(sp.sa)} /></label>
        <label>Dゲージ（本）<input name="drive" type="number" step="0.5" min="0" max="6" defaultValue={one(sp.drive)} /></label>
        <label>体力%<input name="hp" type="number" step="1" min="0" max="100" defaultValue={one(sp.hp)} /></label>
        <button type="submit" className="inline-button">計算</button>
      </form>
      {error ? <p role="alert" className="info-panel">入力エラー: {error}</p> : null}
      {unresolved.length ? <p role="alert" className="info-panel">技名を特定できませんでした: {unresolved.map((u: any) => `${u.token}（${u.reason === "ambiguous" ? "候補が複数" : "該当なし"}）`).join("、")}。除いて計算しています。</p> : null}
      {result ? (
        <section className="info-panel" aria-live="polite">
          <h2>{result.totalKind}: {result.total}</h2>
          <p>状態: {result.status}{result.complete ? "" : "（基礎ダメージ不明の手を含む）"}</p>
          <ol>{result.steps.map((s: any) => (
            <li key={s.index}>{s.name} — 基礎 {s.base ?? "不明"}（{s.baseSource === "official" ? "公式表" : s.baseSource}）{s.damage !== null ? ` → 補正後 ${s.damage}（${s.scaledPercent}%）` : ""}</li>
          ))}</ol>
          <p>ゲージ: SA {result.gauge.need.saStocks}本、D {result.gauge.need.driveBars ?? "不明"}（{result.gauge.need.driveBarsStatus}）{result.gauge.ok ? "" : " — 条件の確認が必要"}</p>
          <Notes items={(result.gauge.issues ?? []).map((i: any) => i.text)} title="ゲージの確認" />
          <Notes items={result.officialCorrectionNotes.map((n: any) => `${n.step}手目 ${n.move}: ${n.text}`)} title="公式の補正の記載" />
          <Notes items={result.unverified} title="未確認の事項" />
          <Notes items={result.warnings} />
          {character ? <p>{toolReturnLinks("combo", character).map((l, n) => <span key={l.href}>{n ? "　" : ""}<Link href={l.href}>{l.label} →</Link></span>)}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
