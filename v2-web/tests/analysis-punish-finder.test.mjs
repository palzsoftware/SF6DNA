import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { parseFrameValue, parseHitFrame, parseWindows, parseCorrections, parseCost } from "../src/lib/analysis/frame-parse.mjs";
import { findPunishes, listUnsafeMoves, disadvantageOf, starterFromName, practiceFrom, exclusionReason, DEFAULT_ASSUMPTIONS } from "../src/lib/analysis/punish-finder.mjs";

const mv = (o) => ({ key: "x", name: "技", command: "5LP", commandModern: null, type: "NORMAL", attribute: "上", strength: null,
  cost: { sa: 0, od: false, ca: false, form: null, conditional: null }, startup: 4, block: { min: -1, max: -1 }, hit: { kind: "unknown" }, damage: 300, ...o });
const synthetic = () => ({ characters: {
  me: { slug: "me", name: "自分", moves: [
    mv({ key: "me:4", name: "立ち弱P", startup: 4, damage: 300 }),
    mv({ key: "me:9", name: "立ち中K（横蹴り）", startup: 9, damage: 700 }),
    mv({ key: "me:10", name: "立ち強P", startup: 10, damage: 800 }),
    mv({ key: "me:od", name: "OD 昇龍拳", type: "SPECIAL", startup: 6, damage: 1400, cost: { sa: 0, od: true, ca: false, form: null, conditional: null } }),
    mv({ key: "me:sa", name: "SA1 真空", type: "SUPER", startup: 7, damage: 2500, cost: { sa: 1, od: false, ca: false, form: null, conditional: null } }),
    mv({ key: "me:ca", name: "CA 真・昇龍拳", type: "SUPER", startup: 5, damage: 4000, cost: { sa: 3, od: false, ca: true, form: null, conditional: "体力25%以下で" } }),
    mv({ key: "me:air", name: "ジャンプ強P", type: "AIR", startup: 5 }),
    mv({ key: "me:throw", name: "投げ", attribute: "投", startup: 5, damage: 1200 }),
    mv({ key: "me:null", name: "不明", startup: null }),
    mv({ key: "me:form", name: "[強化]波動拳", type: "SPECIAL", startup: 6, cost: { sa: 0, od: false, ca: false, form: "強化", conditional: null } }),
    mv({ key: "me:cond", name: "[起き上がり時]リバーサル", type: "SPECIAL", startup: 8, cost: { sa: 0, od: false, ca: false, form: null, conditional: "起き上がり時に" } }),
  ] },
  opp: { slug: "opp", name: "相手", moves: [
    mv({ key: "opp:m9", name: "強 波動拳", type: "SPECIAL", block: { min: -9, max: -9 } }),
    mv({ key: "opp:range", name: "変動技", type: "SPECIAL", block: { min: -9, max: -4 } }),
    mv({ key: "opp:safe", name: "安全技", block: { min: 2, max: 2 } }),
    mv({ key: "opp:none", name: "不明技", block: null }),
  ] },
} });
const q = (o) => ({ attacker: "me", defender: "opp", defenderMoveKey: "opp:m9", ...o });
const keys = (r) => r.results.map((x) => x.key);

test("parseFrameValue: integers, ranges, footnotes, blanks are handled without guessing", () => {
  assert.deepEqual(parseFrameValue("-9"), { ok: true, min: -9, max: -9, note: false, raw: "-9" });
  assert.equal(parseFrameValue("-4～5").min, -4); assert.equal(parseFrameValue("-4～5").max, 5);
  assert.equal(parseFrameValue("-7～1").range, true);
  assert.equal(parseFrameValue("122※").min, 122); assert.equal(parseFrameValue("122※").note, true);
  assert.equal(parseFrameValue("－9").min, -9); // full-width minus
  for (const bad of ["※", "　", "ー", "", null, undefined, "6+0", "着地後3"]) assert.equal(parseFrameValue(bad).ok, false, String(bad));
});
test("parseHitFrame: D means knockdown, unknown stays unknown", () => {
  assert.deepEqual(parseHitFrame("D"), { kind: "down" });
  assert.equal(parseHitFrame("4").kind, "frame");
  assert.equal(parseHitFrame(null).kind, "unknown");
});
test("parseWindows / parseCorrections / parseCost read only what is written", () => {
  const w = parseWindows(["1-12F　完全無敵", "18-23F　空中判定", "パニッシュカウンター時以下の性能変化", "8-72F　空中判定"]);
  assert.deepEqual(w.map((x) => [x.from, x.to, x.kind]), [[1, 12, "full-invuln"], [18, 23, "airborne"], [8, 72, "airborne"]]);
  assert.deepEqual(parseCorrections(["始動補正20%", "コンボ補正20%", "※即時補正10%", "乗算補正15％"]).map((c) => [c.kind, c.percent]), [["starter", 20], ["combo", 20], ["immediate", 10], ["multiplier", 15]]);
  assert.equal(parseCorrections(["謎の補正"])[0].kind, "unparsed");
  assert.deepEqual(parseCost("SA2 真波掌撃（Lv1）", "21424 | 24214 ＋ LP"), { sa: 2, od: false, ca: false, form: null, conditional: null });
  assert.equal(parseCost("OD 昇龍拳", "626 ＋ LPMPHP").od, true);
  assert.equal(parseCost("CA 真・昇龍拳", "（体力25%以下で）23626").ca, true);
  assert.equal(parseCost("[電刃錬気]OD 波動拳", "236").form, "電刃錬気");
});

