import type { ReactNode } from "react";
import { StrategyTagIcon } from "./strategy-tag-icon";
import type { StrategyTagId } from "@/lib/strategy-tags";
import styles from "./diagnosis-result-parts.module.css";

/**
 * Presentation-only pieces for the diagnosis result and the daily training. They only re-arrange values the
 * diagnosis already produced (axis keys, scores, existing texts); no score, rank or percentile is created here.
 */

// Same content → same icon as the strategy cards. Axes without a clearly identical card concept get no icon (no guessing).
const AXIS_TAG: Readonly<Record<string, StrategyTagId>> = {
  anti_air: "antiAir",
  punish: "punish",
  defense: "guard",
  drive_rush_defense: "guard",
  corner_defense: "cornerEscape",
  meter: "meter",
};

export function AxisIcon({ axis, size = 22 }: { axis: string; size?: number }) {
  const tag = AXIS_TAG[axis];
  return tag ? <StrategyTagIcon id={tag} size={size} /> : <span aria-hidden="true" className={styles.dot} />;
}

export function ResultHero({ headingRef, title, topLabel, topAxis, kicker, note, tiedLabels }: {
  headingRef?: React.Ref<HTMLHeadingElement>;
  title: string; topLabel: string | null; topAxis: string | null; kicker: string; note: string;
  /** Labels sharing the highest score. 2+ means the order is not a ranking, so no single item is promoted. */
  tiedLabels?: string[];
}) {
  const tied = tiedLabels && tiedLabels.length > 1;
  return <header className={styles.hero} data-result-hero="v123">
    <p className={styles.complete}><span aria-hidden="true">✔</span> 診断完了</p>
    <h2 ref={headingRef} tabIndex={-1} className={styles.heroTitle}>{title}</h2>
    {topLabel ? <div className={styles.top}>
      <span className={styles.topIcon}>{!tied && topAxis ? <AxisIcon axis={topAxis} size={34} /> : <span aria-hidden="true">＝</span>}</span>
      <div><p className={styles.topKicker}>{tied ? "同点で並んだ課題（順位ではありません）" : kicker}</p><p className={styles.topLabel}>{tied ? tiedLabels.join("・") : topLabel}</p></div>
    </div> : null}
    <p className={styles.note}>{note}</p>
  </header>;
}

/** Horizontal bars of the diagnosis points the result already computed. Bars are relative to the largest shown score. */
export function ScoreBars({ rows, title }: { rows: ReadonlyArray<{ key: string; label: string; score: number }>; title: string }) {
  const shown = rows.filter(row => row.score > 0);
  if (!shown.length) return null;
  const max = Math.max(...shown.map(row => row.score));
  return <section className={styles.bars} aria-label={title}>
    <h3 className={styles.sectionTitle}>{title}</h3>
    <ul>{shown.map(row => <li key={row.key}>
      <span className={styles.barLabel}><AxisIcon axis={row.key} size={16} />{row.label}</span>
      <span className={styles.barTrack} role="img" aria-label={`${row.label}：診断点 ${row.score}`}><span style={{ width: `${Math.max(8, Math.round((row.score / max) * 100))}%` }} /></span>
      <span className={styles.barValue}>{row.score}点</span>
    </li>)}</ul>
    <p className={styles.barNote}>点数は回答の集計です（自己申告）。順位・偏差値・実力の評価ではありません。</p>
  </section>;
}

export function ResultSection({ icon, title, lead, tone = "plain", children }: { icon?: ReactNode; title: string; lead?: string; tone?: "strength" | "task" | "plain"; children: ReactNode }) {
  return <section className={`${styles.section} ${tone === "strength" ? styles.strength : tone === "task" ? styles.task : ""}`} data-result-section={tone}>
    <h3 className={styles.sectionTitle}>{icon ? <span className={styles.sectionIcon} aria-hidden="true">{icon}</span> : null}{title}</h3>
    {lead ? <p className={styles.lead}>{lead}</p> : null}
    {children}
  </section>;
}

export function QuestionProgress({ index, total, answered }: { index: number; total: number; answered: number }) {
  const remaining = Math.max(0, total - index - 1);
  return <div className={styles.progress} data-question-progress="v123">
    <div className={styles.progressText}><strong>質問 {index + 1} / {total}</strong><span>残り {remaining} 問・回答済み {answered} 問</span></div>
    <div className={styles.progressTrack} role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1} aria-label="診断の進捗"><span style={{ width: `${Math.round(((index + 1) / total) * 100)}%` }} /></div>
  </div>;
}
