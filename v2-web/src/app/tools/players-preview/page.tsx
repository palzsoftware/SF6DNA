import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { getSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { PlayerDirectory } from "@/components/player-directory";
import { candidatePlayerSummaries } from "@/lib/player-candidates-directory";

export const metadata: Metadata = { title: "Player図鑑（48名・非公開プレビュー） | SF6DNA", robots: { index: false, follow: false, noarchive: true } };
export const dynamic = "force-dynamic";

/**
 * Administrator-only Preview of the real Player directory UI fed by the 48 publication candidates.
 * 404 in production, login required, profiles.role must be "admin" (same guard order as /tools/player-candidates).
 * Does not touch the DB, RLS, approval flags or the public /players list.
 */
export default async function PlayersPreviewPage() {
  assertAnalysisPreview();
  const supabase = await getSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/tools/players-preview");
  const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (error || profile?.role !== "admin") notFound();
  const players = candidatePlayerSummaries();
  return (
    <div className="site-shell page-stack">
      <section className="info-panel">
        <p className="eyebrow">PLAYER DIRECTORY PREVIEW</p>
        <h1>プレイヤー図鑑（48名・非公開プレビュー）</h1>
        <p><strong>管理者のみ・承認前の確認用です。</strong>公開の /players には接続していません。使用キャラは「SFL登録（開幕前の公式登録）」で、現在のメイン・サブとは別です。カードの詳細では、承認済みの関連動画と公式対戦候補（PENDING）を確認できます。</p>
      </section>
      <PlayerDirectory players={players} detailAnchorBase="/tools/players-preview" />
    </div>
  );
}