test("frame boundary: startup <= disadvantage is guaranteed, startup = disadvantage + 1 is not", () => {
  const r = findPunishes(synthetic(), q({}));
  const byKey = Object.fromEntries(r.results.map((x) => [x.key, x]));
  assert.equal(byKey["me:9"].tier, "GUARANTEED"); assert.equal(byKey["me:9"].margin, 0);
  assert.equal(byKey["me:4"].margin, 5);
  assert.ok(!byKey["me:10"], "10F cannot punish -9");
  assert.equal(r.infeasible >= 1, true);
});
test("variable block frame: guaranteed only for the smallest disadvantage; the rest is SITUATIONAL", () => {
  const r = findPunishes(synthetic(), q({ defenderMoveKey: "opp:range" }));
  const byKey = Object.fromEntries(r.results.map((x) => [x.key, x]));
  assert.equal(r.opponent.guaranteedDisadvantage, 4); assert.equal(r.opponent.bestCaseDisadvantage, 9); assert.equal(r.opponent.varies, true);
  assert.equal(byKey["me:4"].tier, "GUARANTEED"); // 4F <= 4F
  assert.equal(byKey["me:9"].tier, "SITUATIONAL"); // fits only at the worst-position block
  assert.ok(byKey["me:9"].reasons[0].includes("4"));
});
test("safe or unknown opponent moves return nothing (and say why)", () => {
  const safe = findPunishes(synthetic(), q({ defenderMoveKey: "opp:safe" }));
  assert.equal(safe.results.length, 0); assert.equal(safe.opponent.guaranteedDisadvantage, 0);
  const none = findPunishes(synthetic(), q({ defenderMoveKey: "opp:none" }));
  assert.equal(none.results.length, 0); assert.ok(none.warnings.some((w) => w.includes("ガード時フレーム")));
});
test("manual block frame overrides the move (e.g. the player observed -12)", () => {
  const r = findPunishes(synthetic(), { attacker: "me", defender: "opp", blockFrame: -12 });
  assert.equal(r.opponent.source, "manual");
  assert.ok(keys(r).includes("me:10"));
});

test("distance: only 'contact' is treated as 0F; other distances need approachFrames or stay UNVERIFIED", () => {
  const far = findPunishes(synthetic(), q({ distance: "far" }));
  assert.ok(far.results.every((x) => x.tier !== "GUARANTEED"));
  assert.ok(far.results.some((x) => x.tier === "DISTANCE_UNVERIFIED"));
  assert.ok(far.warnings.some((w) => w.includes("approachFrames")));
  const adj = findPunishes(synthetic(), q({ distance: "far", approachFrames: 4 }));
  const by = Object.fromEntries(adj.results.map((x) => [x.key, x]));
  assert.equal(by["me:4"].tier, "DISTANCE_ADJUSTED"); // 4+4 <= 9
  assert.equal(by["me:9"].tier, "DISTANCE_UNVERIFIED");
  assert.equal(by["me:9"].approachMargin, -4, "the selected approach is late; the move remains a candidate");
  assert.equal(adj.approachFrames, 4);
});

