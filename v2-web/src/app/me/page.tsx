import { redirect } from "next/navigation";
import { assertMyPagesOpen } from "@/lib/my-pages-gate";

/** Entrance to the "my" screens. Preview-only like /me/dashboard: in Production this is a 404, never a redirect to a closed page. */
export default function MeIndexPage() {
  assertMyPagesOpen();
  redirect("/me/dashboard");
}
