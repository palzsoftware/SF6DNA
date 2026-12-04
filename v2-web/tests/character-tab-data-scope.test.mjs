import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync("src/app/characters/[slug]/page.tsx", "utf8");

test("character route fetches players / videos / move media only for the selected tab", () => {
  assert.match(src, /const needPlayers = activeTab === "players";/);
  assert.match(src, /const needVideos = activeTab === "videos";/);
  assert.match(src, /const needMoveMedia = activeTab === "moves";/);
  assert.match(src, /needPlayers \? listCharacterSectionItems\(character\.id, "players"\) : Promise\.resolve\(\[\]\)/);
  assert.match(src, /needVideos \? listVideos\(\{ characterId: character\.id \}\) : Promise\.resolve\(\[\]\)/);
});

test("the production publication boundary for move media is unchanged", () => {
  assert.match(src, /production \? Promise\.resolve\(\[\]\) : needMoveMedia \?/);
  assert.match(src, /production \? new Map\(\) : needMoveMedia \?/);
  assert.match(src, /media: production \? null :/);
});
