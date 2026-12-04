import Link from "next/link";
import styles from "./home-start-guide.module.css";

/** Display-only beginner guide for HOME: what to do first, in order, with where the result goes. No storage, no data reads. */
export function HomeStartGuide() {
  return (
    <section className={styles.guide} aria-labelledby="start-title" data-home-start-guide>
      <div className="section-heading">
        <h2 id="start-title">はじめての方へ</h2>
        <p>迷ったら、この順番で進めれば大丈夫です。</p>
      </div>
      <p className={styles.bubble} role="note">まずは診断。結果から、今日の15分練習につながります。</p>
      <ol className={styles.steps}>
        <li className={styles.step}>
          <h3>診断で課題を知る</h3>
          <p>質問に答えて、苦手なところと次に練習することを整理します。ログインすると履歴がアカウントに残ります。</p>
          <Link href="/diagnosis">診断をはじめる</Link>
        </li>
        <li className={styles.step}>
          <h3>15分練習でトレモに取り組む</h3>
          <p>5分のメニューを3つ。診断の結果から、今日やることが決まります。</p>
          <Link href="/me/training">今日の15分練習へ</Link>
        </li>
        <li className={styles.step}>
          <h3>キャラと動画で実戦に活かす</h3>
          <p>使うキャラの技や、参考動画、プレイヤー図鑑を見て、次の対戦で試すことを1つ決めます。</p>
          <Link href="/characters">キャラクターを調べる</Link>
        </li>
      </ol>
      <p className={styles.note}>診断結果や練習内容は、実力やランクの向上を保証するものではありません。</p>
    </section>
  );
}
