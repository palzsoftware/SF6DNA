import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { readyIds } from "./helpers/approved-videos-v47.mjs";

// V51: guide-mode fix for registered 解説 cards + V50 content tags. Registered character rows may carry reviewed contentCategories / durationSeconds.
// Existing rows (no new fields) must project exactly as before; new fields only add tags and a length.
const require = createRequire(import.meta.url);
function realModule(file) {
  const result = { exports: {} };
  const script = ts.transpileModule(readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, resolveJsonModule: true, esModuleInterop: true } }).outputText;
  const dir = file.slice(0, file.lastIndexOf("/") + 1);
  new Function("module", "exports", "require", script)(result, result.exports, name => {
    if (name.endsWith(".css")) return { default: {} };
    if (name.endsWith(".json")) {
      const path = name.startsWith("@/") ? `../src/${name.slice(2)}` : new URL(name, new URL(`../src/${dir}`, import.meta.url)).href;
      return { __esModule: true, default: JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) };
    }
    const local = name.startsWith("@/") ? name.slice(2) : name.startsWith(".") ? new URL(name, `file:///${dir}`).pathname.slice(1) : null;
    if (local) return realModule(local + (existsSync(new URL(`../src/${local}.tsx`, import.meta.url)) ? ".tsx" : ".ts"));
    return require(name);
  });
  return result.exports;
}
const reg = realModule("lib/registered-youtube-videos.ts");
const chars = realModule("components/character-registered-videos.tsx");
const PROD = "wnuxaxbrpudyypzdbdho";
const tr = (id, extra = {}) => ({ key: `tv-${id}`, youtubeId: id, title: `Evo 2024: Street Fighter 6 Top 6 ${id}`, channelName: "Evo Events", sourceDate: "2024-07-22", event: "EVO", eventYear: 2024, durationSeconds: 9000, publicationApproval: "APPROVED", ...extra });

test("V54: default projection = character/player cards + approved, non-duplicate tournament rows from the data file", () => {
  const rows = JSON.parse(readFileSync(new URL("../src/data/tournament-videos/registered.json", import.meta.url), "utf8"));
  const base = new Set(reg.registeredYouTubeVideos(PROD, false, { tournaments: [] }).map(c => c.id));
  const all = reg.registeredYouTubeVideos(PROD, false);
  const extra = all.filter(c => !base.has(c.id)).map(c => c.id).sort();
  const expected = [...new Set(rows.filter(r => r.publicationApproval === "APPROVED").map(r => `youtube:${r.youtubeId}`))].filter(id => !base.has(id)).sort();
  assert.deepEqual(extra, expected);
  for (const c of all.filter(c => !base.has(c.id))) { assert.deepEqual(c.characterSlugs, []); assert.deepEqual(c.playerSlugs, []); assert.ok(c.categories.includes("tournament")); }
  assert.equal(new Set(all.map(c => c.id)).size, all.length);
});
test("V54: approved official tournament video is a 大会 card without characters/players; PENDING is hidden", () => {
  const cards = reg.registeredYouTubeVideos(PROD, false, { players: [], bindings: [], characters: [], tournaments: [tr("aaaaaaaaaaa"), tr("bbbbbbbbbbb", { publicationApproval: "PENDING" })] });
  assert.equal(cards.length, 1);
  const [c] = cards;
  assert.deepEqual(c.categories, ["match", "tournament"]); assert.equal(c.videoType, "match");
  assert.deepEqual(c.characters, []); assert.deepEqual(c.players, []); assert.deepEqual(c.matchBindings, []);
  assert.ok(c.events.includes("EVO 2024")); assert.equal(c.durationSeconds, 9000);
});
test("V54: tournament cards never reach character pages or Player pages, and do not duplicate existing cards", () => {
  const source = { players: [], bindings: [], characters: [{ key: "k", characterSlug: "ryu", youtubeId: "ccccccccccc", title: "t", channelName: "c", sourceDate: "2026-01-01", category: "対戦", origin: "o", playerSlug: null, caution: null, publicationApproval: "APPROVED" }], tournaments: [tr("ccccccccccc"), tr("ddddddddddd")] };
  const cards = reg.registeredYouTubeVideos(PROD, false, source);
  assert.equal(cards.length, 2); assert.equal(cards.find(c => c.id === "youtube:ccccccccccc").characterSlugs.length, 1);
  const g = chars.characterRegisteredVideoGroups("ryu", PROD, false, [], cards);
  assert.deepEqual([...g.guide, ...g.match].map(c => c.id), ["youtube:ccccccccccc"]);
  assert.equal(reg.registeredYouTubeVideos(PROD, false, { ...source, onlyPlayerId: "x" }).length, 0);
});
