import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
test("same character under several roles is shown once (V87)", () => {
  const labels = read("src/lib/player-labels.ts");
  assert.match(labels, /export function uniqueCharacterNames/);
  assert.match(labels, /export function characterRoleLabels/);
  assert.match(read("src/components/player-directory.tsx"), /characterRoleLabels\(player\.characters\)/);
  const profile = read("src/components/player-profile.tsx");
  assert.equal((profile.match(/uniqueCharacterNames\(player\.characters\)/g) ?? []).length, 1, "identity card uses names; the facts row uses linked uniqueCharacters");
  assert.match(profile, /uniqueCharacters\(player\.characters\)[\s\S]*href=\{`\/characters\/\$\{c\.slug\}`\}/);
  assert.doesNotMatch(profile, /player\.characters\.map\(\(item\) => item\.characterName\)/);
});
test("merge logic: main + historical of one character -> one label", async () => {
  const { uniqueCharacterNames, characterRoleLabels } = await import("../src/lib/player-labels.ts");
  const chars = [{ characterSlug: "guile", characterName: "ガイル", role: "main" }, { characterSlug: "guile", characterName: "ガイル", role: "historical" }, { characterSlug: "ryu", characterName: "リュウ", role: "reference" }];
  assert.deepEqual(uniqueCharacterNames(chars), ["ガイル", "リュウ"]);
  assert.deepEqual(characterRoleLabels(chars), ["ガイル（メイン・過去の使用）", "リュウ（参考プレイヤー）"]);
});

test("uniqueCharacters: one entry per slug with its slug for dictionary links", async () => {
  const { uniqueCharacters } = await import("../src/lib/player-labels.ts");
  const chars = [{ characterSlug: "guile", characterName: "ガイル", role: "main" }, { characterSlug: "guile", characterName: "ガイル", role: "historical" }, { characterSlug: "ryu", characterName: "リュウ", role: "reference" }];
  assert.deepEqual(uniqueCharacters(chars), [{ slug: "guile", name: "ガイル" }, { slug: "ryu", name: "リュウ" }]);
  assert.deepEqual(uniqueCharacters([]), []);
});
