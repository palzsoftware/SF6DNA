import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const src = readFileSync(new URL("../src/lib/analysis/data-status.ts", import.meta.url), "utf8");
const m = { exports: {} };
new Function("module", "exports", ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports);
const { FRAME_TABLE, TOOL_CLASS } = m.exports;

test("frame table patch stays UNCONFIRMED until compared with official notes", () => {
  assert.equal(FRAME_TABLE.patch, "UNCONFIRMED");
  assert.equal(FRAME_TABLE.captureDate, "2026-10-23");
});

test("every tool page has a classification; derived tools never claim certainty", () => {
  const dirs = readdirSync(new URL("../src/app/tools/", import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("_") && !["analysis", "gif-candidates", "player-candidates", "players-preview"].includes(d.name)).map((d) => d.name);
  for (const d of dirs) assert.ok(TOOL_CLASS[d], `classification for ${d}`);
  for (const [k, v] of Object.entries(TOOL_CLASS)) {
    if (v.cls === "derived_reference") assert.match(v.claim, /断定しない|未検証/, k);
  }
  assert.equal(TOOL_CLASS["combo-calc"].cls, "hold");
});

test("tool pages never state a guaranteed punish or damage as fact", () => {
  for (const d of ["punish", "matchup", "pressure"]) {
    const s = readFileSync(new URL(`../src/app/tools/${d}/page.tsx`, import.meta.url), "utf8");
    assert.doesNotMatch(s, /確定します|必ず確定|確定反撃が入ります/, d);
  }
});

test("analysis libraries never assert guaranteed success", () => {
  for (const f of ["punish-finder.mjs", "pressure-checker.mjs", "combo-finder.mjs", "oki-finder.mjs", "combo-calc.mjs"]) {
    const s = readFileSync(new URL(`../src/lib/analysis/${f}`, import.meta.url), "utf8");
    assert.doesNotMatch(s, /必ず(成立|確定|入る|勝て)|絶対に|保証します|100%(成立|確定)/, f);
  }
});

test("advanced search labels the move section as official table with unconfirmed patch", () => {
  const s = readFileSync(new URL("../src/app/tools/search/page.tsx", import.meta.url), "utf8");
  assert.match(s, /2026-10-23取得/);
  assert.match(s, /対応Patchは未確認/);
});

test("HOME introduces analysis tools only behind the Preview guard; brand layer respects reduced motion", () => {
  const home = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
  assert.match(home, /isAnalysisPreviewAllowed\(\) \? \(/);
  assert.ok(home.indexOf("isAnalysisPreviewAllowed()") < home.indexOf('className="home-tools"'));
  const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  assert.ok(layout.lastIndexOf('import "./brand-system.css"') > layout.indexOf('import "./unified-design.css"'));
  const css = readFileSync(new URL("../src/app/brand-system.css", import.meta.url), "utf8");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(css, /url\(\s*['"]?https?:/);
});

test("per-character accent CSS matches the TS map and covers all 32 characters; graphics are inline and decorative", () => {
  const ts = readFileSync(new URL("../src/lib/character-accent.ts", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/app/brand-system.css", import.meta.url), "utf8");
  const pairs = [...ts.matchAll(/"([a-z0-9-]+)": "(#[0-9a-f]{6})"/g)];
  assert.equal(pairs.length, 32);
  for (const [, slug, hex] of pairs) assert.ok(css.includes(`[data-character-slug="${slug}"] { --char-accent: ${hex}; }`), slug);
  const g = readFileSync(new URL("../src/components/brand-graphics.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(g, /<image|href=|src=/);
  assert.equal((g.match(/aria-hidden="true"/g) ?? []).length >= 3, true);
});

test("desktop nav marks the current section (aria-current) and keeps one primary action", () => {
  const nav = readFileSync(new URL("../src/components/site-nav.tsx", import.meta.url), "utf8");
  assert.match(nav, /aria-current=/);
  assert.equal((nav.match(/cta: true/g) ?? []).length, 1);
  for (const href of ["/characters", "/diagnosis", "/me/training", "/search", "/players", "/videos", "/auth"]) assert.ok(nav.includes(href), href);
});
