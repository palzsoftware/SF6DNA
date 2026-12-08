import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const src = readFileSync(new URL("../src/lib/character-analysis-links.ts", import.meta.url), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const m = { exports: {} };
new Function("module", "exports", "require", js)(m, m.exports, () => ({}));
const { toolReturnLinks } = m.exports;

test("punish result links back to the counters tab and on to the 15-minute practice", () => {
  assert.deepEqual(toolReturnLinks("punish", "ken").map((l) => l.href), ["/characters/ken?tab=counters", "/me/training"]);
});
test("combo result links back to the combos tab", () => {
  assert.equal(toolReturnLinks("combo", "dee-jay")[0].href, "/characters/dee-jay?tab=combos");
});
test("hostile or odd slugs produce no links", () => {
  for (const bad of ["", "../x", "a b", "KEN?x=1", "x".repeat(41), "<script>"]) assert.deepEqual(toolReturnLinks("punish", bad), [], bad);
});
test("the pages render the links only after a result and only for a known character", () => {
  const punish = readFileSync(new URL("../src/app/tools/punish/page.tsx", import.meta.url), "utf8");
  const combo = readFileSync(new URL("../src/app/tools/combo-calc/page.tsx", import.meta.url), "utf8");
  assert.match(punish, /defender && index\.characters\[defender\] \? <p>\{toolReturnLinks\("punish", defender\)/);
  assert.match(combo, /character \? <p>\{toolReturnLinks\("combo", character\)/);
  assert.ok(punish.indexOf("toolReturnLinks(\"punish\"") > punish.indexOf("result.results.map"), "after the results list");
  assert.ok(combo.indexOf("toolReturnLinks(\"combo\"") > combo.indexOf("result.warnings"), "inside the result section");
});
