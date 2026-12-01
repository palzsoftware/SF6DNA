import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/diagnosis-option-labels.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const loaded = { exports: {} };
new Function("module", "exports", js)(loaded, loaded.exports);
const { SELF_CHECK_LABELS, conciseOptionLabel } = loaded.exports;

const VALUES = ["good", "sometimes", "weak", "unknown"];
// 開発DBの improvement-check 12問・comprehensive-check 前半10問で使われているスコア項目（V70で確認）
const EXPECTED_KEYS = ["anti_air", "drive_rush_defense", "impact_response", "punish", "defense", "offense", "meter", "matchup", "execution", "neutral", "corner_defense", "decision"];

test("Every self-check score key has four distinct concrete answers", () => {
  assert.deepEqual(Object.keys(SELF_CHECK_LABELS).sort(), [...EXPECTED_KEYS].sort());
  for (const key of EXPECTED_KEYS) {
    const labels = SELF_CHECK_LABELS[key];
    assert.deepEqual(Object.keys(labels).sort(), [...VALUES].sort());
    assert.equal(new Set(Object.values(labels)).size, 4, key);
    for (const text of Object.values(labels)) {
      assert.ok(text.length >= 10 && text.length <= 48, `${key}: ${text}`);
      assert.doesNotMatch(text, /^(安定してできる|時々できる|苦手)$/);
    }
  }
});

test("Anti-air answers follow the player-specified wording", () => {
  const air = SELF_CHECK_LABELS.anti_air;
  assert.match(air.good, /対空技.*落とせる/);
  assert.match(air.sometimes, /意識しているときは落とせる/);
  assert.match(air.weak, /コマンドをミス/);
  assert.match(air.unknown, /意識したことがない/);
});

test("Labels are resolved by score key and value; unknown inputs keep the original label", () => {
  assert.equal(conciseOptionLabel({ anti_air: 0 }, "good", "安定してできる"), SELF_CHECK_LABELS.anti_air.good);
  assert.equal(conciseOptionLabel({ meter: 3 }, "unknown", "x"), SELF_CHECK_LABELS.meter.unknown);
  assert.equal(conciseOptionLabel({ anti_air: 0 }, "a", "遠距離"), "遠距離");
  assert.equal(conciseOptionLabel({ style_rush: 2 }, "good", "元の文"), "元の文");
  assert.equal(conciseOptionLabel({}, "good", "元の文"), "元の文");
});

test("Diagnosis loader changes only the label; id, value, scorePayload and order stay as stored", () => {
  const loader = readFileSync(new URL("../src/lib/diagnosis.ts", import.meta.url), "utf8");
  assert.match(loader, /label: conciseOptionLabel\(scorePayload, String\(option\.value\), String\(option\.label\), /);
  assert.match(loader, /value: String\(option\.value\),/);
  assert.match(loader, /scorePayload,\r?\n/);
  assert.match(loader, /displayOrder: Number\(option\.display_order \?\? 0\)/);
});

test("Runner shows the options before the long help text", () => {
  const runner = readFileSync(new URL("../src/components/diagnosis-runner.tsx", import.meta.url), "utf8");
  const options = runner.indexOf('className="diagnosis-options"');
  const help = runner.indexOf("diagnosis-help");
  assert.ok(options > 0 && help > options, "help text must follow the answer options");
});

test("5-way: input_issue gets its own cause label for the four questions, scoring fields untouched", () => {
  const { INPUT_ISSUE_VALUE, INPUT_ISSUE_LABELS, WEAK_WHEN_INPUT_ISSUE_LABELS } = loaded.exports;
  assert.equal(INPUT_ISSUE_VALUE, "input_issue");
  assert.deepEqual(Object.keys(INPUT_ISSUE_LABELS).sort(), ["anti_air", "defense", "impact_response", "punish"]);
  assert.deepEqual(Object.keys(WEAK_WHEN_INPUT_ISSUE_LABELS).sort(), Object.keys(INPUT_ISSUE_LABELS).sort());
  assert.match(INPUT_ISSUE_LABELS.anti_air, /コマンドをミス/);
  // 操作上の問題がある質問では weak を「反応・判断」側に限定する。選択肢が無い（現行DB）ときは従来どおりの文。
  assert.equal(conciseOptionLabel({ anti_air: 2 }, "weak", "x", true), WEAK_WHEN_INPUT_ISSUE_LABELS.anti_air);
  assert.equal(conciseOptionLabel({ anti_air: 2 }, "weak", "x", false), SELF_CHECK_LABELS.anti_air.weak);
  assert.equal(conciseOptionLabel({ anti_air: 2 }, "input_issue", "DBの文"), INPUT_ISSUE_LABELS.anti_air);
  assert.equal(conciseOptionLabel({ meter: 2 }, "input_issue", "DBの文"), "DBの文");
  const all = new Set([INPUT_ISSUE_LABELS.anti_air, WEAK_WHEN_INPUT_ISSUE_LABELS.anti_air, SELF_CHECK_LABELS.anti_air.good, SELF_CHECK_LABELS.anti_air.sometimes, SELF_CHECK_LABELS.anti_air.unknown]);
  assert.equal(all.size, 5, "anti_air has five distinct answers");
});

test("5-way: the loader passes the input_issue flag; the result guide branches on value only, not on score", () => {
  const loader = readFileSync(new URL("../src/lib/diagnosis.ts", import.meta.url), "utf8");
  assert.match(loader, /INPUT_ISSUE_VALUE/);
  assert.match(loader, /options\.some\(\(item\) => String\(item\.value\) === INPUT_ISSUE_VALUE\)/);
  const runner = readFileSync(new URL("../src/components/diagnosis-runner.tsx", import.meta.url), "utf8");
  assert.match(runner, /INPUT_ISSUE_PRACTICE/);
  assert.match(runner, /option\?\.value === "input_issue"/);
  // 採点の加算式は変更なし
  assert.ok(runner.includes("totals[key] = (totals[key] ?? 0) + Number(value || 0)"));
});

test("V73: the disable switch is empty by default and the loader filters by option value only", () => {
  const { DISABLED_OPTION_VALUES } = loaded.exports;
  assert.deepEqual([...DISABLED_OPTION_VALUES], []);
  const loader = readFileSync(new URL("../src/lib/diagnosis.ts", import.meta.url), "utf8");
  assert.match(loader, /DISABLED_OPTION_VALUES\.includes\(String\(item\.value\)\)/);
  // with the option disabled, the remaining weak keeps the original combined wording (flag computed from the filtered list)
  assert.match(loader, /options\.some\(\(item\) => String\(item\.value\) === INPUT_ISSUE_VALUE\)/);
});

test("V76 DIAG-03: an option scoring several axes keeps its stored label whatever the key order", () => {
  assert.equal(conciseOptionLabel({ punish: 2, defense: 2 }, "weak", "元の文", true), "元の文");
  assert.equal(conciseOptionLabel({ defense: 2, punish: 2 }, "weak", "元の文", true), "元の文");
  assert.equal(conciseOptionLabel({ punish: 2, defense: 2 }, "input_issue", "元の文"), "元の文");
  assert.equal(conciseOptionLabel({}, "good", "元の文"), "元の文");
  // single-axis behaviour is unchanged
  assert.equal(conciseOptionLabel({ punish: 2 }, "weak", "x", true), loaded.exports.WEAK_WHEN_INPUT_ISSUE_LABELS.punish);
});
