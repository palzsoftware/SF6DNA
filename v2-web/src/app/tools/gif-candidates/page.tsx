import type { Metadata } from "next";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { characterOptions } from "@/lib/analysis/punish-data";
import { MoveMotionMedia } from "@/components/move-motion-media";
import candidates from "@/data/GIF_PREVIEW_CANDIDATES_20261202.json";
import fixture from "@/data/ALL_CHARACTER_RELEASE_FIXTURE_20261004.json";
import { AnalysisHero, CharSelect, one, type SP } from "../_components/analysis";

export const metadata: Metadata = { title: "技GIF候補の確認（プレビュー）", robots: { index: false, follow: false } };

type Clip = { moveId: string; character: string; phase: string; path: string; w: number; h: number; ms: number; bytes: number; sha256: string };
const names = new Map<string, { name: string; slug: string }>();
for (const ch of Object.values((fixture as any).characters) as any[]) for (const m of ch.moves) names.set(m.id, { name: m.name, slug: m.slug });

/** Preview-only viewer for GIF candidates. Not connected to the public move cards, DB or publication flags. */
export default async function GifCandidatesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  assertAnalysisPreview();
  const character = one(sp.character);
  const base = (process.env.GIF_PREVIEW_BASE_URL ?? "").replace(/\/$/, "");
  const seen = new Set<string>();
  const clips = (candidates.clips as Clip[]).filter((c) => (!character || c.character === character) && !seen.has(c.moveId) && seen.add(c.moveId));
  return (
    <div className="site-shell page-stack">
      <AnalysisHero tag="GIF CANDIDATES" title="技GIF候補の確認">
        切り出し確認済み（cut_reviewed）の候補です。<strong>公開承認なし・撮影Patch／撮影日は未確認</strong>で、公開の技カードには接続していません。
      </AnalysisHero>
      <form method="get" className="info-panel" style={{ display: "grid", gap: 12 }}>
        <CharSelect name="character" label="キャラ" value={character} options={characterOptions()} />
        <button type="submit" className="inline-button">表示</button>
      </form>
      {!base ? <p role="status" className="info-panel">GIF素材の配置先（GIF_PREVIEW_BASE_URL）が未設定のため、映像は表示せず一覧だけ表示します。</p> : null}
      <section className="info-panel" aria-live="polite">
        <h2>{clips.length}件</h2>
        <ul style={{ display: "grid", gap: 16, listStyle: "none", padding: 0 }}>
          {clips.map((c) => {
            const n = names.get(c.moveId);
            return (
              <li key={c.moveId}>
                <strong>{n?.name ?? c.moveId}</strong>（{c.character}・{c.phase}・{c.w}×{c.h}・{(c.ms / 1000).toFixed(2)}秒・{(c.bytes / 1e6).toFixed(2)}MB）
                {base ? <MoveMotionMedia media={{ id: c.moveId, moveId: c.moveId, mediaType: "gif", mediaUrl: `${base}${c.path}`, posterUrl: null, sourceUrl: null, sourceLabel: null, status: "candidate", displayOrder: null }} title={n?.name ?? "技"} className="move-motion" /> : null}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
