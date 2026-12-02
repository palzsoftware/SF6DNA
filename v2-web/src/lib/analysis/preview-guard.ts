import { notFound } from "next/navigation";

/** Analysis tools are Preview/Development only until the release gate (frame-table Patch confirmation) is approved. */
export function isAnalysisPreviewAllowed(env: { VERCEL_ENV?: string; NODE_ENV?: string; SF6DNA_ANALYSIS_PREVIEW?: string } = process.env): boolean {
  if (env.VERCEL_ENV === "production") return false;
  if (env.VERCEL_ENV === "preview") return true;
  return env.NODE_ENV === "development" || env.SF6DNA_ANALYSIS_PREVIEW === "1";
}
export function assertAnalysisPreview() {
  if (!isAnalysisPreviewAllowed()) notFound();
}
