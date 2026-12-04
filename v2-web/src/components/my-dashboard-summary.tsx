"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readLearningProgress } from "@/lib/character-learning-progress";
import { readCollection, readWeakMatchups } from "@/lib/personal-extras";
import { collectionGroups, type StrategyIndex } from "@/lib/collection-view";
import { getCharacterStatuses, getFavoriteCharacterSlugs, getRankHistory, type CharacterUseStatus, type PersonalOwner } from "@/lib/personalization-storage";
import { getDiagnosisHistory, type DiagnosisHistoryRecord } from "@/lib/local-user-tools";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { readSupabaseDiagnosisHistory, type DbDiagnosisHistoryRecord, type DiagnosisHistorySupabaseClient } from "@/lib/diagnosis-history-supabase";
import { readOwnedPractice } from "@/lib/daily-practice-owner";
import { practiceHref, latestUnfinished, type PracticeSession } from "@/lib/daily-practice";
import { todaySession, weekStrip } from "@/lib/practice-summary";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";
import { CharacterTile, Empty, Section, StatusBadge, MY_STYLES as s, type TileCharacter } from "@/components/my-ui";
import { diagnosisAxisLabel } from "@/lib/diagnosis-axis-labels";

type HistoryRow = DiagnosisHistoryRecord | DbDiagnosisHistoryRecord;
export type DashboardData = {
  owner: "guest" | "account";
  statuses: Record<string, CharacterUseStatus>; favorites: string[]; weak: Record<string, { note: string }>;
  collection: ReturnType<typeof collectionGroups>; collectionCount: number;
  rank: { characterName: string; metric: string; value: string | number; date: string } | null;
  learnedCharacters: number; learnedItems: number;
  sessions: PracticeSession[]; practiceUnavailable: boolean;
  /** undefined = still loading, null = could not be read */
  diagnosis: HistoryRow[] | null | undefined;
};

function load(owner: PersonalOwner, index: StrategyIndex): Omit<DashboardData, "diagnosis"> {
  const rank = getRankHistory(owner).at(-1);
  const entries = Object.values(readLearningProgress(owner) ?? {});
  const collection = readCollection(owner);
  const practice = readOwnedPractice(owner);
  return {
    owner: owner === "guest" ? "guest" : "account",
    statuses: getCharacterStatuses(owner), favorites: getFavoriteCharacterSlugs(owner), weak: readWeakMatchups(owner),
    collection: collectionGroups(collection, index), collectionCount: collection.length,
    rank: rank ? { characterName: rank.characterName, metric: rank.metric, value: rank.value, date: rank.date } : null,
    learnedCharacters: entries.length, learnedItems: entries.reduce((n, e) => n + (e?.done?.length ?? 0), 0),
    sessions: practice.sessions, practiceUnavailable: practice.unavailable,
  };
}

/** Reads data that already lives on this device (and the account's diagnosis history). It writes nothing and creates no new storage. */
export function MyDashboardSummary({ characters = [], strategyIndex = {} }: { characters?: TileCharacter[]; strategyIndex?: StrategyIndex }) {
  const { state, isCurrent } = usePersonalizationOwner();
  const owner = state.status === "ready" ? state.owner : null;
  const [data, setData] = useState<DashboardData | null>(null);
  useEffect(() => {
    if (!owner) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active || !isCurrent()) return;
      setData({ ...load(owner, strategyIndex), diagnosis: undefined });
      const done = (records: HistoryRow[] | null) => { if (active && isCurrent()) setData(d => d ? { ...d, diagnosis: records } : d); };
      if (owner === "guest") done(getDiagnosisHistory("guest"));
      else {
        try {
          void readSupabaseDiagnosisHistory(owner, getSupabaseBrowserClient() as unknown as DiagnosisHistorySupabaseClient)
            .then(r => done(r.status === "ok" ? r.records : null)).catch(() => done(null));
        } catch { done(null); }
      }
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [owner, isCurrent, strategyIndex]);
  if (state.status === "loading") return <p className={s.muted} role="status">読み込み中です。</p>;
  if (state.status === "error") return <p role="alert" className={s.note}>この端末の保存先を確認できませんでした。再読み込みしてください。</p>;
  if (!data) return <p className={s.muted} role="status">読み込み中です。</p>;
  return <DashboardView data={data} characters={characters} now={new Date()} />;
}

