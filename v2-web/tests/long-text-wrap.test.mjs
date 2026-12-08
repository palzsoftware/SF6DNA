import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/mobile-refresh.css", import.meta.url), "utf8");

test("long unbroken names/titles wrap (overflow-wrap:anywhere also shrinks min-content) in main headings, list items and descriptions", () => {
  const rule = css.split("\n").find((l) => l.startsWith("main h1, main h2, main h3, main li"));
  assert.ok(rule, "wrap rule present");
  for (const sel of ["main h1", "main h2", "main h3", "main li a", "main dd", "main figcaption"]) assert.ok(rule.includes(sel), sel);
  assert.match(rule, /overflow-wrap: anywhere/);
});

test("list items and cards may shrink inside flex/grid parents", () => {
  assert.match(css, /^main li, main article, main section \{ min-width: 0; \}$/m);
});

test("the wrap rule is global (not inside a media query) so it also protects tablets and desktop", () => {
  const i = css.indexOf("main h1, main h2, main h3, main li");
  const before = css.slice(0, i);
  const opens = (before.match(/\{/g) || []).length, closes = (before.match(/\}/g) || []).length;
  assert.equal(opens, closes, "rule sits at top level");
});
