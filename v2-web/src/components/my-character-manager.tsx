"use client";

import Link from "next/link";
import { releaseFeatures } from "@/lib/release-features";
import { useEffect, useMemo, useState } from "react";
import type { CharacterSummary } from "@/types/character";
import {
  getCharacterStatuses,
  getFavoriteCharacterSlugs,
  setCharacterStatus,
  setFavoriteCharacter,
  type CharacterUseStatus,
  type PersonalOwner,
} from "@/lib/personalization-storage";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";
import { CharacterTile, Empty, Section, StatusBadge, MY_STYLES as s } from "@/components/my-ui";

const STATUS_ORDER: CharacterUseStatus[] = ["main", "sub", "learning"];
const STATUS_LABELS: Record<CharacterUseStatus, string> = { main: "メイン", sub: "サブ", learning: "練習中" };
const norm = (v: string) => v.normalize("NFKC").toLowerCase().replace(/\s+/g, "");

export function MyCharacterManager({ characters, favoritesOnly = false }: { characters: CharacterSummary[]; favoritesOnly?: boolean }) {
  const { state, isCurrent } = usePersonalizationOwner();
  if (state.status === "error") return <div className={s.empty} role="alert"><h3>認証状態を確認できません</h3><p>記録を表示せず保護しています。ページを再読み込みしてください。</p></div>;
  if (state.status !== "ready" || !isCurrent()) return <p className={s.muted} role="status">お気に入りとマイキャラを読み込んでいます。</p>;
  return <ScopedMyCharacterManager key={state.owner} owner={state.owner} isCurrent={isCurrent} characters={characters} favoritesOnly={favoritesOnly} />;
}

function ScopedMyCharacterManager({ owner, isCurrent, characters, favoritesOnly }: { owner: PersonalOwner; isCurrent: () => boolean; characters: CharacterSummary[]; favoritesOnly: boolean }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<Record<string, CharacterUseStatus>>({});
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (!isCurrent()) return;
      setFavorites(getFavoriteCharacterSlugs(owner));
      setStatuses(getCharacterStatuses(owner));
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [owner, isCurrent]);

  function toggleFavorite(slug: string) {
    if (!isCurrent()) return;
    const enabled = !favorites.includes(slug);
    if (!setFavoriteCharacter(owner, slug, enabled)) { setStorageError(true); return; }
    setStorageError(false);
    setFavorites((current) => enabled ? [...current, slug] : current.filter((value) => value !== slug));
  }
  function changeStatus(slug: string, status: CharacterUseStatus | null) {
    if (!isCurrent()) return;
    if (!setCharacterStatus(owner, slug, status)) { setStorageError(true); return; }
    setStorageError(false);
    setStatuses((current) => { const updated = { ...current }; if (status) updated[slug] = status; else delete updated[slug]; return updated; });
  }
  if (!ready || !isCurrent()) return <p className={s.muted} role="status">お気に入りとマイキャラを読み込んでいます。</p>;
  return <CharacterBoardView characters={characters} favorites={favorites} statuses={statuses} favoritesOnly={favoritesOnly} storageError={storageError} onFavorite={toggleFavorite} onStatus={changeStatus} />;
}

