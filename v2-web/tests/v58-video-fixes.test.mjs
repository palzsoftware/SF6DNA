// V58 回帰テスト候補: 動画修正の適用結果と、公開状態が変わっていないことを確認する
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
const read = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const reg = read("../src/data/character-videos/registered.json");
const tour = read("../src/data/tournament-videos/registered.json");
const ops = read("./fixtures/v58_fix_ops.json");
const keys = new Set(reg.map(r => r.key));
test("V58: 根拠のないキャラ紐付けは解除されている", () => {
  for (const o of ops.filter(o => o.op === "remove_row")) assert.equal(keys.has(o.key), false, o.key);
});
test("V58: lily→cammy の誤分類が修正されている", () => {
  for (const o of ops.filter(o => o.op === "recharacter")) { assert.equal(keys.has(o.key), false); assert.equal(reg.find(r => r.key === o.newKey)?.characterSlug, "cammy"); }
});
test("V58: 題名と大会のシーズン年が更新されている", () => {
  for (const o of ops.filter(o => o.op === "title")) assert.equal(reg.find(r => r.key === o.key).title, o.after);
  for (const o of ops.filter(o => o.op === "tournament_eventYear")) assert.equal(tour.find(r => r.key === o.key).eventYear, o.after);
});
test("V58: 追加動画・大会動画は全行PENDINGのまま（公開状態は変えない）", () => {
  assert.ok(reg.filter(r => r.key.startsWith("v56-")).every(r => r.publicationApproval === "PENDING"));
  assert.ok(tour.every(r => r.publicationApproval === "PENDING"));
});
test("V58: 除外候補 X1jbeuTjU5Y はデータから削除せずPENDINGで残す", () => {
  const r = reg.filter(r => r.youtubeId === "X1jbeuTjU5Y"); assert.ok(r.length > 0); assert.ok(r.every(x => x.publicationApproval === "PENDING"));
});
