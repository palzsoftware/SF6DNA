import { buildFrameIndex } from "../src/lib/analysis/build-frame-index.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { calculateCombo, verifyRuleset, resolveToken, parseComboString, minGuaranteePercent, practiceFromCombo, STATUS } from "../src/lib/analysis/combo-calc.mjs";

const mv = (o) => ({ key: "x", name: "技", command: "5LP", type: "NORMAL", attribute: "上", strength: null, cost: { sa: 0, od: false, ca: false, form: null, conditional: null }, startup: 4, block: null, damage: 300, damageNote: false, corrections: [], notes: [], ...o });
const idx = () => ({ characters: { me: { slug: "me", name: "自分", moves: [
  mv({ key: "me:5mk", name: "立ち中K（横蹴り）", damage: 700 }),
  mv({ key: "me:2lp", name: "しゃがみ弱P（ジャブ）", damage: 300 }),
  mv({ key: "me:hp", name: "強 昇龍拳", type: "SPECIAL", damage: 1400, corrections: [{ kind: "starter", percent: 20, text: "始動補正20%" }] }),
  mv({ key: "me:od", name: "OD 昇龍拳", type: "SPECIAL", damage: 1600, cost: { sa: 0, od: true, ca: false, form: null, conditional: null } }),
  mv({ key: "me:sa", name: "SA1 真空波動拳", type: "SUPER", damage: 2000, cost: { sa: 1, od: false, ca: false, form: null, conditional: null }, notes: ["最低保障ダメージ30％"] }),
  mv({ key: "me:ca", name: "CA 真・昇龍拳", type: "SUPER", damage: 4000, cost: { sa: 3, od: false, ca: true, form: null, conditional: "体力25%以下で" } }),
  mv({ key: "me:cond", name: "条件つき技", damage: 1200, damageNote: true }),
  mv({ key: "me:nodmg", name: "ダメージ無し技", damage: null }),
  mv({ key: "me:form", name: "[強化]波動拳", type: "SPECIAL", damage: 900, cost: { sa: 0, od: false, ca: false, form: "強化", conditional: null } }),
  mv({ key: "me:form2", name: "波動拳", type: "SPECIAL", damage: 800 }),
] } } });
const steps = (...k) => k.map((moveKey) => ({ moveKey }));

