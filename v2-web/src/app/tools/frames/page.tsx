import type { Metadata } from "next";
import Link from "next/link";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions, getFrameIndex } from "@/lib/analysis/punish-data";
import { parseFrameValue } from "@/lib/analysis/frame-parse.mjs";
import { BOUND_FIELDS, PAGE_SIZE, buildRows, paramsToState, runSearch, stateToParams, toggleCompare } from "@/lib/analysis/frame-search-core.mjs";
import { AddToCollectionButton } from "@/components/add-to-collection-button";
import { AnalysisHero, Notes, PATCH_NOTE, one, type SP } from "../_components/analysis";

export const metadata: Metadata = { title: "フレームデータ検索（プレビュー）", robots: { index: false, follow: false } };

let cache: { rows: any[]; byId: Map<string, any> } | null = null;
function data() {
  if (cache) return cache;
  const rows = buildRows(getFrameIndex(), parseFrameValue);
  cache = { rows, byId: new Map(rows.map((r: any) => [r.id, r])) };
  return cache;
}
const TYPES: Record<string, string> = { NORMAL: "通常技", SPECIAL: "必殺技", SUPER: "スーパーアーツ", AIR: "ジャンプ技", UNIQUE: "固有技", THROW: "投げ" };

export default async function FramesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  assertAnalysisPreview();
  const { rows, byId } = data();
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) { const s = one(v); if (s && k !== "toggle" && k !== "page") usp.set(k, s.slice(0, 80)); }
  const { state, compare: cmp0 } = paramsToState(usp, byId);
  const toggle = one(sp.toggle);
  const compare: string[] = toggle ? toggleCompare(cmp0, toggle, byId) : cmp0;
  const result = runSearch(rows, state);
  const page = Math.max(1, Math.min(Number(one(sp.page)) || 1, 1000));
  const slice = result.list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const types = Array.from(new Set(rows.map((r: any) => r.type).filter(Boolean))) as string[];
  const href = (over: Record<string, string>, cmp = compare) => {
    const p = stateToParams(state, cmp);
    for (const [k, v] of Object.entries(over)) v ? p.set(k, v) : p.delete(k);
    return `/tools/frames?${p.toString()}`;
  };
  const hiddenCmp = compare.length ? <input type="hidden" name="cmp" value={compare.join(",")} /> : null;
  return (
    <div className="site-shell page-stack">
      <AnalysisHero tag="FRAME SEARCH" title="フレームデータ検索" held={getFrameIndex().held.length}>
        公式フレーム表（全キャラ）を、キャラ・技種別・発生・ガード時有利不利・持続で絞り込み、最大4技を並べて比較できます。数値として読めない値（注記・不明）は範囲指定の結果から外し、その件数を表示します。{PATCH_NOTE}
      </AnalysisHero>
      <form method="get" className="info-panel" style={{ display: "grid", gap: 12 }}>
        <label>キャラ<select name="chr" defaultValue={state.chr}><option value="">すべて</option>{characterOptions().map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
        <label>技種別<select name="typ" defaultValue={state.typ}><option value="">すべて</option>{types.map((t) => <option key={t} value={t}>{TYPES[t] ?? t}</option>)}</select></label>
        <label>技名・コマンド<input name="txt" defaultValue={state.txt} maxLength={40} /></label>
        {BOUND_FIELDS.map((b: any) => (
          <fieldset key={b.field} style={{ border: 0, padding: 0, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <label>{b.label} 最小<input name={b.min} defaultValue={state[b.min]} inputMode="numeric" size={5} /></label>
            <label>最大<input name={b.max} defaultValue={state[b.max]} inputMode="numeric" size={5} /></label>
          </fieldset>
        ))}
        <label>並び替え<select name="srt" defaultValue={state.srt}><option value="">指定なし</option><option value="startup">発生</option><option value="active">持続</option><option value="recovery">全体の硬直</option><option value="block">ガード時</option></select></label>
        <label>順序<select name="dir" defaultValue={state.dir}><option value="asc">昇順</option><option value="desc">降順</option></select></label>
        {hiddenCmp}
        <button type="submit" className="inline-button">検索</button>
      </form>
      {result.blocked ? <div role="alert" className="info-panel"><strong>入力を確認してください</strong><ul>{result.errors.map((e) => <li key={e.id}>{e.message}</li>)}</ul></div> : (
        <section className="info-panel" aria-live="polite">
          <h2>{result.list.length}件{result.unknownExcluded ? `（範囲指定した項目が数値で読めない ${result.unknownExcluded}件は除外）` : ""}</h2>
          {compare.length ? (
            <div style={{ overflowX: "auto" }}>
              <h3>比較（{compare.length}/4）</h3>
              <table><thead><tr><th>技</th><th>発生</th><th>持続</th><th>硬直</th><th>ガード時</th></tr></thead><tbody>
                {compare.map((id) => { const r = byId.get(id); return r ? <tr key={id}><td>{r.charName} {r.name}</td><td>{r.raw.startup ?? "—"}</td><td>{r.raw.active ?? "—"}</td><td>{r.raw.recovery ?? "—"}</td><td>{r.raw.block ?? "—"}</td></tr> : null; })}
              </tbody></table>
              <p><Link href={href({}, [])}>比較をクリア</Link></p>
            </div>
          ) : null}
          <div style={{ overflowX: "auto" }}>
            <table><thead><tr><th>キャラ</th><th>技</th><th>入力</th><th>発生</th><th>持続</th><th>硬直</th><th>ガード時</th><th>比較</th><th>保存</th></tr></thead><tbody>
              {slice.map((r: any) => (
                <tr key={r.id}><td>{r.charName}</td><td>{r.name}</td><td>{r.command}</td><td>{r.raw.startup ?? "—"}</td><td>{r.raw.active ?? "—"}</td><td>{r.raw.recovery ?? "—"}</td><td>{r.raw.block ?? "—"}</td>
                  <td><Link className="tool-row-action" href={href({ page: String(page) }, toggleCompare(compare, r.id, byId))}>{compare.includes(r.id) ? "外す" : "追加"}</Link></td><td><AddToCollectionButton kind="move" refId={r.id} label={`${r.charName} ${r.name}`} /></td></tr>
              ))}
            </tbody></table>
          </div>
          <nav aria-label="ページ">
            {page > 1 ? <Link href={href({ page: String(page - 1) })}>前へ</Link> : null}{" "}
            {page * PAGE_SIZE < result.list.length ? <Link href={href({ page: String(page + 1) })}>次へ</Link> : null}
          </nav>
          <Notes items={["表の値は公式フレーム表の原文です。注記（※）つきの値は、条件によって変わる可能性があります。"]} />
        </section>
      )}
    </div>
  );
}
