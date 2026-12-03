import { publicPageMetadata } from "@/lib/public-page-metadata";
import Link from "next/link";
import { DnaKeyVisual } from "@/components/brand-graphics";
import { CharacterCard } from "@/components/character-card";
import { characterDataSourceStatus, listCharacters } from "@/lib/characters";
import { getPreReleaseCharacter } from "@/lib/pre-release-character";
import type { CharacterSummary } from "@/types/character";

/** Access-protected Vercel Preview only: list the pre-release Arjun record when the DB has no published row.
 * Production keeps the DB publication boundary (published AND is_playable). */
function withPreviewPreRelease(characters: CharacterSummary[]): CharacterSummary[] {
  if (process.env.VERCEL !== "1" || process.env.VERCEL_ENV !== "preview") return characters;
  const arjun = getPreReleaseCharacter("arjun");
  if (!arjun || characters.some(character => character.slug === arjun.slug)) return characters;
  return [...characters, { id: "local-pre-release-arjun", slug: arjun.slug, name: arjun.name, nameEn: arjun.nameEn,
    shortDescription: arjun.summary, imageUrl: null, difficulty: null, rangeLabel: null, archetypeLabel: null,
    releaseDate: arjun.releaseDate, updatedAt: null }];
}

export const metadata = publicPageMetadata("/characters", {
  title: "キャラクター情報",
  description: "SF6のキャラクターの特徴と、関連プレイヤー・動画を紹介します。",
});

function normalizeQuery(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim().slice(0, 80) ?? "";
}

export default async function CharactersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const [characters, query] = await Promise.all([
    listCharacters().then(withPreviewPreRelease),
    searchParams.then((params) => normalizeQuery(params.q)),
  ]);
  const sourceStatus = characterDataSourceStatus();
  const normalized = query.toLocaleLowerCase("ja");
  const visibleCharacters = normalized
    ? characters.filter((character) =>
        [character.name, character.nameEn]
          .filter((value): value is string => Boolean(value))
          .some((value) => value.toLocaleLowerCase("ja").includes(normalized))
      )
    : characters;

  return (
    <div className="site-shell page-stack">
      <section className="hero compact-hero list-hero">
        <DnaKeyVisual />
        <p className="eyebrow">CHARACTERS</p>
        <h1>キャラクター辞典</h1>
        <p>
          キャラクターの特徴や、関連プレイヤー・動画を探せます。
        </p>
        <p className="list-hero__count" aria-live="polite"><b>{visibleCharacters.length}</b><span>/ {characters.length} キャラクター{query ? `（「${query}」で絞り込み中）` : ""}</span></p>
      </section>

      <section className="character-tools" aria-label="キャラクター検索と補助機能">
        <form className="character-filter" action="/characters">
          <input
            aria-label="キャラクター名で絞り込む"
            defaultValue={query}
            name="q"
            placeholder="キャラクター名で絞り込む"
          />
          <button type="submit">絞り込む</button>
        </form>
        <div className="character-tool-links">
          <Link className="character-tool-link" href="/favorites">お気に入り</Link>
          <Link className="character-tool-link" href="/compare">キャラ比較</Link>
        </div>
      </section>

      {sourceStatus === "unconfigured" ? (
        <section className="data-notice" aria-live="polite">
          <strong>キャラクターデータを取得できません</strong>
          <p>現在データを読み込めません。接続状態を確認して、時間をおいて再読み込みしてください。</p>
        </section>
      ) : null}

      {characters.length > 0 ? (
        <section>
          <div className="section-heading">
            <h2>{query ? `「${query}」の検索結果` : "キャラクター一覧"}</h2>
            <p>{visibleCharacters.length} / {characters.length}キャラクター</p>
          </div>
          {query ? (
            <p className="character-filter-summary">
              名前で絞り込んでいます。
              <Link href="/characters">絞り込みを解除</Link>
            </p>
          ) : null}
          {visibleCharacters.length ? (
            <div className="character-grid">
              {visibleCharacters.map((character) => (
                <CharacterCard key={character.id} character={character} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h2>該当するキャラクターが見つかりません</h2>
              <p>名前を短くして検索するか、一覧から探せます。</p>
              <Link className="inline-button button-secondary" href="/characters">一覧に戻る</Link>
            </div>
          )}
        </section>
      ) : (
        <section className="empty-state">
          <h2>キャラクター情報はまだ掲載していません</h2>
          <p>情報を確認できたキャラクターから順に掲載します。</p>
        </section>
      )}
    </div>
  );
}
