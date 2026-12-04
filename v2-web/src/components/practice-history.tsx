"use client";
import { getJstDateKey } from "@/lib/daily-training";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Empty, MY_STYLES as m, Portrait, type TileCharacter } from "@/components/my-ui";
import { practiceTotals, weekStrip } from "@/lib/practice-summary";
import { VisualIcon } from "@/components/visual-icon";
import { latestUnfinished, practiceHref, type PracticeSession } from "@/lib/daily-practice";
import { readOwnedPractice } from "@/lib/daily-practice-owner";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";
import type { PersonalOwner } from "@/lib/personalization-storage";
function usePracticeHistory() {
  const { state: identity, isCurrent } = usePersonalizationOwner();
  const owner: PersonalOwner | null = identity.status === "ready" ? identity.owner : null;
  const [snapshot, setSnapshot] = useState<{ owner: PersonalOwner | null; sessions: PracticeSession[]; unavailable: boolean; invalid: boolean }>({ owner: null, sessions: [], unavailable: false, invalid: false });
  useEffect(() => {
    if (!owner) return;
    let active = true;
    const refresh = () => {
      if (active && isCurrent()) setSnapshot({ owner, ...readOwnedPractice(owner) });
    };
    const timer = window.setTimeout(refresh, 0);
    window.addEventListener("storage", refresh); window.addEventListener("sf6dna-practice-change", refresh); window.addEventListener("pageshow", refresh);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("storage", refresh); window.removeEventListener("sf6dna-practice-change", refresh); window.removeEventListener("pageshow", refresh);
    };
  }, [owner, isCurrent]);
  const ready = !!owner && snapshot.owner === owner && isCurrent();
  return { ready, sessions: ready ? snapshot.sessions : [], unavailable: ready && snapshot.unavailable, invalid: ready && snapshot.invalid, authError: identity.status === "error" };
}
export function PracticeContinue() {
  const { ready, sessions, unavailable, invalid } = usePracticeHistory();
  const unfinished = latestUnfinished(sessions); const last = sessions[0];
  return <Link className="home-public-link" href={ready && unfinished ? practiceHref(unfinished.id) : ready && last ? "/me/training/history" : "/me/training"}>
    <strong><VisualIcon kind="training" />{ready && unfinished ? "15分練習の続き" : ready && last ? (last.plan.dateKey === getJstDateKey(new Date()) ? "今日の練習完了" : "前回の練習") : "今日の15分練習"}</strong>
    <span>{ready && unavailable ? "保存した練習を読み込めませんでした。練習は始められます。" : ready && invalid ? "読み込めない履歴があります。練習履歴で確認できます。" : ready && unfinished ? `${unfinished.completedIds.length} / 3 完了・残り ${15 - unfinished.completedIds.length * 5}分` : ready && last ? "15分完了・履歴を見る" : "5分ずつ、3つの課題"}</span>
  </Link>;
}
export function PracticeHistory({ characters = [] }: { characters?: TileCharacter[] }) {
  const { ready, sessions, unavailable, invalid, authError } = usePracticeHistory();
  if (authError) return <p role="alert" className={m.note}>認証状態を確認できません。再読み込みしてお試しください。</p>;
  if (!ready) return <p role="status" className={m.muted}>練習履歴を読み込んでいます。</p>;
  return <PracticeHistoryView sessions={sessions} unavailable={unavailable} invalid={invalid} characters={characters} now={new Date()} />;
}

