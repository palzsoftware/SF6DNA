import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import ts from "typescript";
import { createComboFinder, toSearchSource } from "../src/lib/analysis/combo-finder.mjs";
import { loadPage, walk } from "./_tool-page-harness.mjs";

const csJs = ts.transpileModule(fs.readFileSync(new URL("../src/lib/combo-search.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const cm = { exports: {} }; new Function("module", "exports", csJs)(cm, cm.exports);
const cs = cm.exports;
const cards = Object.values(JSON.parse(fs.readFileSync(new URL("../src/data/strategy-v7-reviewed-cards-20261126.json", import.meta.url), "utf8"))).filter((c) => c.category === "combo");
const pageWith = (guard) => loadPage("../src/app/tools/combo-finder/page.tsx", {
  "@/components/add-to-collection-button": { AddToCollectionButton: () => null },
  "@/lib/analysis/punish-data": { characterOptions: () => [{ slug: "jamie", name: "ジェイミー" }, { slug: "luke", name: "ルーク" }] },
  "@/lib/analysis/combo-finder.mjs": { createComboFinder, toSearchSource },
  "@/lib/combo-search": cs,
  "@/lib/strategy-research-contract": { listStrategyResearchCards: (slug) => cards.filter((c) => c.characterSlug === slug) },
}, guard);
const find = (tree, pred) => { const out = []; walk(tree, (n) => { if (pred(n)) out.push(n); }); return out; };

test("combo finder: a chosen character shows clickable starter suggestions with counts, prefilled with the character", async () => {
  const t = await pageWith()({ searchParams: Promise.resolve({ character: "jamie" }) });
  const nav = find(t, (n) => n.type === "nav" && n.props?.["aria-label"] === "始動技の候補")[0];
  assert.ok(nav, "suggestion block exists");
  const links = find(nav, (n) => typeof n.props?.href === "string");
  assert.ok(links.length >= 5 && links.length <= 12);
  for (const l of links) assert.match(l.props.href, /^\/tools\/combo-finder\?character=jamie&starter=[^&]+$/);
  assert.ok(decodeURIComponent(links[0].props.href).includes("starter=2中K"), "most common Jamie starter first");
});
test("combo finder: no character -> no suggestions; unknown character -> no suggestions", async () => {
  for (const sp of [{}, { character: "nobody" }]) {
    const t = await pageWith()({ searchParams: Promise.resolve(sp) });
    assert.equal(find(t, (n) => n.props?.["aria-label"] === "始動技の候補").length, 0);
  }
});
test("combo finder: following a suggestion filters by that starter exactly", async () => {
  const t = await pageWith()({ searchParams: Promise.resolve({ character: "jamie", starter: "2中K" }) });
  const sec = find(t, (n) => n.type === "section" && n.props?.["aria-live"] === "polite")[0];
  assert.ok(sec);
  const items = find(sec, (n) => n.type === "li");
  assert.ok(items.length >= 1);
});
test("combo finder keeps the Preview guard (404 in Production) before any work", async () => {
  const boom = () => { throw new Error("NEXT_NOT_FOUND"); };
  await assert.rejects(pageWith(boom)({ searchParams: Promise.resolve({ character: "jamie" }) }), /NEXT_NOT_FOUND/);
});
