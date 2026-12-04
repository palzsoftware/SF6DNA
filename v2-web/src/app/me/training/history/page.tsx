import type { Metadata } from "next";
import Link from "next/link";
import { PracticeHistory } from "@/components/practice-history";
import { MyNav } from "@/components/my-ui";
import { listCharacters } from "@/lib/characters";

export const metadata: Metadata = { title: "練習履歴", robots: { index: false, follow: false } };
export default async function PracticeHistoryPage() {
  const characters = await listCharacters();
  return <div className="site-shell page-stack">
    <section className="hero"><p className="eyebrow">PRACTICE HISTORY</p><h1>練習履歴</h1><p>取り組んだ練習を振り返り、次の練習につなげます。</p>
      <p className="muted">このブラウザだけの履歴です。アカウントとは同期しません。ブラウザのデータ削除で消えます。</p>
      <div className="diagnosis-actions"><Link className="button-primary" href="/me/training">今日の15分練習へ</Link><Link className="button-secondary" href="/diagnosis/history">診断履歴を見る</Link></div>
    </section>
    <MyNav current="/me/training/history" />
    <PracticeHistory characters={characters.map(c => ({ slug: c.slug, name: c.name, nameEn: c.nameEn, imageUrl: c.imageUrl }))} />
  </div>;
}
