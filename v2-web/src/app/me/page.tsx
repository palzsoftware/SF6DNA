import { redirect } from "next/navigation";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";

/** Entrance to the "my" screens. Preview-only like /me/dashboard: in Production this is a 404, never a redirect to a closed page. */
export default function MeIndexPage() {
  assertAnalysisPreview();
  redirect("/me/dashboard");
}
