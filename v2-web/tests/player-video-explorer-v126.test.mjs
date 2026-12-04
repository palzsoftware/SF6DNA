import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = new URL("../", import.meta.url);
function load(file) {
  const out = { exports: {} };
  const js = ts.transpileModule(readFileSync(new URL(`src/${file}`, root), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  new Function("module", "exports", "require", js)(out, out.exports, name => {
    if (name.endsWith(".json")) return { __esModule: true, default: JSON.parse(readFileSync(new URL(`src/${name.replace(/^(\.\.\/|@\/)/, "")}`, root), "utf8")) };
    if (name.startsWith("@/") || name.startsWith("./")) { const f = name.replace(/^@\/|^\.\//, ""); return load(existsSync(new URL(`src/${f}.ts`, root)) ? `${f}.ts` : `${f}.tsx`); }
    return require(name);
  });
  return out.exports;
}
const facts = load("lib/player-video-match-facts.ts");
const ex = load("lib/player-video-explorer.ts");

const V = (id, title, type = "match") => ({ id: `youtube:${id}`, title, videoType: type, url: `https://www.youtube.com/watch?v=${id}`, channelName: "ch", publishedAt: "2026-11-01" });
const F = (o) => ({ youtubeId: "AAAAAAAAAAA", playerSlug: "tokido", playerCharacterSlug: "jp", opponentCharacterSlug: "elena", basis: "video_confirmed", confirmedOn: "2026-12-04", approval: "APPROVED", ...o });

test("only confirmed + approved match facts are accepted; title-only / pending / bad data are rejected", () => {
  assert.equal(facts.isAcceptedFact(F({})), true);
  assert.equal(facts.isAcceptedFact(F({ basis: "title_only" })), false);
  assert.equal(facts.isAcceptedFact(F({ approval: "PENDING" })), false);
  assert.equal(facts.isAcceptedFact(F({ opponentCharacterSlug: undefined })), false);
  assert.equal(facts.isAcceptedFact(F({ startSeconds: -1 })), false);
  assert.equal(facts.isAcceptedFact(F({ youtubeId: "short" })), false);
  assert.equal(facts.matchFactsForPlayer("tokido", [F({}), F({ playerSlug: "other" }), F({ approval: "PENDING", youtubeId: "BBBBBBBBBBB" })]).size, 1);
  // the shipped data file starts empty: nothing is searchable by opponent character until facts are confirmed
  assert.deepEqual(JSON.parse(readFileSync(new URL("src/data/player-research/video-match-facts.json", root), "utf8")), []);
});

test("own and opponent character are independent conditions on the SAME match fact", () => {
  const videos = [V("AAAAAAAAAAA", "match A"), V("BBBBBBBBBBB", "match B"), V("CCCCCCCCCCC", "no facts")];
  const byId = new Map([
    ["AAAAAAAAAAA", [F({ playerCharacterSlug: "jp", opponentCharacterSlug: "elena" })]],
    // two different matches inside one video: jp vs ryu and ken vs elena. jp+elena must NOT match this video.
    ["BBBBBBBBBBB", [F({ youtubeId: "BBBBBBBBBBB", playerCharacterSlug: "jp", opponentCharacterSlug: "ryu" }), F({ youtubeId: "BBBBBBBBBBB", playerCharacterSlug: "ken", opponentCharacterSlug: "elena" })]],
  ]);
  const rows = ex.toRows(videos, byId, ex.youtubeIdOf);
  const run = (c) => ex.filterRows(rows, { ...ex.EMPTY_CRITERIA, ...c }).map(r => r.video.title);
  assert.deepEqual(run({ ownCharacter: "jp", opponentCharacter: "elena" }), ["match A"]);
  assert.deepEqual(run({ opponentCharacter: "elena" }).sort(), ["match A", "match B"]);
  assert.deepEqual(run({ ownCharacter: "ken" }), ["match B"]);
  assert.deepEqual(run({ ownCharacter: "ken", opponentCharacter: "ryu" }), [], "characters from different matches are never combined");
  assert.ok(!run({ opponentCharacter: "elena" }).includes("no facts"), "a video without confirmed facts is never guessed into a character search");
  assert.equal(run({}).length, 3);
});

test("zero-result messages tell 'not registered' apart from 'conditions do not match' and 'unconfirmed'", () => {
  assert.equal(ex.explainEmpty([], ex.EMPTY_CRITERIA).kind, "none-registered");
  const noFacts = ex.toRows([V("CCCCCCCCCCC", "x")], new Map(), ex.youtubeIdOf);
  assert.equal(ex.explainEmpty(noFacts, { ...ex.EMPTY_CRITERIA, opponentCharacter: "elena" }).kind, "unconfirmed-excluded");
  const withFacts = ex.toRows([V("AAAAAAAAAAA", "x")], new Map([["AAAAAAAAAAA", [F({})]]]), ex.youtubeIdOf);
  assert.equal(ex.explainEmpty(withFacts, { ...ex.EMPTY_CRITERIA, opponentCharacter: "ryu" }).kind, "no-match");
  const o = ex.facetOptions(withFacts, { jp: "JP", elena: "エレナ" });
  assert.deepEqual(o.opponentCharacter.map(x => x.label), ["エレナ"]);
  assert.deepEqual(o.ownCharacter.map(x => x.label), ["JP"]);
});

test("categories: SFL / ranked / guide are labels of the video; keyword search covers title, opponent and tournament", () => {
  const sfl = V("AAAAAAAAAAA", "SFL JAPAN 2026 第1節"); const ranked = V("BBBBBBBBBBB", "ランクマ", "ranked_replay"); const guide = V("CCCCCCCCCCC", "解説", "explainer");
  assert.equal(ex.categoryOf(sfl, []), "sfl"); assert.equal(ex.categoryOf(ranked, []), "ranked_replay"); assert.equal(ex.categoryOf(guide, []), "guide");
  const rows = ex.toRows([sfl], new Map([["AAAAAAAAAAA", [F({ opponentName: "カワノ", tournament: "SFL JAPAN 2026" })]]]), ex.youtubeIdOf);
  assert.equal(ex.filterRows(rows, { ...ex.EMPTY_CRITERIA, q: "カワノ" }).length, 1);
  assert.equal(ex.filterRows(rows, { ...ex.EMPTY_CRITERIA, q: "存在しない" }).length, 0);
  assert.equal(ex.filterRows(rows, { ...ex.EMPTY_CRITERIA, category: "ranked_replay" }).length, 0);
});

test("video list: quick views, freshness line and filters are additive (no existing condition removed)", () => {
  const src = readFileSync(new URL("src/components/video-library.tsx", root), "utf8").replace(/\r\n/g, "\n");
  for (const label of ["新着", "対戦動画", "攻略・解説", "マイライブラリ"]) assert.ok(src.includes(`"${label}"`), label);
  assert.ok(src.includes("おすすめ順（公開日順ではありません）") && src.includes("新しい順（公開日）"));
  for (const title of ["プレイヤー（1P / 2P）", "キャラクター（1P / 2P）", "大会・イベント", "公開年", "操作タイプ", "学びたいテーマ（座学）", "対象ランク・MR", "内容・技術", "習熟度", "動画の種類", "言語", "ライブラリ"]) assert.ok(src.includes(title), `kept filter: ${title}`);
  assert.match(src, /defaultView === "latest" \? "newest" : "recommended"/);
  const page = readFileSync(new URL("src/app/videos/page.tsx", root), "utf8").replace(/\r\n/g, "\n");
  assert.ok(page.indexOf("<LatestYouTubeVideos />") < page.indexOf('id="listed-videos"') + 400 && page.indexOf("<LatestYouTubeVideos />") < page.indexOf("<VideoLibrary"), "the 新着 shelf is above the library");
});

test("official_metadata is its own tier: needs official channel + exact title + opponent name + single-match clip, and is never shown as video-confirmed", () => {
  const TITLE = "カワノ（ルーク/C/AWAY）vs ときど（JP/C/HOME）「Division F 第2節 Team Match 2 大将戦」【SFL JAPAN 2026】";
  const om = (o = {}) => F({ youtubeId: "AAAAAAAAAAA", basis: "official_metadata", titleEvidence: TITLE, opponentName: "カワノ", opponentCharacterSlug: "luke", ...o });
  assert.equal(facts.isAcceptedFact(om()), true);
  assert.equal(facts.isAcceptedFact(om({ titleEvidence: undefined })), false, "title evidence is mandatory");
  assert.equal(facts.isAcceptedFact(om({ opponentName: undefined })), false);
  assert.equal(facts.isAcceptedFact(om({ startSeconds: 120 })), false, "no timestamp is claimed from a title");
  assert.equal(facts.isAcceptedFact(om({ approval: "PENDING" })), false);
  assert.equal(facts.BASIS_LABEL.official_metadata.includes("映像は未確認"), true);
  assert.notEqual(facts.BASIS_LABEL.official_metadata, facts.BASIS_LABEL.video_confirmed);
  // a video with two facts cannot be explained by its title -> the title-based fact is dropped (long archive / multi-match)
  assert.equal(facts.matchFactsForPlayer("tokido", [om(), F({ basis: "video_confirmed", opponentCharacterSlug: "ryu" })]).size, 0);
  assert.equal(facts.matchFactsForPlayer("tokido", [om()]).size, 1);
  // runtime consistency: official channel + the very same title
  const official = { ...V("AAAAAAAAAAA", TITLE), channelName: "Capcom Fighters JP" };
  const third = { ...V("AAAAAAAAAAA", TITLE), channelName: "第三者チャンネル" };
  const renamed = { ...V("AAAAAAAAAAA", TITLE + "（編集版）"), channelName: "Capcom Fighters JP" };
  const map = new Map([["AAAAAAAAAAA", [om()]]]);
  assert.equal(ex.toRows([official], map, ex.youtubeIdOf)[0].facts.length, 1);
  assert.equal(ex.toRows([third], map, ex.youtubeIdOf)[0].facts.length, 0, "third-party video is never confirmed from its title");
  assert.equal(ex.toRows([renamed], map, ex.youtubeIdOf)[0].facts.length, 0);
  // separate filter by tier
  const rows = ex.toRows([official, V("BBBBBBBBBBB", "映像確認")], new Map([["AAAAAAAAAAA", [om()]], ["BBBBBBBBBBB", [F({ youtubeId: "BBBBBBBBBBB" })]]]), ex.youtubeIdOf);
  assert.equal(ex.filterRows(rows, { ...ex.EMPTY_CRITERIA, basis: "video_confirmed" }).length, 1);
  assert.equal(ex.filterRows(rows, { ...ex.EMPTY_CRITERIA, basis: "official_metadata" }).length, 1);
  assert.equal(ex.facetOptions(rows, {}).basis.length, 2);
});
