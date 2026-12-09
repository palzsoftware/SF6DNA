import type { ReactNode } from "react";
import { CollectionAdd } from "@/components/collection-add";
import { AdZone } from "@/components/ad-zone";
import Image from "next/image";
import { DnaKeyVisual } from "@/components/brand-graphics";
import { CharacterDetailTabs } from "@/components/character-detail-tabs";
import type { CharacterDetailTab } from "@/lib/character-detail-tabs";
import { characterAnalysisLink } from "@/lib/character-analysis-links";
import { isAnalysisPreviewAllowed } from "@/lib/analysis/preview-guard";
import Link from "next/link";
import { CharacterMoveExplorer } from "./character-move-explorer";
import { Sf6CommandInput } from "./sf6-command-input";
import { MoveMotionMedia } from "./move-motion-media";
import { CharacterPlayerCard } from "./character-player-card";
import { CharacterVideoRail } from "./character-video-rail";
import type { StrategyMoveLinks } from "./character-strategy-research-grid";
import { CharacterStrategySlot } from "./character-strategy-slot";
import { CharacterPreferenceActions } from "./character-preference-actions";
import { moveCardAnchorId } from "@/lib/move-card-reference";
import { sortByOfficialMoveOrder, isOfficialCommonSystemMove } from "@/lib/official-move-order";
import { moveCommandSearchTerms } from "@/lib/move-command-format";
import { sf6CommandSearchTerms } from "@/lib/sf6-command-tokens";
import { isInternalMoveNote, normalizePublicCopy } from "@/lib/public-copy";
import { presentSource } from "@/lib/source-presentation";
import { safeExternalUrl } from "@/lib/safe-external-url";
import { UNIFIED_MEDIA_PLACEHOLDER, unifiedCommandRows, unifiedCommandText, unifiedConditionRows, unifiedFrameValue,
  unifiedInputPathLabel, unifiedOtherCommandRows, unifiedMoveMedia, unifiedPlayers, unifiedSources,
  unifiedControlInputFallback, unifiedMoveFilterSchemes, unifiedCommandDisplay,
  japaneseFrameText, type UnifiedMove, type UnifiedMoveEvidence } from "@/lib/character-unified-contract";
import type { OfficialStageRow } from "@/lib/official-txt-move-links";
import { getOfficialTxtPreviewDisplayCategory } from "@/lib/official-txt-device-preview-adapter.mjs";
import type { DevicePreviewBundle } from "@/lib/device-preview";
import type { CharacterDetail, SourceReference } from "@/types/character";
import type { PlayerDetail } from "@/types/player";
import type { VideoSummary } from "@/lib/event-media";
import { officialMoveDisplayNotes, trailingCommandCondition, simultaneousButtonHint } from "@/lib/official-move-display-notes";
import type { CharacterCopy } from "@/lib/character-copy";
import styles from "./character-unified-page.module.css";

const labels: Record<string, string> = { normal: "通常技", unique: "特殊技", target_combo: "特殊技",
  special: "必殺技", super: "SA", super_art: "SA", throw: "通常投げ", system: "共通システム", drive: "共通システム" };
const officialCategories = [
  { type: "normal", label: "通常技" }, { type: "special", label: "必殺技" }, { type: "super", label: "SA" },
  { type: "unique", label: "特殊技" }, { type: "throw", label: "通常投げ" }, { type: "system", label: "共通システム" },
];
/** Group order of the in-game movelist (confirmed by C): 通常技 → 必殺技 → SA → 特殊技 → 通常投げ → 共通システム, then anything unclassified. */
const GROUP_ORDER = ["normal", "special", "super", "unique", "throw", "system"];
const groupRank = (kind: string) => GROUP_ORDER.includes(kind) ? GROUP_ORDER.indexOf(kind) : GROUP_ORDER.length;
const showLocalTxtCandidateValues =process.env.NODE_ENV === "development" && process.env.SF6DNA_WS5_TXT_PREVIEW === "1";
// Access-protected Vercel Preview shows official TXT values (Patch unconfirmed). Production never.
const officialTxtPreviewValues = process.env.VERCEL === "1" && process.env.VERCEL_ENV === "preview";
const showOfficialTxtValues = showLocalTxtCandidateValues || officialTxtPreviewValues;
function displayMoveKind(move: UnifiedMove, characterSlug: string): string {
  // Drive / step moves are common to every character: their own group, whatever section a candidate row carries.
  if (move.moveType === "system" || move.moveType === "drive" || isOfficialCommonSystemMove(characterSlug, move)) return "system";
  const local = showOfficialTxtValues ? getOfficialTxtPreviewDisplayCategory(move) : null;
  if (local) return local;
  if (move.moveType === "target_combo") return "unique";
  if (move.moveType === "super_art") return "super";
  return officialCategories.some(item => item.type === move.moveType) ? move.moveType! : "other";
}
function frameDisplayUnit(value: string, field: string): string {
  if (field === "damage") return value;
  const trimmed = value.trim();
  // Display-only suffix. Preserve multi-part notes, state labels and existing units.
  return /^[+\-−]?\d+(?:\.\d+)?(?:\s*[-~〜～–]\s*[+\-−]?\d+(?:\.\d+)?)*$/.test(trimmed)
    ? `${trimmed}F` : value;
}
const fields = [["startup", "発生"], ["active", "持続"], ["recovery", "硬直"], ["total", "全体"],
  ["onHit", "ヒット時"], ["onBlock", "ガード時"], ["damage", "ダメージ"]] as const;