test("no ruleset: only the official base damages are summed, and the result says it is an upper bound", () => {
  const r = calculateCombo(idx(), { character: "me", steps: steps("me:5mk", "me:hp") });
  assert.equal(r.status, STATUS.UNSCALED_ONLY); assert.equal(r.baseTotal, 2100); assert.equal(r.total, 2100);
  assert.ok(r.totalKind.includes("上限値")); assert.ok(r.warnings.some((w) => w.includes("補正は適用していません")));
  assert.equal(r.steps.every((s) => s.damage === null), true);
  assert.ok(r.unverified.includes("ヒットごとの補正率"));
  assert.deepEqual(r.officialCorrectionNotes.map((n) => [n.move, n.text, n.percent]), [["強 昇龍拳", "始動補正20%", 20]]);
});
test("user ruleset: exact mechanism, labelled unverified, per-hit curve repeats its last value", () => {
  const rs = { id: "t1", label: "テスト補正表", hitScalingPercent: [100, 100, 80, 70], rounding: "floor" };
  const r = calculateCombo(idx(), { character: "me", steps: steps("me:2lp", "me:2lp", "me:5mk", "me:hp", "me:hp") }, rs);
  assert.equal(r.status, STATUS.USER_RULESET);
  assert.deepEqual(r.steps.map((s) => s.damage), [300, 300, 560, 980, 980]); // 700*.8, 1400*.7, then 70% repeats
  assert.equal(r.total, 3120); assert.ok(r.totalKind.includes("未検証")); assert.ok(r.warnings.some((w) => w.includes("まだ検証されていません")));
  assert.equal(r.ruleset.hitScalingPercent.length, 4);
});
test("starterPercent applies to hits after the first only, rounding mode is honoured", () => {
  const rs = { hitScalingPercent: [100], starterPercent: 85, rounding: "ceil" };
  const r = calculateCombo(idx(), { character: "me", steps: steps("me:2lp", "me:5mk") }, rs);
  assert.deepEqual(r.steps.map((s) => s.damage), [300, 595]); // 700*0.85 = 595 exactly
  const odd = calculateCombo(idx(), { character: "me", steps: steps("me:2lp", "me:2lp") }, { hitScalingPercent: [100], starterPercent: 33, rounding: "floor" });
  assert.equal(odd.steps[1].damage, 99);
  assert.equal(calculateCombo(idx(), { character: "me", steps: steps("me:2lp", "me:2lp") }, { hitScalingPercent: [100], starterPercent: 33, rounding: "ceil" }).steps[1].damage, 99);
  assert.equal(calculateCombo(idx(), { character: "me", steps: steps("me:5mk", "me:5mk") }, { hitScalingPercent: [100], starterPercent: 33, rounding: "round" }).steps[1].damage, 231);
});
test("rounding is exact for percentages that are not representable in binary floating point", () => {
  const i = { characters: { me: { slug: "me", name: "自分", moves: [mv({ key: "a", name: "A", damage: 100 }), mv({ key: "b", name: "B", damage: 100 })] } } };
  const ceil = calculateCombo(i, { character: "me", steps: steps("a", "b") }, { hitScalingPercent: [100], starterPercent: 7, rounding: "ceil" });
  assert.equal(ceil.steps[1].damage, 7, "100 * 7% must be exactly 7, not 8");
  const fl = calculateCombo(i, { character: "me", steps: steps("a", "b") }, { hitScalingPercent: [100], starterPercent: 29, rounding: "floor" });
  assert.equal(fl.steps[1].damage, 29);
});
test("official super minimum guarantee floors a heavily scaled super", () => {
  const r = calculateCombo(idx(), { character: "me", steps: steps("me:5mk", "me:sa") }, { hitScalingPercent: [100, 10] });
  assert.equal(r.steps[1].damage, 600); assert.equal(r.steps[1].floored, true); // 2000*10% = 200 < 30% of 2000
  assert.equal(minGuaranteePercent(mv({ notes: ["最低保障ダメージ50%"] })), 50); assert.equal(minGuaranteePercent(mv({})), null);
  const noFloor = calculateCombo(idx(), { character: "me", steps: steps("me:5mk", "me:hp") }, { hitScalingPercent: [100, 10] });
  assert.equal(noFloor.steps[1].floored, undefined); assert.equal(noFloor.steps[1].damage, 140); // non-super: no invented floor
});
test("missing or conditional damage is flagged, never filled in; manual damage is labelled as manual", () => {
  const r = calculateCombo(idx(), { character: "me", steps: [{ moveKey: "me:nodmg" }, { moveKey: "me:cond" }, { label: "メモ技", damage: 500 }] });
  assert.equal(r.complete, false); assert.equal(r.baseTotal, 1700);
  assert.ok(r.warnings.some((w) => w.includes("基礎ダメージが公式データにありません")));
  assert.ok(r.warnings.some((w) => w.includes("条件つきの値")));
  assert.equal(r.steps[2].baseSource, "manual");
  assert.equal(calculateCombo(idx(), { character: "me", steps: [{ moveKey: "me:nodmg" }] }, { hitScalingPercent: [100] }).complete, false);
});
test("gauge: SA/OD/CA needs are computed; unspecified gauge is never assumed enough", () => {
  const r = calculateCombo(idx(), { character: "me", steps: steps("me:5mk", "me:od", "me:sa", "me:ca") });
  // CHANGED (phase5 C05): OD cost without per-move evidence is unknown (null), no longer assumed to be 1 bar.
  assert.deepEqual([r.gauge.need.saStocks, r.gauge.need.driveBars, r.gauge.need.driveBarsAssumed, r.gauge.need.driveBarsStatus], [4, null, false, "unknown"]);
  assert.equal(r.gauge.complete, false);
  const poor = calculateCombo(idx(), { character: "me", steps: steps("me:od", "me:sa"), gauge: { driveBars: 0, saStocks: 0 } });
  assert.equal(poor.gauge.ok, false); assert.ok(poor.gauge.issues.some((i) => i.kind === "sa" && i.level === "short"));
  const rich = calculateCombo(idx(), { character: "me", steps: steps("me:od", "me:sa", "me:ca"), gauge: { driveBars: 2, saStocks: 4, healthPercent: 20 } });
  assert.equal(rich.gauge.ok, true);
  assert.equal(calculateCombo(idx(), { character: "me", steps: steps("me:ca"), gauge: { saStocks: 3, driveBars: 0, healthPercent: 80 } }).gauge.ok, false);
});
test("resolveToken: exact only; ambiguity lists candidates instead of guessing", () => {
  assert.equal(resolveToken(idx(), "me", "5中K").move.key, "me:5mk");
  assert.equal(resolveToken(idx(), "me", "2弱P").move.key, "me:2lp");
  assert.equal(resolveToken(idx(), "me", "強昇龍拳").move.key, "me:hp");
  assert.equal(resolveToken(idx(), "me", "波動拳").move.key, "me:form2", "form variants do not hijack the plain name");
  const miss = resolveToken(idx(), "me", "謎の技");
  assert.deepEqual([miss.ok, miss.reason], [false, "not-found"]);
  const part = resolveToken(idx(), "me", "昇龍拳");
  assert.equal(part.ok, false); assert.equal(part.reason, "ambiguous"); assert.ok(part.candidates.length >= 2);
  const parsed = parseComboString(idx(), "me", "2弱P→5中K→謎の技→強昇龍拳");
  assert.equal(parsed.steps.length, 4); assert.equal(parsed.unresolved.length, 1); assert.equal(parsed.steps[2].unresolved, true);
  assert.throws(() => resolveToken(idx(), "zzz", "5中K"), /unknown character/);
});
test("verifyRuleset: exact matches over enough starters -> CANDIDATE (never VERIFIED automatically); mismatches -> REJECT", () => {
  const rs = { hitScalingPercent: [100, 100, 80], rounding: "floor" };
  const mk = (id, ks, extra = 0) => ({ id, character: "me", steps: steps(...ks), observedDamage: calculateCombo(idx(), { character: "me", steps: steps(...ks) }, rs).total + extra });
  const good = [];
  for (let i = 0; i < 12; i++) good.push(mk(`g${i}`, [["me:2lp", "me:5mk", "me:hp"], ["me:5mk", "me:hp"], ["me:hp", "me:5mk"]][i % 3]));
  const ok = verifyRuleset(idx(), rs, good);
  assert.equal(ok.recommendation, "CANDIDATE"); assert.equal(ok.mismatches.length, 0); assert.ok(ok.note.includes("自動では付きません"));
  const few = verifyRuleset(idx(), rs, good.slice(0, 3));
  assert.equal(few.recommendation, "NEED_MORE_OBSERVATIONS");
  const bad = verifyRuleset(idx(), rs, [...good, mk("bad", ["me:5mk", "me:hp"], 7)]);
  assert.equal(bad.recommendation, "REJECT_OR_ADJUST"); assert.equal(bad.mismatches[0].diff, -7);
  // CHANGED (phase5 C03): a caller-supplied status:"VERIFIED" is no longer accepted; it needs an approval record (see audit-phase5 tests).
  assert.equal(calculateCombo(idx(), { character: "me", steps: steps("me:5mk") }, { ...rs, status: "VERIFIED" }).status, STATUS.USER_RULESET);
});
test("practiceFromCombo names the gauge precondition and the verification gap", () => {
  const r = calculateCombo(idx(), { character: "me", steps: steps("me:5mk", "me:od", "me:sa") });
  const p = practiceFromCombo(r);
  assert.equal(p.menuId, "execution"); assert.ok(p.steps[0].includes("SAゲージ1本")); assert.ok(p.steps[0].includes("消費量が未確認"));  // CHANGED (phase5 C05): wording follows the unknown-OD-cost contract
  assert.ok(p.verify.includes("未検証")); assert.ok(p.success.includes("公式の目標値ではありません"));
});

