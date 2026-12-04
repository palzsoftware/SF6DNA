import Link from "next/link";
import { VisualIcon } from "@/components/visual-icon";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import styles from "@/components/site-info-ui.module.css";
export const metadata = publicPageMetadata("/about", { title: "SF6DNAについて" });

const steps = [
  { icon: "diagnosis", title: "診断で自分を知る", href: "/diagnosis", cta: "診断をはじめる", body: "質問に答えて、プレイの傾向や、いま取り組みたい課題を整理します。結果は実力やランク上昇を保証するものではなく、練習を選ぶ手がかりです。" },
  { icon: "training", title: "15分練習で課題に取り組む", href: "/me/training", cta: "今日の15分練習へ", body: "5分のメニューを3つ、合計15分。診断で見つけた課題に合わせた練習を選べます。" },
  { icon: "character", title: "キャラクター攻略を調べる", href: "/characters", cta: "キャラクターを見る", body: "使うキャラクターや対戦相手の基本情報・技を調べます。出典と対象パッチを確認できた情報を掲載します。" },
  { icon: "video", title: "Player図鑑・動画から学ぶ", href: "/players", cta: "Playerを見る", body: "選手のプロフィールや、確認して掲載した動画から、プレイの参考を探せます。" },
  { icon: "history", title: "履歴から振り返る", href: "/diagnosis/history", cta: "診断履歴を見る", body: "診断や練習の履歴を見返して、次に何をするか決められます。履歴の保存先はこのブラウザです（ログイン中の診断履歴はアカウントに保存されます）。" },
] as const;

export default function AboutPage() {
  return (
    <div className="site-shell page-stack">
      <section className="hero">
        <p className="eyebrow">ABOUT</p>
        <h1>SF6DNAについて</h1>
        <p>スト6のプレイ傾向や課題を診断し、今日の練習につなげるサイトです。キャラクターの基本情報や、プレイヤー・動画も探せます。</p>
      </section>
      <section aria-label="使い方">
        <h2>使い方の流れ</h2>
        <ol className={styles.steps}>{steps.map(s => <li className={styles.step} key={s.title}>
          <span className={styles.icon}><VisualIcon kind={s.icon} /></span>
          <h3><Link href={s.href}>{s.title}</Link></h3><p>{s.body}</p>
        </li>)}</ol>
      </section>
      <section className={styles.cols}>
        <article className={styles.card}><h2>目的</h2><p>キャラクター選びから日々の練習まで、知りたい情報と次に取り組むことを見つけやすくします。</p></article>
        <article className={styles.card}><h2>情報の掲載方針</h2><p>出典と対象パッチを確かめ、十分に確認できていない攻略内容を確定情報として掲載しないことを重視しています。</p></article>
      </section>
      <section className={styles.card}>
        <h2>ご利用にあたって</h2>
        <p className={styles.muted}>SF6DNAは、株式会社カプコンとは関係のない非公式のファンサイトです。<Link className="text-link" href="/disclaimer">免責事項</Link>・<Link className="text-link" href="/terms">利用規約</Link>・<Link className="text-link" href="/privacy">プライバシーポリシー</Link>・<Link className="text-link" href="/sources">情報源</Link>もあわせてご確認ください。</p>
      </section>
    </div>
  );
}
