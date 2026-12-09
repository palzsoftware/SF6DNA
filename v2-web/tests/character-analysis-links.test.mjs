import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const js = ts.transpileModule(readFileSync(new URL("../src/lib/character-analysis-links.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);
const { characterAnalysisLink } = mod.exports;

test("never produces a link when the analysis preview is not allowed (Production)", () => {
  for (const tab of ["counters", "combos", "overview"]) assert.equal(characterAnalysisLink(tab, "luke", false), null);
});

test("counters tab links to the punish tool pre-filled with the opponent character; combos tab to the calculator", () => {
  assert.equal(characterAnalysisLink("counters", "luke", true).href, "/tools/punish?defender=luke");
  assert.equal(characterAnalysisLink("combos", "dee-jay", true).href, "/tools/combo-calc?character=dee-jay");
});

test("other tabs and non-slug input produce nothing", () => {
  assert.equal(characterAnalysisLink("moves", "luke", true), null);
  assert.equal(characterAnalysisLink("counters", "../x?y=1", true), null);
  assert.equal(characterAnalysisLink("counters", "", true), null);
});

test("the character page renders the link only through the guarded helper", () => {
  const src = readFileSync(new URL("../src/components/character-unified-page.tsx", import.meta.url), "utf8");
  assert.match(src, /characterAnalysisLink\(tab, slug, isAnalysisPreviewAllowed\(\)\)/);
  assert.match(src, /show\("counters"\) \? <AnalysisToolLink tab="counters"/);
  assert.match(src, /show\("combos"\) \? <AnalysisToolLink tab="combos"/);
});

test("setplay and sequences tabs link to the oki and pressure tools pre-filled with the character (Preview only)", () => {
  assert.equal(characterAnalysisLink("setplay", "luke", true).href, "/tools/oki?attacker=luke");
  assert.equal(characterAnalysisLink("sequences", "dee-jay", true).href, "/tools/pressure?attacker=dee-jay");
  for (const tab of ["setplay", "sequences"]) { assert.equal(characterAnalysisLink(tab, "luke", false), null); assert.equal(characterAnalysisLink(tab, "../x", true), null); }
});

test("oki and pressure results link back to the matching character tab and on to the 15-minute practice", () => {
  const { toolReturnLinks } = mod.exports;
  assert.deepEqual(toolReturnLinks("oki", "ken").map((l) => l.href), ["/characters/ken?tab=setplay", "/me/training"]);
  assert.deepEqual(toolReturnLinks("pressure", "ken").map((l) => l.href), ["/characters/ken?tab=sequences", "/me/training"]);
  assert.deepEqual(toolReturnLinks("oki", "../x"), []);
});

test("the character page and the oki/pressure pages render these links through the guarded helpers", () => {
  const ch = readFileSync(new URL("../src/components/character-unified-page.tsx", import.meta.url), "utf8");
  assert.match(ch, /show\("setplay"\) \? <AnalysisToolLink tab="setplay"/);
  assert.match(ch, /show\("sequences"\) \? <AnalysisToolLink tab="sequences"/);
  for (const [p, kind] of [["oki", "oki"], ["pressure", "pressure"]]) {
    const src = readFileSync(new URL(`../src/app/tools/${p}/page.tsx`, import.meta.url), "utf8");
    assert.ok(src.includes(`toolReturnLinks("${kind}", attacker)`), `${p} renders the return links`);
  }
});