const moveStrength = (name: string) => /^OD(?=[\s　ァ-ヶー])/.test(name) ? "OD" : name.match(/^(?:しゃがみ|立ち|ジャンプ)?(弱|中|強)(?=[PK\s　]|[ァ-ヶー]|$)/)?.[1];
const publicText = (value: string | null | undefined, fallback: string) =>
  value?.trim() && !isInternalMoveNote(value) ? normalizePublicCopy(value) : fallback;

function SourceLinks({ sources }: { sources: SourceReference[] }) {
  const safe = unifiedSources(sources);
  return safe.length ? <ul className={styles.sources}>{safe.map(source => {
    const presentation = presentSource(source.sourceType, source.publisher, source.url);
    const sourceLabel = source.title?.trim() || source.publisher?.trim() || new URL(source.url).hostname.replace(/^www\./, "");
    return <li key={source.id}>
      <a href={source.url} target="_blank" rel="noopener noreferrer"
        aria-label={`${sourceLabel}：${presentation.cta}`}>{sourceLabel} · {presentation.cta} ↗</a>
    </li>;
  })}</ul> : <p>情報源を確認中です。</p>;
}

export function UnifiedMoveCard({ move, variants = [move], evidence, kind }: { move: UnifiedMove; variants?: UnifiedMove[]; evidence?: UnifiedMoveEvidence; kind?: string }) {
  const media = unifiedMoveMedia(move);
  const variantLabel = (item: UnifiedMove, index: number) => item.name.match(/^[\[［（(【「]([^\]］）)】」]+)[\]］）)】」]/)?.[1] ?? (variants.length > 1 ? `条件${index + 1}` : "");
  const cardTitle = variants.length > 1 ? move.name.replace(/^[\[［（(【「][^\]］）)】」]+[\]］）)】」]\s*/, "").trim() : move.name;
  const conditions = variants.flatMap((item, index) => {
    const stored = unifiedConditionRows(item).flatMap(row => row.values.map(value => ({
      scheme: row.scheme, text: value, label: variantLabel(item, index),
    })));
    const command = (["classic", "modern"] as const).flatMap(scheme => unifiedCommandRows(item, scheme).flatMap(row => {
      const raw = unifiedCommandText(row);
      const match = raw.match(/^（([^）]+)）/);
      return match ? [{ scheme, text: match[1], label: variantLabel(item, index) }] : [];
    }));
    return [...stored, ...command].filter((row, rowIndex, all) =>
      all.findIndex(other => other.scheme === row.scheme && other.text === row.text && other.label === row.label) === rowIndex)
      .filter(row => !isInternalMoveNote(row.text)).map(row => ({ ...row, text: normalizePublicCopy(row.text) }));
  });
  return <article id={moveCardAnchorId(move.slug) ?? undefined} tabIndex={-1} className={styles.moveCard}
    data-move-id={move.id} data-move-slug={move.slug} data-move-type={move.moveType ?? "other"}
    data-has-media={Boolean(media)}>
    {variants.slice(1).map(item => {
      const aliasId = moveCardAnchorId(item.slug);
      return aliasId && aliasId !== moveCardAnchorId(move.slug) ? <span id={aliasId} className={styles.anchorAlias} tabIndex={-1} aria-hidden="true" key={aliasId} /> : null;
    })}
    <header><span className={styles.tag}>{labels[kind ?? displayMoveKind(move, "")] ?? "分類確認中"}</span><h3>{cardTitle}</h3>
      {(move as UnifiedMove & { ws5VariantLabel?: string }).ws5VariantLabel
        ? <p className={styles.variantLabel} data-variant-label="true">区別：{(move as UnifiedMove & { ws5VariantLabel?: string }).ws5VariantLabel}</p> : null}</header>
    <div className={styles.mediaSlot} data-media-move-id={move.id}>
      {media ? <MoveMotionMedia media={media} title={move.name} className={styles.mediaAsset} />
        : <span>{UNIFIED_MEDIA_PLACEHOLDER}</span>}
    </div>
    <dl className={styles.commands}>{(["classic", "modern"] as const).map(scheme => <div key={scheme}><dt>{scheme === "classic" ? "Classic" : "Modern"}</dt><dd>
      {variants.map((item, variantIndex) => {
        const commands = unifiedCommandRows(item, scheme).filter(row => Boolean(unifiedCommandText(row).trim()));
        return commands.length ? <div className={styles.commandVariant} key={`${item.id}-${scheme}`}>
          {variants.length > 1 ? <small>入力{variantIndex + 1}</small> : null}
          {commands.map((command, index) => {
            const display = unifiedCommandDisplay(item, command);
            const presented = showOfficialTxtValues ? { value: display.value, condition: trailingCommandCondition(unifiedCommandText(command)).condition } : { value: display.value, condition: null };
            return <div className={styles.commandLine} key={`${command.scheme}-${index}`}>
              {unifiedInputPathLabel(command.scheme) ? <small>{unifiedInputPathLabel(command.scheme)}</small> : null}
              <Sf6CommandInput value={presented.value} scheme={scheme} />
              {presented.condition ? <small>{presented.condition}</small> : null}
              {(simultaneousButtonHint(unifiedCommandText(command), scheme) ?? display.hint) ? <small style={{ flexBasis: "100%" }}>{simultaneousButtonHint(unifiedCommandText(command), scheme) ?? display.hint}</small> : null}
            </div>;
          })}
        </div> : null;
      })}
      {!variants.some(item => unifiedCommandRows(item, scheme).some(row => Boolean(unifiedCommandText(row).trim()))) ? (scheme === "modern" && unifiedControlInputFallback(scheme, move).startsWith("技入力なし") ? "モダン技入力なし" : unifiedControlInputFallback(scheme, move)) : null}
    </dd></div>)}</dl>
    {unifiedOtherCommandRows(move).length ? <div className={styles.commandLine}><strong>入力経路確認中</strong>
      {unifiedOtherCommandRows(move).map((row, index) => <Sf6CommandInput key={index} value={unifiedCommandText(row)} scheme="unknown" />)}
    </div> : null}
    {variants.map((item, variantIndex) => <section className={styles.frameVariant} key={`${item.id}-frames`} data-frame-move-id={item.id}
      data-official-source={(item as UnifiedMove & { ws5CanonicalSource?: string }).ws5CanonicalSource}>
      {variants.length > 1 ? <strong>数値セット{variantIndex + 1}</strong> : null}
      <dl className={styles.frames}>{fields.map(([field, label]) => <div key={field} data-frame-field={field}><dt>{label}</dt>
        <dd>{frameDisplayUnit(unifiedFrameValue(item, field, showOfficialTxtValues), field)}</dd></div>)}</dl>
    </section>)}
    <details className={styles.moveDetails}><summary>詳細（条件・Patch・照合・出典）</summary>
      <dl className={styles.notes}>
        <div><dt>Condition / 条件</dt><dd>{conditions.length ? conditions.map((row, index) => <div key={`${row.scheme}-${index}`} data-condition-control={row.scheme}>
          {row.label ? `${row.label}・` : ""}{row.scheme === "classic" ? "Classic" : "Modern"}：{row.text}
        </div>) : "条件確認中"}</dd></div>
        {showOfficialTxtValues ? variants.map(item => {
          const notes = officialMoveDisplayNotes(item);
          return notes.length ? <div key={`${item.id}-official-notes`}><dt>公式備考</dt><dd>{notes.map((note, index) => <p key={index}>{note}</p>)}</dd></div> : null;
        }) : null}
        {showOfficialTxtValues && (move as UnifiedMove & { ws5OfficialStages?: OfficialStageRow[] }).ws5OfficialStages ? (() => {
          const stagedMove = move as UnifiedMove & { ws5OfficialStages: OfficialStageRow[]; ws5StageDamageSum?: number };
          const cell = (value: string) => value ? japaneseFrameText(value) : "公式資料に記載なし";
          return <div data-official-stages="true"><dt>段別データ（公式）</dt><dd>
            {stagedMove.ws5OfficialStages.map(stage => <p key={stage.key}>{stage.label}：発生 {cell(stage.startup)} / 持続 {cell(stage.active)} / 硬直 {cell(stage.recovery)} / 全体 {cell(stage.total)} / ヒット時 {cell(stage.onHit)} / ガード時 {cell(stage.onBlock)} / ダメージ {cell(stage.damage)}</p>)}
            {typeof stagedMove.ws5StageDamageSum === "number" ? <p>各段ダメージの単純合計：{stagedMove.ws5StageDamageSum}（補正込みの実ダメージは公式資料に記載なし）</p> : null}
          </dd></div>;
        })() : null}
        {variants.map(item => item.damageCondition ? <div key={`${item.id}-damage-condition`} data-damage-condition={item.id}><dt>ダメージの条件（公式備考）</dt>
          <dd>{variants.length > 1 ? `${item.name}：` : ""}{String(item.frame?.damage ?? "")}／{item.damageCondition}</dd></div> : null)}
        <div><dt>Patch</dt><dd>{evidence?.patch ?? (showOfficialTxtValues && (move as UnifiedMove & { ws5CanonicalSource?: string }).ws5CanonicalSource ? "Patch未確認（公式TXT 2026-10-23取得の記載値）" : "対応バージョン確認中")}</dd></div>
        <div><dt>Verification</dt><dd>{evidence?.verification ?? (move.releaseFixture ? "保存データ・公式照合状態を確認中" : "照合状態を確認中")}</dd></div>
      </dl>
      <div className={styles.cardSources}><strong>Source / 情報源</strong><SourceLinks sources={evidence?.sources ?? []} /></div>
    </details>
  </article>;
}

