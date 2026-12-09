import { PlayerArchiveSections } from "@/components/player-archive-sections";
import { CollectionAdd } from "@/components/collection-add";
import { playerTeamAccent } from "@/lib/player-team-accent";
import type { ReactNode } from "react";
import { PlayerEvidenceSections } from "@/components/player-evidence-sections";
import { PlayerIdentity } from "@/components/player-identity";
import { VideoCard } from "@/components/video-card";
import { PlayerVideoExplorer } from "@/components/player-video-explorer";
import type { PlayerVideoMatchFact } from "@/lib/player-video-match-facts";
import { videoRetrievalMessage, type VideoRetrievalState } from "@/lib/video-retrieval-state";
import { playerRegionLabel, playerSourceCta, safePlayerBio, playerBioSummary } from "@/lib/player-presentation";
import { videoPlayerHref } from "@/lib/video-player-filter";
import Link from "next/link";
import styles from "@/app/players/players.module.css";

import { playerTypeLabel, uniqueCharacterNames, uniqueCharacters } from "@/lib/player-labels";
import { formatVideoPublishedDate } from "@/lib/event-media";
import type { VideoSummary } from "@/lib/event-media";
import type { PlayerDetail } from "@/types/player";
import { publicRecommendedVideos } from "@/lib/player-profile-contract";
import { safePlayerDirectoryReturn } from "@/lib/player-directory-navigation";
import { PlayerCharacterGroups } from "@/components/player-character-groups";