/** Presentation only: reading and ownership checks stay in usePracticeHistory. */
export function PracticeHistoryView({ sessions, unavailable, invalid, characters, now }: { sessions: PracticeSession[]; unavailable: boolean; invalid: boolean; characters: TileCharacter[]; now: Date }) {
  const [visible, setVisible] = useState(10);
  const bySlug = new Map(characters.map(c => [c.slug, c]));
  const totals = practiceTotals(sessions);
  const week = weekStrip(sessions, now);
  if (unavailable) return <div className={m.empty} role="status"><h3>保存した練習を読み込めませんでした</h3><p>ブラウザの保存領域を確認してください。練習は新しく始められます。</p><Link className={m.cta} href="/me/training">今日の15分練習へ</Link></div>;
  return <div className={m.section} style={{ gap: 16 }}>
    {invalid ? <p role="status" className={m.note}>読み込めない保存内容がありました。利用できる履歴だけを表示しています。</p> : null}
    {!sessions.length ? <Empty icon="training" title="最初の15分を始めませんか？" body="始めた練習が、ここに日付つきで残ります。3つの5分メニューを終えると「完了」と記録されます。" cta={{ href: "/me/training", label: "今日の15分練習へ" }} second={{ href: "/diagnosis", label: "課題診断で練習を選ぶ" }} /> : <>
      <div className={m.two}>
        <div className={m.panel}><h2 style={{ fontSize: "1rem" }}>これまでの練習</h2><p className={m.muted} style={{ margin: 0 }}>保存されている練習 <strong style={{ color: "var(--text)", fontSize: "1.3rem" }}>{totals.total}</strong> 回・15分完了 <strong style={{ color: "var(--text)", fontSize: "1.3rem" }}>{totals.completed}</strong> 回</p></div>
        <div className={m.panel}><h2 style={{ fontSize: "1rem" }}>直近7日</h2><div className={m.week} aria-label="直近7日の練習状況">{week.map(d => <span key={d.dateKey}>{d.label}<b data-state={d.state} aria-label={`${d.dateKey} ${d.state === "done" ? "15分完了" : d.state === "part" ? "途中" : "記録なし"}`}>{d.state === "done" ? "✓" : d.state === "part" ? "…" : "·"}</b></span>)}</div></div>
      </div>
      <ol className={m.timeline}>{sessions.slice(0, visible).map(s => {
        const c = s.characterSlug ? bySlug.get(s.characterSlug) : undefined;
        return <li key={s.id} data-done={s.completedAt ? "1" : "0"}>
          <div className={m.when}><time dateTime={s.startedAt}><strong>{new Date(s.startedAt).toLocaleString("ja-JP")}</strong></time><span className={`${m.badge} ${s.completedAt ? m.badgeMain : ""}`}>{s.completedAt ? "✓ 15分完了" : `${s.completedIds.length} / 3 完了`}</span></div>
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{s.plan.theme}</h2>
          {s.characterSlug ? <div data-character-slug={s.characterSlug} style={{ display: "flex", alignItems: "center", gap: 8 }}>{c ? <Portrait character={c} /> : null}<Link href={`/characters/${s.characterSlug}`}>{c?.name ?? s.characterSlug}</Link></div> : null}
          <ul className={m.list}>{s.plan.items.map(i => <li key={i.id} className={m.row}><span style={{ fontWeight: 600 }}>5分 · {i.title}</span><span aria-label={s.completedIds.includes(i.id) ? "完了" : "未完了"} className={m.badge}>{s.completedIds.includes(i.id) ? "✓ 完了" : "未完了"}</span></li>)}</ul>
          {s.completedAt ? <p className={m.muted} style={{ margin: 0 }}>完了：<time dateTime={s.completedAt}>{new Date(s.completedAt).toLocaleString("ja-JP")}</time></p> : null}
          {s.diagnosisId ? <p className={m.muted} style={{ margin: 0 }}>課題診断から選んだメニューです。</p> : null}
          <div className={m.actions}><Link className={s.completedAt ? m.ctaGhost : m.cta} href={practiceHref(s.id)}>{s.completedAt ? "練習内容を見る" : "続きから"}</Link>{s.completedAt ? <Link className={m.ctaGhost} href={`${practiceHref(s.id)}&new=1`}>もう一度練習する</Link> : null}</div>
        </li>;
      })}</ol>
      {sessions.length > visible ? <button type="button" className={m.ctaGhost} onClick={() => setVisible(n => n + 10)}>次の10件を見る</button> : null}
    </>}
  </div>;
}
