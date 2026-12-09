import type { Metadata } from "next";
import Link from "next/link";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions, getFrameIndex } from "@/lib/analysis/punish-data";
import { findPunishes, listUnsafeMoves } from "@/lib/analysis/punish-finder.mjs";
import "./matchup.css";
import { CounterplayPanel } from "@/components/counterplay-panel";
import counterplayEntries from "@/data/counterplay-entries.json";
import { applyConditions, entriesFor, groupByKind } from "@/lib/analysis/counterplay-schema.mjs";
import { AnalysisHero, CharSelect, Notes, PATCH_NOTE, one, type SP } from "../_components/analysis";

export const metadata: Metadata = { title: "キャラ対策ガイド（プレビュー）", robots: { index: false, follow: false } };
const TOP = 12;

/** For each of the opponent's unsafe moves: the fastest punish this character has (reuses the punish finder core). */
function punishTable(index: any, attacker: string, defender: string) {
  return listUnsafeMoves(index, defender).slice(0, TOP).map((m: any) => {
    let best: any = null, note: string | null = null;
    try {
      const r = findPunishes(index, { attacker, defender, defenderMoveKey: m.key, controlType: "classic", distance: "contact" });
      best = r.results[0] ?? null;
    } catch (e) { note = e instanceof Error ? e.message : "計算できません"; }
    return { m, best, note };
  });
}

type Row = { m: any; best: any; note: string | null };
const TYPE_LABEL: Record<string, string> = { SPECIAL: "必殺技", SUPER: "SA・CA", NORMAL: "通常技", THROW: "投げ", DRIVE: "ドライブ技", UNIQUE: "特殊技", TARGET_COMBO: "ターゲットコンボ" };
const typeLabel = (t: unknown) => TYPE_LABEL[String(t).toUpperCase()] ?? String(t);
const blockText = (m: any) => String(m.block?.raw ?? m.block?.min ?? "?");

function MoveRow({ r, side }: { r: Row; side: "me" | "opp" }) {
  const { m, best, note } = r;
  return (
    <li className={`mu-row mu-row--${side}`}>
      <div className="mu-move">
        <strong className="mu-move__name">{m.name}</strong>
        {m.type ? <span className="mu-tag">{typeLabel(m.type)}</span> : null}
      </div>
      <div className="mu-stat" aria-label="ガード時フレーム">
        <span className="mu-stat__label">ガード時</span>
        <span className="mu-stat__num mu-stat__num--bad">{blockText(m)}</span>
      </div>
      {best ? (
        <div className="mu-punish">
          <span className="mu-stat__label">反撃の候補</span>
          <strong className="mu-punish__name">{best.name}</strong>
          <span className="mu-chips">
            <span className="mu-chip">発生 <b>{best.startup}F</b></span>
            {side === "me" ? <span className="mu-chip">猶予 <b>{best.margin}F</b></span> : null}
          </span>
        </div>
      ) : (
        <div className="mu-punish mu-punish--none"><span className="mu-stat__label">反撃の候補</span><span>{note ?? "表の数値上は候補なし"}</span></div>
      )}
      <details className="mu-detail">
        <summary>条件を見る</summary>
        <p>公式フレーム表（2026-10-23取得）の数値だけから計算した候補です。距離・ヒットバック・持続・ゲージ・入力の難しさは含みません（密着・クラシック想定）。対応Patchは未確認です。</p>
      </details>
    </li>
  );
}

