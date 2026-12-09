"use client";

import { useEffect, useState } from "react";
import {
  getCharacterStatuses,
  getFavoriteCharacterSlugs,
  setCharacterStatus,
  setFavoriteCharacter,
  type CharacterUseStatus,
  type PersonalOwner,
} from "@/lib/personalization-storage";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";

const STATUS_LABELS: Record<CharacterUseStatus, string> = {
  main: "メイン",
  sub: "サブ",
  learning: "練習中",
};

/**
 * Favorites and usage status are stored per owner (guest or signed-in user),
 * the same store /favorites, /my-characters and the dashboard read.
 * Until the owner is known the controls render disabled so nothing is written to a shared key.
 */
export function CharacterPreferenceActions({ slug }: { slug: string }) {
  const { state, isCurrent } = usePersonalizationOwner();
  const owner: PersonalOwner | null = state.status === "ready" && isCurrent() ? state.owner : null;
  const [favorite, setFavorite] = useState(false);
  const [status, setStatus] = useState<CharacterUseStatus | "">("");
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (!owner) {
        setFavorite(false);
        setStatus("");
        return;
      }
      setFavorite(getFavoriteCharacterSlugs(owner).includes(slug));
      setStatus(getCharacterStatuses(owner)[slug] ?? "");
    });
    return () => window.cancelAnimationFrame(frame);
  }, [slug, owner]);

  function toggleFavorite() {
    if (!owner || !isCurrent()) return;
    const next = !favorite;
    if (!setFavoriteCharacter(owner, slug, next)) {
      setStorageError(true);
      return;
    }
    setStorageError(false);
    setFavorite(next);
  }

  function changeStatus(next: string) {
    if (!owner || !isCurrent()) return;
    const normalized = (next || null) as CharacterUseStatus | null;
    if (!setCharacterStatus(owner, slug, normalized)) {
      setStorageError(true);
      return;
    }
    setStorageError(false);
    setStatus(normalized ?? "");
  }

  return (
    <div className="user-tool-actions" aria-label="キャラクター個人設定">
      <button className="secondary-button" type="button" onClick={toggleFavorite} aria-pressed={favorite} disabled={!owner}>
        {favorite ? "★ お気に入り済み" : "☆ お気に入り"}
      </button>
      <label className="compact-field">
        <span>使用状況</span>
        <select value={status} onChange={(event) => changeStatus(event.target.value)} disabled={!owner}>
          <option value="">未設定</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      {storageError ? <p role="alert">この端末のブラウザに保存できませんでした。</p> : null}
    </div>
  );
}
