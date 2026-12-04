import Link from "next/link";
import { VisualIcon } from "@/components/visual-icon";
import { PUBLIC_CONTACT_EMAIL, PUBLIC_CONTACT_MAILTO } from "@/lib/contact";
import styles from "@/components/site-info-ui.module.css";

export const metadata = {
  title: "フィードバック",
  description: "SF6DNAへの不具合報告・情報修正・ご意見の送り方をご案内します。",
};

const feedbackTypes = [
  ["attention", "表示・操作の不具合", "不具合が起きたページのURL、使っていた端末・ブラウザ、直前に行った操作が分かると調査しやすくなります。個人情報は含めないでください。"],
  ["source", "掲載情報の修正", "修正してほしい箇所と内容、確認できる公式情報があれば一緒にお知らせください。"],
  ["check", "機能・使い方のご意見", "利用したページ、困ったこと、どのようになると使いやすいかをお知らせください。"],
] as const;

export default function FeedbackPage() {
  return (
    <div className="site-shell page-stack">
      <section className="hero compact-hero">
        <p className="eyebrow">FEEDBACK</p>
        <h1>フィードバック</h1>
        <p>不具合や掲載情報の修正、機能へのご意見を送るときに役立つポイントをまとめています。</p>
      </section>

      <ol className={styles.steps} aria-label="フィードバックの種類">
        {feedbackTypes.map(([icon, title, description]) => (
          <li className={styles.step} key={title}>
            <span className={styles.icon}><VisualIcon kind={icon} /></span>
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{title}</h2>
            <p>{description}</p>
          </li>
        ))}
      </ol>

      <section className={styles.card}>
        <h2>送信先</h2>
        <p>お問い合わせフォームから送信できます。フォームを利用できない場合は、メールをご利用ください。</p>
        <div className={styles.actions}>
          <Link className={styles.cta} href="/contact">問い合わせフォームへ</Link>
          <a className={styles.ghost} href={PUBLIC_CONTACT_MAILTO}>メールで直接問い合わせる（{PUBLIC_CONTACT_EMAIL}）</a>
        </div>
      </section>
    </div>
  );
}
