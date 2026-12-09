import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { buildFrameIndex, findHeldSupplementaryKeys, HELD_NOTES, HELD_RESOLVED } from "../src/lib/analysis/build-frame-index.mjs";
import { findOki } from "../src/lib/analysis/oki-finder.mjs";
import { analyzePressure, GAP_LABEL } from "../src/lib/analysis/pressure-checker.mjs";
import { loadPage, walk } from "./_tool-page-harness.mjs";

const read = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), "utf8"));
const canon = read("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json");
const ids = read("../src/data/character-videos/character-ids.json");
const idx = buildFrameIndex(canon, ids);
const heldKeys = idx.held.map((h) => h.key);
const norm = (s) => String(s ?? "").replace(/\s+/g, "");
const twin = (n) => norm(n).replace(/_HJ$/, "").replace(/^(OD)?セービングフォース$/, "$1セービングフォース(Lv3)").replace(/^SA2メテオリティス$/, "SA2スレッジクロスハンマー").replace(/サンダー(?!スラップ)/, "サンダースラップ").replace(/セイスモ(?!ハンマー)/, "セイスモハンマー");

test("exactly the evidence-based numeric conflicts are held (21 rows) - not all 143 supplementary rows", () => {
  const sha = Object.keys(canon).filter((k) => k.includes(":sha:"));
  assert.equal(sha.length, 143);
  assert.equal(idx.held.length, 21);
  assert.ok(heldKeys.every((k) => k.includes(":sha:")));
  const inIndex = Object.values(idx.characters).flatMap((c) => c.moves).filter((m) => m.key.includes(":sha:")).length;
  assert.equal(inIndex, 143 - 21, "all other supplementary rows stay in use");
  assert.equal(idx.moveCount + idx.held.length, 2673);
});
test("the three Sagat Tiger Shot rows from the official check are held; their matching siblings are kept", () => {
  for (const k of ["sagat:sha:bf494af0473a9cf2d069", "sagat:sha:e393aae7f6112d51c034", "sagat:sha:8c684a349e9fd8b55af9"]) assert.ok(heldKeys.includes(k), k);
  const kept = idx.characters.sagat.moves.map((m) => m.key);
  assert.ok(kept.includes("sagat:sha:7c472e539f576f8263d4"), "OD Tiger Shot sha row equals the official 21F/+6/1000 row");
  assert.ok(kept.includes("sagat:sha:c18f7611e1fc95" + canonSuffix("sagat:sha:c18f7611")), "Low Tiger Shot sha row equals the official 14F/-7/600 row");
});
function canonSuffix(prefix) { const k = Object.keys(canon).find((x) => x.startsWith(prefix)); return k.slice("sagat:sha:c18f7611e1fc95".length); }
test("a held row never removes a move: a same-name official web row stays in the index", () => {
  for (const h of idx.held) {
    const slug = canon[h.key].characterSlug;
    const chars = Object.values(idx.characters).find((c) => c.slug === (slug === "deejay" ? "dee-jay" : slug));
    assert.ok(chars.moves.some((m) => m.key.includes(":web:") && norm(m.name) === twin(h.name)), `${h.key} keeps a web twin`);
    assert.ok(h.reason.length > 10);
  }
});
test("held rows are not offered by oki, pressure or any move list", () => {
  const all = new Set(Object.values(idx.characters).flatMap((c) => c.moves.map((m) => m.key)));
  for (const k of heldKeys) assert.ok(!all.has(k), k);
  const okiKeys = findOki(idx, { attacker: "sagat", wakeFrame: 30, includeSpecial: true }).results.map((r) => r.key);
  assert.ok(!okiKeys.some((k) => heldKeys.includes(k)));
});
test("resolving a row (HELD_RESOLVED) returns it to use; the set starts empty", () => {
  assert.equal(HELD_RESOLVED.size, 0);
  const k = heldKeys[0];
  HELD_RESOLVED.add(k);
  try {
    assert.ok(!findHeldSupplementaryKeys(canon).has(k));
    assert.equal(buildFrameIndex(canon, ids).held.length, 20);
  } finally { HELD_RESOLVED.delete(k); }
  assert.equal(buildFrameIndex(canon, ids).held.length, 21);
});
test("analysis pages receive the held count for their warning note", async () => {
  const data = { "@/lib/analysis/punish-data": { getFrameIndex: () => idx, characterOptions: () => [] } };
  const oki = loadPage("../src/app/tools/oki/page.tsx", { ...data, "@/lib/analysis/oki-finder.mjs": { findOki } });
  const pr = loadPage("../src/app/tools/pressure/page.tsx", { ...data, "@/lib/analysis/pressure-checker.mjs": { analyzePressure, GAP_LABEL, OPTION_LABEL: {} } });
  for (const page of [oki, pr]) {
    const tree = await page({ searchParams: Promise.resolve({}) });
    let held = null; walk(tree, (n) => { if (n.props && "held" in n.props) held = n.props.held; });
    assert.equal(held, 21);
  }
});
test("the shared note renders only when something is held and names the count", () => {
  const src = fs.readFileSync(new URL("../src/app/tools/_components/analysis.tsx", import.meta.url), "utf8");
  assert.match(src, /count > 0 \?/);
  assert.match(src, /補助行\{count\}件/);
  for (const p of ["punish", "pressure", "oki", "frames", "combo-calc", "matchup"]) {
    const page = fs.readFileSync(new URL(`../src/app/tools/${p}/page.tsx`, import.meta.url), "utf8");
    assert.match(page, /held=\{|<HeldNote count=\{/, `${p} shows the held note`);
  }
});

test("every held row carries a classification note from the official-page check (no unclassified holds)", () => {
  for (const h of idx.held) assert.ok(HELD_NOTES[h.key], `${h.key} needs a note`);
  assert.deepEqual(Object.keys(HELD_NOTES).sort(), [...heldKeys].sort());
  assert.match(idx.held.find((h) => h.key.startsWith("mai:")).reason, /ブースト/);
});

test("FRAME-HOLD-002: the 8 C.Viper rows (_HJ / short-name) that disagree with the official twin are held; the 8 earlier holds stay", () => {
  const earlier = ["sagat:sha:bf494af0473a9cf2d069", "sagat:sha:e393aae7f6112d51c034", "sagat:sha:8c684a349e9fd8b55af9", "ed:sha:48767800e65f8b4dfb1a", "c-viper:sha:4b0a1afb4f40a895e13c", "c-viper:sha:5a8984846dbd9cf973de", "c-viper:sha:b75efff92f78be96e952", "mai:sha:54d3fe4f64dca35f5dfe"];
  for (const k of earlier) assert.ok(heldKeys.includes(k), k);
  const added = heldKeys.filter((k) => !earlier.includes(k) && !canon[k].raw.skill.includes("セービング") && !canon[k].raw.skill.includes("メテオ"));
  assert.equal(added.length, 8);
  assert.ok(added.every((k) => k.startsWith("c-viper:sha:")));
  assert.deepEqual(added.map((k) => canon[k].raw.skill).sort(), ["ODセイスモ", "ODセイスモ", "ODセイスモ", "中 バーニングキック_HJ", "弱 バーニングキック_HJ", "弱サンダー_HJ", "強 バーニングキック_HJ", "強サンダー_HJ"]);
});
test("FRAME-HOLD-002: _HJ rows that equal their official twin are kept (not a blanket exclusion of _HJ)", () => {
  const kept = idx.characters["c-viper"].moves.map((m) => m.key);
  const hjKept = Object.keys(canon).filter((k) => k.startsWith("c-viper:sha:") && /_HJ$/.test(canon[k].raw.skill)).filter((k) => !heldKeys.includes(k));
  assert.ok(hjKept.length >= 7, `expected the matching _HJ rows to stay, got ${hjKept.length}`);
  for (const k of hjKept) assert.ok(kept.includes(k), k);
  const names = hjKept.map((k) => canon[k].raw.skill);
  assert.ok(names.includes("ODサンダー_HJ") && names.includes("弱セイスモ_HJ"));
});

test("FRAME-HOLD-002b: Alex SA2 メテオリティス (damage 900 vs official 3000) and the 4 C.Viper Focus Force _HJ rows (block -13/-11 vs official -10) are held; matching official-equal rows with other names stay", () => {
  const names = heldKeys.map((k) => canon[k].raw.skill);
  assert.equal(names.filter((n) => /セービングフォース_HJ$/.test(n)).length, 4);
  assert.ok(names.includes("SA2 メテオリティス"));
  const kept = new Set(Object.values(idx.characters).flatMap((c) => c.moves.map((m) => m.key)));
  // rows verified equal to the live official table on 2026-12-09 stay in use
  for (const p of ["rashid:sha:f8ae2c8", "rashid:sha:3320d3f", "ingrid:sha:c47bec3", "ingrid:sha:404e10e", "jamie:sha:c9fc1b9e", "jamie:sha:435a3e25", "luke:sha:07024fc44", "luke:sha:7a63ddc75", "lily:sha:625bb933e", "lily:sha:365a9e651"]) {
    const k = Object.keys(canon).find((x) => x.startsWith(p));
    assert.ok(k && kept.has(k) && !heldKeys.includes(k), p);
  }
});
