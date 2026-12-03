import { AddToCollectionButton } from "@/components/add-to-collection-button";
import { isAnalysisPreviewAllowed } from "@/lib/analysis/preview-guard";
import type { CollectionKind } from "@/lib/personal-extras";

/** Collection is Preview-only until released: renders nothing in Production. */
export function CollectionAdd({ kind, refId, label }: { kind: CollectionKind; refId: string; label: string }) {
  if (!isAnalysisPreviewAllowed()) return null;
  return <p><AddToCollectionButton kind={kind} refId={refId} label={label} /></p>;
}
