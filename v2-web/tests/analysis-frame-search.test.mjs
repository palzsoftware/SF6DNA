import test from "node:test";
import assert from "node:assert/strict";
import { parseFrameValue } from "../src/lib/analysis/frame-parse.mjs";
import {
  buildRows, emptyState, parseBound, validateBounds, runSearch, stateToParams, paramsToState, toggleCompare,
} from "../src/lib/analysis/frame-search-core.mjs";

// 合成データ（製品の技ではない）。
const mv = (key, name, startup, active, recovery, block, type = "NORMAL", command = "5LP") => ({ key, name, command, type, startupRaw: startup, active, recovery, blockRaw: block });
const index = { characters: {
  aaa: { name: "テストA", moves: [mv("aaa:1", "弱P", "4", "3-4", "8", "-1"), mv("aaa:2", "中P", "6", "2", "10", "+2"), mv("aaa:3", "波", "13", "3-5", "※", "-60※-93", "SPECIAL", "236P")] },
  bbb: { name: "テストB", moves: [mv("bbb:1", "弱K", "5", "4", "9", "-3"), mv("bbb:2", "投げ", "5", null, "", "−３", "NORMAL", "LP+LK"), mv("bbb:3", "SA", "6+0", "10-12", "30", "D", "SUPER", "236236P")] },
} };
const rows = buildRows(index, parseFrameValue);
const byId = new Map(rows.map((r) => [r.id, r]));
const run = (patch) => runSearch(rows, { ...emptyState(), ...patch });
const ids = (r) => r.list.map((x) => x.id);

test("parseBound：整数のみ受理し、全角数字・全角マイナスも整数として読む", () => {
  assert.deepEqual(parseBound(""), { value: undefined, error: null });
  assert.deepEqual(parseBound("  "), { value: undefined, error: null });
  assert.equal(parseBound("12").value, 12);
  assert.equal(parseBound("-4").value, -4);
  assert.equal(parseBound("+3").value, 3);
  assert.equal(parseBound("−３").value, -3);
  assert.equal(parseBound("１２").value, 12);
  for (const bad of ["3.5", "1e2", "abc", "-", "1,2", "0x10", "４．５", "9".repeat(20)]) {
    const r = parseBound(bad);
    assert.equal(r.value, undefined, bad);
    assert.match(r.error, /整数/, bad);
  }
});

test("validateBounds：非整数と最小>最大はエラー文を返し、黙って無視しない", () => {
  const ok = validateBounds({ ...emptyState(), sMin: "4", sMax: "6" });
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.bounds.startup, [4, 6]);
  const reversed = validateBounds({ ...emptyState(), sMin: "9", sMax: "3" });
  assert.equal(reversed.errors.length, 1);
  assert.match(reversed.errors[0].message, /発生.*最小値（9）が最大値（3）より大きくなって/);
  assert.equal(reversed.errors[0].id, "sMin");
  const bad = validateBounds({ ...emptyState(), bMin: "1.5", aMax: "x" });
  assert.deepEqual(bad.errors.map((e) => e.id), ["bMin", "aMax"]);
  assert.ok(bad.errors.every((e) => e.message.length > 5));
  assert.match(bad.errors[0].message, /ガード時有利\/不利/);
  // 同値は有効
  assert.deepEqual(validateBounds({ ...emptyState(), sMin: "5", sMax: "5" }).errors, []);
});

test("エラーがあるときは結果を出さない（エラーの条件を外して件数だけ出さない）", () => {
  const r = run({ sMin: "4.5" });
  assert.equal(r.blocked, true);
  assert.deepEqual(r.list, []);
  assert.equal(r.errors.length, 1);
  assert.equal(run({ sMin: "9", sMax: "3" }).blocked, true);
  assert.equal(run({ sMin: "4", sMax: "6" }).blocked, false);
});

test("範囲検索：数値として読めない値は含めず、その件数を数える", () => {
  const r = run({ bMin: "-3", bMax: "2" });
  assert.deepEqual(ids(r).sort(), ["aaa:1", "aaa:2", "bbb:1", "bbb:2"]);
  // aaa:3（-60※-93）と bbb:3（D）は数値でないため外れる
  assert.equal(r.unknownExcluded, 2);
  assert.deepEqual(r.activeBoundFields.map((b) => b.field), ["block"]);
  // 範囲指定なしなら、未確認値の技も入り、除外数は0
  const all = run({});
  assert.equal(all.list.length, rows.length);
  assert.equal(all.unknownExcluded, 0);
  assert.deepEqual(all.activeBoundFields, []);
});

