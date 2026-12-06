import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const read = p => readFileSync(join(here, p), "utf8");
const cand = JSON.parse(read("../src/data/player-research/profile-publication-candidates.json"));
const sup = JSON.parse(read("../src/data/player-research/profile-supplements.json"));
const supBy = new Map(sup.map(p => [p.playerSlug, p]));
const fact = (slug, f) => supBy.get(slug).facts.find(x => x.field === f);

test("Player図鑑の公開候補は48名・全員PENDINGで、既存の補足データも承認されていない", () => {
  assert.equal(cand.length, 48);
  assert.equal(new Set(cand.map(c => c.playerSlug)).size, 48);
  assert.ok(cand.every(c => c.approval === "PENDING"));
  assert.ok(sup.every(p => p.publicationApproval === "PENDING"), "本人承認前に既存データをAPPROVEDにしない");
});

test("公開候補の出身地・所属・登録キャラは既存の出典付きデータと一致する", () => {
  for (const c of cand) {
    assert.ok(supBy.has(c.playerSlug), c.playerSlug);
    const p = c.proposedPublic;
    assert.equal(p.hometown.value, fact(c.playerSlug, "hometown").value, c.playerSlug);
    assert.equal(p.sflTeam.value, fact(c.playerSlug, "sflTeam").value, c.playerSlug);
    assert.equal(p.sflRegisteredCharacters.value, fact(c.playerSlug, "sflRegisteredCharacters").value, c.playerSlug);
    for (const k of ["hometown", "sflTeam", "sflRegisteredCharacters"]) assert.match(p[k].sourceUrl, /^https:\/\//, `${c.playerSlug}.${k}`);
  }
});

test("登録キャラは『現在のメイン・サブとは別』と明記し、現在のメイン・過去使用・試合別使用は公開候補に含めない", () => {
  for (const c of cand) {
    assert.match(c.proposedPublic.sflRegisteredCharacters.label, /現在のメイン・サブとは別/);
    assert.deepEqual(Object.keys(c.proposedPublic).sort(), ["country", "hometown", "sflRegisteredCharacters", "sflTeam"]);
    assert.match(c.hold.currentMainCharacter, /未確認/);
    assert.match(c.hold.pastCharactersWiki, /HOLD/);
    assert.match(c.hold.perMatchCharacters, /HOLD/);
    assert.match(c.proposedPublic.country.basis, /国籍ではない/);
    assert.equal(c.proposedPublic.country.value, "日本");
  }
});

test.skip("(旧)未接続: 確認ページ導入後は player-candidates-preview-page.test.mjs で検証", () => {
  const walk = d => readdirSync(d).flatMap(n => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : [f]; });
  const hits = walk(join(here, "../src")).filter(f => /\.(ts|tsx|mjs|js)$/.test(f) && readFileSync(f, "utf8").includes("profile-publication-candidates"));
  assert.deepEqual(hits, []);
});
