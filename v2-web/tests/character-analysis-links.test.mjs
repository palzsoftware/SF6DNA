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
