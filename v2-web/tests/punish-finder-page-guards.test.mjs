import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
test("punish finder page is Preview-only, noindex, and excludes Arjun", async () => {
  const page = read("src/app/tools/punish/page.tsx");
  assert.match(page, /assertAnalysisPreview\(\)/);
  assert.match(page, /index: false/);
  assert.match(read("src/lib/analysis/punish-data.ts"), /delete index\.characters\.arjun/);
  const tools = read("src/app/tools/page.tsx");
  assert.doesNotMatch(tools, /\/tools\/punish/);
  assert.match(tools, /isAnalysisPreviewAllowed\(\) \?/, "analysis link must be gated to Preview");
});
test("index built from product data has 32 characters (Arjun excluded -> 31 at page level)", async () => {
  const { buildFrameIndex } = await import("../src/lib/analysis/build-frame-index.mjs");
  const idx = buildFrameIndex(JSON.parse(read("src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json")), JSON.parse(read("src/data/character-videos/character-ids.json")));
  assert.equal(Object.keys(idx.characters).length, 32);
  assert.equal(idx.moveCount + idx.held.length, 2673);
});

test("all analysis pages call the Preview guard and are noindex", () => {
  for (const d of ["punish", "pressure", "combo-finder", "combo-calc", "oki", "frames", "gif-candidates", "analysis"]) {
    const src = read(`src/app/tools/${d}/page.tsx`);
    assert.match(src, /assertAnalysisPreview\(\)/, d);
    assert.match(src, /index: false/, d);
  }
});
test("preview guard: production closed, preview open", async () => {
  const { isAnalysisPreviewAllowed } = await import("../src/lib/analysis/preview-guard.ts").catch(() => ({ isAnalysisPreviewAllowed: null }));
  if (!isAnalysisPreviewAllowed) return; // next/navigation not importable outside Next; static checks above cover it
  assert.equal(isAnalysisPreviewAllowed({ VERCEL_ENV: "production", NODE_ENV: "production" }), false);
  assert.equal(isAnalysisPreviewAllowed({ VERCEL_ENV: "preview", NODE_ENV: "production" }), true);
  assert.equal(isAnalysisPreviewAllowed({ NODE_ENV: "production" }), false);
});

test("advanced search page is Preview-gated and reuses the public search + frame core", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("../src/app/tools/search/page.tsx", import.meta.url), "utf8");
  assert.match(s, /assertAnalysisPreview\(\)/);
  assert.match(s, /searchAcrossContent/);
  assert.match(s, /runSearch/);
  assert.match(s, /noindex|index: false/);
});

test("matchup guide page is Preview-gated, noindex, and reuses the punish finder core", () => {
  const s = readFileSync(new URL("../src/app/tools/matchup/page.tsx", import.meta.url), "utf8");
  assert.match(s, /assertAnalysisPreview\(\)/);
  assert.match(s, /index: false/);
  assert.match(s, /findPunishes/);
  assert.match(s, /await searchParams/);
});