test("gauge: OD, SA and CA are not assumed affordable when the gauge is unspecified", () => {
  const unspecified = Object.fromEntries(findPunishes(synthetic(), q({})).results.map((x) => [x.key, x]));
  assert.equal(unspecified["me:od"].tier, "RESOURCE_UNVERIFIED");
  assert.equal(unspecified["me:sa"].tier, "RESOURCE_UNVERIFIED");
  assert.equal(unspecified["me:ca"].tier, "CONDITION_NOT_MET");
  const rich = Object.fromEntries(findPunishes(synthetic(), q({ gauge: { driveBars: 3, saStocks: 3, healthPercent: 20 } })).results.map((x) => [x.key, x]));
  assert.equal(rich["me:od"].tier, "RESOURCE_UNVERIFIED"); assert.equal(rich["me:sa"].tier, "GUARANTEED"); assert.equal(rich["me:ca"].tier, "GUARANTEED");
  const lowSa = Object.fromEntries(findPunishes(synthetic(), q({ gauge: { driveBars: 0, saStocks: 0, healthPercent: 90 } })).results.map((x) => [x.key, x]));
  assert.equal(lowSa["me:od"].tier, "RESOURCE_UNVERIFIED"); assert.equal(lowSa["me:ca"].tier, "CONDITION_NOT_MET");
  assert.ok(lowSa["me:od"].reasons.join("").includes("未確認") || lowSa["me:od"].reasons.join("").includes("現在0本"));
  assert.ok(findPunishes(synthetic(), q({})).assumptions.unverified.some((u) => u.includes("OD")));
});
test("exclusions: air, null startup, forms and conditional inputs never appear; settings can drop OD / super", () => {
  const r = findPunishes(synthetic(), q({}));
  for (const k of ["me:air", "me:null", "me:form", "me:cond"]) assert.ok(!keys(r).includes(k), k);
  assert.ok(r.excluded.some((e) => e.key === "me:form" && e.reason.includes("状態")));
  assert.ok(findPunishes(synthetic(), q({ activeForms: ["強化"] })).results.some((x) => x.key === "me:form"));
  assert.ok(findPunishes(synthetic(), q({ includeAir: true })).results.some((x) => x.key === "me:air"));
  assert.ok(!findPunishes(synthetic(), q({ includeOd: false })).results.some((x) => x.key === "me:od"));
  assert.ok(!findPunishes(synthetic(), q({ includeSuper: false })).results.some((x) => x.key === "me:sa"));
});
test("throws are flagged as contact-only with an explicit 'no range data' note", () => {
  const t = findPunishes(synthetic(), q({})).results.find((x) => x.key === "me:throw");
  assert.ok(t.tags.includes("throw")); assert.ok(t.reasons.some((x) => x.includes("投げ間合い")));
});
test("sorting: default = tier then damage; startup and margin sorts are stable", () => {
  const d = findPunishes(synthetic(), q({ gauge: { driveBars: 1, saStocks: 3, healthPercent: 10 } }));
  assert.equal(d.results[0].key, "me:ca"); // highest damage among guaranteed
  const s = findPunishes(synthetic(), q({ sort: "startup", gauge: { driveBars: 1, saStocks: 3, healthPercent: 10 } }));
  assert.equal(s.results[0].startup, 4);
  const m = findPunishes(synthetic(), q({ sort: "margin" }));
  assert.ok(m.results[0].margin >= m.results[m.results.length - 1].margin);
});
test("unknown characters and moves fail loudly", () => {
  assert.throws(() => findPunishes(synthetic(), { attacker: "zzz", defender: "opp", blockFrame: -5 }), /unknown character/);
  assert.throws(() => findPunishes(synthetic(), q({ defenderMoveKey: "nope" })), /unknown opponent move/);
  assert.throws(() => findPunishes(synthetic(), { attacker: "me", defender: "opp" }), /required/);
});
test("starterFromName matches the product's normalizeStarter shape", () => {
  assert.equal(starterFromName("立ち中K（横蹴り）"), "5中K");
  assert.equal(starterFromName("しゃがみ弱P（ジャブ）"), "2弱P");
  assert.equal(starterFromName("弱 昇龍拳"), null);
  assert.equal(disadvantageOf(null), null);
});
test("practiceFrom links one result to the existing 15-minute 'punish' menu without claiming game facts", () => {
  const r = findPunishes(synthetic(), q({}));
  const p = practiceFrom(r.results[0], r.opponent);
  assert.equal(p.menuId, "punish"); assert.equal(p.steps.length, 4);
  assert.ok(p.success.includes("公式の目標値ではありません")); assert.ok(p.unverified.length > 0);
  assert.equal(practiceFrom(null, r.opponent), null);
});

