import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";

const root = new URL("../src/app/tools/", import.meta.url);
const dirs = readdirSync(root).filter((n) => !n.startsWith("_") && statSync(new URL(`${n}/`, root)).isDirectory());
// every route directory that has a page.tsx (including nested ones such as players-preview/[slug])
function pages(dir, rel = "") {
  const out = [];
  for (const n of readdirSync(new URL(`${dir}/`, root))) {
    const sub = `${dir}/${n}`;
    if (statSync(new URL(`${sub}/`, root), { throwIfNoEntry: false })?.isDirectory()) out.push(...pages(sub));
  }
  if (existsSync(new URL(`${dir}/page.tsx`, root))) out.push(dir);
  return out;
}
const all = ["", ...dirs].flatMap((d) => (d === "" ? (existsSync(new URL("page.tsx", root)) ? ["."] : []) : pages(d)));

test("the tools area has pages to check", () => { assert.ok(all.length >= 9, `found ${all.length}`); });

// /tools itself is the public "マイ機能" page (favorites, my characters, ...): it must stay public but may only
// show the analysis entry when the preview gate allows it.
test("tools index stays public and shows the analysis link only when the preview gate allows it", () => {
  const src = readFileSync(new URL("page.tsx", root), "utf8");
  assert.match(src, /isAnalysisPreviewAllowed\(\) \? \[\.\.\.tools, \{ href: "\/tools\/analysis"/);
  assert.doesNotMatch(src, /assertAnalysisPreview\(\)/, "the index is not a 404-in-production page");
});

for (const d of all.filter((x) => x !== ".")) {
  const file = `${d}/page.tsx`;
  const src = readFileSync(new URL(file, root), "utf8");
  test(`tools/${d}: Preview-only guard and noindex are present`, () => {
    assert.match(src, /assertAnalysisPreview\(\)/, "calls the preview guard (404 in Production)");
    assert.match(src, /robots:\s*\{[^}]*index:\s*false/, "robots noindex");
  });
}

test("ads stay off by default (AdZone renders null when mode is off)", () => {
  const z = readFileSync(new URL("../src/components/ad-zone.tsx", import.meta.url), "utf8");
  assert.match(z, /if \(mode === "off"\) return null;/);
});