const indexPath = "__product__";
const real = buildFrameIndex(JSON.parse(fs.readFileSync(new URL("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json", import.meta.url), "utf8")), JSON.parse(fs.readFileSync(new URL("../src/data/character-videos/character-ids.json", import.meta.url), "utf8")));
test("real data: Ryu normals and specials resolve; official minimum-guarantee notes are read from the table", { skip: !real }, () => {
  const p = parseComboString(real, "ryu", "しゃがみ弱P→立ち中K→強昇龍拳");
  assert.equal(p.unresolved.length, 0, JSON.stringify(p.unresolved));
  const r = calculateCombo(real, { character: "ryu", steps: p.steps });
  assert.equal(r.steps.length, 3); assert.ok(r.baseTotal > 0); assert.equal(r.steps[2].name, "強 昇龍拳");
  const sa3 = real.characters.ryu.moves.find((m) => m.key === "ryu:web:408");
  assert.ok(minGuaranteePercent(sa3) !== null, "SA3 note carries 最低保障ダメージ");
  const withCurve = calculateCombo(real, { character: "ryu", steps: [...p.steps, { moveKey: "ryu:web:408" }], gauge: { saStocks: 3 } }, { hitScalingPercent: [100, 100, 80, 10] });
  assert.equal(withCurve.steps[3].floored, true);
  assert.equal(withCurve.gauge.ok, true);
});

test("hostile character keys are unknown characters, not inherited properties; steps must be an array", () => {
  const index = buildFrameIndex({}, { characters: { me: { name: "自分", id: 1 } } });
  for (const bad of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
    assert.equal(index.characters[bad], undefined, bad);
    assert.throws(() => calculateCombo(index, { character: bad, steps: [{ damage: 100 }] }), /unknown character/, bad);
  }
  assert.throws(() => calculateCombo(index, { character: "me" }), /steps must be an array/);
  assert.equal(calculateCombo(index, { character: "me", steps: [{ damage: 100 }] }).status, "UNSCALED_ONLY");
});
