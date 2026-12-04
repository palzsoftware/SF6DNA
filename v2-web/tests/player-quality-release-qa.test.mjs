import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("player list exposes team, main character, region, and detail route", () => {
  const page = read("src/app/players/page.tsx");
  const directory = read("src/components/player-directory.tsx");
  assert.match(page, /<PlayerDirectory players=\{players\}/);
  for (const marker of ["チーム", "使用キャラクター", "地域", "playerDetailHref(player.slug, state)"]) assert.match(directory, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("player detail covers release QA sections and natural empty states", () => {
  const page = read("src/app/players/[slug]/page.tsx") + read("src/components/player-profile.tsx");
  // V71：未登録の見出しは出さない。大会実績・おすすめ動画は、情報があるときだけ表示する。
  for (const marker of ["使用キャラクター", "SNS・外部リンク", "大会実績", "関連動画", "情報源", "まだありません"]) assert.match(page, new RegExp(marker));
  assert.ok(page.includes("player.tournamentResults.length ? <section"));
  assert.doesNotMatch(page, /大会順位の掲載情報は確認できていません|おすすめ動画は確認できていません|30秒でわかる|使用関係（区分未確認）|掲載データの区分/);
  assert.doesNotMatch(page, /NO SIGNAL|nullを表示|>準備中</);
  assert.match(page, /公開済みの関連動画を掲載しています。/);
});

test("player image policy only permits allowlisted images and renders approved fallback copy", () => {
  const images = read("src/lib/approved-player-images.ts");
  const identity = read("src/components/player-identity.tsx");
  assert.match(images, /approvedPlayerImages/);
  assert.match(images, /Object\.hasOwn/);
  assert.match(identity, /選手ビジュアルは今後のアップデートで追加予定です/);
  assert.doesNotMatch(identity, /legacyPlayerImageUrl|raw\.githubusercontent/);
});

test("source CTA is specific when its source type is known", () => {
  const presentation = read("src/lib/player-presentation.ts");
  for (const marker of ["本人のXを見る", "YouTubeチャンネルを見る", "Twitchを見る", "大会実績を確認する", "チームの公式プロフィールを見る"]) assert.match(presentation, new RegExp(marker));
});

test("player relations exclude unpublished characters and support tournament results", () => {
  const players = read("src/lib/players.ts");
  assert.match(players, /character\.status !== "published"/);
  assert.match(players, /tournament_results/);
  assert.match(players, /tournament\.status !== "published"/);
});

test("related video cards reuse favorite, watched, and share controls", () => {
  // V125: the related-video list is the shared explorer, which renders the same VideoCard.
  const page = read("src/app/players/[slug]/page.tsx") + read("src/components/player-profile.tsx") + read("src/components/player-video-explorer.tsx");
  const card = read("src/components/video-card.tsx");
  assert.match(page, /<VideoCard/);
  for (const marker of ["お気に入り", "視聴済み", "共有"]) assert.match(card, new RegExp(marker));
});

test("player search suggestions include aliases, team, and character", () => {
  const search = read("src/lib/search.ts");
  assert.match(search, /player_aliases/);
  assert.match(search, /row\.team_name/);
  assert.match(search, /playerCharacters\.get/);
});

test("player layouts retain shrinkable columns and mobile breakpoints", () => {
  const css = read("src/app/players/players.module.css");
  assert.match(css, /minmax\(0, 1fr\)/);
  assert.match(css, /overflow-wrap: anywhere/);
  assert.match(css, /max-width: 720px/);
  assert.match(css, /max-width: 420px/);
  assert.doesNotMatch(css, /overflow-x:\s*hidden/);
});
