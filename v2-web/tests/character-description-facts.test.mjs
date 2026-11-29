import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const canonical = read("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json");
const dir = new URL("../src/data/character-copy/", import.meta.url);
const files = readdirSync(dir).filter(f => /-description-v64-candidate\.json$/.test(f));
const text = v => Array.isArray(v) ? v.join(";") : String(v ?? "");
test("at least Elena present", () => assert.ok(files.includes("elena-description-v64-candidate.json")));
for (const f of files) test(`facts match official canonical: ${f}`, () => {
  const copy = read("../src/data/character-copy/" + f);
  let n = 0;
  for (const s of copy.sections) for (const item of s.items) {
    assert.ok(item.text && item.text.length > 10, "empty text");
    if (item.basis !== "existing-copy") assert.ok(item.facts.length > 0, `no facts: ${item.text.slice(0, 20)}`);
    for (const k of item.facts) {
      const rec = canonical[k.key];
      assert.ok(rec, `missing ${k.key}`);
      assert.equal(rec.characterSlug, copy.slug);
      const actual = text(rec.raw[k.field]);
      if (k.mode === "includes") assert.ok(actual.includes(k.value), `${k.key}.${k.field}: ${actual} !includes ${k.value}`);
      else assert.equal(actual, k.value, `${k.key}.${k.field}`);
      n++;
    }
  }
  assert.ok(n >= 20, `facts ${n}`);
  assert.match(copy.status, /候補/);
  assert.ok(copy.unverified.length >= 3);
});
