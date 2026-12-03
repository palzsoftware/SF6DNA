"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readLearningProgress } from "@/lib/character-learning-progress";
import { readCollection, readWeakMatchups } from "@/lib/personal-extras";
import { getCharacterStatuses, getFavoriteCharacterSlugs, getRankHistory, type PersonalOwner } from "@/lib/personalization-storage";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";

type Summary = { favorites: number; main: string[]; sub: string[]; learning: string[]; lastRank: string | null; weak: string[]; collection: number; collectionKinds: Record<string, number>; recentLinks: { id: string; label: string; href: string }[]; learnedCharacters: number; learnedItems: number };

function load(owner: PersonalOwner): Summary {
  const statuses = getCharacterStatuses(owner);
  const pick = (s: string) => Object.entries(statuses).filter(([, v]) => v === s).map(([k]) => k);
  const history = getRankHistory(owner); // sorted oldest -> newest
  const rank = history[history.length - 1];
  const progress = readLearningProgress(owner) ?? {};
  const entries = Object.values(progress);
  const collection = readCollection(owner);
  const kinds: Record<string, number> = {};
  for (const c of collection) kinds[c.kind] = (kinds[c.kind] ?? 0) + 1;
  // Only kinds whose page path is a plain slug get a link; move/combo/video refs are shown as text elsewhere.
  const recent = [...collection].sort((a, b) => (b.addedAt > a.addedAt ? 1 : -1))
    .filter((c) => (c.kind === "character" || c.kind === "player") && /^[a-z0-9-]+$/.test(c.ref)).slice(0, 3)
    .map((c) => ({ id: c.id, label: c.label, href: c.kind === "character" ? `/characters/${c.ref}` : `/players/${c.ref}` }));
  return {
    weak: Object.keys(readWeakMatchups(owner)), collection: collection.length, collectionKinds: kinds, recentLinks: recent,
    favorites: getFavoriteCharacterSlugs(owner).length, main: pick("main"), sub: pick("sub"), learning: pick("learning"),
    lastRank: rank ? `${rank.characterName} ${rank.metric} ${rank.value}（${rank.date}）` : null,
    learnedCharacters: entries.length, learnedItems: entries.reduce((n, e) => n + (e?.done?.length ?? 0), 0),
  };
}

const KIND_LABEL: Record<string, string> = { character: "キャラ", move: "技", combo: "コンボ", video: "動画", player: "Player" };
function kindText(k: Record<string, number>) {
  const parts = Object.entries(k).map(([kind, n]) => `${KIND_LABEL[kind] ?? kind}${n}`);
  return parts.length ? `（${parts.join("・")}）` : "";
}

/** Read-only summary of data that already lives on this device. It writes nothing and creates no new storage. */
export function MyDashboardSummary({ names = {} }: { names?: Record<string, string> }) {
  const { state } = usePersonalizationOwner();
  const [summary, setSummary] = useState<Summary | null>(null);
  const owner = state.status === "ready" ? state.owner : null;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSummary(owner ? load(owner) : null);
  }, [owner]);
  if (state.status === "loading") return <p>読み込み中です。</p>;
  if (state.status === "error") return <p role="alert">この端末の保存先を確認できませんでした。再読み込みしてください。</p>;
  if (!summary) return <p>読み込み中です。</p>;
  const list = (slugs: string[]) => (slugs.length ? slugs.map((s) => <Link key={s} href={`/characters/${s}`}>{names[s] ?? s} </Link>) : "未設定");
  return (
    <dl className="info-panel" style={{ display: "grid", gap: 8 }}>
      <div><dt>お気に入りキャラ</dt><dd>{summary.favorites}件（<Link href="/favorites">開く</Link>）</dd></div>
      <div><dt>メイン</dt><dd>{list(summary.main)}</dd></div>
      <div><dt>サブ</dt><dd>{list(summary.sub)}</dd></div>
      <div><dt>練習中</dt><dd>{list(summary.learning)}</dd></div>
      <div><dt>苦手キャラ</dt><dd>{list(summary.weak)}（<Link href="/me/collection">管理</Link>）</dd></div>
      <div><dt>コレクション</dt><dd>{summary.collection}件{kindText(summary.collectionKinds)}（<Link href="/me/collection">開く</Link>）{summary.recentLinks.length > 0 && <> 最近: {summary.recentLinks.map((r) => <Link key={r.id} href={r.href}>{r.label} </Link>)}</>}</dd></div>
      <div><dt>直近のランク記録</dt><dd>{summary.lastRank ?? "記録なし"}（<Link href="/rank-tracker">開く</Link>）</dd></div>
      <div><dt>学習ロードマップ</dt><dd>{summary.learnedCharacters}キャラ・{summary.learnedItems}項目をチェック済み</dd></div>
    </dl>
  );
}