export default async function MatchupGuidePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  assertAnalysisPreview();
  const index = getFrameIndex();
  const me = one(sp.me), opp = one(sp.opp);
  const view = one(sp.view) === "defend" ? "defend" : "attack";
  const ok = me && opp && index.characters[me] && index.characters[opp];
  const mine: Row[] = ok ? punishTable(index, me, opp) : [];
  const theirs: Row[] = ok ? punishTable(index, opp, me) : [];
  const name = (s: string) => index.characters[s]?.name ?? s;
  const kinds = ok ? [...new Set((view === "attack" ? mine : theirs).map((r) => String(r.m.type ?? "")).filter(Boolean))] : [];
  const kind = one(sp.kind);
  const minGuard = Number(one(sp.min)) || 0;
  const shown = (view === "attack" ? mine : theirs).filter((r) =>
    (!kind || String(r.m.type ?? "") === kind) && (minGuard === 0 || Number(r.m.guaranteed) >= minGuard));
  const dist = one(sp.dist), pos = one(sp.pos), saW = one(sp.sa), drW = one(sp.drive);
  const want = { distance: ["near", "mid", "far"].includes(dist) ? dist : undefined, position: ["center", "corner"].includes(pos) ? pos : undefined,
    sa: /^[0-3]$/.test(saW) ? Number(saW) : undefined, drive: /^([0-9]|10)$/.test(drW) ? Number(drW) : undefined };
  const cpMatched = ok ? applyConditions(entriesFor(counterplayEntries as any[], me, opp), want) : [];
  const cpStates: Record<string, "match" | "unknown"> = Object.fromEntries(cpMatched.map((x) => [x.e.id, x.m]));
  const q = (o: Record<string, string>) => `?${new URLSearchParams({ me, opp, view, ...(kind ? { kind } : {}), ...(minGuard ? { min: String(minGuard) } : {}), ...o }).toString()}`;
  return (
    <div className="site-shell page-stack mu">
      <AnalysisHero tag="MATCHUP GUIDE" title="キャラ対策ガイド" held={index.held.length}>
        自分と相手のキャラを選ぶと、公式フレーム表の数値から「ガードしたとき反撃の候補がある技」を並べます。成立を保証するものではありません。
      </AnalysisHero>
      <form method="get" className="mu-form">
        <CharSelect name="me" label="自分のキャラ" value={me} options={characterOptions()} />
        <span className="mu-vs" aria-hidden="true">VS</span>
        <CharSelect name="opp" label="相手のキャラ" value={opp} options={characterOptions()} />
        <input type="hidden" name="view" value={view} />
        <button type="submit" className="primary-button">表示</button>
      </form>
      {ok ? (
        <>
          <section className="mu-card" aria-label="対戦カード">
            <div className="mu-side mu-side--me"><small>自分</small><strong>{name(me)}</strong></div>
            <span className="mu-vs mu-vs--big" aria-hidden="true">VS</span>
            <div className="mu-side mu-side--opp"><small>相手</small><strong>{name(opp)}</strong></div>
          </section>
          <nav className="mu-tabs" aria-label="表示切替">
            <Link href={q({ view: "attack", kind: "" })} aria-current={view === "attack" ? "page" : undefined} className={view === "attack" ? "is-active" : ""}>反撃を狙う</Link>
            <Link href={q({ view: "defend", kind: "" })} aria-current={view === "defend" ? "page" : undefined} className={view === "defend" ? "is-active" : ""}>反撃に注意する</Link>
          </nav>
          <p className="mu-lead" aria-live="polite">
            {view === "attack" ? `${name(opp)}の技をガードしたとき、${name(me)}に反撃の候補がある技（不利の大きい順・上位${TOP}件）` : `${name(me)}の技をガードされたとき、${name(opp)}に反撃の候補がある技（不利の大きい順・上位${TOP}件）`}
          </p>
          <div className="mu-filters" role="group" aria-label="絞り込み">
            <Link href={q({ kind: "" })} className={!kind ? "is-active" : ""}>すべて</Link>
            {kinds.map((k) => <Link key={k} href={q({ kind: k })} className={kind === k ? "is-active" : ""}>{typeLabel(k)}</Link>)}
            <span className="mu-sep" aria-hidden="true" />
            {[0, 5, 8].map((n) => <Link key={n} href={q({ min: n ? String(n) : "" })} className={minGuard === n ? "is-active" : ""}>{n ? `不利${n}F以上` : "不利すべて"}</Link>)}
          </div>
          <ol className="mu-list">
            {shown.map((r) => <MoveRow key={r.m.key} r={r} side={view === "attack" ? "me" : "opp"} />)}
          </ol>
          {shown.length === 0 ? <p className="info-panel">この条件に該当する技がありません。</p> : null}
          <form method="get" className="mu-cond" aria-label="実戦対策の条件">
            <input type="hidden" name="me" value={me} /><input type="hidden" name="opp" value={opp} /><input type="hidden" name="view" value={view} />
            <label>距離<select name="dist" defaultValue={dist}><option value="">指定なし</option><option value="near">近距離</option><option value="mid">中距離</option><option value="far">遠距離</option></select></label>
            <label>画面位置<select name="pos" defaultValue={pos}><option value="">指定なし</option><option value="center">画面中央</option><option value="corner">画面端</option></select></label>
            <label>SAゲージ（本数）<select name="sa" defaultValue={saW}><option value="">指定なし</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label>
            <label>Driveゲージ（目盛り）<select name="drive" defaultValue={drW}><option value="">指定なし</option>{[0,1,2,3,4,5,6,7,8,9,10].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
            <button type="submit" className="primary-button">条件を反映</button>
            <Link href={`/tools/combo-finder?character=${me}`}>{name(me)}のコンボ検索へ</Link>
          </form>
          <CounterplayPanel groups={groupByKind(cpMatched.map((x) => x.e))} states={cpStates} />
          <section className="info-panel mu-links">
            <h2>関連ページ</h2>
            <ul>
              <li><Link href={`/characters/${opp}/matchups`}>{name(opp)}の対策（キャラ別）</Link></li>
              <li><Link href={`/tools/punish?attacker=${me}&defender=${opp}`}>確反検索で詳しく調べる</Link></li>
              <li><Link href={`/tools/oki?attacker=${me}`}>{name(me)}の起き攻め検索</Link></li>
              <li><Link href={`/tools/pressure?attacker=${me}&defender=${opp}`}>{name(me)}の連携の隙（{name(opp)}相手）</Link></li>
              <li><Link href="/me/training">今日の15分練習を見る（診断にもとづく練習）</Link></li>
              <li><Link href="/matchup-card">対策カード</Link></li>
            </ul>
          </section>
          <Notes items={["反撃の候補は公式表の数値から計算した参考値で、実際に成立するとは限りません。距離・ヒットバック・移動・入力の難しさを含みません（密着想定）。資料の対応Patchは未確認です。", "操作タイプはクラシックで計算しています。"]} />
        </>
      ) : <p className="info-panel">自分と相手のキャラを選んでください。</p>}
    </div>
  );
}