// ---- real data (official TXT, captured 2026-10-23) --------------------------------------------------------------
import { buildFrameIndex } from "../src/lib/analysis/build-frame-index.mjs";
const real = buildFrameIndex(JSON.parse(fs.readFileSync(new URL("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json", import.meta.url), "utf8")), JSON.parse(fs.readFileSync(new URL("../src/data/character-videos/character-ids.json", import.meta.url), "utf8")));
test("real data: all 32 characters are present and key numbers match the official table", { skip: !real }, () => {
  assert.equal(Object.keys(real.characters).length, 32);
  assert.equal(real.moveCount + real.held.length, 2673); // 8 evidence-based conflicting supplementary rows are held, never deleted
  const ryu = real.characters.ryu.moves;
  const get = (k) => ryu.find((m) => m.key === k);
  assert.equal(get("ryu:web:302").name, "強 波動拳"); assert.deepEqual(get("ryu:web:302").block, { min: -9, max: -9 });
  assert.equal(get("ryu:web:100").startup, 4);
  assert.equal(get("ryu:web:306").startup, 5); assert.equal(get("ryu:web:306").cost.od, false);
  assert.equal(get("ryu:web:309").cost.od, true);
  assert.equal(get("ryu:web:400").cost.sa, 1);
  assert.equal(get("ryu:web:409").cost.ca, true);
  assert.equal(real.characters["dee-jay"].moves.length > 0, true);
});
test("real data: Ryu vs Ryu 強 波動拳 (-9F) — standing LP/LK/MP/MK punish, HP (10F) does not", { skip: !real }, () => {
  const r = findPunishes(real, { attacker: "ryu", defender: "ryu", defenderMoveKey: "ryu:web:302", gauge: { driveBars: 6, saStocks: 3, healthPercent: 100 } });
  const names = r.results.map((x) => x.name);
  for (const n of ["立ち弱P（ジャブ）", "立ち弱K（ローキック）", "立ち中P（鉤突き）", "立ち中K（横蹴り）"]) assert.ok(names.includes(n), n);
  assert.ok(!names.includes("立ち強P（正拳突き）"), "10F > 9F");
  assert.ok(r.results.every((x) => x.startup <= 9 || x.tier === "SITUATIONAL"));
  const shoryu = r.results.find((x) => x.key === "ryu:web:306");
  assert.equal(shoryu.tier, "GUARANTEED");
  assert.equal(r.results.find((x) => x.key === "ryu:web:408").tier, "GUARANTEED", "SA3 (5F) with 3 stocks");
  assert.equal(r.results.find((x) => x.key === "ryu:web:409").tier, "CONDITION_NOT_MET", "CA needs health <= 25%");
  const low = findPunishes(real, { attacker: "ryu", defender: "ryu", defenderMoveKey: "ryu:web:302", gauge: { driveBars: 0, saStocks: 0, healthPercent: 100 } });
  assert.equal(low.results.find((x) => x.key === "ryu:web:408").tier, "RESOURCE_SHORT");
  assert.equal(low.results.find((x) => x.key === "ryu:web:309").tier, "RESOURCE_UNVERIFIED", "OD cost remains unverified");
});
test("real data: every unsafe move of every character resolves without throwing", { skip: !real }, () => {
  let total = 0;
  for (const [slug, ch] of Object.entries(real.characters)) {
    const unsafe = listUnsafeMoves(real, slug);
    for (const u of unsafe.slice(0, 5)) {
      const r = findPunishes(real, { attacker: "ken", defender: slug, defenderMoveKey: u.key });
      total++;
      for (const x of r.results) assert.ok(Number.isInteger(x.startup) && x.startup >= 0);
    }
  }
  assert.ok(total > 100);
});
test("defaults are frozen so callers cannot mutate shared assumptions", () => {
  assert.throws(() => { "use strict"; DEFAULT_ASSUMPTIONS.odDriveBars = 9; });
  assert.equal(exclusionReason(mv({ type: "PARRY" })), "移動・パリィ系は確反の対象外");
});

test("parseCost reads 【形態】 prefixes like [形態]: state, OD and SA cost are not lost", () => {
  assert.deepEqual(parseCost("【ライトニングビースト】 SA1 シャウトオブアース", "23626 | 26236 + LP | MP | HP"), { sa: 1, od: false, ca: false, form: "ライトニングビースト", conditional: null });
  const od = parseCost("【気流強化】 OD スピニング・ミキサー", "214 ＋ KK");
  assert.equal(od.od, true); assert.equal(od.form, "気流強化");
  assert.equal(parseCost("【ライトニングビースト】OD エレクトリックサンダー", "x").od, true, "no space after the bracket");
  assert.deepEqual(parseCost("[強化] 波動拳", "236 ＋ P"), { sa: 0, od: false, ca: false, form: "強化", conditional: null }, "existing [ ] form unchanged");
  assert.deepEqual(parseCost("立ち中P （ビーストチョップ）", "MP"), { sa: 0, od: false, ca: false, form: null, conditional: null }, "a move without a prefix is unchanged");
});
