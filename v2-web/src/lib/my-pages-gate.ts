import { notFound } from "next/navigation";
import { isAnalysisPreviewAllowed } from "@/lib/analysis/preview-guard";

/**
 * Gate for /me, /me/dashboard, /me/collection and the Collection save button.
 * Closed in Production by default (same behaviour as the Preview-only guard it replaces).
 * Opening it for the first release is ONE explicit change here (MY_PAGES_PUBLIC = true), made only after the real-auth
 * A/B owner-separation test passes and the owner approves. Preview/Development stay open either way.
 */
export const MY_PAGES_PUBLIC = false as boolean;

export function isMyPagesOpen(env: { VERCEL_ENV?: string; NODE_ENV?: string; SF6DNA_ANALYSIS_PREVIEW?: string } = process.env): boolean {
  return MY_PAGES_PUBLIC || isAnalysisPreviewAllowed(env);
}
export function assertMyPagesOpen() {
  if (!isMyPagesOpen()) notFound();
}
