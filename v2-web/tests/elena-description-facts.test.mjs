import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const canonical = read("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json");
const copy = read("../src/data/character-copy/elena-description-v59-candidate.json");
const text = v => Array.isArray(v) ? v.join(";") : String(v ?? "");

test("every numeric/official claim in the Elena description candidate matches the official canonical data", () => {
  let n = 0;
  for (const s of copy.sections) for (const item of s.items) {
    if (item.basis !== "existing-copy") assert.ok(item.facts.length > 0, `no facts: ${item.text.slice(0, 20)}`);
    for (const f of item.facts) {
      const rec = canonical[f.key];
      assert.ok(rec, `missing ${f.key}`);
      assert.equal(rec.characterSlug, "elena");
      const actual = text(rec.raw[f.field]);
      if (f.mode === "includes") assert.ok(actual.includes(f.value), `${f.key}.${f.field}: ${actual} !includes ${f.value}`);
      else assert.equal(actual, f.value, `${f.key}.${f.field}`);
      n++;
    }
  }
  assert.ok(n >= 50);
});
test("candidate stays non-public and lists unverified items", () => {
  assert.match(copy.status, /候補/);
  assert.ok(copy.unverified.length >= 3);
  assert.match(copy.basis.frameData.patch, /未確認/);
});
