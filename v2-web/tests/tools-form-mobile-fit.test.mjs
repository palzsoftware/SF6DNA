import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/tools.css", import.meta.url), "utf8");

test("GET tool forms let grid items shrink so long <option> text cannot widen the phone layout", () => {
  assert.match(css, /form\.info-panel\[method="get"\] > \* \{ min-width: 0; \}/);
});

test("GET tool form fields are 44px touch targets capped to the container, checkboxes/radios excluded", () => {
  const rule = css.split("\n").find((l) => l.startsWith('form.info-panel[method="get"] select'));
  assert.ok(rule, "field rule present");
  assert.match(rule, /min-height: 44px/);
  assert.match(rule, /max-width: 100%/);
  assert.match(rule, /:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\)/);
});

test("the rule is scoped to GET forms so POST/admin forms keep their layout", () => {
  assert.doesNotMatch(css, /^form\.info-panel (select|input)/m);
  assert.doesNotMatch(css, /^form\.info-panel > \*/m);
});

test("move card detail toggle is a 44px touch target on phones", () => {
  const moduleCss = readFileSync(new URL("../src/components/character-unified-page.module.css", import.meta.url), "utf8");
  assert.match(moduleCss, /\.moveDetails summary \{[^}]*min-height: 44px/);
});
