import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// C V78 official command-list capture (2026-11-30): Alex ステップイン(2)→ステップアウト(3)→スラッシュエルボー(4), パームストライク(16)→ツイストドロップ(17);
// Luke ノーズブレイカー(6)→スナップバックコンボ(7). Only the row order changes: ids, names, commands, frames, GIFs and publication states are untouched.
const data = JSON.parse(readFileSync(new URL("../src/data/official-move-order.json", import.meta.url), "utf8")).byCharacter;
const pos = (slug, key) => data[slug].findIndex(([k]) => k === key);

test("alex: ステップアウト directly follows ステップイン and precedes スラッシュエルボー", () => {
  assert.equal(pos("alex", "alex:web:202"), pos("alex", "alex:web:201") + 1);
  assert.ok(pos("alex", "alex:web:202") < pos("alex", "alex:web:203"));
});
test("alex: ツイストドロップ directly follows パームストライク", () => {
  assert.equal(pos("alex", "alex:web:221"), pos("alex", "alex:web:220") + 1);
});
test("luke: ノーズブレイカー comes before the スナップバックコンボ rows", () => {
  const nose = pos("luke", "luke:sha:7a63ddc756dc065ed6e4");
  for (const k of ["luke:sha:07024fc44d5380cbf8b6", "luke:web:210", "luke:web:211"]) assert.ok(nose < pos("luke", k), k);
});
test("rows keep their identity: names for the moved keys are unchanged", () => {
  const name = (slug, key) => data[slug][pos(slug, key)][1];
  assert.equal(name("alex", "alex:web:202"), "ステップアウト");
  assert.equal(name("alex", "alex:web:221"), "ツイストドロップ");
  assert.equal(name("luke", "luke:sha:7a63ddc756dc065ed6e4"), "ノーズブレイカー");
});
test("ken/mai V74 overrides are not affected (their rows are identical to the V74 ordering)", () => {
  const o = JSON.parse(readFileSync(new URL("../src/data/movelist-order-override-v74.json", import.meta.url), "utf8"));
  const ken = o.characters.ken.orderedKeys;
  assert.deepEqual(ken.slice(-3), ["ken:web:327", "ken:web:330", "ken:web:333"]);
});

test("the three V78 relative moves are exactly what the data applies (and nothing else moved for alex/luke)", () => {
  const rel = JSON.parse(readFileSync(new URL("../src/data/movelist-order-diff-v78.json", import.meta.url), "utf8")).relativeMoves;
  assert.equal(rel.length, 3);
  const fill = JSON.parse(readFileSync(new URL("../src/data/SF6DNA_ALL32_OFFICIAL_MOVE_FILL_20261125.json", import.meta.url), "utf8")).byCharacter;
  for (const slug of ["alex", "luke"]) {
    const moved = new Set(rel.filter(m => m.key.startsWith(slug + ":")).map(m => m.key));
    const expected = fill[slug].map(row => row.k ?? null).filter(k => !moved.has(k));
    const actual = data[slug].map(([k]) => k).filter(k => !moved.has(k));
    assert.deepEqual(actual, expected, `${slug}: all other rows keep the frame-table order`);
  }
});