test("持続F数は単一区間 a-b だけ（b-a+1）。複数区間・欠損は数値にしない", () => {
  assert.deepEqual(ids(run({ aMin: "2", aMax: "2" })).sort(), ["aaa:1", "aaa:2"]); // 3-4 は2F、2 は2F
  assert.deepEqual(ids(run({ aMin: "3", aMax: "3" })).sort(), ["aaa:3", "bbb:3"]); // 3-5 と 10-12 は3F
  assert.ok(!ids(run({ aMin: "0", aMax: "99" })).includes("bbb:2")); // 持続なし
});

test("キャラ・種別・文字列の絞り込み（技名・コマンド、大文字小文字を区別しない）", () => {
  assert.deepEqual(ids(run({ chr: "bbb" })), ["bbb:1", "bbb:2", "bbb:3"]);
  assert.deepEqual(ids(run({ typ: "SUPER" })), ["bbb:3"]);
  assert.deepEqual(ids(run({ txt: "lp+lk" })), ["bbb:2"]);
  assert.deepEqual(ids(run({ txt: "弱" })), ["aaa:1", "bbb:1"]);
  assert.deepEqual(ids(run({ chr: "aaa", typ: "SPECIAL", txt: "236" })), ["aaa:3"]);
});

test("並び替え：昇順・降順とも、数値として読めない値は常に末尾", () => {
  const asc = ids(run({ srt: "startup" }));
  assert.deepEqual(asc, ["aaa:1", "bbb:1", "bbb:2", "aaa:2", "aaa:3", "bbb:3"]); // bbb:3 の 6+0 は不明なので末尾
  const descStartup = ids(run({ srt: "startup", dir: "desc" }));
  assert.deepEqual(descStartup, ["aaa:3", "aaa:2", "bbb:1", "bbb:2", "aaa:1", "bbb:3"]);
  const desc = ids(run({ srt: "block", dir: "desc" }));
  const blocks = desc.map((id) => byId.get(id).v.block);
  assert.deepEqual(blocks.filter((v) => v.kind !== "unknown").map((v) => v.min), [2, -1, -3, -3]);
  assert.ok(blocks.slice(4).every((v) => v.kind === "unknown"));
  // 不正な並び替えキーは無視（元の順）
  assert.deepEqual(ids(run({ srt: "__proto__" })), rows.map((r) => r.id));
});

test("URLの保存と復元：既定値は書かず、往復で同じ状態になる", () => {
  const state = { ...emptyState(), chr: "aaa", typ: "NORMAL", txt: "弱", srt: "block", dir: "desc", sMin: "4", bMax: "2" };
  const p = stateToParams(state, ["aaa:1", "bbb:1"]);
  assert.equal(p.get("cmp"), "aaa:1,bbb:1");
  assert.ok(!stateToParams(emptyState(), []).toString());
  assert.ok(!stateToParams({ ...emptyState(), dir: "asc" }, []).has("dir"));
  const back = paramsToState(new URLSearchParams(p.toString()), byId);
  assert.deepEqual(back.state, state);
  assert.deepEqual(back.compare, ["aaa:1", "bbb:1"]);
});

test("URL復元：不正な入力は消さずに画面に出す。比較は存在するIDだけ最大4件・重複なし", () => {
  const back = paramsToState(new URLSearchParams("sMin=abc&dir=sideways&unknown=1&cmp=aaa:1,nope,aaa:1,aaa:2,bbb:1,bbb:2,bbb:3"), byId);
  assert.equal(back.state.sMin, "abc"); // 画面に残し、エラー文を出す
  assert.equal(runSearch(rows, back.state).blocked, true);
  assert.equal(back.state.dir, "asc");
  assert.equal("unknown" in back.state, false);
  assert.deepEqual(back.compare, ["aaa:1", "aaa:2", "bbb:1", "bbb:2"]);
});

test("比較：最大4件。5件目は追加せず、解除すれば別の技を追加できる。URLの私的情報はない", () => {
  let cmp = [];
  for (const id of ["aaa:1", "aaa:2", "aaa:3", "bbb:1"]) cmp = toggleCompare(cmp, id, byId);
  assert.equal(cmp.length, 4);
  assert.deepEqual(toggleCompare(cmp, "bbb:2", byId), cmp);
  assert.deepEqual(toggleCompare(cmp, "aaa:2", byId), ["aaa:1", "aaa:3", "bbb:1"]);
  assert.deepEqual(toggleCompare(toggleCompare(cmp, "aaa:2", byId), "bbb:2", byId), ["aaa:1", "aaa:3", "bbb:1", "bbb:2"]);
  assert.deepEqual(toggleCompare([], "unknown-id", byId), []);
});

test("buildRows：原文を保持し、※付き・複合・Dを数値として扱わない", () => {
  const r = byId.get("aaa:3");
  assert.equal(r.raw.block, "-60※-93");
  assert.equal(r.v.block.kind, "unknown");
  assert.equal(byId.get("bbb:2").v.block.min, -3); // 全角マイナス
  assert.equal(byId.get("bbb:3").v.startup.kind, "unknown"); // 6+0
});
