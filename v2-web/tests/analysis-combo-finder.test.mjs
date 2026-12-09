import baseTest from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createComboFinder, parseCondition, patchOf, difficultyHint, stepCount, toSearchSource, coverage, punishToComboQuery } from "../src/lib/analysis/combo-finder.mjs";

// The REAL Ver.1.0 combo search (read only; Node strips the TypeScript types).
// Set SF6DNA_PRODUCT_DIR to another checkout's v2-web/src/lib if needed. If the product file is missing, the tests that need it are skipped.
const libDir = (process.env.SF6DNA_PRODUCT_DIR ?? "C:/Users/user/Desktop/SF6DNA-V1-RC-20261125/v2-web/src/lib").replace(/\\/g, "/");
let product = null;
try { product = await import(`file:///${libDir}/combo-search.ts`); } catch { product = null; }
const finder = product ? createComboFinder(product) : null;
const cardsPath = `${libDir}/strategy-research-cards-20261118.json`;
const real = fs.existsSync(cardsPath) ? JSON.parse(fs.readFileSync(cardsPath, "utf8")) : null;
const needsProduct = { skip: !product };
const test = (name, opts, fn) => (typeof opts === "function" ? baseTest(name, product ? {} : needsProduct.skip && /search|extension|missing|real data/.test(name) ? needsProduct : {}, opts) : baseTest(name, { ...opts, skip: opts.skip || !product }, fn));

const card = (o) => ({ id: "c", characterSlug: "ryu", category: "combo", title: "中K始動", controlLabel: "クラシック（資料表記）", commandRaw: "2中K→強昇龍拳", commandJapanese: "", description: "", condition: "中央／近距離",
  position: "未確認", reportedStats: { damage: null, drive: null, sa: null }, verifiedStats: {}, referenceVersion: "2026-08-03 Year4", caution: null, referenceNotice: "参考攻略・実機未検証", ...o });

test("parseCondition tags only recognised words and keeps the rest as written", () => {
  const c = parseCondition("中央／近距離／バヤニなし／SA3使用／カウンター確認");
  const ids = c.tags.map((t) => `${t.group}:${t.id}`);
  for (const id of ["position:center", "distance:near", "resource:sa3", "state:counter"]) assert.ok(ids.includes(id), id);
  assert.ok(c.rest.includes("バヤニなし")); // unknown state words are never dropped
  assert.equal(c.raw, "中央／近距離／バヤニなし／SA3使用／カウンター確認");
  assert.deepEqual(parseCondition(null).tags, []);
});
test("patchOf: reference date is shown but never presented as a confirmed Patch", () => {
  assert.equal(patchOf(card({})).referenceDate, "2026-08-03");
  assert.equal(patchOf(card({})).confirmed, false);
  assert.ok(patchOf(card({})).label.includes("未確認"));
  assert.equal(patchOf(card({ referenceVersion: "" })).referenceDate, null);
  assert.equal(patchOf(card({ verifiedStats: { damage: 2000 } })).confirmed, true);
});
test("difficultyHint: only explicit words; absence is 'unknown', not 'easy'", () => {
  assert.equal(difficultyHint(card({})).level, "unknown");
  const h = difficultyHint(card({ commandRaw: "2弱P→目押し中K→ディレイ昇龍拳" }));
  assert.equal(h.level, "needs-practice"); assert.deepEqual(h.words.map((w) => w.id).sort(), ["delay", "link"]);
  assert.equal(stepCount(card({})), 2);
});
test("toSearchSource prefers verified numbers over reported, and keeps null when neither exists", () => {
  assert.equal(toSearchSource(card({ reportedStats: { damage: 1000 } })).damage, 1000);
  assert.equal(toSearchSource(card({ reportedStats: { damage: 1000 }, verifiedStats: { damage: 1100 } })).damage, 1100);
  assert.equal(toSearchSource(card({})).damage, null);
});
test("search reuses the product filters (starter / hit / drive / sa / damage sort) unchanged", () => {
  const cards = [
    card({ id: "a", title: "2中K PC", reportedStats: { damage: 3000, drive: 2, sa: 0 }, condition: "画面端／パニッシュカウンター" }),
    card({ id: "b", title: "5中P", commandRaw: "5中P→波動拳", reportedStats: { damage: 1800, drive: 0, sa: 0 } }),
    card({ id: "c", title: "J強K", commandRaw: "J強K→2中P", reportedStats: { damage: null, drive: null, sa: null } }),
    card({ id: "d", category: "setplay", title: "起き攻め" }),
  ];
  const all = finder.search(cards, {});
  assert.equal(all.total, 3); assert.equal(all.count, 3); // setplay excluded
  assert.deepEqual(finder.search(cards, { sort: "damage-desc" }).results.map((r) => r.id), ["a", "b", "c"]); // null damage last
  assert.deepEqual(finder.search(cards, { drive: "0" }).results.map((r) => r.id), ["b"]);
  assert.deepEqual(finder.search(cards, { hit: "pc" }).results.map((r) => r.id), ["a"]);
  assert.deepEqual(finder.search(cards, { starter: "2中K" }).results.map((r) => r.id), ["a"]);
  assert.deepEqual(finder.search(cards, { requireNumbers: true }).results.map((r) => r.id).sort(), ["a", "b"]);
  assert.deepEqual(finder.search(cards, { conditionTag: "position:corner" }).results.map((r) => r.id), ["a"]);
});
test("position falls back to the condition text only when the product could not read it, and says so", () => {
  const r = finder.search([card({ id: "p", condition: "中央／近距離" }), card({ id: "q", condition: "端" }), card({ id: "r", condition: "先端が当たる距離" }), card({ id: "s", condition: "画面端／PC" }), card({ id: "t", condition: "中央・端どちらも" })], {});
  const by = Object.fromEntries(r.results.map((x) => [x.id, x]));
  assert.deepEqual([by.p.facets.position, by.p.positionSource], ["center", "condition-text"]);
  assert.deepEqual([by.q.facets.position, by.q.positionSource], ["corner", "condition-text"]);
  assert.equal(by.r.facets.position, "unknown", "先端 is not a corner");
  assert.deepEqual([by.s.facets.position, by.s.positionSource], ["corner", "product"]);
  assert.equal(by.t.facets.position, "unknown", "both center and corner written -> not guessed");
  assert.deepEqual(finder.search([card({ id: "p", condition: "中央" })], { position: "center" }).results.map((x) => x.id), ["p"]);
});
test("extension filters: difficulty, patch date, character", () => {
  const cards = [card({ id: "a", commandRaw: "2弱P→目押し中K" }), card({ id: "b", referenceVersion: "2026-09-10", characterSlug: "ken" })];
  assert.deepEqual(finder.search(cards, { difficulty: "needs-practice" }).results.map((r) => r.id), ["a"]);
  assert.deepEqual(finder.search(cards, { patchDate: "2026-09-10" }).results.map((r) => r.id), ["b"]);
  assert.deepEqual(finder.search(cards, { character: "ken" }).results.map((r) => r.id), ["b"]);
});
test("missing fields are reported per card and as coverage", () => {
  const r = finder.search([card({ id: "a" })], {});
  assert.ok(r.results[0].missing.includes("damage")); assert.equal(r.results[0].damageSource, null);
  assert.equal(r.coverage.withDamage, 0); assert.equal(r.coverage.patchConfirmed, 0);
  assert.equal(coverage([]).total, 0);
});
test("punish -> combo link preselects PC but is only a filter", () => {
  const q = punishToComboQuery({ comboStarter: "5中K" }, "ryu");
  assert.deepEqual([q.character, q.starter, q.hit], ["ryu", "5中K", "pc"]);
  assert.ok(q.note.includes("保証ではありません"));
  assert.equal(punishToComboQuery({ comboStarter: null }, "ken").starter, "all");
});