export function CharacterUnifiedPage({ character: dbCharacter, bundle, players, videos, moveEvidence = {}, localReferences, localMoveReferences, automaticVideos, showPreferences = true, playerDirectoryUrl = "/players", videoDirectoryUrl = "/videos", strategyMoveLinks, strategyReviewDescriptions, reviewedStrategyCards, copy = null, registeredVideoCount = 0, tab }: {
  character: CharacterDetail; bundle: DevicePreviewBundle | null; players: PlayerDetail[]; videos: VideoSummary[];
  /** Registered 解説/対戦 videos rendered through `automaticVideos` (decides whether 「準備中」 is shown). */
  registeredVideoCount?: number;
  moveEvidence?: Record<string, UnifiedMoveEvidence>; localReferences?: ReactNode; localMoveReferences?: ReactNode; automaticVideos?: ReactNode; showPreferences?: boolean;
  playerDirectoryUrl?: string; videoDirectoryUrl?: string;
  strategyMoveLinks?: StrategyMoveLinks;
  strategyReviewDescriptions?: Readonly<Record<string, string>>;
  reviewedStrategyCards?: readonly import("@/lib/strategy-research-contract").StrategyResearchCard[];
  copy?: CharacterCopy | null;
  /** Public route: render only this tab. Undefined (QA / internal callers) keeps the full single-page layout. */
  tab?: CharacterDetailTab;
}) {
  // C's copy is passed in by the public character route only; other callers (QA / fixtures) render DB data as is.
  const character = copy ? { ...dbCharacter, shortDescription: copy.summary ?? dbCharacter.shortDescription,
    strengthsSummary: copy.strengths ?? dbCharacter.strengthsSummary, weaknessesSummary: copy.weaknesses ?? dbCharacter.weaknessesSummary } : dbCharacter;
  const guideParts = copy?.guide ? ([["how", "どう勝つか"], ["strong", "強いところ"], ["weak", "苦手なところ"]] as const)
    .filter(([key]) => copy.guide?.[key]).map(([key, label]) => ({ key, label, text: copy.guide![key]! })) : [];
  const moves = bundle?.moves ?? [];
  const dReversalCondition = (move: UnifiedMove): "guard" | "wakeup" | null => {
    const evidence = (move.commands ?? []).filter(row => row.moveId === move.id)
      .map(row => row.conditionText ?? "").join(" ");
    const source = `${move.name} ${evidence}`;
    if (!/ドライブリバーサル|drive\s*reversal/i.test(source)) return null;
    if (/ガード中|ガード時|ドライブパリィ(?:成功|成立)中/i.test(source)) return "guard";
    if (/起き上がり(?:時|中)/i.test(source)) return "wakeup";
    return null;
  };
  const dReversalBase = (move: UnifiedMove) => move.name
    .replace(/^[\[［（(【「]([^\]］）)】」]+)[\]］）)】」]\s*/, "")
    .replace(/\s+/g, " ").trim();
  const reversalBuckets = new Map<string, { guard: UnifiedMove[]; wakeup: UnifiedMove[] }>();
  for (const move of moves) {
    const condition = dReversalCondition(move);
    if (!condition) continue;
    const key = dReversalBase(move);
    const bucket = reversalBuckets.get(key) ?? { guard: [], wakeup: [] };
    bucket[condition].push(move);
    reversalBuckets.set(key, bucket);
  }
  const reversalPairs = new Map<string, UnifiedMove[]>();
  const hiddenReversalIds = new Set<string>();
  for (const bucket of reversalBuckets.values()) {
    if (bucket.guard.length !== 1 || bucket.wakeup.length !== 1) continue;
    const [guard, wakeup] = [bucket.guard[0], bucket.wakeup[0]];
    const pair = [guard, wakeup];
    reversalPairs.set(guard.id, pair);
    hiddenReversalIds.add(wakeup.id);
  }
  // Cards follow the saved official command list (弱→中→強→OD, follow-ups as listed, SA1→SA2→SA3→CA).
  const displayMoves = sortByOfficialMoveOrder(character.slug, moves.filter(move => !hiddenReversalIds.has(move.id))
    .map(move => ({ move, variants: reversalPairs.get(move.id) ?? [move] })), entry => entry.move as UnifiedMove & { ws5CanonicalSource?: string; officialFrameKey?: string });
  const groups = Object.entries(displayMoves.reduce<Record<string, typeof displayMoves>>((result, entry) => {
    const kind = displayMoveKind(entry.move, character.slug);
    (result[kind] ??= []).push(entry); return result;
  }, {})).sort(([a], [b]) => groupRank(a) - groupRank(b));
  const show = (key: CharacterDetailTab) => !tab || tab === key;
  const connectedPlayers = unifiedPlayers(character, players);
  const connectedVideos = videos.filter((video, index) => safeExternalUrl(video.url) && videos.findIndex(row => row.id === video.id) === index);
  return <div className={`site-shell ${styles.page}`} data-character-template="unified-v1" data-character-slug={character.slug}>
    <section className={styles.hero} aria-labelledby="character-title" data-hero="v122">
      <DnaKeyVisual />
      {character.imageUrl ? <div className={styles.heroArt}><Image src={character.imageUrl} alt="" width={540} height={540}
        sizes="(max-width: 640px) 100vw, 520px" className={styles.portrait} priority /></div>
        : <div className={styles.imageFallback} aria-label={`${character.name}の画像は準備中`}>キャラクター画像は準備中</div>}
      {showPreferences ? <div className={styles.heroFav}><CharacterPreferenceActions slug={character.slug} /></div> : null}
      <div className={styles.heroCopy}><p className="eyebrow">キャラクター</p><h1 id="character-title">{character.name}</h1>
        <p className={styles.english} aria-label="英名">{character.nameEn ?? "英名確認中"}</p>
        {character.archetypeLabel || character.rangeLabel || character.difficulty ? <dl className={styles.heroStats} aria-label="キャラクターの特徴">
          {character.archetypeLabel ? <div><dt>タイプ</dt><dd>{character.archetypeLabel}</dd></div> : null}
          {character.rangeLabel ? <div><dt>得意距離</dt><dd>{character.rangeLabel}</dd></div> : null}
          {character.difficulty !== null && character.difficulty >= 1 && character.difficulty <= 5 ? <div><dt>難易度</dt><dd aria-label={`難易度 ${character.difficulty}／5`}>{"★".repeat(character.difficulty)}{"☆".repeat(5 - character.difficulty)}</dd></div> : null}
        </dl> : null}
        <p className={styles.heroLead}>{publicText(character.shortDescription, "概要は確認中です。")}</p>
        <CollectionAdd kind="character" refId={character.slug} label={character.name} />
      </div>
    </section>
    {tab ? <CharacterDetailTabs basePath={`/characters/${character.slug}`} active={tab} className={styles.tabs} linkClassName={styles.tab} activeClassName={styles.tabActive} /> : <nav className={styles.navigation} aria-label="キャラクターページ内の移動">
      {copy?.firstSteps?.length ? <a href="#character-first-steps">最初にやること</a> : null}
      <a href="#pilot-overview">基本情報</a><a href="#pilot-moves">技カード</a><a href="#character-players">使用プレイヤー</a>
      <a href="#character-videos">関連動画</a><a href="#sources">情報源</a>
    </nav>}
    {show("overview") ? <>
    <section id="pilot-overview" tabIndex={-1} className={`${styles.section} ${styles.overview}`}><h2>キャラクターの特徴</h2>
      {copy?.guide?.how ? <p className={styles.lead}><span>どう勝つか</span>{copy.guide.how}</p> : null}
      <div className={styles.profileGrid}>
        <div className={styles.strength}><h3>強み</h3><p>{publicText(copy?.guide?.strong ?? character.strengthsSummary, "強みは確認中です。")}</p></div>
        <div className={styles.caution}><h3>注意点</h3><p>{publicText(copy?.guide?.weak ?? character.weaknessesSummary, "注意点は確認中です。")}</p></div>
      </div>
    </section>
    {copy?.firstSteps?.length ? <section id="character-first-steps" tabIndex={-1} className={`${styles.section} ${styles.firstSteps}`} aria-labelledby="character-first-steps-title">
      <h2 id="character-first-steps-title">最初にやること</h2>
      <ol className={styles.stepTiles}>{copy.firstSteps.slice(0, 3).map(step => <li key={step}>{step}</li>)}</ol>
    </section> : null}
    {copy?.sources.length ? <p className={styles.copyNote}>出典：{copy.sources.map((source, index) => <span key={source.url}>{index ? "／" : ""}
      {safeExternalUrl(source.url) ? <a href={source.url} target="_blank" rel="noopener noreferrer">{new URL(source.url).hostname.replace(/^www\./, "")}{source.note ? `（${source.note}）` : ""}</a> : source.note}</span>)}（{copy.checkedOn}確認）。練習手順・解説は出典の内容で、ゲーム内での確認は済んでいません。</p> : null}
    </> : null}
    {show("moves") ? <>
    <section id="pilot-moves" tabIndex={-1} className={styles.section}><h2>技カード</h2>
      <p>フレーム・ダメージは公式資料の値です。対応バージョンは確認中です。</p>
      <details className={styles.legendDetails}><summary>表の見かた</summary><p>「—」は公式資料のN/A、「公式資料に記載なし」は未記載、「確認中」は未確認項目です。「全体」は技全体のフレーム数です。「ダウン」はヒット時に相手がダウンする意味です。ClassicとModernは別の入力として表示します。</p></details>
      {showLocalTxtCandidateValues ? <p className={styles.localCandidateNotice}>ローカル確認表示：10/23公式TXTを優先した候補値です。公開承認・Patch照合済みを意味しません。</p> : null}
      {officialTxtPreviewValues && !showLocalTxtCandidateValues ? <p className={styles.localCandidateNotice}>Preview確認表示：2026-10-23取得の公式TXTの記載値です。対応Patch・公開承認は未確認です。</p> : null}
      {groups.length ? <CharacterMoveExplorer className={styles.explorer} groupClassName={styles.moveGroup} listClassName={styles.moveGrid}
        categories={officialCategories}
        groups={groups.map(([kind, items]) => ({ type: kind, label: labels[kind] ?? "分類確認中", items: items.map(entry => ({
          id: entry.move.id, name: entry.move.name, strength: moveStrength(entry.move.name), anchorId: moveCardAnchorId(entry.move.slug) ?? undefined,
          aliasAnchorIds: entry.variants.slice(1).map(move => moveCardAnchorId(move.slug)).filter((id): id is string => Boolean(id)),
          schemes: [...new Set(entry.variants.flatMap(unifiedMoveFilterSchemes))],
          commands: entry.variants.flatMap(move => (move.commands ?? []).filter(row => row.moveId === move.id)
            .flatMap(row => [...moveCommandSearchTerms(unifiedCommandText(row)), ...sf6CommandSearchTerms(unifiedCommandText(row))])),
          content: <UnifiedMoveCard move={entry.move} variants={entry.variants} evidence={moveEvidence[entry.move.id]} kind={kind} />,
        })) }))} /> : <p className={styles.empty}>技データは確認中です。確認できた技から掲載します。</p>}
    </section>
    {character.slug === "luke" && ["development", "preview"].includes(process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "") ? localMoveReferences : null}
    </> : null}
    {/* 使用プレイヤー and 関連動画 are separate full-width sections. */}
    {show("players") ? <section id="character-players" tabIndex={-1} className={`${styles.section} ${styles.relatedPanel}`}><h2>使用プレイヤー</h2>
      {connectedPlayers.length ? <div className={styles.playerGrid}>{connectedPlayers.map(player =>
        <CharacterPlayerCard player={player} characterSlug={character.slug} key={player.id} />)}</div>
        : <p>使用プレイヤーの情報を確認中です。</p>}
      <Link className={styles.relatedLink} href={playerDirectoryUrl}>プレイヤー図鑑を見る →</Link>
    </section> : null}
    {show("videos") ? <section id="character-videos" tabIndex={-1} className={`${styles.section} ${styles.relatedPanel}`}><h2>関連動画</h2>
      {connectedVideos.length ? <CharacterVideoRail groups={[{ key: "listed", label: "掲載動画", videos: connectedVideos }]} searchLabel="掲載動画を検索" /> : null}
      {/* 「準備中」 only when neither listed nor registered videos exist for this character. */}
      {!connectedVideos.length && !registeredVideoCount ? <p>関連動画は準備中です。</p> : null}
      {automaticVideos}
      <Link className={styles.relatedLink} href={videoDirectoryUrl}>動画一覧を見る →</Link>
    </section> : null}
    {show("combos") ? <CharacterStrategySlot moveLinks={strategyMoveLinks} reviewDescriptions={strategyReviewDescriptions} reviewedCards={reviewedStrategyCards} kind="combo" characterSlug={character.slug} previewContent={character.slug === "luke" ? localReferences : null} /> : null}
    {show("combos") ? <AnalysisToolLink tab="combos" slug={character.slug} /> : null}
    {show("setplay") ? <AnalysisToolLink tab="setplay" slug={character.slug} /> : null}
    {show("setplay") ? <CharacterStrategySlot moveLinks={strategyMoveLinks} reviewDescriptions={strategyReviewDescriptions} reviewedCards={reviewedStrategyCards} kind="setplay" characterSlug={character.slug} /> : null}
    {show("sequences") ? <AnalysisToolLink tab="sequences" slug={character.slug} /> : null}
    {show("sequences") ? <CharacterStrategySlot moveLinks={strategyMoveLinks} reviewDescriptions={strategyReviewDescriptions} reviewedCards={reviewedStrategyCards} kind="sequence" characterSlug={character.slug} /> : null}
    {show("counters") ? <CharacterStrategySlot moveLinks={strategyMoveLinks} reviewDescriptions={strategyReviewDescriptions} reviewedCards={reviewedStrategyCards} kind="counter" characterSlug={character.slug} /> : null}
    {show("counters") ? <AnalysisToolLink tab="counters" slug={character.slug} /> : null}
    <AdZone page="character" slot="character-lower" />
    {show("overview") ? <section id="sources" tabIndex={-1} className={styles.section}><h2>情報源</h2><SourceLinks sources={character.sources} /></section> : null}
    {/* Strategy reference media is retained in source, hidden for Ver.1.0. */}
  </div>;
}

/** Preview-only link to the matching analysis tool (hidden in Production). */
function AnalysisToolLink({ tab, slug }: { tab: CharacterDetailTab; slug: string }) {
  const link = characterAnalysisLink(tab, slug, isAnalysisPreviewAllowed());
  if (!link) return null;
  return <p><Link className={styles.relatedLink} href={link.href}>{link.label} →</Link><br /><small>{link.note}</small></p>;
}
