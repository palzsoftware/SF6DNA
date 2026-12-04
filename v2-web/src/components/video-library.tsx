"use client";

import { useId, useMemo, useState } from "react";
import { VideoCard } from "@/components/video-card";
import { formatVideoPublishedDate, type VideoSummary } from "@/lib/event-media";
import {
  filterVideos,
  videoContentCategories,
  videoEntityOptions,
  videoInitialPlayerIds,
  sortVideos,
  VIDEO_CATEGORY_LABELS,
  VIDEO_CONTROL_LABELS,
  VIDEO_LANGUAGE_LABELS,
  VIDEO_LEVEL_LABELS,
  type VideoFilters,
  type VideoSort,
} from "@/lib/video-library";
import { applyReviewedVideoMetadata, videoLearningMetadata, VIDEO_LEARNING_TOPIC_LABELS, VIDEO_TARGET_RANK_LABELS } from "@/lib/video-learning";
import { PUBLISHED_VIDEO_LEARNING, type VideoLearningAnnotation } from "@/lib/video-learning-registry";
import { useOwnedVideoPreferences } from "@/lib/use-owned-video-preferences";
import styles from "./video-library.module.css";

const VIDEO_MODE_LABELS: Record<string, string> = { guide: "解説・講座", match: "対戦・大会" };
const VIDEO_PREFERENCE_LABELS: Record<string, string> = { favorite: "お気に入り", watched: "視聴済み", unwatched: "未視聴" };

const EMPTY_FILTERS: VideoFilters = {
  query: "",
  learningTopics: new Set(),
  targetRanks: new Set(),
  events: new Set(),
  players: new Set(),
  characters: new Set(),
  controls: new Set(),
  categories: new Set(),
  levels: new Set(),
  languages: new Set(),
  modes: new Set(),
  preference: new Set(),
};

const yearOf = (video: VideoSummary) => /^\d{4}/.exec(video.publishedAt ?? "")?.[0] ?? null;

function unique(values: string[]) { return [...new Set(values)].sort((a, b) => a.localeCompare(b, "ja")); }

/** Long lists (players, characters, events) get a name search; selected items stay listed first. Several items can be checked. */
function FilterGroup({ title, values, selected, labels, unavailable: _unavailable, disabled = false, onToggle, searchPlaceholder, searchFirst = false }: {
  title: string;
  values: string[];
  selected: Set<string>;
  labels?: Record<string, string>;
  unavailable?: string;
  disabled?: boolean;
  onToggle: (value: string) => void;
  searchPlaceholder?: string;
  /** 長い一覧は、名前を入力するまで候補を出さない（選択済みだけを表示する）。 */
  searchFirst?: boolean;
}) {
  const [find, setFind] = useState("");
  const label = (value: string) => labels?.[value] ?? value;
  const term = find.trim().toLowerCase();
  const collapsed = searchFirst && !term && values.length > 12;
  const shown = (term ? values.filter(value => selected.has(value) || label(value).toLowerCase().includes(term)) : collapsed ? values.filter(value => selected.has(value)) : values)
    .slice().sort((a, b) => Number(selected.has(b)) - Number(selected.has(a)));
  // 選べる項目がない絞り込みは、画面を占有しないよう表示しない。
  if (!values.length) return null;
  return (
    <fieldset className={styles.filter}>
      <legend>{title}{selected.size ? `（${selected.size}件選択）` : ""}</legend>
      {searchPlaceholder && values.length > 8 ? <input className={styles.optionSearch} type="search" value={find} onChange={event => setFind(event.target.value)}
        aria-label={`${title}を名前で探す`} placeholder={searchPlaceholder} /> : null}
      {collapsed && !shown.length ? <p className={styles.unavailable}>名前を入力すると候補が表示されます。</p> : null}
      {values.length ? (
        <div className={`${styles.options} ${values.length > 12 ? styles.optionsLong : ""}`}>
          {shown.map((value) => (
            <label className={styles.option} key={value}>
              <input type="checkbox" disabled={disabled} checked={selected.has(value)} onChange={() => onToggle(value)} />
              {label(value)}
            </label>
          ))}
          {term && !shown.length ? <p className={styles.unavailable}>「{find.trim()}」に一致する項目はありません。</p> : null}
        </div>
      ) : null}
    </fieldset>
  );
}

