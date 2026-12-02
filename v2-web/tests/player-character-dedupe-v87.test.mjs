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
  assert.equal((profile.match(/uniqueCharacterNames\(player\.characters\)/g) ?? []).length, 2);
  assert.doesNotMatch(profile, /player\.characters\.map\(\(item\) => item\.characterName\)/);
});
test("merge logic: main + historical of one character -> one label", async () => {
  const { uniqueCharacterNames, characterRoleLabels } = await import("../src/lib/player-labels.ts");
  const chars = [{ characterSlug: "guile", characterName: "ガイル", role: "main" }, { characterSlug: "guile", characterName: "ガイル", role: "historical" }, { characterSlug: "ryu", characterName: "リュウ", role: "reference" }];
  assert.deepEqual(uniqueCharacterNames(chars), ["ガイル", "リュウ"]);
  assert.deepEqual(characterRoleLabels(chars), ["ガイル（メイン・過去の使用）", "リュウ（参考プレイヤー）"]);
});
