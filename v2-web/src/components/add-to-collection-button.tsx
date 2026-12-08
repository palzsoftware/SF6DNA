"use client";

import { useEffect, useState } from "react";
import { collectionItemId, readCollection, toggleCollectionItem, type CollectionKind } from "@/lib/personal-extras";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";

type Result = "added" | "removed" | "error" | null;

/** Spoken/visible outcome of the last action. Storage behaviour is unchanged (see personal-extras.ts). */
export function collectionResultMessage(result: Result): string {
  if (result === "added") return "コレクションに追加しました。";
  if (result === "removed") return "コレクションから外しました。";
  if (result === "error") return "保存できませんでした。ブラウザの保存が無効か、保存データが読み取れない可能性があります。";
  return "";
}

export function AddToCollectionButton({ kind, refId, label }: { kind: CollectionKind; refId: string; label: string }) {
  const { state } = usePersonalizationOwner();
  const owner = state.status === "ready" ? state.owner : null;
  const [saved, setSaved] = useState(false);
  const [result, setResult] = useState<Result>(null);
  useEffect(() => {
    if (!owner) return;
    const id = collectionItemId(kind, refId);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(readCollection(owner).some((i) => i.id === id));
    setResult(null);
  }, [owner, kind, refId]);
  // Identity could not be confirmed: saving would risk writing under the wrong owner, so say so instead of rendering nothing.
  if (state.status === "error") return <span role="status" className="muted">保存状態を確認できないため、保存ボタンを表示できません。再読み込みしてください。</span>;
  if (!owner) return null;
  return (
    <>
      <button type="button" aria-pressed={saved} onClick={() => {
        const r = toggleCollectionItem(owner, { kind, ref: refId, label });
        setResult(r);
        if (r !== "error") setSaved(r === "added");
      }}>{result === "error" ? "保存できません" : saved ? "コレクションから外す" : "コレクションに追加"}</button>
      <span role="status" aria-live="polite" className="muted">{collectionResultMessage(result)}</span>
    </>
  );
}
