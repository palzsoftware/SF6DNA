import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const src = readFileSync(new URL("../src/lib/personal-extras.ts", import.meta.url), "utf8");
function load() {
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", "require", out)(mod, mod.exports, () => { throw new Error("unexpected import"); });
  return mod.exports;
}
function fakeWindow(initial = {}) {
  const data = { ...initial };
  globalThis.window = { localStorage: { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } } };
  return data;
}
const UID = "uid:123e4567-e89b-42d3-a456-426614174000";

test("weak matchups: set, read, remove; stays per owner; existing keys untouched", () => {
  const data = fakeWindow({ sf6dna_v3_guest_favorite_characters: '["ryu"]', sf6dna_v3_guest_character_status: '{"ryu":"main"}' });
  const x = load();
  assert.equal(x.setWeakMatchup("guest", "ken", "起き攻めがきつい"), true);
  assert.equal(x.readWeakMatchups("guest").ken.note, "起き攻めがきつい");
  assert.deepEqual(x.readWeakMatchups(UID), {}); // other owner sees nothing
  assert.equal(x.setWeakMatchup("guest", "ken", null), true);
  assert.deepEqual(x.readWeakMatchups("guest"), {});
  assert.equal(data.sf6dna_v3_guest_favorite_characters, '["ryu"]');
  assert.equal(data.sf6dna_v3_guest_character_status, '{"ryu":"main"}');
  assert.ok(Object.keys(data).every((k) => !k.includes("weak") || k === "sf6dna_v3_guest_weak_matchups"));
});

test("malformed stored data is never overwritten; bad input rejected", () => {
  const data = fakeWindow({ sf6dna_v3_guest_weak_matchups: "not json", sf6dna_v3_guest_collection_items: '[{"id":"x"}]' });
  const x = load();
  assert.equal(x.setWeakMatchup("guest", "ken", "a"), false);
  assert.equal(data.sf6dna_v3_guest_weak_matchups, "not json");
  assert.equal(x.toggleCollectionItem("guest", { kind: "move", ref: "ryu:web:1", label: "技" }), "error");
  assert.equal(data.sf6dna_v3_guest_collection_items, '[{"id":"x"}]');
  fakeWindow(); const y = load();
  assert.equal(y.setWeakMatchup("guest", "Bad Slug!", "a"), false);
  assert.equal(y.setWeakMatchup("guest", "ken", "x".repeat(201)), false);
  assert.equal(y.setWeakMatchup(null, "ken", "a"), false);
  assert.equal(y.setWeakMatchup("uid:not-a-uuid", "ken", "a"), false);
});

test("collection: toggle adds/removes, dedupes by kind:ref, separate from favorites", () => {
  const data = fakeWindow();
  const x = load();
  assert.equal(x.toggleCollectionItem(UID, { kind: "move", ref: "ryu:web:302", label: "リュウ 強 波動拳" }), "added");
  assert.equal(x.toggleCollectionItem(UID, { kind: "video", ref: "abc", label: "動画" }), "added");
  assert.equal(x.readCollection(UID).length, 2);
  assert.equal(x.toggleCollectionItem(UID, { kind: "move", ref: "ryu:web:302", label: "x" }), "removed");
  assert.equal(x.readCollection(UID).length, 1);
  assert.deepEqual(x.readCollection("guest"), []);
  assert.ok(!Object.keys(data).some((k) => k.endsWith("favorite_characters")));
});

test("pages are Preview-gated and no network/DB in the module", () => {
  assert.doesNotMatch(src, /fetch\(|supabase|XMLHttpRequest/);
  assert.match(readFileSync(new URL("../src/app/me/collection/page.tsx", import.meta.url), "utf8"), /assertAnalysisPreview\(\)/);
});

test("collection button: reports every outcome, never renders silently on identity error, storage contract untouched", () => {
  const btn = readFileSync(new URL("../src/components/add-to-collection-button.tsx", import.meta.url), "utf8");
  assert.match(btn, /role="status"/);
  assert.match(btn, /aria-live="polite"/);
  assert.match(btn, /state\.status === "error"/, "identity error must be surfaced, not hidden");
  for (const m of ["追加しました", "外しました", "保存できませんでした"]) assert.ok(btn.includes(m), m);
  assert.match(btn, /toggleCollectionItem\(owner, \{ kind, ref: refId, label \}\)/, "same toggle call and arguments as before");
  assert.doesNotMatch(btn, /fetch\(|supabase|localStorage/, "button must not touch storage or network directly");
});
