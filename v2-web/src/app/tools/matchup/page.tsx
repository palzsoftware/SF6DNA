import type { Metadata } from "next";
import Link from "next/link";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions, getFrameIndex } from "@/lib/analysis/punish-data";
import { findPunishes, listUnsafeMoves } from "@/lib/analysis/punish-finder.mjs";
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

export default async function MatchupGuidePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  assertAnalysisPreview();
  const index = getFrameIndex();
  const me = one(sp.me), opp = one(sp.opp);
  const ok = me && opp && index.characters[me] && index.characters[opp];
  const mine = ok ? punishTable(index, me, opp) : [];
  const theirs = ok ? punishTable(index, opp, me) : [];
  const name = (s: string) => index.characters[s]?.name ?? s;
  return (
    <div className="site-shell page-stack">
      <AnalysisHero tag="MATCHUP GUIDE" title="キャラ対策ガイド">
        自分と相手のキャラを選ぶと、「相手のどの技をガードしたら反撃の候補があるか」と「自分のどの技が反撃の候補を受けるか」を公式フレーム表の数値から並べます（成立を保証するものではありません）。{PATCH_NOTE}
      </AnalysisHero>
      <form method="get" className="info-panel" style={{ display: "grid", gap: 12 }}>
        <CharSelect name="me" label="自分のキャラ" value={me} options={characterOptions()} />
        <CharSelect name="opp" label="相手のキャラ" value={opp} options={characterOptions()} />
        <button type="submit" className="inline-button">表示</button>
      </form>
      {ok ? (
        <>
          <section className="info-panel" aria-live="polite">
            <h2>{name(opp)}の技をガードしたとき（{name(me)}の反撃候補）</h2>
            <ol>{mine.map(({ m, best, note }: any) => (
              <li key={m.key}><strong>{m.name}</strong>（ガード時 {m.block?.raw ?? m.block?.min ?? "?"}）→ {best ? `${best.name}（発生${best.startup}F・余裕${best.margin}F）` : note ?? "表の数値上は候補なし"}</li>
            ))}</ol>
            {mine.length === 0 ? <p>該当する技がありません。</p> : null}
          </section>
          <section className="info-panel">
            <h2>{name(me)}の技が反撃候補を受けるもの（{name(opp)}側の候補）</h2>
            <ol>{theirs.map(({ m, best, note }: any) => (
              <li key={m.key}><strong>{m.name}</strong>（ガード時 {m.block?.raw ?? m.block?.min ?? "?"}）→ {best ? `${best.name}（発生${best.startup}F）` : note ?? "表の数値上は候補なし"}</li>
            ))}</ol>
          </section>
          <section className="info-panel">
            <h2>関連ページ</h2>
            <ul>
              <li><Link href={`/characters/${opp}/matchups`}>{name(opp)}の対策（キャラ別）</Link></li>
              <li><Link href={`/tools/punish?attacker=${me}&defender=${opp}`}>確反検索で詳しく調べる</Link></li>
              <li><Link href="/matchup-card">対策カード</Link></li>
            </ul>
          </section>
          <Notes items={["反撃の候補は公式表の数値から計算した参考値で、実際に成立するとは限りません。距離・ヒットバック・移動・入力の難しさを含みません（密着想定）。資料の対応Patchは未確認です。", "操作タイプはクラシックで計算しています。"]} />
        </>
      ) : <p className="info-panel">自分と相手のキャラを選んでください。</p>}
    </div>
  );
}
