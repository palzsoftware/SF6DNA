"use client";

import { useMemo, useState } from "react";
import { VideoCard } from "@/components/video-card";
import { formatVideoPublishedDate, type VideoSummary } from "@/lib/event-media";
import { BASIS_LABEL, type PlayerVideoMatchFact } from "@/lib/player-video-match-facts";
import { EMPTY_CRITERIA, explainEmpty, facetOptions, filterRows, toRows, youtubeIdOf, type ExplorerCriteria, type Option } from "@/lib/player-video-explorer";
import styles from "./player-video-explorer.module.css";

const PAGE = 12;

function Select({ label, value, options, onChange, emptyHint }: { label: string; value: string; options: Option[]; onChange: (v: string) => void; emptyHint: string }) {
  return <label className={styles.field}><span>{label}</span>
    <select value={value} onChange={event => onChange(event.target.value)} disabled={!options.length} aria-describedby={options.length ? undefined : undefined}>
      <option value="">{options.length ? "指定なし" : emptyHint}</option>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}（{o.count}）</option>)}
    </select></label>;
}

/**
 * Search/filter for one player's already-approved videos. Own and opponent character are independent conditions and only
 * ever match confirmed match facts; a video without confirmed facts is never guessed into those results.
 */
export function PlayerVideoExplorer({ playerName, videos, facts, characterNames }: { playerName: string; videos: VideoSummary[]; facts: PlayerVideoMatchFact[]; characterNames: Record<string, string> }) {
  const [criteria, setCriteria] = useState<ExplorerCriteria>(EMPTY_CRITERIA);
  const [shown, setShown] = useState(PAGE);
  const rows = useMemo(() => {
    const byId = new Map<string, PlayerVideoMatchFact[]>();
    for (const f of facts) byId.set(f.youtubeId, [...(byId.get(f.youtubeId) ?? []), f]);
    return toRows(videos, byId, youtubeIdOf);
  }, [videos, facts]);
  const options = useMemo(() => facetOptions(rows, characterNames), [rows, characterNames]);
  const result = useMemo(() => filterRows(rows, criteria, characterNames), [rows, criteria, characterNames]);
  const active = Object.values(criteria).some(Boolean);
  const set = (key: keyof ExplorerCriteria) => (value: string) => { setCriteria(current => ({ ...current, [key]: value })); setShown(PAGE); };
  const confirmed = rows.filter(r => r.facts.length).length;
  const none = "未登録";
  const empty = !result.length ? explainEmpty(rows, criteria) : null;

  return <div className={styles.explorer} data-player-video-explorer="v125">
    <details className={styles.panel} open={active || undefined}>
      <summary>動画を絞り込む{active ? "（条件あり）" : ""}</summary>
      <div className={styles.grid}>
        <label className={`${styles.field} ${styles.wide}`}><span>キーワード（動画タイトル・対戦相手の選手名・大会名・チャンネル）</span>
          <input type="search" value={criteria.q} onChange={event => set("q")(event.target.value)} placeholder="例：SFL、ランクマ" /></label>
        <Select label="動画の種類" value={criteria.category} options={options.category} onChange={set("category")} emptyHint={none} />
        <Select label={`${playerName}の使用キャラクター`} value={criteria.ownCharacter} options={options.ownCharacter} onChange={set("ownCharacter")} emptyHint={none} />
        <Select label="対戦相手の使用キャラクター" value={criteria.opponentCharacter} options={options.opponentCharacter} onChange={set("opponentCharacter")} emptyHint={none} />
        <Select label="大会名" value={criteria.tournament} options={options.tournament} onChange={set("tournament")} emptyHint={none} />
        <Select label="収録時期" value={criteria.year} options={options.year} onChange={set("year")} emptyHint={none} />
        <Select label="対応Patch" value={criteria.patch} options={options.patch} onChange={set("patch")} emptyHint={none} />
        <Select label="対戦形式" value={criteria.format} options={options.format} onChange={set("format")} emptyHint={none} />
        {options.basis.length > 1 ? <Select label="確認の区分" value={criteria.basis} options={options.basis} onChange={set("basis")} emptyHint={none} /> : null}
      </div>
      <p className={styles.note}>試合情報（使用キャラ・対戦相手・大会）を確認できた{confirmed}/{rows.length}件が、キャラ・大会などの条件検索の対象です。確認の区分は各動画に表示します（「公式の題名で確認」は題名からの確認で、映像の視聴確認ではありません）。「未登録」の項目は、確認済みの情報がまだありません。</p>
      {active ? <button type="button" className={styles.reset} onClick={() => { setCriteria(EMPTY_CRITERIA); setShown(PAGE); }}>条件をすべて解除</button> : null}
    </details>
    <p className={styles.count} role="status" aria-live="polite">{result.length}件{active ? `（全${rows.length}件中）` : ""}</p>
    {empty ? <div className="empty-state" role="status" data-empty-reason={empty.kind}><p>{empty.message}</p></div> : <>
      <div className={styles.list}>{result.slice(0, shown).map(({ video, facts: rowFacts }) => <div key={video.id} className={styles.item}>
        <VideoCard video={video} publishedDate={formatVideoPublishedDate(video.publishedAt)} compact />
        {rowFacts.length ? <ul className={styles.facts} aria-label="試合情報（確認の区分つき）">{rowFacts.map((f, i) => <li key={`${f.youtubeId}:${i}`}>
          <span className={styles.basis} data-basis={f.basis}>{BASIS_LABEL[f.basis]}</span> <strong>{characterNames[f.playerCharacterSlug] ?? f.playerCharacterSlug}</strong> vs <strong>{characterNames[f.opponentCharacterSlug] ?? f.opponentCharacterSlug}</strong>
          {f.opponentName ? `（${f.opponentName}）` : ""}{f.tournament ? ` ・${f.tournament}` : ""}{f.format ? ` ・${f.format}` : ""}{f.recordedOn ? ` ・収録${f.recordedOn}` : ""}
          {f.startSeconds ? <> ・<a href={`${video.url.split("&t=")[0]}&t=${f.startSeconds}s`} target="_blank" rel="noopener noreferrer">この試合から再生</a></> : null}
        </li>)}</ul> : <p className={styles.unconfirmed}>試合情報は未確認（キャラ・大会の条件検索の対象外）</p>}
      </div>)}</div>
      {result.length > shown ? <button type="button" className={styles.more} onClick={() => setShown(value => value + PAGE)}>さらに表示（残り{result.length - shown}件）</button> : null}
    </>}
  </div>;
}
