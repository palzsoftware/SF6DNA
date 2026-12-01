// V59 回帰テスト候補: 対戦欄に解説・コーチング動画が混ざらないこと、承認状態が変わらないこと
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
const read = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const reg = read("../src/data/character-videos/registered.json");
const ops = read("./fixtures/v59_reclassify_ops.json");
test("V59: 再分類した14行は解説で、承認状態はAPPROVEDのまま", () => {
  for (const o of ops) { const r = reg.find(x => x.key === o.key); assert.equal(r.category, "解説"); assert.equal(r.publicationApproval, "APPROVED"); assert.deepEqual(r.contentCategories, o.after.contentCategories); }
});
test("V59: 解説へ移した行に「対戦です」の注意文が残っていない", () => {
  for (const o of ops) { const r = reg.find(x => x.key === o.key); assert.ok(!(r.caution ?? "").includes("対戦です")); assert.ok(!r.origin.includes("対戦動画")); }
});
test("V59: 承認済みの対戦行の題名にコーチング・講座・対策解説の語が含まれない", () => {
  const bad = reg.filter(r => r.publicationApproval === "APPROVED" && r.category === "対戦" && /コーチング|講座|徹底解説|伝授|徹底分析|メモ part/.test(r.title));
  assert.deepEqual(bad.map(r => r.key), []);
});
