/**
 * Ver.1.1 キャラ学習の進捗（この端末に保存）。
 *
 * - 保存キーは既存の個人データ（personalization-storage）と同じ形式・同じ持ち主の分け方（ゲスト／ユーザー別）。
 *   kind 名は "character_learning_progress"。既存ファイルの PersonalDataKind には未登録（統合時に追加する）。
 * - 中身は { [characterSlug]: { done: string[], updatedAt: string } }。done は学習項目の key。
 * - 読めない・形が違うデータは上書きしない（既存の readForMutation と同じ考え方）。
 * - DBには保存しない（Ver.1.1ではブラウザ内のみ）。
 */
import type { PersonalOwner } from "@/lib/personalization-storage";

export const LEARNING_PROGRESS_KIND = "character_learning_progress";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const KEY_RE = /^[a-z_]+:[A-Za-z0-9:_-]{1,120}$/;
const MAX_KEYS_PER_CHARACTER = 300;

export type CharacterLearningProgress = { done: string[]; updatedAt: string };
export type LearningProgressStore = Record<string, CharacterLearningProgress>;

export function learningProgressStorageKey(owner: PersonalOwner | null): string | null {
  if (owner === "guest") return `sf6dna_v3_guest_${LEARNING_PROGRESS_KIND}`;
  const id = owner?.startsWith("uid:") ? owner.slice(4) : null;
  return id && UUID_RE.test(id) ? `sf6dna_v3_user_${id.toLowerCase()}_${LEARNING_PROGRESS_KIND}` : null;
}

/** 形が正しいときだけ値を返す。null は「読めない（上書き禁止）」。 */
export function parseLearningProgress(raw: string | null): LearningProgressStore | null {
  if (raw === null) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    for (const [slug, entry] of Object.entries(value)) {
      if (!SLUG_RE.test(slug) || !entry || typeof entry !== "object") return null;
      const { done, updatedAt } = entry as Partial<CharacterLearningProgress>;
      if (!Array.isArray(done) || !done.every((k) => typeof k === "string" && KEY_RE.test(k))) return null;
      if (typeof updatedAt !== "string") return null;
    }
    return value as LearningProgressStore;
  } catch { return null; }
}

/** 1項目の完了／未完了を切り替えた新しい値を返す（元の値は変えない）。 */
export function toggleLearningItem(store: LearningProgressStore, slug: string, key: string, done: boolean, now: Date = new Date()): LearningProgressStore | null {
  if (!SLUG_RE.test(slug) || !KEY_RE.test(key)) return null;
  const current = new Set(store[slug]?.done ?? []);
  if (done) current.add(key); else current.delete(key);
  if (current.size > MAX_KEYS_PER_CHARACTER) return null;
  return { ...store, [slug]: { done: [...current].sort(), updatedAt: now.toISOString() } };
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;
function local(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage; } catch { return null; }
}

export function readLearningProgress(owner: PersonalOwner | null, storage: StorageLike | null = local()): LearningProgressStore | null {
  const key = learningProgressStorageKey(owner);
  if (!key || !storage) return null;
  try { return parseLearningProgress(storage.getItem(key)); } catch { return null; }
}

/** 読めなかった値を空で上書きしない。成功したら新しい値、失敗したら null。 */
export function setLearningItemDone(owner: PersonalOwner | null, slug: string, key: string, done: boolean, storage: StorageLike | null = local()): LearningProgressStore | null {
  const storageKey = learningProgressStorageKey(owner);
  const current = readLearningProgress(owner, storage);
  if (!storageKey || !storage || !current) return null;
  const next = toggleLearningItem(current, slug, key, done);
  if (!next) return null;
  try { storage.setItem(storageKey, JSON.stringify(next)); return next; } catch { return null; }
}
