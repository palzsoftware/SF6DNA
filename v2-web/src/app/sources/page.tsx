import { publicPageMetadata } from "@/lib/public-page-metadata";
export const dynamic = "force-dynamic";

import { listPublicSources } from "@/lib/public-sources";
import { localizeSourceType } from "@/lib/detail-localization";
import { groupPublicSources } from "@/lib/public-source-groups";
import styles from "@/components/site-info-ui.module.css";

export const metadata = publicPageMetadata("/sources", {
  title: "情報源",
  description: "SF6DNAの掲載情報に関連する公式サイト・記事・動画へのリンクをまとめています。",
});

const RELIABILITY_LABELS: Record<string, string> = {
  official: "公式情報",
  primary: "一次情報",
};

function sourceKindLabel(reliabilityLevel: string, sourceType: string) {
  return RELIABILITY_LABELS[reliabilityLevel] ?? localizeSourceType(sourceType);
}

function sourceProviderLabel(publisher: string | null, url: string) {
  if (publisher?.trim()) return publisher.trim();
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "提供元情報なし";
  }
}

export default async function SourcesPage() {
  const paused = process.env.SF6DNA_PUBLIC_SOURCE_LIST_ENABLED !== "true";
  const sources = paused ? [] : await listPublicSources();
  return (
    <div className="site-shell page-stack experience-reference">
      <section className="hero">
        <p className="eyebrow">SOURCES</p>
        <h1>情報源</h1>
        <p>掲載情報に関連するサイト・記事・動画へのリンクをまとめています。</p>
      </section>
      <section className={styles.card} aria-label="情報の区分">
        <h2>情報の確かめ方の区分</h2>
        <dl className={styles.legend}>
          <div><dt>研究参照</dt><dd>調べる手がかりとして参照した資料です。掲載を確定するものではありません。</dd></div>
          <div><dt>出典確認</dt><dd>出典と対象パッチを確認できた情報です。</dd></div>
          <div><dt>実機検証</dt><dd>ゲーム内で確かめた情報です。検証していない内容は検証済みと表示しません。</dd></div>
          <div><dt>製品公開承認</dt><dd>サイトに掲載してよいと確認した情報です。この一覧に載るのは、公開を承認した情報源だけです。</dd></div>
        </dl>
        <p className={styles.muted}>リンクは掲載内容の参照先です。リンクがあるだけで、すべての内容を実機検証済みとは限りません。リンク先は外部サイトで、各サイトの利用条件やプライバシー方針が適用されます。</p>
      </section>
      <details className="reference-policy"><summary>掲載情報と参照先の扱い</summary><section className="card-grid" aria-label="情報の公開方針">
        <article className="info-panel"><h2>公式情報・一次情報</h2><p>掲載する情報には、できる限り参照先を添えます。</p></article>
        <article className="info-panel"><h2>ゲーム内での確認</h2><p>実機での確認が必要な内容は、確認が終わるまで推測で補いません。</p></article>
        <article className="info-panel"><h2>アップデート後の確認</h2><p>パッチで変わった可能性がある情報は、対象期間と内容を確かめてから掲載します。</p></article>
        <article className="info-panel"><h2>外部リンク</h2><p>出典を選ぶと外部サイトへ移動します。リンク先の利用条件やプライバシー方針をご覧ください。</p></article>
      </section></details>
      {sources.length ? groupPublicSources(sources).map((group) => (
        <section className={styles.group} key={group.key} aria-label={group.label}>
          <h2>{group.label}</h2><p className={styles.desc}>{group.desc}</p>
          <ul className={styles.links}>{group.sources.map((source) => (
            <li key={source.id}><a className={styles.link} href={source.url} target="_blank" rel="noopener noreferrer">
              <span>{sourceKindLabel(source.reliabilityLevel, source.sourceType)}</span>
              <strong>{source.title}</strong>
              <span>{sourceProviderLabel(source.publisher, source.url)}</span>
            </a></li>
          ))}</ul>
        </section>
      )) : paused ? (
        <section className="empty-state"><h2>情報源一覧は公開準備中です</h2><p>掲載情報の確認後に公開します。</p></section>
      ) : (
        <section className="empty-state"><h2>情報源を表示できません</h2><p>時間をおいて、もう一度ページを開いてください。</p></section>
      )}
    </div>
  );
}
