"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MAX_NOTE, readCollection, readWeakMatchups, setWeakMatchup, toggleCollectionItem, type CollectionItem, type WeakMatchups } from "@/lib/personal-extras";
import { collectionGroups, type StrategyIndex } from "@/lib/collection-view";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";
import { CharacterTile, Empty, Portrait, Section, MY_STYLES as s, type TileCharacter } from "@/components/my-ui";

const norm = (v: string) => v.normalize("NFKC").toLowerCase().replace(/\s+/g, "");

/** Weak matchups + Collection, stored on this device only (owner-scoped). Favorites are untouched. */
export function PersonalExtrasManager({ characters, strategyIndex }: { characters: TileCharacter[]; strategyIndex: StrategyIndex }) {
  const { state } = usePersonalizationOwner();
  const owner = state.status === "ready" ? state.owner : null;
  const [weak, setWeak] = useState<WeakMatchups>({});
  const [items, setItems] = useState<CollectionItem[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!owner) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWeak(readWeakMatchups(owner)); setItems(readCollection(owner));
  }, [owner]);
  if (state.status === "loading") return <p className={s.muted} role="status">読み込み中です。</p>;
  if (!owner) return <p role="alert" className={s.note}>この端末の保存先を確認できませんでした。再読み込みしてください。</p>;
  function save(slug: string, note: string | null) {
    const ok = setWeakMatchup(owner, slug, note);
    setError(!ok);
    if (ok) setWeak(readWeakMatchups(owner));
    return ok;
  }
  function remove(item: CollectionItem) {
    const r = toggleCollectionItem(owner, item);
    setError(r === "error");
    if (r !== "error") setItems(readCollection(owner));
  }
  return <ExtrasView characters={characters} weak={weak} items={items} strategyIndex={strategyIndex} error={error} onSaveWeak={save} onRemoveItem={remove} />;
}

/** Presentation only; the container above owns every read and write. */
export function ExtrasView({ characters, weak, items, strategyIndex, error, onSaveWeak, onRemoveItem }: {
  characters: TileCharacter[]; weak: WeakMatchups; items: CollectionItem[]; strategyIndex: StrategyIndex; error: boolean;
  onSaveWeak: (slug: string, note: string | null) => boolean; onRemoveItem: (item: CollectionItem) => void;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const bySlug = useMemo(() => new Map(characters.map((c) => [c.slug, c])), [characters]);
  const groups = useMemo(() => collectionGroups(items, strategyIndex), [items, strategyIndex]);
  const q = norm(query);
  const found = q ? characters.filter((c) => norm(`${c.name} ${c.nameEn ?? ""} ${c.slug}`).includes(q)).slice(0, 12) : characters.filter((c) => !weak[c.slug]).slice(0, 12);
  const pickedChar = picked ? bySlug.get(picked) : undefined;
  const weakEntries = Object.entries(weak).sort((a, b) => (b[1].updatedAt > a[1].updatedAt ? 1 : -1));
  return <div className={s.section} style={{ gap: 24 }}>
    {error ? <p role="alert" className={s.note}>保存できませんでした。保存済みのデータが読めない場合は、上書きしていません。</p> : null}
    <Section id="weak" title="苦手キャラ" hint="対策したい相手を登録すると、対策ページへすぐ移動できます。">
      <div className={s.panel}>
        <form onSubmit={(e) => { e.preventDefault(); if (picked && onSaveWeak(picked, note.trim())) { setPicked(null); setNote(""); setQuery(""); } }} style={{ display: "grid", gap: 10 }}>
          <label className={s.field}>キャラクター検索<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="名前・英語名" autoComplete="off" /></label>
          <ul className={s.chips} aria-label="キャラクターを選ぶ">{found.map((c) => <li key={c.slug}>
            <button type="button" className={s.small} aria-pressed={picked === c.slug} onClick={() => { setPicked(c.slug); setNote(weak[c.slug]?.note ?? ""); }}>{c.name}</button></li>)}
            {found.length === 0 ? <li className={s.muted}>該当するキャラクターがいません。</li> : null}</ul>
          {pickedChar ? <div data-character-slug={pickedChar.slug} style={{ display: "flex", alignItems: "center", gap: 10 }}><Portrait character={pickedChar} /><strong>{pickedChar.name}</strong></div> : null}
          <label className={s.field}>対策メモ（{MAX_NOTE}字まで）<input value={note} maxLength={MAX_NOTE} onChange={(e) => setNote(e.target.value)} placeholder="例：飛び道具の間合いを覚える" disabled={!picked} /></label>
          <div className={s.actions}><button type="submit" className={s.cta} disabled={!picked}>{picked && weak[picked] ? "メモを更新" : "苦手キャラに登録"}</button></div>
        </form>
      </div>
      {weakEntries.length ? <ul className={`${s.grid} ${s.wide}`}>{weakEntries.map(([slug, w]) => {
        const c = bySlug.get(slug) ?? { slug, name: slug, imageUrl: null };
        return <li key={slug}><CharacterTile character={c} sub={w.note || "メモなし"} actions={<>
          <Link className={s.small} style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} href={`/characters/${slug}?tab=counters`}>対策ページ</Link>
          <button type="button" className={s.small} onClick={() => { setPicked(slug); setNote(w.note); setQuery(""); }}>メモを編集</button>
          <button type="button" className={`${s.small} ${s.danger}`} onClick={() => onSaveWeak(slug, null)} aria-label={`${c.name}を苦手キャラから外す`}>外す</button></>} /></li>;
      })}</ul> : <Empty icon="attention" title="苦手キャラはまだ登録されていません" body="上の検索から選んで登録すると、対策ページへの近道が並びます。" />}
    </Section>
    <Section id="collection" title="コレクション" hint="コンボ・セットプレイ・連携・対策・技・動画・Playerを、種類別に自分用にまとめます。お気に入り（キャラクター・動画の“よく見る”印）とは別の保存先です。">
      {groups.length ? groups.map((g) => <div key={g.key} className={s.panel} id={`collection-${g.key}`}>
        <h3>{g.label}<span className={s.muted}>（{g.entries.length}）</span></h3>
        <ul className={s.list}>{g.entries.map(({ item, href }) => <li key={item.id} className={s.row}>
          {href ? <Link href={href}>{item.label}</Link> : <span>{item.label}</span>}
          <button type="button" className={`${s.small} ${s.danger}`} onClick={() => onRemoveItem(item)} aria-label={`${item.label}をコレクションから外す`}>外す</button></li>)}</ul>
      </div>) : <Empty icon="source" title="コレクションはまだ空です" body="コンボ・技・動画などのページにある「コレクションに追加」から保存すると、ここに種類別に並びます。" cta={{ href: "/characters", label: "キャラクターから探す" }} second={{ href: "/videos", label: "動画から探す" }} />}
    </Section>
  </div>;
}
