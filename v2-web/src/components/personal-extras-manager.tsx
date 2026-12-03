"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { COLLECTION_KINDS, MAX_NOTE, collectionHref, readCollection, readWeakMatchups, setWeakMatchup, toggleCollectionItem, type CollectionItem, type WeakMatchups } from "@/lib/personal-extras";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";

const KIND_LABEL: Record<string, string> = { character: "キャラ", move: "技", combo: "コンボ", video: "動画", player: "Player" };

/** Weak matchups + Collection, stored on this device only. Favorites are untouched. */
export function PersonalExtrasManager({ characters }: { characters: { slug: string; name: string }[] }) {
  const { state } = usePersonalizationOwner();
  const owner = state.status === "ready" ? state.owner : null;
  const [weak, setWeak] = useState<WeakMatchups>({});
  const [items, setItems] = useState<CollectionItem[]>([]);
  const [slug, setSlug] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!owner) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWeak(readWeakMatchups(owner)); setItems(readCollection(owner));
  }, [owner]);
  if (state.status === "loading") return <p>読み込み中です。</p>;
  if (!owner) return <p role="alert">この端末の保存先を確認できませんでした。再読み込みしてください。</p>;
  const nameOf = (s: string) => characters.find((c) => c.slug === s)?.name ?? s;
  function save(s: string, n: string | null) {
    const ok = setWeakMatchup(owner, s, n);
    setError(!ok);
    if (ok) { setWeak(readWeakMatchups(owner)); if (n !== null) { setSlug(""); setNote(""); } }
  }
  function remove(i: CollectionItem) {
    const r = toggleCollectionItem(owner, i);
    setError(r === "error");
    if (r !== "error") setItems(readCollection(owner));
  }
  return (
    <>
      <section className="info-panel">
        <h2>苦手キャラ</h2>
        <form onSubmit={(e) => { e.preventDefault(); if (slug) save(slug, note.trim()); }} style={{ display: "grid", gap: 8 }}>
          <label>キャラ<select value={slug} onChange={(e) => setSlug(e.target.value)}><option value="">選択</option>{characters.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
          <label>メモ（{MAX_NOTE}字まで）<input value={note} maxLength={MAX_NOTE} onChange={(e) => setNote(e.target.value)} /></label>
          <button type="submit" className="inline-button" disabled={!slug}>登録</button>
        </form>
        {Object.keys(weak).length ? <ul>{Object.entries(weak).map(([s, w]) => (
          <li key={s}><Link href={`/characters/${s}`}>{nameOf(s)}</Link> — {w.note || "メモなし"} <button type="button" onClick={() => save(s, null)}>外す</button></li>
        ))}</ul> : <p>登録はありません。</p>}
      </section>
      <section className="info-panel">
        <h2>コレクション</h2>
        <p>お気に入りとは別の、技・コンボ・動画・Playerなどの保存先です。</p>
        {COLLECTION_KINDS.map((k) => { const list = items.filter((i) => i.kind === k); return list.length ? (
          <div key={k}><h3>{KIND_LABEL[k]}</h3><ul>{list.map((i) => <li key={i.id}>{collectionHref(i.kind, i.ref) ? <Link href={collectionHref(i.kind, i.ref)!}>{i.label}</Link> : i.label} <button type="button" onClick={() => remove(i)}>外す</button></li>)}</ul></div>
        ) : null; })}
        {items.length === 0 ? <p>まだありません。各ページの「コレクションに追加」から保存できます。</p> : null}
      </section>
      {error ? <p role="alert">保存できませんでした。保存済みのデータが読めない場合は、上書きしていません。</p> : null}
    </>
  );
}
