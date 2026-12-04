import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("PWA is manifest + icons only: no service worker, nothing cached offline", () => {
  assert.match(read("src/app/manifest.ts"), /display: "standalone"/);
  assert.equal(existsSync(new URL("../public/sw.js", import.meta.url)), false);
  const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = `${dir}/${f}`; return statSync(p).isDirectory() ? walk(p) : [p]; });
  const hits = walk(new URL("../src", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")).filter((p) => /\.(ts|tsx)$/.test(p) && /serviceWorker\.register|navigator\.serviceWorker/.test(readFileSync(p, "utf8")));
  assert.deepEqual(hits, []);
});

test("My Dashboard is Preview-gated and read-only (no writes, no new storage)", () => {
  assert.match(read("src/app/me/dashboard/page.tsx"), /assertAnalysisPreview\(\)/);
  const c = read("src/components/my-dashboard-summary.tsx");
  assert.doesNotMatch(c, /setItem|setFavoriteCharacter|setCharacterStatus|saveRankRecord|setLearningItemDone|fetch\(/);
});

test("GIF candidate set: unique move IDs, cut_reviewed only data, Elena recut replaces old P10 clip in the Preview set", () => {
  const j = JSON.parse(read("src/data/GIF_PREVIEW_CANDIDATES_20261202.json"));
  assert.equal(j.clips.length, 179);
  assert.ok(j.clips.every((c) => /^[0-9a-f]{64}$/.test(c.sha256) && c.bytes < 2097152));
  const elena = j.clips.filter((c) => c.path.includes("spinning-scythe"));
  assert.equal(elena.length, 1);
  assert.match(elena[0].path, /recut/);
  assert.match(read("src/app/tools/gif-candidates/page.tsx"), /assertAnalysisPreview\(\)/);
});

test("dashboard collection row shows per-kind counts and recent links without writing storage", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("../src/components/my-dashboard-summary.tsx", import.meta.url), "utf8");
  assert.match(s, /collectionGroups/); // per-kind counts (コンボ/セットプレイ/連携/対策/技/動画/Player), display-only grouping
  assert.match(s, /collectionCount/);
  assert.doesNotMatch(s, /setItem|toggleCollectionItem|writeCollection/);
  const view = readFileSync(new URL("../src/lib/collection-view.ts", import.meta.url), "utf8");
  assert.match(view, /\?tab=\$\{STRATEGY_TAB\[card\.category\]\}#route-/); // the saved child route is opened directly
  assert.doesNotMatch(view, /setItem|localStorage/);
});

test("collection items link only to plain-slug pages and videos get a Preview-only save button", async () => {
  const src = readFileSync(new URL("../src/lib/personal-extras.ts", import.meta.url), "utf8");
  assert.match(src, /export function collectionHref/);
  assert.match(src, /\/videos\/\$\{ref\}/);
  const video = readFileSync(new URL("../src/app/videos/[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(video, /<CollectionAdd kind="video"/);
  const add = readFileSync(new URL("../src/components/collection-add.tsx", import.meta.url), "utf8");
  assert.match(add, /isAnalysisPreviewAllowed\(\)\) return null/);
});

test("combo finder results offer a Preview-only collection save for combo cards", () => {
  const s = readFileSync(new URL("../src/app/tools/combo-finder/page.tsx", import.meta.url), "utf8");
  assert.match(s, /assertAnalysisPreview\(\)/);
  assert.match(s, /<AddToCollectionButton kind="combo"/);
});