export function PlayerProfile({ player, relatedVideos, matchFacts = [], characterNames = {}, relatedVideoError = false, relatedVideoState, directoryHref, automaticVideos, researchSection, recommendedVideoSection, profileSupplementSection }: { player: PlayerDetail; relatedVideos: VideoSummary[]; matchFacts?: PlayerVideoMatchFact[]; characterNames?: Record<string, string>; relatedVideoError?: boolean; relatedVideoState?: VideoRetrievalState; directoryHref?: string; automaticVideos?: ReactNode; researchSection?: ReactNode; recommendedVideoSection?: ReactNode; profileSupplementSection?: ReactNode }) {
  const externalLinks = [["YouTubeチャンネルを見る", player.youtubeUrl], ["Twitchを見る", player.twitchUrl], ["本人のXを見る", player.xUrl], ["Webサイトを見る", player.websiteUrl]].filter((item): item is [string, string] => Boolean(item[1]));
  const safeIntake = player.profileIntake ? { ...player.profileIntake, recommendedVideos: player.profileIntake.recommendedVideos?.filter(row => row.relationConfirmed === true) } : undefined;
  const hasRecommendations = publicRecommendedVideos(safeIntake?.recommendedVideos).length > 0;
  const bio = safePlayerBio(player.bio);
  const summary = playerBioSummary(bio);
  const videoState = relatedVideoState ?? (relatedVideoError ? "API_ERROR" : relatedVideos.length ? "SUCCESS_WITH_RESULTS" : "SUCCESS_EMPTY");
  const videoMessage = videoState === "RELATION_UNRESOLVED"
    ? "このプレイヤーとの関連情報を確認中です。"
    : videoState === "SUCCESS_EMPTY"
      ? "このプレイヤーの関連動画はまだ掲載していません。"
      : videoRetrievalMessage(videoState);
  return <div className={`site-shell page-stack ${styles.playerPage} experience-profile`}>
    <section className={`character-hero ${styles.hero}`}>
      <div className={styles.heroCopy}><p className="eyebrow">プレイヤープロフィール</p><h1>{player.displayName}</h1><CollectionAdd kind="player" refId={player.slug} label={player.displayName} />{player.realName ? <p className={styles.realName}>{player.realName}</p> : null}<p>{summary ?? "公開情報を確認できた項目から掲載しています。"}</p>
        <dl className={styles.facts}><div><dt>種別</dt><dd>{playerTypeLabel(player.playerType)}</dd></div>{player.teamName ? <div><dt>所属チーム</dt><dd style={{ color: playerTeamAccent(player.teamName) }}>{player.teamName}</dd></div> : null}<div><dt>地域</dt><dd>{playerRegionLabel(player.region, player.countryCode)}</dd></div><div><dt>使用キャラクター</dt><dd>{uniqueCharacters(player.characters).length ? uniqueCharacters(player.characters).map((c, i) => <span key={c.slug}>{i ? " / " : ""}<Link href={`/characters/${c.slug}`}>{c.name}</Link></span>) : "確認中"}</dd></div></dl>
        <Link className="button-primary inline-button" href="#player-videos">この選手の動画を見る</Link>
      </div>
      <PlayerIdentity name={player.displayName} imageUrl={player.imageUrl} team={player.teamName} region={player.region ?? player.countryCode} characters={uniqueCharacterNames(player.characters)} />
    </section>
    <nav aria-label="プレイヤーの移動"><Link className="text-link" href={safePlayerDirectoryReturn(directoryHref)}>← プレイヤー一覧に戻る</Link></nav>
    <p className="muted">所属チームと使用キャラクターは、公開情報で確認できた内容です。現在の所属やメインキャラを断定するものではありません。</p>
    <PlayerEvidenceSections intake={safeIntake} />
    <PlayerArchiveSections display={player.archiveDisplay} />
    <section className={styles.detailGrid}>
      <article className="info-panel"><h2>使用キャラクター</h2><PlayerCharacterGroups characters={player.characters} /></article>
      <article className="info-panel"><h2>SNS・外部リンク</h2>{externalLinks.length ? <div className={styles.actionLinks}>{externalLinks.map(([label, href]) => <a href={href} target="_blank" rel="noopener noreferrer" key={label}>{label} ↗</a>)}</div> : <p>確認済みのSNS・外部リンクはまだありません。</p>}</article>
    </section>
    {player.tournamentResults.length ? <section className="info-panel"><h2>大会実績</h2><ul className={styles.resultList}>{player.tournamentResults.map((result) => <li key={`${result.tournamentId}:${result.placement ?? "na"}`}><Link href={`/tournaments/${result.tournamentSlug}`}>{result.tournamentName}</Link>{result.placement ? <strong>{result.placement}位</strong> : null}{result.note ? <small>{result.note}</small> : null}</li>)}</ul></section> : null}
    {profileSupplementSection}
    {researchSection}
    {recommendedVideoSection ?? null}
    <section id="player-videos" className={styles.section}><div className={styles.sectionHead}><div><p className="eyebrow">関連コンテンツ</p><h2>{player.displayName}の動画を見る</h2><p>公開済みの関連動画を掲載しています。</p></div><Link className="text-link" href={videoPlayerHref(player.displayName, player.id)}>すべての動画を見る</Link></div>{videoState !== "SUCCESS_WITH_RESULTS" ? <div className="empty-state" role={videoState === "API_ERROR" ? "alert" : "status"} aria-live="polite" aria-busy={videoState === "LOADING"} data-video-state={videoState}><p>{videoMessage}</p><Link href="/videos">動画一覧を見る</Link></div> : relatedVideos.length ? <PlayerVideoExplorer playerName={player.displayName} videos={relatedVideos} facts={matchFacts} characterNames={characterNames} /> : <div className="empty-state"><p>このプレイヤーの関連動画はまだ掲載していません。</p><Link className="inline-button button-secondary" href="/videos">動画一覧を見る</Link></div>}{automaticVideos}</section>
    {bio && bio !== summary ? <details className="info-panel"><summary>プロフィールを詳しく読む</summary><p>{bio}</p></details> : null}
    <section className="info-panel"><h2>情報源</h2>{player.sources.length ? <ul className={styles.sourceList}>{player.sources.map((source) => <li key={`${source.id}:${source.relationship}`}><a href={source.url} target="_blank" rel="noopener noreferrer"><strong>{playerSourceCta(source)}</strong><span>{source.title}{source.publisher ? ` / ${source.publisher}` : ""}</span></a></li>)}</ul> : <p>確認できる公式情報を追加中です。</p>}</section>
  </div>;
}
