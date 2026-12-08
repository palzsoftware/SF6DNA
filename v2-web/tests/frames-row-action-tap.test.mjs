import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/tools/frames/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/app/tools.css", import.meta.url), "utf8");

test("frame-table compare toggle link carries the touch-target class", () => {
  assert.match(page, /<Link className="tool-row-action" href=\{href\(\{ page: String\(page\) \}, toggleCompare/);
  assert.match(page, /"外す" : "追加"/);
});
test("the touch-target class is at least 44x44 and centred", () => {
  const rule = css.split("\n").find((l) => l.startsWith(".tool-row-action"));
  assert.ok(rule);
  assert.match(rule, /min-width: 44px/);
  assert.match(rule, /min-height: 44px/);
  assert.match(rule, /display: inline-flex/);
});
