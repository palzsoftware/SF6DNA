import test from "node:test";
import assert from "node:assert/strict";
import { loadSource, roster } from "./helpers/character-unified-ssr.mjs";

// V66: A-group move-card de-duplication. 66 existing cards are tied to their official TXT row (identityAdoptions) so the
// Preview shows one card per move. No id/slug change, no row deletion, no media or publication change.
const { getWs5TxtPreviewCandidate } = loadSource("lib/official-txt-preview-snapshot");
const conn = loadSource("lib/official-txt-character-page-connection.mjs");
const { ws5IdentityAdoptionsV66: v66 } = loadSource("lib/ws5-identity-adoptions-v66.mjs");
const records = loadSource("data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json").default;
const PREVIEW = { vercel: "1", vercelEnv: "preview" }; // access-protected Vercel Preview (official TXT connection admitted)
const fixture = (slug) => ({ guideSections: [], moves: roster[slug].moves.map((m) => ({ ...m })), combos: [], setups: [], sequences: [], matchups: [], training: [] });
const run = (slug) => conn.connectOfficialTxtCharacterPageData({ character: { id: roster[slug].characterId ?? "local-" + slug, slug },
  resolved: { bundle: fixture(slug) }, candidate: getWs5TxtPreviewCandidate(slug), records, admission: PREVIEW });
const FRAME_FIELDS = [["startup", "startup_frame"], ["active", "active_frame"], ["recovery", "recovery_frame"], ["onHit", "hit_frame"], ["onBlock", "block_frame"], ["damage", "damage"]];
const blank = (v) => v === null || v === undefined || String(v).trim() === "";

test("the adoption data is a reviewed display-only candidate: 66 unique pairs for the seven A-group characters", () => {
  assert.equal(v66.status, "LOCAL_CORRECTION_CANDIDATE");
  assert.equal(v66.publicationGranted, false);
  assert.equal(v66.adoptions.length, 66);
  assert.equal(new Set(v66.adoptions.map((a) => a.sourceRecordKey)).size, 66);
  assert.equal(new Set(v66.adoptions.map((a) => a.existingMoveId)).size, 66);
  const per = {};
  for (const a of v66.adoptions) per[a.sourceRecordKey.split(":")[0]] = (per[a.sourceRecordKey.split(":")[0]] ?? 0) + 1;
  assert.deepEqual(per, { alex: 15, "c-viper": 2, elena: 2, ingrid: 17, juri: 7, lily: 6, sagat: 17 });
  for (const a of v66.adoptions) {
    const slug = a.sourceRecordKey.split(":")[0];
    assert.ok(a.basis.length > 20, a.sourceRecordKey);
    assert.ok(records[a.sourceRecordKey], `official record ${a.sourceRecordKey}`);
    const existing = roster[slug].moves.find((m) => m.id === a.existingMoveId);
    assert.ok(existing, `existing card ${a.existingMoveId}`);
    assert.equal(existing.slug, a.existingSlug, a.sourceRecordKey);
  }
});

for (const slug of ["alex", "c-viper", "elena", "ingrid", "juri", "lily", "sagat"]) {
  test(`${slug}: adopted cards merge with their official row; ids, slugs, media and rows are kept`, () => {
    const base = fixture(slug);
    const result = run(slug);
    const ids = result.bundle.moves.map((m) => m.id);
    assert.equal(new Set(ids).size, ids.length, "no duplicate ids");
    // nothing existing is deleted or re-identified
    for (const m of base.moves) {
      const after = result.bundle.moves.find((x) => x.id === m.id);
      assert.ok(after, `existing card kept: ${m.id}`);
      assert.equal(after.slug, m.slug);
      assert.deepEqual(after.media ?? null, m.media ?? null, `media untouched: ${m.id}`);
      assert.equal(after.status, m.status);
    }
    for (const a of v66.adoptions.filter((x) => x.sourceRecordKey.startsWith(slug + ":"))) {
      const hits = result.bundle.moves.filter((m) => m.id === a.existingMoveId);
      assert.equal(hits.length, 1, a.sourceRecordKey);
      assert.equal(hits[0].ws5CanonicalSource, a.sourceRecordKey);
      assert.ok(!ids.includes(`sf6dna-preview:${slug}:${encodeURIComponent(a.sourceRecordKey)}`), `separate official card retired: ${a.sourceRecordKey}`);
      // frames: an official value is shown, otherwise the existing value is preserved (never blanked)
      const original = base.moves.find((m) => m.id === a.existingMoveId), raw = records[a.sourceRecordKey].raw;
      for (const [f, k] of FRAME_FIELDS) {
        const shown = hits[0].frame?.[f];
        if (!blank(raw[k])) assert.equal(String(shown), String(raw[k]), `${a.sourceRecordKey} ${f} = official`);
        else assert.equal(String(shown ?? ""), String(original.frame?.[f] ?? ""), `${a.sourceRecordKey} ${f} preserved`);
      }
    }
  });
}

test("characters outside the A group keep their separate official cards (no blanket merge)", () => {
  for (const slug of ["ken", "akuma", "cammy"]) {
    const result = run(slug);
    assert.ok(result.bundle.moves.some((m) => String(m.id).startsWith(`sf6dna-preview:${slug}:`)), slug);
    assert.ok(!result.bundle.moves.some((m) => m.ws5IdentityAdoption && v66.adoptions.some((a) => a.existingMoveId === m.id)), slug);
  }
});

test("de-duplication result: for each adopted pair exactly one card carries the move name", () => {
  for (const a of v66.adoptions) {
    const slug = a.sourceRecordKey.split(":")[0];
    const result = run(slug);
    const officialName = records[a.sourceRecordKey].raw.skill;
    const sameName = result.bundle.moves.filter((m) => m.name === officialName);
    assert.equal(sameName.length, 1, `${a.sourceRecordKey} ${officialName}`);
  }
});
