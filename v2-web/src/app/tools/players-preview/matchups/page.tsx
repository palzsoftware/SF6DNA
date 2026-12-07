import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { getSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { searchOfficialMatchups, watchUrl } from "@/lib/player-candidates-videos";

export const metadata: Metadata = { title: "対面検索プレビュー（公式34件） | SF6DNA", robots: { index: false, follow: false, noarchive: true } };
export const dynamic = "force-dynamic";
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Administrator-only Preview of the official-34 対面検索 (PENDING data; 404 in production / for non-admins). Read-only GET form. */
export default async function MatchupSearchPreview({ searchParams }: { searchParams: Promise<{ player?: string | string[]; own?: string | string[]; opp?: string | string[] }> }) {
  assertAnalysisPreview();
  const supabase = await getSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/auth?next=${encodeURIComponent("/tools/players-preview/matchups")}`);
  const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (error || profile?.role !== "admin") notFound();
  const q = await searchParams;
  const player = one(q.player).slice(0, 60), own = one(q.own).slice(0, 60), opp = one(q.opp).slice(0, 60);
  const rows = searchOfficialMatchups({ player, character: own, opponentCharacter: opp });
  return (
    <div className="site-shell page-stack">
      <section className="info-panel">
        <p className="eyebrow">対面検索 PREVIEW（管理者のみ・承認前 PENDING）</p>
        <h1>公式の対戦動画 {rows.length}件</h1>
        <form method="get" role="search">
          <label>選手名<input name="player" defaultValue={player} maxLength={60} /></label>{" "}
          <label>キャラ（slug）<input name="own" defaultValue={own} maxLength={60} placeholder="例: ryu" /></label>{" "}
          <label>相手キャラ<input name="opp" defaultValue={opp} maxLength={60} placeholder="例: ken" /></label>{" "}
          <button type="submit">検索</button> <Link href="/tools/players-preview/matchups">リセット</Link>
        </form>
        <p><Link href="/tools/players-preview">Player一覧へ</Link></p>
      </section>
      <section className="info-panel">
        {rows.length ? <ul>{rows.map((r) => <li key={r.youtubeId}>{r.title}<br /><small>
          {r.a.slug ? <Link href={`/tools/players-preview/${encodeURIComponent(r.a.slug)}`}>{r.a.name}</Link> : r.a.name}（{r.a.character}） vs {r.b.slug ? <Link href={`/tools/players-preview/${encodeURIComponent(r.b.slug)}`}>{r.b.name}</Link> : r.b.name}（{r.b.character}）／{r.tournament} {r.format}　{watchUrl(r.youtubeId) ? <a href={watchUrl(r.youtubeId) as string} target="_blank" rel="noopener noreferrer">YouTube</a> : null}</small></li>)}</ul> : <p>条件に一致する公式対戦候補はありません。</p>}
      </section>
    </div>
  );
}
