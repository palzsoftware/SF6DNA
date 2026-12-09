import { AddToCollectionButton } from "@/components/add-to-collection-button";
import { isMyPagesOpen } from "@/lib/my-pages-gate";
import type { CollectionKind } from "@/lib/personal-extras";

/** Collection is Preview-only until released: renders nothing in Production. */
export function CollectionAdd({ kind, refId, label }: { kind: CollectionKind; refId: string; label: string }) {
  if (!isMyPagesOpen()) return null;
  return <p><AddToCollectionButton kind={kind} refId={refId} label={label} /></p>;
}
