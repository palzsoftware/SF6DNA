import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { getSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { candidatePlayerSummaries } from "@/lib/player-candidates-directory";
import { approvedVideosForPlayer, officialMatchupsForPlayer, watchUrl } from "@/lib/player-candidates-videos";
import { characterRoleLabels } from "@/lib/player-labels";

export const metadata: Metadata = { title: "Player図鑑プレビュー（詳細） | SF6DNA", robots: { index: false, follow: false, noarchive: true } };
export const dynamic = "force-dynamic";

/** Administrator-only Preview detail: candidate profile + approved videos + official 34 matchups (PENDING). 404 in production / for non-admins. */
export default async function PlayersPreviewDetail({ params }: { params: Promise<{ slug: string }> }) {
  assertAnalysisPreview();
  const { slug } = await params;
  const supabase = await getSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/auth?next=${encodeURIComponent(`/tools/players-preview/${slug}`)}`);
  const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (error || profile?.role !== "admin") notFound();
  const player = candidatePlayerSummaries().find((p) => p.slug === slug);
  if (!player) notFound();
  const videos = approvedVideosForPlayer(slug);
  const matchups = officialMatchupsForPlayer(slug);
  return (
    <div className="site-shell page-stack">
      <section className="info-panel">
        <p className="eyebrow">PLAYER PREVIEW（管理者のみ・承認前）</p>
        <h1>{player.displayName}</h1>
        <dl>
          <div><dt>所属チーム（SFL2026公式ロスター）</dt><dd>{player.teamName}</dd></div>
          <div><dt>出身地</dt><dd>{player.region}</dd></div>
          <div><dt>SFL登録キャラ（開幕前の公式登録・現在のメインとは別）</dt><dd>{characterRoleLabels(player.characters).join(" / ")}</dd></div>
        </dl>
        <p><Link href={`/tools/player-candidates#${slug}`}>出典と確認日を見る</Link>　<Link href="/tools/players-preview/matchups">対面検索</Link>　<Link href="/tools/players-preview">一覧へ戻る</Link></p>
      </section>
      <section className="info-panel" data-section="official-matchups">
        <h2>公式の対戦動画（PENDING・{matchups.length}件）</h2>
        {matchups.length ? <ul>{matchups.map((m) => <li key={m.youtubeId}>{m.title}<br /><small>相手：{m.opponentName}（{m.opponentCharacterSlug}）／{m.tournament} {m.format}　{watchUrl(m.youtubeId) ? <a href={watchUrl(m.youtubeId) as string} target="_blank" rel="noopener noreferrer">YouTube</a> : null}</small></li>)}</ul> : <p>この選手の公式対戦候補はまだありません。</p>}
      </section>
      <section className="info-panel" data-section="approved-videos">
        <h2>承認済みの関連動画（{videos.length}件）</h2>
        <ul>{videos.slice(0, 60).map((v) => <li key={v.youtubeId}>{v.title}<br /><small>{v.kind}・{v.channelName}・{v.sourceDate ?? "日付不明"}　{watchUrl(v.youtubeId) ? <a href={watchUrl(v.youtubeId) as string} target="_blank" rel="noopener noreferrer">YouTube</a> : null}</small></li>)}</ul>
        {videos.length > 60 ? <p>ほか{videos.length - 60}件（確認用に60件まで表示）。</p> : null}
      </section>
    </div>
  );
}
