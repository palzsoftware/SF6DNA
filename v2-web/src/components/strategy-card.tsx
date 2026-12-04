import type { ReactNode } from "react";
import type { CardRecipe } from "../lib/card-command-gauge-contract";
import styles from "./strategy-card.module.css";

export type StrategyCardKind = "combo" | "setplay" | "sequence" | "counter";
const KIND_LABEL: Record<StrategyCardKind, { command: string; body: string }> = {
  combo: { command: "コンボコマンド", body: "コンボ解説" },
  setplay: { command: "セットプレイ手順", body: "セットプレイ解説" },
  sequence: { command: "連携コマンド", body: "連携解説" },
  counter: { command: "対策の手順（主体確認中）", body: "自分の対策（参考・未検証）" },
};
/** Counter cards: the move shown is the OPPONENT's (never the player's own input) when the data says so. */
const COUNTER_OPPONENT_LABEL = { command: "相手の行動", body: "自分の対策（参考・未検証）" };

export type StrategyCardMedia = { type: "gif" | "webp" | "video"; url: string; posterUrl?: string | null; loop?: boolean; credit?: string | null };

/** Japanese move-name route ("しゃがみ中P → 強フラッシュナックル") from a verified recipe; never guessed. */
export function japaneseRouteFromRecipe(recipe: CardRecipe | null | undefined): string | null {
  const names = (recipe?.steps ?? []).map(step => step.move_name?.trim()).filter((name): name is string => Boolean(name));
  return names.length ? names.join(" → ") : null;
}

/**
 * Shared strategy card (combo / setplay / sequence / counter).
 * Fixed order: 1 name+category (demo GIF directly under it when present), 2 command icons, 3 Japanese route,
 * 4 facts (damage, frame advantage, gauge use), 5 explanation, 6 conditions/patch/sources (collapsible).
 * Presentation only: it never decides publication.
 */
export function StrategyCard({ kind, title, category, control, media, mediaAction, facts, commandIcons, commandJa, body, details, detailsExtra, opponent, keyCondition }: {
  kind: StrategyCardKind;
  title: string;
  category: string;
  control?: string | null;
  media?: StrategyCardMedia | null;
  mediaAction?: ReactNode;
  facts: readonly (readonly [string, string])[];
  commandIcons?: ReactNode;
  commandJa?: string | null;
  body?: string | null;
  details: readonly (readonly [string, ReactNode])[];
  detailsExtra?: ReactNode;
  /** Counter only: the opponent character this card is about (the shown move is theirs). */
  opponent?: string | null;
  /** The condition needed for the route to work: always visible (never folded away). */
  keyCondition?: string | null;
}) {
  const labels = kind === "counter" && opponent ? COUNTER_OPPONENT_LABEL : KIND_LABEL[kind];
  return (
    <article className={styles.card} data-strategy-kind={kind}>
      <header className={styles.head}>
        <div className={styles.meta}><span>{category}</span>{control ? <span className={styles.control}>{control}</span> : null}</div>
        <h3 className={styles.title}>{title}</h3>
      </header>

      {media ? (
        <div className={styles.media}>
          {media.type === "video" ? (
            <video controls playsInline loop={media.loop} muted={media.loop} preload="none" poster={media.posterUrl ?? undefined}><source src={media.url} /></video>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- demo media can be GIF/WebP and is not an optimized asset.
            <img src={media.url} alt={`${title}の実演`} width="960" height="540" loading="lazy" />
          )}
          {mediaAction ? <div className={styles.mediaAction}>{mediaAction}</div> : null}
          {media.credit ? <span className={styles.credit}>{media.credit}</span> : null}
        </div>
      ) : (
        <div className={styles.mediaPending}><span>実演GIF追加予定</span>{mediaAction ? <div className={styles.pendingAction}>{mediaAction}</div> : null}</div>
      )}

      <section className={styles.block} aria-label={labels.command}>
        <h4>{labels.command}{kind === "counter" && opponent ? <span className={styles.opponentChip}>相手：{opponent}</span> : null}</h4>
        <div className={styles.icons}>{commandIcons ?? <span className={styles.muted}>コマンド確認中</span>}</div>
        <p className={styles.route}>{commandJa ?? "技名表記確認中"}</p>
      </section>

      <dl className={styles.facts}>
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>

      {keyCondition ? <p className={styles.keyCond}><strong>成立条件</strong>{keyCondition}</p> : null}

      <section className={styles.block} aria-label={labels.body}>
        <h4>{labels.body}</h4>
        {kind === "counter" ? <p className={styles.body}>{body ?? "解説は追加予定です。"}</p>
          : <details className={styles.fold}><summary>用途・解説・注意を開く</summary><p className={styles.body}>{body ?? "解説は追加予定です。"}</p></details>}
        {kind === "counter" && opponent ? <p className={styles.counterNote}>反撃技：自キャラ固有（未登録）／反撃コンボ：既存コンボIDを参照予定。確定反撃と接近・読み合いは区別して扱います。</p> : null}
      </section>

      <details className={styles.details}>
        <summary>成立条件・詳細情報</summary>
        <dl>{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {detailsExtra}
      </details>
    </article>
  );
}
