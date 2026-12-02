import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CharacterLearningRoadmapOwned } from "@/components/character-learning-roadmap-owned";
import { assertAnalysisPreview } from "@/lib/analysis/preview-guard";
import { buildCharacterLearningRoadmap } from "@/lib/character-learning-roadmap";
import { getCharacterBySlug } from "@/lib/characters";
import { getDevicePreviewBundle, isDevicePreviewRequest, normalizeDevicePreviewToken } from "@/lib/device-preview";
import type { DevicePreviewBundle } from "@/lib/device-preview";

export const metadata: Metadata = { title: "学習ロードマップ（プレビュー）", robots: { index: false, follow: false } };

export default async function CharacterLearnPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string | string[] }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  assertAnalysisPreview();
  const previewToken = normalizeDevicePreviewToken(query.preview);
  const previewActive = isDevicePreviewRequest(previewToken);
  const character = await getCharacterBySlug(slug, previewToken);
  if (!character) notFound();
  // Without a device-preview token only the generic checklist is available: no unpublished/unverified strategy is read.
  const bundle = (previewActive ? await getDevicePreviewBundle(character.id, previewToken) : null) ?? ({ moves: [], combos: [], setups: [], training: [] } as unknown as DevicePreviewBundle);
  const roadmap = buildCharacterLearningRoadmap(character.slug, bundle, { includeUnverified: previewActive });
  return (
    <div className="site-shell page-stack">
      <section className="hero compact-hero">
        <p className="eyebrow">{character.name} · LEARNING ROADMAP · PREVIEW</p>
        <h1>学習ロードマップ</h1>
        <p>覚える技・基本コンボ・チェック項目を段階で整理します。公開済みで検証済みの項目だけを並べ、それ以外は「準備中」と表示します。</p>
      </section>
      <CharacterLearningRoadmapOwned roadmap={roadmap} characterName={character.name} />
    </div>
  );
}