type LibraryView = "latest" | "match" | "guide" | "library" | "all";
const VIEW_LABEL: Record<LibraryView, string> = { latest: "新着", match: "対戦動画", guide: "攻略・解説", library: "マイライブラリ", all: "すべて" };
const dateJa = (iso: string) => new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric" }).format(new Date(iso));

export function VideoLibrary({ videos: suppliedVideos, lockedCharacter, initialPlayer, learningRecords = PUBLISHED_VIDEO_LEARNING, defaultView, autoFetch }: { videos: VideoSummary[]; lockedCharacter?: string; initialPlayer?: string | null; learningRecords?: readonly VideoLearningAnnotation[]; defaultView?: "latest"; autoFetch?: "enabled" | "disabled" }) {
  const videos = useMemo(() => suppliedVideos.map(video => applyReviewedVideoMetadata(video, learningRecords)), [suppliedVideos, learningRecords]);
  const panelId = useId();
  const scopeId = useId();
  const [filters, setFilters] = useState<VideoFilters>(() => ({
    ...EMPTY_FILTERS,
    players: initialPlayer ? new Set(videoInitialPlayerIds(videos, initialPlayer)) : new Set(),
  }));
  // 新着ビューは公開日の新しい順（おすすめ順では新しい動画が埋もれるため）。ほかの画面の既定は従来どおりおすすめ順。
  const [view, setView] = useState<LibraryView>(defaultView === "latest" ? "latest" : "all");
  const [sort, setSort] = useState<VideoSort>(defaultView === "latest" ? "newest" : "recommended");
  const [visible, setVisible] = useState(12);
  const preferences = useOwnedVideoPreferences();
  const preferenceReady = preferences.status === "ready";
  const favorites = useMemo(() => new Set(preferences.favorites), [preferences.favorites]);
  const watched = useMemo(() => new Set(preferences.watched), [preferences.watched]);
  const preferenceWaiting = !preferenceReady && (filters.preference.size > 0 || ["favorite", "unwatched", "watched"].includes(sort));
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Publication year (from publishedAt). Kept beside VideoFilters so the shared filter contract stays unchanged.
  const [years, setYears] = useState<Set<string>>(() => new Set());

  const refreshPreferences = preferences.refresh;

  const options = useMemo(() => ({
    learningTopics: unique(videos.flatMap(video => videoLearningMetadata(video, learningRecords).topics)),
    targetRanks: unique(videos.flatMap(video => videoLearningMetadata(video, learningRecords).targetRanks)),
    events: videoEntityOptions(videos, "tournaments"),
    players: videoEntityOptions(videos, "players"),
    characters: videoEntityOptions(videos, "characters"),
    controls: unique(videos.flatMap((video) => video.controlTypes)),
    categories: unique(videos.flatMap(videoContentCategories)),
    levels: unique(videos.flatMap((video) => video.level === "unknown" ? [] : [video.level])),
    languages: unique(videos.flatMap((video) => video.language ? [video.language] : [])),
    modes: unique(videos.flatMap((video) => {
      const type = video.videoType?.toLowerCase();
      return ["guide", "official_guide", "theory", "explainer"].includes(type ?? "") ? ["guide"] : ["match", "tournament"].includes(type ?? "") ? ["match"] : [];
    })),
  }), [videos, learningRecords]);

  const effectiveFilters = useMemo(() => lockedCharacter
    ? { ...filters, characters: new Set(options.characters.some(ref => ref.label === lockedCharacter) ? options.characters.filter(ref => ref.label === lockedCharacter).map(ref => ref.id) : [lockedCharacter]) }
    : filters, [filters, lockedCharacter, options.characters]);
  const results = useMemo(
    () => preferenceWaiting ? [] : sortVideos(filterVideos(videos, effectiveFilters, favorites, watched, learningRecords)
      .filter(video => !years.size || years.has(yearOf(video) ?? "")), sort, favorites, watched),
    [videos, effectiveFilters, favorites, watched, sort, preferenceWaiting, learningRecords, years],
  );
  const yearOptions = useMemo(() => [...new Set(videos.flatMap(video => yearOf(video) ?? []))].sort().reverse(), [videos]);
  const activeFilterCount = useMemo(() => (
    years.size + Number(Boolean(filters.query.trim())) + filters.events.size + filters.players.size + (lockedCharacter ? 0 : filters.characters.size) +
    filters.controls.size + filters.categories.size + filters.levels.size +
    filters.languages.size + filters.modes.size + filters.preference.size + (filters.learningTopics?.size ?? 0) + (filters.targetRanks?.size ?? 0)
  ), [filters, lockedCharacter, years]);

  const activeSelections = [
    ...[...(filters.learningTopics ?? [])].map(value => ({ group: "learningTopics" as const, value, label: `座学：${VIDEO_LEARNING_TOPIC_LABELS[value] ?? value}` })),
    ...[...(filters.targetRanks ?? [])].map(value => ({ group: "targetRanks" as const, value, label: `対象ランク・MR：${VIDEO_TARGET_RANK_LABELS[value] ?? value}` })),
    ...([...filters.events].map(value => ({ group: "events" as const, value, label: `大会：${options.events.find(ref => ref.id === value)?.label ?? "確認中"}` }))),
    ...([...filters.players].map(value => ({ group: "players" as const, value, label: `プレイヤー：${options.players.find(ref => ref.id === value)?.label ?? initialPlayer ?? "確認中"}` }))),
    ...(!lockedCharacter ? [...filters.characters].map(value => ({ group: "characters" as const, value, label: `キャラ：${options.characters.find(ref => ref.id === value)?.label ?? value}` })) : []),
    ...([...filters.controls].map(value => ({ group: "controls" as const, value, label: `操作タイプ：${VIDEO_CONTROL_LABELS[value] ?? value}` }))),
    ...([...filters.categories].map(value => ({ group: "categories" as const, value, label: `内容・技術：${VIDEO_CATEGORY_LABELS[value] ?? value}` }))),
    ...([...filters.levels].map(value => ({ group: "levels" as const, value, label: `習熟度：${VIDEO_LEVEL_LABELS[value] ?? value}` }))),
    ...([...filters.languages].map(value => ({ group: "languages" as const, value, label: `言語：${VIDEO_LANGUAGE_LABELS[value] ?? value}` }))),
    ...([...filters.modes].map(value => ({ group: "modes" as const, value, label: `動画の種類：${VIDEO_MODE_LABELS[value] ?? value}` }))),
    ...([...filters.preference].map(value => ({ group: "preference" as const, value, label: `ライブラリ：${VIDEO_PREFERENCE_LABELS[value] ?? value}` }))),
  ];

  function toggleYear(value: string) {
    setYears(current => { const next = new Set(current); if (next.has(value)) next.delete(value); else next.add(value); return next; });
    setVisible(12);
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setYears(new Set());
    setSort(defaultView === "latest" ? "newest" : "recommended");
    setView(defaultView === "latest" ? "latest" : "all");
    setVisible(12);
  }

  /** Quick views only preset existing filters/sort; every detailed condition stays available below. */
  function chooseView(next: LibraryView) {
    setView(next);
    setVisible(12);
    setFilters(current => ({ ...current, modes: new Set(next === "match" ? ["match"] : next === "guide" ? ["guide"] : []), preference: new Set(next === "library" ? ["favorite"] : []) }));
    setSort(next === "latest" || next === "match" || next === "guide" ? "newest" : next === "library" ? "favorite" : "recommended");
  }
  const newestPublished = useMemo(() => videos.reduce<string | null>((max, video) => video.publishedAt && (!max || video.publishedAt > max) ? video.publishedAt : max, null), [videos]);

  function toggle(group: keyof Pick<VideoFilters, "events" | "players" | "characters" | "controls" | "categories" | "levels" | "languages" | "modes" | "preference" | "learningTopics" | "targetRanks">, value: string) {
    setFilters((current) => {
      const next = new Set(current[group] as Set<string>);
      if (next.has(value)) next.delete(value); else next.add(value);
      return { ...current, [group]: next } as VideoFilters;
    });
    setVisible(12);
  }

  return (
    <div className={`${styles.library} experience-video-library`}>
      <div className={styles.toolbar}>
        <div className={styles.viewTabs} role="group" aria-label="動画の見かた">
          {(Object.keys(VIEW_LABEL) as LibraryView[]).filter(key => key !== "library" || preferenceReady).map(key => <button type="button" key={key} aria-pressed={view === key} onClick={() => chooseView(key)}>{VIEW_LABEL[key]}</button>)}
        </div>
        <p className={styles.freshness} data-video-freshness={autoFetch ?? "n/a"}>
          掲載動画の最新公開日：<strong>{newestPublished ? dateJa(newestPublished) : "未確認"}</strong>
          {autoFetch === "disabled" ? "　／　YouTubeからの新着の自動取得：オフ（設定されていません）。ここに出る動画は、確認して掲載したものだけです。" : null}
        </p>
        {/* The page's one main search box. Filters (collapsed) and sort are separate controls below it. */}
        <label className={styles.mainSearch}>動画を検索<input type="search" aria-describedby={scopeId} value={filters.query} onChange={(event) => { setFilters((current) => ({ ...current, query: event.target.value })); setVisible(12); }} placeholder="例：エレナ コンボ、ときど、初心者 モダン" /></label>
        <p id={scopeId} className={styles.searchScope}>タイトル・キャラ・選手・大会・内容で検索できます。</p>
        <div className={styles.controlRow}>
          <button
            className={styles.filterToggle}
            type="button"
            aria-expanded={filtersOpen}
            aria-controls={panelId}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            絞り込み{activeFilterCount ? `（${activeFilterCount}）` : ""}
            <span aria-hidden="true">{filtersOpen ? "閉じる −" : "開く ＋"}</span>
          </button>
          <label className={styles.sort}>並び順<select value={sort} onChange={(event) => setSort(event.target.value as VideoSort)}>
            <option value="recommended">おすすめ順（公開日順ではありません）</option><option value="newest">新しい順（公開日）</option><option value="oldest">古い順</option>
            <option value="view_count" disabled={!videos.some((video) => video.viewCount !== null)}>再生回数順</option>
            <option value="favorite" disabled={!preferenceReady}>お気に入り優先</option><option value="unwatched" disabled={!preferenceReady}>未視聴優先</option><option value="watched" disabled={!preferenceReady}>視聴済み優先</option>
            <option value="shortest" disabled={!videos.some((video) => video.durationSeconds !== null)}>短い順</option>
            <option value="longest" disabled={!videos.some((video) => video.durationSeconds !== null)}>長い順</option>
          </select></label>
        </div>
        {activeFilterCount ? <div className={styles.activeSummary} aria-live="polite">
          <span>{activeFilterCount}件の条件を選択中</span>
          <button type="button" onClick={clearFilters}>すべて解除</button>
        </div> : null}
        {activeSelections.length || filters.query || years.size ? <div className={styles.selectedConditions} aria-label="選択中の検索条件">
          {filters.query ? <button type="button" onClick={() => { setFilters(current => ({ ...current, query: "" })); setVisible(12); }} aria-label="キーワードを解除">キーワード：{filters.query} ×</button> : null}
          {activeSelections.map(item => <button type="button" key={`${item.group}:${item.value}`} onClick={() => toggle(item.group, item.value)} aria-label={`${item.label}を解除`}>{item.label} ×</button>)}
          {[...years].map(year => <button type="button" key={`year:${year}`} onClick={() => toggleYear(year)} aria-label={`公開年：${year}年を解除`}>公開年：{year}年 ×</button>)}
        </div> : null}
        <div className={`${styles.filters} ${filtersOpen ? styles.filtersOpen : ""}`} id={panelId}>
          <p className={styles.unavailable}>分類を確認できていない動画は、その条件の絞り込みには含まれません。</p>
          <FilterGroup title="プレイヤー（1P / 2P）" values={options.players.map(ref => ref.id)} labels={Object.fromEntries(options.players.map(ref => [ref.id, ref.label]))} selected={filters.players} onToggle={(value) => toggle("players", value)} unavailable="出演を確認できた動画はまだありません。" searchPlaceholder="選手名で探す（例：ときど）" searchFirst />
          {lockedCharacter ? (
            <fieldset className={styles.filter}><legend>キャラクター</legend><p className={styles.unavailable}>{lockedCharacter}で自動絞り込み中</p></fieldset>
          ) : <FilterGroup title="キャラクター（1P / 2P）" values={options.characters.map(ref => ref.id)} labels={Object.fromEntries(options.characters.map(ref => [ref.id, ref.label]))} selected={filters.characters} onToggle={(value) => toggle("characters", value)} searchPlaceholder="キャラ名で探す" searchFirst />}
          <FilterGroup title="大会・イベント" values={options.events.map(ref => ref.id)} labels={Object.fromEntries(options.events.map(ref => [ref.id, ref.label]))} selected={filters.events} onToggle={(value) => toggle("events", value)} unavailable="大会との関連を確認できた動画はまだありません。" searchPlaceholder="大会名で探す" searchFirst />
          <FilterGroup title="公開年" values={yearOptions} labels={Object.fromEntries(yearOptions.map(year => [year, `${year}年`]))} selected={years} onToggle={toggleYear} unavailable="公開日を確認できた動画はまだありません。" />
          <FilterGroup title="操作タイプ" values={options.controls} selected={filters.controls} labels={VIDEO_CONTROL_LABELS} onToggle={(value) => toggle("controls", value)} unavailable="クラシック・モダンの情報は順次追加予定です。" />
          <FilterGroup title="学びたいテーマ（座学）" values={options.learningTopics} selected={filters.learningTopics ?? new Set()} labels={VIDEO_LEARNING_TOPIC_LABELS} onToggle={(value) => toggle("learningTopics", value)} unavailable="テーマを確認できた座学動画はまだありません。" />
          <FilterGroup title="対象ランク・MR" values={options.targetRanks} selected={filters.targetRanks ?? new Set()} labels={VIDEO_TARGET_RANK_LABELS} onToggle={(value) => toggle("targetRanks", value)} unavailable="講座の対象ランク・MRを確認できた動画はまだありません。配信者のMRからは分類しません。" />
          <FilterGroup title="内容・技術" values={options.categories} selected={filters.categories} labels={VIDEO_CATEGORY_LABELS} onToggle={(value) => toggle("categories", value)} />
          <FilterGroup title="習熟度" values={options.levels} selected={filters.levels} labels={VIDEO_LEVEL_LABELS} onToggle={(value) => toggle("levels", value)} unavailable="難易度別の絞り込みは順次追加予定です。" />
          <FilterGroup title="動画の種類" values={options.modes} selected={filters.modes} labels={VIDEO_MODE_LABELS} onToggle={(value) => toggle("modes", value)} />
          <FilterGroup title="言語" values={options.languages} selected={filters.languages} labels={VIDEO_LANGUAGE_LABELS} onToggle={(value) => toggle("languages", value)} unavailable="言語別の絞り込みは順次追加予定です。" />
          <FilterGroup title="ライブラリ" values={["favorite", "watched", "unwatched"]} selected={filters.preference} disabled={!preferenceReady} labels={VIDEO_PREFERENCE_LABELS} onToggle={(value) => toggle("preference", value)} />
        </div>
        <div className={styles.summary}>
          <span role="status" aria-live="polite">{preferenceWaiting ? preferences.message : `${results.length}件中 ${Math.min(visible, results.length)}件を表示`}</span>
          {/* Clearing lives in the selected-conditions bar above (「すべて解除」); no second clear button here. */}
        </div>
      </div>

      {preferences.message && !preferenceWaiting ? <p role="status">{preferences.message}</p> : null}
      {preferenceWaiting ? <section className="empty-state" role="status"><p>{preferences.message}</p></section> : results.length ? (
        <>
          <div className="video-card-grid">
            {results.slice(0, visible).map((video) => <VideoCard video={video} publishedDate={formatVideoPublishedDate(video.publishedAt)} onPreferenceChange={refreshPreferences} key={video.id} />)}
          </div>
          {visible < results.length ? <button className={`button-secondary ${styles.more}`} type="button" onClick={() => setVisible((count) => count + 12)}>さらに12件表示</button> : null}
        </>
      ) : <section className="empty-state"><h2>条件に合う動画が見つかりませんでした</h2><p>条件を減らすか、別の言葉で検索してください。選手・大会・対象MRなどの条件では、その情報を確認できた動画だけが表示されます。</p></section>}
    </div>
  );
}
