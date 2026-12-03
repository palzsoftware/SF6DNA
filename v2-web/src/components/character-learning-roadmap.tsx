"use client";

/**
 * Ver.1.1 キャラ学習ロードマップの画面部品。
 * - ロードマップ（buildCharacterLearningRoadmap の結果）は呼び出し側がサーバーで作って渡す。
 * - 進捗はこの端末（ゲスト／ユーザー別）にだけ保存する。保存に失敗したら画面の状態も戻す。
 * - 公開項目が無い段は「準備中」と表示し、未検証の攻略は出さない（確認用の unverified 表示は明示ラベル付き）。
 */
import { useEffect, useMemo, useState } from "react";
import type { PersonalOwner } from "@/lib/personalization-storage";
import {
  CHECKLIST_AREA_LABELS, GENERIC_CHECKS_LABEL, isReadyForStepUp, stageProgress,
  type CharacterLearningRoadmap, type LearningStage,
} from "@/lib/character-learning-roadmap";
import { readLearningProgress, setLearningItemDone } from "@/lib/character-learning-progress";
import { planPracticeSession } from "@/lib/practice-planner";
import styles from "./character-learning-roadmap.module.css";

export function CharacterLearningRoadmapView({ roadmap, owner, characterName }: {
  roadmap: CharacterLearningRoadmap;
  owner: PersonalOwner | null;
  characterName: string;
}) {
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [saveError, setSaveError] = useState(false);
  const [minutes, setMinutes] = useState(15);

  useEffect(() => {
    const store = readLearningProgress(owner);
    // 読み込みが終わってから1回だけ反映する（ハイドレーション後の初期化）。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDone(new Set(store?.[roadmap.characterSlug]?.done ?? []));
  }, [owner, roadmap.characterSlug]);

  const plan = useMemo(() => planPracticeSession(roadmap, done, { minutes }), [roadmap, done, minutes]);
  const ready = isReadyForStepUp(roadmap, done);

  function toggle(key: string, value: boolean) {
    const next = setLearningItemDone(owner, roadmap.characterSlug, key, value);
    if (!next) { setSaveError(true); return; }
    setSaveError(false);
    setDone(new Set(next[roadmap.characterSlug]?.done ?? []));
  }

  return <section className={styles.roadmap} aria-labelledby="learning-roadmap-title">
    <h2 id="learning-roadmap-title">{characterName}の学習ロードマップ</h2>
    <p className="muted">学ぶ順番と目安はSF6DNA独自のもので、ゲーム公式の基準ではありません。確認が済んだ攻略だけを表示します。</p>
    {saveError ? <p className="data-notice" role="alert">進捗をこの端末に保存できませんでした。表示は変更していません。</p> : null}

    <section className={styles.planner} aria-label="今日の練習プラン">
      <h3>今日の練習プラン（{plan.totalMinutes}分）</h3>
      <div role="group" aria-label="練習時間">
        {[15, 30, 60].map((m) => <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m}分</button>)}
      </div>
      <ol>
        {plan.blocks.map((b) => <li key={`${b.slot}-${b.key}`}>
          <strong>{b.minutes}分：</strong>{b.title}
          <span className={styles.reason}>{b.reason}</span>
        </li>)}
      </ol>
      <p className="muted">{plan.note}</p>
    </section>

    <ol className={styles.stages}>
      {roadmap.stages.map((stage, index) => <StageCard key={stage.id} stage={stage} index={index}
        done={done} onToggle={toggle}
        recommended={roadmap.recommendedStage === stage.id}
        recommendedArea={roadmap.recommendedArea}
        locked={stage.id === "step_up" && !ready} />)}
    </ol>
  </section>;
}

function StageCard({ stage, index, done, onToggle, recommended, recommendedArea, locked }: {
  stage: LearningStage; index: number; done: ReadonlySet<string>;
  onToggle: (key: string, value: boolean) => void;
  recommended: boolean; recommendedArea: string | null; locked: boolean;
}) {
  const progress = stageProgress(stage, done);
  const empty = stage.items.length === 0;
  return <li className={styles.stage} data-recommended={recommended || undefined}>
    <header>
      <p className={styles.step}>STEP {index + 1}{recommended ? <span className={styles.badge}>診断結果からのおすすめ</span> : null}</p>
      <h3>{stage.title}</h3>
      <p>{stage.goal}</p>
      {progress.total > 0 ? <p className={styles.progress} aria-label={`${stage.title}の進捗`}>
        <progress max={progress.total} value={progress.completed} /> {progress.completed} / {progress.total}
      </p> : null}
      {locked ? <p className="muted">前の3つのSTEPで、それぞれ半分以上をチェックすると進む目安です（先に見ても問題ありません）。</p> : null}
    </header>

    {empty ? <p className={styles.pending}>
      このキャラクターの{stage.title}は準備中です。{stage.hiddenCount > 0 ? "確認が済み次第、ここに表示します。" : ""}
    </p> : <ul className={styles.items}>
      {stage.items.map((item) => <li key={item.key}>
        <label>
          <input type="checkbox" checked={done.has(item.key)} disabled={item.unverified}
            onChange={(e) => onToggle(item.key, e.currentTarget.checked)} />
          <span>
            {item.area ? <span className={styles.area}>{CHECKLIST_AREA_LABELS[item.area]}</span> : null}
            {item.title}
            {item.unverified ? <span className={styles.unverified}>未検証（確認用表示・公開しない）</span> : null}
          </span>
        </label>
        {item.detail ? <p className="muted">{item.detail}</p> : null}
      </li>)}
    </ul>}

    {stage.generic?.length ? <details className={styles.generic} open={recommended}>
      <summary>{GENERIC_CHECKS_LABEL}</summary>
      <ul className={styles.items}>
        {stage.generic.map((g) => <li key={g.key} data-highlight={g.area === recommendedArea || undefined}>
          <label>
            <input type="checkbox" checked={done.has(g.key)} onChange={(e) => onToggle(g.key, e.currentTarget.checked)} />
            <span><span className={styles.area}>{CHECKLIST_AREA_LABELS[g.area]}</span>{g.text}</span>
          </label>
        </li>)}
      </ul>
    </details> : null}
  </li>;
}