test("real data: 96 combo cards over 32 characters; coverage numbers are what the cards actually hold", { skip: !real }, () => {
  const r = finder.search(real, {});
  assert.equal(r.total, 96);
  assert.equal(new Set(r.results.map((x) => x.characterSlug)).size, 32);
  assert.equal(r.coverage.withDamage, 6); assert.equal(r.coverage.withDrive, 3); assert.equal(r.coverage.withSa, 3);
  assert.equal(r.coverage.patchConfirmed, 0, "no card has verified stats -> no Patch is confirmed");
  assert.ok(r.results.every((x) => x.patch.confirmed === false));
  assert.ok(r.results.every((x) => x.notice));
  assert.ok(r.coverage.withPatchDate >= 90);
});

import { normalizeFirstStepToken } from "../src/lib/analysis/combo-finder.mjs";
test("normalizeFirstStepToken strips only hit-type / Drive Rush decoration and the 屈 spelling", () => {
  const n = (x) => normalizeFirstStepToken(x);
  assert.deepEqual(n("屈中P PC"), { token: "しゃがみ中P", flags: ["pc"], changed: true });
  assert.deepEqual(n("(DR)しゃがみ弱P"), { token: "しゃがみ弱P", flags: ["drive-rush"], changed: true });
  assert.deepEqual(n("ドライブラッシュ しゃがみ中P"), { token: "しゃがみ中P", flags: ["drive-rush"], changed: true });
  assert.equal(n("OD無影蹴ヒット").token, "OD無影蹴");
  assert.equal(n("立ち中P CH").token, "立ち中P");
  // nothing else is touched or guessed
  for (const x of ["しゃがみ強", "6強K", "SA3", "DI壁やられ", "強昇龍拳"]) assert.deepEqual(n(x), { token: x, flags: [], changed: false }, x);
  assert.deepEqual(n(undefined), { token: "", flags: [], changed: false });
});
