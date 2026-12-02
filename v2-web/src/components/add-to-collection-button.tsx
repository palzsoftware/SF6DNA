"use client";

import { useEffect, useState } from "react";
import { collectionItemId, readCollection, toggleCollectionItem, type CollectionKind } from "@/lib/personal-extras";
import { usePersonalizationOwner } from "@/lib/use-personalization-owner";

export function AddToCollectionButton({ kind, refId, label }: { kind: CollectionKind; refId: string; label: string }) {
  const { state } = usePersonalizationOwner();
  const owner = state.status === "ready" ? state.owner : null;
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!owner) return;
    const id = collectionItemId(kind, refId);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(readCollection(owner).some((i) => i.id === id));
  }, [owner, kind, refId]);
  if (!owner) return null;
  return (
    <button type="button" aria-pressed={saved} onClick={() => {
      const r = toggleCollectionItem(owner, { kind, ref: refId, label });
      setFailed(r === "error");
      if (r !== "error") setSaved(r === "added");
    }}>{failed ? "保存できません" : saved ? "コレクションから外す" : "コレクションに追加"}</button>
  );
}