const axisText = (r: { key: string; label?: string }) => { const t = diagnosisAxisLabel(r.key); return t === r.key && r.label ? r.label : t; };
const byStatus = (data: DashboardData, characters: TileCharacter[], st: CharacterUseStatus) => characters.filter(c => data.statuses[c.slug] === st);

export function DashboardView({ data, characters, now }: { data: DashboardData; characters: TileCharacter[]; now: Date }) {
  const bySlug = new Map(characters.map(c => [c.slug, c]));
  const picked = (["main", "sub", "learning"] as const).flatMap(st => byStatus(data, characters, st));
  const today = todaySession(data.sessions, now);
  const unfinished = latestUnfinished(data.sessions);
  const week = weekStrip(data.sessions, now);
  const weakEntries = Object.entries(data.weak);
  const favChars = data.favorites.map(f => bySlug.get(f)).filter((c): c is TileCharacter => Boolean(c));
  const latestDiag = Array.isArray(data.diagnosis) ? data.diagnosis[0] : null;
  const where = data.owner === "guest" ? "この端末のブラウザ" : "このアカウント（この端末のブラウザ内）";
  return <div className={s.section} style={{ gap: 24 }}>
    <p className={s.note}>{where}に保存されたデータを表示しています。端末間では同期されません{data.owner === "account" ? "（診断履歴のみアカウントに保存されます）" : "。診断履歴もこのブラウザ内の保存です"}。</p>

    <Section title="今日の15分練習" more={{ href: "/me/training/history", label: "練習履歴" }}>
      <div className={s.panel}>
        {data.practiceUnavailable ? <p className={s.muted} style={{ margin: 0 }} role="status">保存した練習を読み込めませんでした。練習は新しく始められます。</p>
          : today ? <>
            <strong>{today.plan.theme}</strong>
            <div className={s.progress} aria-label={`${today.completedIds.length} / 3 完了`}>{[0, 1, 2].map(i => <i key={i} data-on={i < today.completedIds.length ? "1" : "0"} />)}</div>
            <p className={s.muted} style={{ margin: 0 }}>{today.completedAt ? "今日の15分は完了しています。" : `${today.completedIds.length} / 3 完了・続きから再開できます。`}</p>
          </> : <p className={s.muted} style={{ margin: 0 }}>今日の練習はまだ始めていません。3つの5分メニュー、合計15分です。</p>}
        <div className={s.actions}>
          <Link className={s.cta} href={unfinished ? practiceHref(unfinished.id) : "/me/training"}>{unfinished ? "続きから練習する" : today?.completedAt ? "もう一度練習する" : "今日の15分練習へ"}</Link>
          {today?.completedAt ? <Link className={s.ctaGhost} href={practiceHref(today.id)}>今日の内容を見る</Link> : null}
        </div>
        {data.sessions.length ? <div className={s.week} aria-label="直近7日の練習状況">{week.map(d => <span key={d.dateKey}>{d.label}<b data-state={d.state} aria-label={`${d.dateKey} ${d.state === "done" ? "15分完了" : d.state === "part" ? "途中" : "記録なし"}`}>{d.state === "done" ? "✓" : d.state === "part" ? "…" : "·"}</b></span>)}</div> : null}
      </div>
    </Section>

    <Section title="使うキャラクター" more={{ href: "/my-characters", label: "マイキャラ設定" }}>
      {picked.length ? <ul className={`${s.grid} ${s.wide}`}>{picked.map(c => <li key={c.slug}><CharacterTile character={c} badges={<StatusBadge status={data.statuses[c.slug]} />} /></li>)}</ul>
        : <Empty icon="character" title="メイン・サブ・練習中は未設定です" body="使うキャラクターを設定すると、ここから詳細ページへすぐ移動できます。" cta={{ href: "/my-characters", label: "キャラクターを設定する" }} />}
    </Section>

    <Section title="苦手キャラ" more={{ href: "/me/collection#weak", label: "管理" }}>
      {weakEntries.length ? <ul className={`${s.grid} ${s.wide}`}>{weakEntries.map(([slug, w]) => { const c = bySlug.get(slug) ?? { slug, name: slug, imageUrl: null };
        return <li key={slug}><CharacterTile character={c} sub={w.note || "メモなし"} href={`/characters/${slug}?tab=counters`} /></li>; })}</ul>
        : <Empty icon="attention" title="苦手キャラは未登録です" body="対策したい相手を登録すると、対策ページへの近道になります。" cta={{ href: "/me/collection#weak", label: "苦手キャラを登録する" }} />}
    </Section>

    <div className={s.two}>
      <Section title="Collection" more={{ href: "/me/collection", label: "開く" }}>
        {data.collectionCount ? <ul className={s.chips}>{data.collection.map(g => <li key={g.key}><Link href={`/me/collection#collection-${g.key}`}>{g.label}<b>{g.entries.length}</b></Link></li>)}</ul>
          : <Empty icon="source" title="まだ保存していません" body="コンボ・技・動画のページから「コレクションに追加」で保存できます。" cta={{ href: "/characters", label: "キャラクターを見る" }} />}
      </Section>
      <Section title="お気に入り" more={{ href: "/favorites", label: "開く" }}>
        {favChars.length ? <ul className={s.chips}>{favChars.slice(0, 8).map(c => <li key={c.slug}><Link href={`/characters/${c.slug}`}>{c.name}</Link></li>)}{favChars.length > 8 ? <li className={s.muted}>ほか{favChars.length - 8}件</li> : null}</ul>
          : <Empty icon="saved" title="お気に入りは未登録です" body="キャラクターページや動画カードの☆から追加できます。" cta={{ href: "/videos", label: "動画を探す" }} />}
      </Section>
    </div>

    <div className={s.two}>
      <Section title="診断結果" more={{ href: "/diagnosis/history", label: "診断履歴" }}>
        {data.diagnosis === undefined ? <p className={s.muted} role="status">診断履歴を読み込んでいます。</p>
          : data.diagnosis === null ? <p className={s.note} role="status">診断履歴を読み込めませんでした。診断履歴ページで確認してください。</p>
          : latestDiag ? <div className={s.panel}><time className={s.muted} dateTime={latestDiag.completedAt}>{new Date(latestDiag.completedAt).toLocaleDateString("ja-JP")}</time><strong>{latestDiag.diagnosisTitle}</strong>
            {latestDiag.topResults.length ? <ol style={{ margin: 0, paddingLeft: "1.2em" }}>{latestDiag.topResults.slice(0, 3).map(r => <li key={r.key}>{axisText(r)}</li>)}</ol> : null}</div>
            : <Empty icon="diagnosis" title="診断はまだありません" body="診断を完了すると、結果の概要がここに残ります。" cta={{ href: "/diagnosis", label: "診断をはじめる" }} />}
      </Section>
      <Section title="ランク記録" more={{ href: "/rank-tracker", label: "開く" }}>
        {data.rank ? <div className={s.panel}><strong>{data.rank.characterName}</strong><span className={s.muted}>{data.rank.metric} {data.rank.value}（{data.rank.date}）</span></div>
          : <Empty icon="history" title="ランク記録はありません" body="記録すると、直近の値がここに表示されます。" cta={{ href: "/rank-tracker", label: "ランクを記録する" }} />}
      </Section>
    </div>

    <Section title="上達を支える機能">
      <ul className={`${s.grid} ${s.wide}`}>{[
        { href: "/improve", t: "上達ループ", d: "対戦ログ・振り返り" }, { href: "/characters/ryu/learn", t: "学習ロードマップ", d: data.learnedItems ? `${data.learnedCharacters}キャラ・${data.learnedItems}項目をチェック済み` : "キャラごとに /characters/（キャラ）/learn" },
      ].map(l => <li key={l.href}><Link className={s.tile} style={{ gridTemplateColumns: "1fr", textDecoration: "none", color: "inherit" }} href={l.href}><span className={s.tileBody}><strong>{l.t}</strong><small>{l.d}</small></span></Link></li>)}</ul>
    </Section>
  </div>;
}
