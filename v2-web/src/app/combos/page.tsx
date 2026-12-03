import { KnowledgeList } from "@/components/knowledge-list";
import { AdZone } from "@/components/ad-zone";
import { notFound } from "next/navigation";
import { listKnowledge } from "@/lib/knowledge";
import { releaseFeatures } from "@/lib/release-features";

export const metadata = { title: "コンボ" };

export default async function CombosPage() {
  if (!releaseFeatures.publicStrategyContent) notFound();
  const items = await listKnowledge("combo");
  return <div className="site-shell page-stack"><section className="hero"><p className="eyebrow">COMBOS</p><h1>コンボ</h1><p>始動、ダメージ、ゲージ、位置、難易度、用途を整理します。</p></section><KnowledgeList items={items} basePath="/combos" />{items.length ? <AdZone page="combos" slot="combos-bottom" /> : null}</div>;
}
