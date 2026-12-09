import type { Metadata } from "next";
import Link from "next/link";
import { toolReturnLinks } from "@/lib/character-analysis-links";
import { AdZone } from "@/components/ad-zone";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions, getFrameIndex } from "@/lib/analysis/punish-data";
import { analyzePressure, GAP_LABEL, OPTION_LABEL } from "@/lib/analysis/pressure-checker.mjs";
import { AnalysisHero, CharSelect, Notes, PATCH_NOTE, one, type SP } from "../_components/analysis";

export const metadata: Metadata = { title: "連携の隙チェック（プレビュー）", robots: { index: false, follow: false } };
const SLOTS = [1, 2, 3, 4];
const VERDICT: Record<string, string> = { ALL_TIGHT: "全て隙なし", HAS_GAP: "隙あり", PARTIAL: "一部判定不能（条件つき）" };

export default async function PressurePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; // read first so the route is always dynamic
  assertAnalysisPreview();
  const index = getFrameIndex();
  const attacker = one(sp.attacker), defender = one(sp.defender);
  const atkMoves: any[] = index.characters[attacker]?.moves.filter((m: any) => m.startup !== null) ?? [];
  const steps = SLOTS.map((i) => ({ moveKey: one(sp[`m${i}`]), joint: one(sp[`j${i}`]) === "cancel" ? "cancel" : "link" })).filter((s) => s.moveKey);
  let result: any = null, error: string | null = null;
  if (attacker && defender && index.characters[defender] && steps.length >= 2) {
    try { result = analyzePressure(index, { attacker, defender, steps }); }
    catch (e) { error = e instanceof Error ? e.message : "入力を確認してください"; }
  }
  const chars = characterOptions();
  return (
    <div className="site-shell page-stack">
      <AnalysisHero tag="PRESSURE CHECKER" title="連携の隙チェック" held={index.held.length}>
        相手（攻撃側）の連携をガードしたとき、技の間に割り込める隙があるかをフレーム表で比較します。{PATCH_NOTE}
      </AnalysisHero>
      <form method="get" className="info-panel" style={{ display: "grid", gap: 12 }}>
        <CharSelect name="attacker" label="連携する側のキャラ" value={attacker} options={chars} />
        <CharSelect name="defender" label="ガードして割り込む側のキャラ" value={defender} options={chars} />
        {atkMoves.length ? SLOTS.map((i) => (
          <fieldset key={i} style={{ border: 0, padding: 0, display: "grid", gap: 6 }}>
            <label>{i}手目<select name={`m${i}`} defaultValue={one(sp[`m${i}`])}><option value="">{i <= 2 ? "選択" : "（なし）"}</option>{atkMoves.map((m) => <option key={m.key} value={m.key}>{m.name} {m.command ?? ""}</option>)}</select></label>
            {i > 1 ? <label>前の技からのつなぎ<select name={`j${i}`} defaultValue={one(sp[`j${i}`]) || "link"}><option value="link">ガードさせてから次を出す（目押し）</option><option value="cancel">キャンセル</option></select></label> : null}
          </fieldset>
        )) : <p>連携する側のキャラを選んで「検索」を押すと、技を選べます。</p>}
        <button type="submit" className="inline-button">検索</button>
      </form>
      {error ? <p role="alert" className="info-panel">入力エラー: {error}</p> : null}
      {attacker && defender && index.characters[defender] && steps.length < 2 ? <p className="info-panel" role="status">技を2手以上選んで「検索」を押してください（現在 {steps.length} 手）。</p> : null}
      {result ? (
        <section className="info-panel" aria-live="polite">
          <h2>判定: {VERDICT[result.verdict] ?? result.verdict}</h2>
          <p>相手の最速通常技: {result.defenderFastestNormal ?? "不明"}F</p>
          <ol>{result.gaps.map((g: any) => (
            <li key={g.from}>
              <strong>{g.fromMove} → {g.toMove}</strong>（{g.joint === "cancel" ? "キャンセル" : "目押し"}）<br />
              {GAP_LABEL[g.status] ?? g.status}{g.G ? ` ／ 到達まで ${g.G.best === g.G.worst ? g.G.worst : `${g.G.best}〜${g.G.worst}`}F` : ""}
              {g.options.length ? <ul>{g.options.slice(0, 8).map((o: any) => <li key={o.key}>{o.name} {o.command ?? ""}（発生{o.startup}F）— {OPTION_LABEL[o.kind] ?? o.kind}</li>)}</ul> : null}
              <Notes items={g.notes} title="この区間の注意" />
            </li>
          ))}</ol>
          <Notes items={result.warnings} />
          <p>{toolReturnLinks("pressure", attacker).map((l, n) => <span key={l.href}>{n ? "　" : ""}<Link href={l.href}>{l.label} →</Link></span>)}</p>
        </section>
      ) : null}
      <AdZone page="analysis-tools" slot="tools-bottom" />
    </div>
  );
}
