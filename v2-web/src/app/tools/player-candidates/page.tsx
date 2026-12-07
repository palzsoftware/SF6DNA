import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { getSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { safeExternalUrl } from "@/lib/safe-external-url";
import candidates from "@/data/player-research/profile-publication-candidates.json";
import supplements from "@/data/player-research/profile-supplements.json";

export const metadata: Metadata = { title: "Player図鑑48名 公開候補の確認（非公開プレビュー）", robots: { index: false, follow: false, noarchive: true } };
export const dynamic = "force-dynamic";

type Fact = { field: string; basis: string; sourceUrl: string; checkedOn: string };
const factsBySlug = new Map((supplements as { playerSlug: string; facts: Fact[] }[]).map((p) => [p.playerSlug, p.facts]));
const ROWS = [
  ["hometown", "出身地", "hometown"],
  ["sflTeam", "所属（SFL2026公式ロスター）", "sflTeam"],
  ["sflRegisteredCharacters", "SFL登録キャラ（開幕前の公式登録）", "sflRegisteredCharacters"],
] as const;

/**
 * Non-public verification view of the 48 publication candidates.
 * Only on Vercel Preview/Development (404 in production) and only for a signed-in administrator.
 * It does not change approval flags, DB rows, RLS or any public player page.
 */
export default async function PlayerCandidatesPage() {
  assertAnalysisPreview();
  const supabase = await getSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/tools/player-candidates");
  // Administrators only (profiles.role = "admin"); everyone else sees a 404, so the page does not reveal itself.
  const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (error || profile?.role !== "admin") notFound();
  return (
    <div className="site-shell page-stack">
      <section className="info-panel">
        <p className="eyebrow">PLAYER CANDIDATES</p>
        <h1>Player図鑑48名 公開候補の確認</h1>
        <p><strong>非公開の確認用です（承認前・公開の選手ページには未接続）。</strong>各項目に出典と確認日を付けています。登録キャラは「開幕前の公式登録」で、現在のメイン・サブとは別です。現在のメインは未確認のため載せていません。</p>
      </section>
      {candidates.map((c) => {
        const facts = factsBySlug.get(c.playerSlug) ?? [];
        return (
          <section key={c.playerSlug} className="info-panel" data-player-candidate={c.playerSlug} id={c.playerSlug}>
            <h2>{c.displayName}</h2>
            <dl>
              {ROWS.map(([key, label, field]) => {
                const p = c.proposedPublic[key];
                const f = facts.find((x) => x.field === field);
                const url = safeExternalUrl(p.sourceUrl);
                return (
                  <div key={key} data-candidate-field={key}>
                    <dt>{label}</dt>
                    <dd>{p.value}{" "}<small>（{f?.basis ?? "出典未記載"}・確認日 {f?.checkedOn ?? "未記載"}{url ? <>・<a href={p.sourceUrl} target="_blank" rel="noopener noreferrer">出典</a></> : null}）</small></dd>
                  </div>
                );
              })}
              <div data-candidate-field="country">
                <dt>出身国</dt>
                <dd>{c.proposedPublic.country.value} <small>（{c.proposedPublic.country.basis}）</small></dd>
              </div>
            </dl>
          </section>
        );
      })}
    </div>
  );
}
