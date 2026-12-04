import styles from "@/components/site-info-ui.module.css";

export const metadata = { title: "更新履歴" };

const entries = [
  { date: "2026-11-30", title: "技カードの重複を整理", body: "同じ技が公式表記と別カードで二重に並ぶ表示を、7キャラクター（66組）で解消しました。既存の技カードのGIFやフレーム情報は変えていません。" },
  { date: "2026-11-30", title: "お問い合わせフォームを改善", body: "送信中の二重送信を防ぎ、送信に失敗しても入力内容が残るようにしました。" },
  { date: "2026-10-01", title: "リリース前QAを強化", body: "Lukeの入力表示、認証エラー経路、公開前の証跡を見直し、実機QA前に確認できる範囲を広げました。" },
  { date: "2026-10-01", title: "情報源の表示を整理", body: "公式技表など、リンク先の内容が分かる案内へ調整しました。情報源そのものの公開条件や検証状態は変更していません。" },
  { date: "2026-09-30", title: "コンボ入力表示を改善", body: "コンボの原文を保持したまま、入力を読み取りやすくする共通表示を整えました。" },
  { date: "2026-09-30", title: "キャラクター詳細と選手表示を改善", body: "キャラクター詳細の情報整理と、画像未掲載時を含む選手カードの表示を見直しました。" },
  { date: "2026-08-29", title: "リリース前UI調整", body: "ホーム、キャラクター、診断などの画面デザインと案内文を見直し、公開前の最終調整を進めています。" },
  { date: "2026-08-29", title: "上達支援ツールを追加", body: "対戦後30秒ログ、直近10戦の振り返り、弱点整理、リプレイ復習、対面ナレッジカードを追加しました。" },
  { date: "2026-08-29", title: "Modern操作データを監査", body: "公式情報で安全に確認できるModern操作を整理し、確認できないコマンドは推測で補わない方針を維持しました。" },
  { date: "2026-08-28", title: "キャラクターデータ品質を強化", body: "現行パッチの技・フレーム・出典を横断確認し、公開条件を満たした情報だけを表示する仕組みを強化しました。" },
  { date: "2026-08-28", title: "マイ機能を拡充", body: "お気に入り、マイキャラ、キャラクター比較、ランク記録、診断履歴、情報源ページなどを追加しました。" },
];

export default function ChangelogPage() {
  return (
    <div className="site-shell page-stack experience-changelog">
      <section className="hero"><p className="eyebrow">CHANGELOG</p><h1>更新履歴</h1><p>SF6DNAの主要な機能追加・品質改善をまとめています。</p></section>
      <ol className={styles.timeline} aria-label="更新履歴">
        {entries.map((entry) => <li key={`${entry.date}-${entry.title}`}><time dateTime={entry.date}>{entry.date}</time><h2>{entry.title}</h2><p>{entry.body}</p></li>)}
      </ol>
    </div>
  );
}
