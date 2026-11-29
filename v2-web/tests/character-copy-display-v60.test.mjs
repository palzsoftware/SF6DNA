import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const url = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(url(p), "utf8");
const json = (p) => JSON.parse(read(p));
const aggregate = json("../src/data/character-copy/character-copy-20261125.json");
const slugs = Object.keys(json("../src/data/SF6DNA_ALL32_OFFICIAL_MOVE_FILL_20261125.json").byCharacter);

test("V60: every one of the 32 characters has a display entry and a C v64 candidate file", () => {
  assert.equal(slugs.length, 32);
  const files = new Set(readdirSync(url("../src/data/character-copy/")));
  for (const slug of slugs) {
    assert.ok(aggregate.characters[slug], `${slug}: no entry in character-copy-20261125.json`);
    assert.equal(aggregate.characters[slug].slug, slug);
    assert.ok(files.has(`${slug === "dee-jay" ? "deejay" : slug}-description-v64-candidate.json`), `${slug}: candidate file missing`);
  }
});

test("V60: the display entries expose only public fields and no internal wording", () => {
  const allowed = new Set(["slug", "name", "state", "summary", "strengths", "weaknesses", "firstSteps", "guide", "sources", "checkedOn"]);
  for (const [slug, entry] of Object.entries(aggregate.characters)) {
    for (const field of Object.keys(entry)) assert.ok(allowed.has(field), `${slug}: unexpected field ${field}`);
    assert.ok(Array.isArray(entry.sources) && entry.sources.length > 0, `${slug}: no sources`);
    assert.doesNotMatch(JSON.stringify(entry), /候補|内部|facts|TODO|保留|管理用|notes|（既存）|実装前情報|未確認情報/, slug);
  }
});

test("V60: the held (unapproved) lines are not part of any character entry", () => {
  for (const held of aggregate.held ?? []) {
    const entry = aggregate.characters[held.slug];
    for (const value of Object.values(entry ?? {})) {
      if (typeof value === "string" && held.text) assert.notEqual(value, held.text, `${held.slug}.${held.field} is held but displayed`);
    }
  }
});

test("V60: getCharacterCopy reads only the aggregate, and every character page branch passes it to CharacterUnifiedPage", () => {
  const lib = read("../src/lib/character-copy.ts");
  assert.match(lib, /character-copy\/character-copy-20261125\.json/);
  assert.doesNotMatch(lib, /description-v6\d-candidate/);
  const page = read("../src/app/characters/[slug]/page.tsx");
  assert.equal((page.match(/<CharacterUnifiedPage copy=\{getCharacterCopy\(slug\)\}/g) ?? []).length, 3);
  const view = read("../src/components/character-unified-page.tsx");
  for (const needle of ["copy?.firstSteps", "copy?.guide", "copy?.sources", "copy.checkedOn"]) assert.ok(view.includes(needle), needle);
});

test("V60: candidate descriptions, move-name references and the order override are not imported by any product code", () => {
  const hits = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) { walk(full); continue; }
      if (!/\.(ts|tsx|mjs|js)$/.test(name)) continue;
      if (/description-v6\d-candidate|official-move-names-v71/.test(readFileSync(full, "utf8"))) hits.push(full);
    }
  };
  walk(new URL("../src/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  assert.deepEqual(hits, [], "candidate data must stay internal until a person approves publishing it");
});