/** Presentation only: all state and storage calls live in the container above (storage contract unchanged). */
export function CharacterBoardView({ characters, favorites, statuses, favoritesOnly, storageError, onFavorite, onStatus }: {
  characters: CharacterSummary[]; favorites: string[]; statuses: Record<string, CharacterUseStatus>; favoritesOnly: boolean; storageError: boolean;
  onFavorite: (slug: string) => void; onStatus: (slug: string, status: CharacterUseStatus | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | CharacterUseStatus | "favorite">("all");
  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const bySlug = useMemo(() => new Map(characters.map((c) => [c.slug, c])), [characters]);

  const controls = (c: CharacterSummary) => {
    const fav = favSet.has(c.slug);
    return <>
      <button type="button" className={s.small} onClick={() => onFavorite(c.slug)} aria-pressed={fav} aria-label={`${c.name}をお気に入り${fav ? "から削除" : "に追加"}`}>{fav ? "★ 保存済み" : "☆ お気に入り"}</button>
      {!favoritesOnly ? <span role="group" aria-label={`${c.name}の使用状況`} style={{ display: "contents" }}>{STATUS_ORDER.map((st) =>
        <button key={st} type="button" className={s.small} aria-pressed={statuses[c.slug] === st} onClick={() => onStatus(c.slug, statuses[c.slug] === st ? null : st)}>{STATUS_LABELS[st]}</button>)}</span> : null}
    </>;
  };
  const tile = (c: CharacterSummary) => <li key={c.slug}><CharacterTile character={c} badges={statuses[c.slug] ? <StatusBadge status={statuses[c.slug]} /> : null} sub={c.archetypeLabel ?? undefined} actions={controls(c)} /></li>;

  if (favoritesOnly) {
    const list = characters.filter((c) => favSet.has(c.slug));
    return <div className={s.section}>
      {storageError ? <p role="alert" className={s.note}>端末への保存に失敗しました。ブラウザの空き容量や設定をご確認ください。</p> : null}
      {list.length ? <ul className={`${s.grid} ${s.wide}`}>{list.map(tile)}</ul>
        : <Empty icon="saved" title="お気に入りのキャラクターはまだありません" body="キャラクターページの☆、またはマイキャラから追加できます。" cta={{ href: "/characters", label: "キャラクターを見る" }} second={{ href: "/my-characters", label: "マイキャラで選ぶ" }} />}
    </div>;
  }

  if (characters.length === 0) return <Empty icon="character" title="公開キャラクターがありません" body="キャラクター情報が掲載されると、ここから選べます。" />;

  const set = STATUS_ORDER.flatMap((st) => characters.filter((c) => statuses[c.slug] === st));
  const q = norm(query);
  const matches = (c: CharacterSummary) => (!q || norm(`${c.name} ${c.nameEn ?? ""} ${c.slug}`).includes(q))
    && (filter === "all" || (filter === "favorite" ? favSet.has(c.slug) : statuses[c.slug] === filter));
  const pool = characters.filter(matches).sort((a, b) => {
    const rank = (c: CharacterSummary) => (statuses[c.slug] ? STATUS_ORDER.indexOf(statuses[c.slug]) : favSet.has(c.slug) ? 3 : 4);
    return rank(a) - rank(b);
  });
  const FILTERS: { key: typeof filter; label: string }[] = [{ key: "all", label: "すべて" }, { key: "main", label: "メイン" }, { key: "sub", label: "サブ" }, { key: "learning", label: "練習中" }, { key: "favorite", label: "★お気に入り" }];
  void bySlug;
  return <div className={s.section} style={{ gap: 20 }}>
    {storageError ? <p role="alert" className={s.note}>端末への保存に失敗しました。ブラウザの空き容量や設定をご確認ください。</p> : null}
    <Section title="設定中のキャラクター" hint="メイン・サブ・練習中に設定したキャラクターです。">
      {set.length ? <ul className={`${s.grid} ${s.wide}`}>{set.map((c) => <li key={c.slug}><CharacterTile character={c} badges={<StatusBadge status={statuses[c.slug]} />} sub={c.archetypeLabel ?? undefined}
        actions={<><Link className={s.small} style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} href={`/characters/${c.slug}`}>詳細</Link>{releaseFeatures.publicStrategyContent ? <><Link className={s.small} style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} href={`/characters/${c.slug}?tab=combos`}>コンボ</Link><Link className={s.small} style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} href={`/characters/${c.slug}?tab=counters`}>対策</Link></> : null}{controls(c)}</>} /></li>)}</ul>
        : <Empty icon="character" title="まだ設定していません" body="下の一覧から、使うキャラクターを「メイン」「サブ」「練習中」に設定すると、ここに表示されます。" />}
    </Section>
    <Section title="キャラクターを選ぶ" hint={`${characters.length}キャラクター。名前で検索できます。`}>
      <div className={s.panel}>
        <label className={s.field}>キャラクター検索<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="名前・英語名" autoComplete="off" /></label>
        <div className={s.chips} role="group" aria-label="絞り込み" style={{ display: "flex" }}>{FILTERS.map((f) => <button key={f.key} type="button" className={s.small} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label}</button>)}</div>
      </div>
      {pool.length ? <ul className={`${s.grid} ${s.wide}`}>{pool.map(tile)}</ul> : <Empty icon="search" title="該当するキャラクターがいません" body="検索語や絞り込みを変えてください。" />}
    </Section>
  </div>;
}
