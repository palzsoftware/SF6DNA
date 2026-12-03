import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Ver.1.1 キャラ学習（ロードマップ・進捗・Practice Planner）の検査。
// ここで使う行はテスト専用の合成データ（ID・名前は "t-" 始まり）。製品データではない。
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
function load(path) {
  const output = ts.transpileModule(read(path), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", "require", output)(mod, mod.exports, (name) => { throw new Error(`unexpected import ${name}`); });
  return mod.exports;
}
const roadmapLib = load("src/lib/character-learning-roadmap.ts");
const progressLib = load("src/lib/character-learning-progress.ts");
const plannerLib = load("src/lib/practice-planner.ts");

const pub = { status: "published", verificationStatus: "verified", patch: "test-patch", sources: ["test-source"] };
const draft = { status: "draft", verificationStatus: "reviewed" };
// 技は publicEvidence（公開ゲート通過の印）があるときだけ公開扱い。
const move = (id, moveType, gate = pub) => ({ id, slug: id, name: `技${id}`, moveType, usageSummary: null, frame: null, status: gate.status,
  ...(gate.verificationStatus === "verified" ? { publicEvidence: { patch: "test-patch", verification: "verified", sources: ["test-source"] } } : {}) });
const combo = (id, difficulty, driveCost, saCost, gate = pub) => ({ id, slug: id, name: `コンボ${id}`, purpose: null, damage: null, driveCost, saCost, difficulty, ...gate });
const training = (id, trainingType, level, gate = pub) => ({ id, slug: id, name: `練習${id}`, purpose: null, trainingType, level, durationMinutes: null, playerCharacterId: null, dummyCharacterId: null, ...gate });
const setup = (id, setupType, gate = pub) => ({ id, slug: id, name: `起き攻め${id}`, setupType, description: null, frameAdvantage: null, position: null, ...gate });

function bundle() {
  return {
    moves: [move("t-n1", "normal"), move("t-s1", "special"), move("t-s2", "special", draft), move("t-su1", "super"), move("t-a1", "special", { status: "archived", verificationStatus: "verified" })],
    combos: [combo("t-c3", "3", 1, 0), combo("t-c1b", "1", 1, 0), combo("t-c1a", "1", 0, 0), combo("t-c2", "2", 0, 1), combo("t-cd", "1", 0, 0, draft), combo("t-cx", null, null, null)],
    setups: [setup("t-o1", "meaty"), setup("t-o2", "frame_kill")],
    training: [training("t-aa", "anti_air", "beginner"), training("t-pu", "punish", "intermediate"), training("t-pu2", "punish", "advanced"),
      training("t-b1", "combo", "beginner"), training("t-i1", "pressure", "intermediate"), training("t-aa2", "anti_air", "beginner", draft)],
  };
}

test("公開判定：未検証・下書きは既定で出さず数だけ数える。保管済みは数にも入れない", () => {
  const r = roadmapLib.buildCharacterLearningRoadmap("ryu", bundle());
  const all = r.stages.flatMap((s) => s.items);
  assert.ok(all.every((i) => !i.unverified));
  assert.ok(!all.some((i) => ["t-s2", "t-cd", "t-aa2", "t-a1"].includes(i.sourceId)));
  const first = r.stages.find((s) => s.id === "first_moves");
  assert.equal(first.hiddenCount, 1); // t-s2 のみ（t-a1 は保管済みなので数えない）
});

test("確認用表示（includeUnverified）では未検証にラベルを付け、練習プランには入れない", () => {
  const r = roadmapLib.buildCharacterLearningRoadmap("ryu", bundle(), { includeUnverified: true });
  const unverified = r.stages.flatMap((s) => s.items).filter((i) => i.unverified).map((i) => i.sourceId).sort();
  assert.deepEqual(unverified, ["t-aa2", "t-cd", "t-s2"]);
  const plan = plannerLib.planPracticeSession(r, new Set(r.stages.flatMap((s) => s.items).filter((i) => !i.unverified).map((i) => i.key)));
  assert.ok(plan.blocks.every((b) => !["move:t-s2", "combo:t-cd", "training:t-aa2"].includes(b.key)));
});

test("技：行の検証状態ではなく publicEvidence で判定する（frame が reviewed でも公開しない）", () => {
  const b = bundle();
  b.moves = [{ ...move("t-r1", "special", draft), frame: { startup: null, onBlock: null, damage: null, verificationStatus: "reviewed" } }];
  const r = roadmapLib.buildCharacterLearningRoadmap("ryu", b);
  assert.equal(r.stages[0].items.filter((i) => i.kind === "move").length, 0);
  // DB上は draft でも、publicEvidence が付いた技（本番で公開許可済み）は表示する
  b.moves = [{ ...move("t-g1", "special"), status: "draft" }];
  assert.deepEqual(roadmapLib.buildCharacterLearningRoadmap("ryu", b).stages[0].items.filter((i) => i.kind === "move").map((i) => i.sourceId), ["t-g1"]);
});

test("まず覚える技は必殺技・SAだけ（通常技は入れない）で、DBの並びのまま", () => {
  const r = roadmapLib.buildCharacterLearningRoadmap("ryu", bundle());
  const first = r.stages.find((s) => s.id === "first_moves");
  assert.deepEqual(first.items.filter((i) => i.kind === "move").map((i) => i.sourceId), ["t-s1", "t-su1"]);
  assert.deepEqual(first.items.filter((i) => i.kind === "training").map((i) => i.sourceId), ["t-b1"]);
});

test("基本コンボは難易度→Dゲージ→SAの順で、難易度3以上と難易度不明は基本に入れない", () => {
  const r = roadmapLib.buildCharacterLearningRoadmap("ryu", bundle());
  assert.deepEqual(r.stages.find((s) => s.id === "basic_combos").items.map((i) => i.sourceId), ["t-c1a", "t-c1b", "t-c2"]);
  const stepUp = r.stages.find((s) => s.id === "step_up").items.map((i) => i.sourceId);
  assert.deepEqual(stepUp, ["t-i1", "t-c3", "t-cx"]);
});

test("チェックリストは構造化された種類だけで区分（対空・確反・起き攻め）。上級の練習とframe_killは入れない", () => {
  const r = roadmapLib.buildCharacterLearningRoadmap("ryu", bundle());
  const items = r.stages.find((s) => s.id === "core_checklist").items;
  assert.deepEqual(items.map((i) => [i.sourceId, i.area]), [["t-aa", "anti_air"], ["t-pu", "punish"], ["t-o1", "oki"]]);
  assert.equal(r.stages.find((s) => s.id === "core_checklist").generic.length, 6);
  assert.doesNotMatch(JSON.stringify(roadmapLib.GENERIC_CHECKS), /\d+F|フレーム|昇龍|波動/); // キャラ固有の攻略・数値を書かない
});

test("公開項目が0件なら、各段は空で「準備中」扱いになる（現在の本番データの状態）", () => {
  const b = bundle();
  for (const list of Object.values(b)) for (const row of list) { Object.assign(row, draft); delete row.publicEvidence; }
  const r = roadmapLib.buildCharacterLearningRoadmap("ryu", b);
  assert.ok(r.stages.every((s) => s.items.length === 0));
  assert.ok(r.stages.some((s) => s.hiddenCount > 0));
  // 公開項目が無くても、共通の確認項目だけで練習プランは組める
  const plan = plannerLib.planPracticeSession(r, new Set());
  assert.equal(plan.blocks.length, 3);
  assert.ok(plan.blocks[0].key.startsWith("generic:"));
});

test("診断の改善フォーカス → 最初に開く段・区分。対応しないフォーカスは結び付けない", () => {
  const link = (focus) => { const r = roadmapLib.buildCharacterLearningRoadmap("ryu", bundle(), { focus }); return [r.recommendedStage, r.recommendedArea]; };
  assert.deepEqual(link("anti_air"), ["core_checklist", "anti_air"]);
  assert.deepEqual(link("punish"), ["core_checklist", "punish"]);
  assert.deepEqual(link("offense"), ["core_checklist", "oki"]);
  assert.deepEqual(link("execution"), ["basic_combos", null]);
  assert.deepEqual(link("meter"), [null, null]);
  assert.deepEqual(link(null), [null, null]);
});

test("Practice Planner：診断の区分を最初に、基本コンボを2枠目に、振り返りを最後に。合計時間は指定どおり", () => {
  const r = roadmapLib.buildCharacterLearningRoadmap("ryu", bundle(), { focus: "punish" });
  const plan = plannerLib.planPracticeSession(r, new Set());
  assert.deepEqual(plan.blocks.map((b) => b.key), ["training:t-pu", "combo:t-c1a", "review"]);
  assert.equal(plan.blocks.reduce((s, b) => s + b.minutes, 0), 15);
  assert.match(plan.blocks[0].reason, /診断結果/);
  assert.match(plan.note, /ゲーム公式の基準ではありません/);
  // 完了済みは選ばない・同じ入力なら同じ結果
  const after = plannerLib.planPracticeSession(r, new Set(["training:t-pu", "combo:t-c1a"]));
  assert.deepEqual(after.blocks.map((b) => b.key), ["generic:punish:list", "combo:t-c1b", "review"]);
  assert.deepEqual(plannerLib.planPracticeSession(r, new Set()), plan);
  for (const m of [5, 30, 90]) {
    const p = plannerLib.planPracticeSession(r, new Set(), { minutes: m });
    assert.equal(p.blocks.reduce((s, b) => s + b.minutes, 0), p.totalMinutes);
  }
});

test("進捗：段ごとの達成数と、中級へ進む目安（基本3段で半分以上）", () => {
  const r = roadmapLib.buildCharacterLearningRoadmap("ryu", bundle());
  const done = new Set();
  assert.equal(roadmapLib.isReadyForStepUp(r, done), false);
  for (const s of r.stages.filter((s) => s.id !== "step_up")) {
    const keys = [...s.items.map((i) => i.key), ...(s.generic ?? []).map((g) => g.key)];
    keys.slice(0, Math.ceil(keys.length / 2)).forEach((k) => done.add(k));
  }
  assert.equal(roadmapLib.isReadyForStepUp(r, done), true);
  const p = roadmapLib.stageProgress(r.stages[0], done);
  assert.ok(p.completed <= p.total && p.total === 3);
});

test("保存：ゲスト／ユーザー別のキー、読めないデータは上書きしない、切り替えは元の値を変えない", () => {
  const uid = "uid:11111111-1111-4111-8111-111111111111";
  assert.equal(progressLib.learningProgressStorageKey("guest"), "sf6dna_v3_guest_character_learning_progress");
  assert.equal(progressLib.learningProgressStorageKey(uid), "sf6dna_v3_user_11111111-1111-4111-8111-111111111111_character_learning_progress");
  assert.equal(progressLib.learningProgressStorageKey("uid:bad"), null);
  assert.equal(progressLib.learningProgressStorageKey(null), null);

  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const saved = progressLib.setLearningItemDone("guest", "ryu", "combo:t-c1a", true, storage);
  assert.deepEqual(saved.ryu.done, ["combo:t-c1a"]);
  assert.deepEqual(progressLib.readLearningProgress(uid, storage), {}); // 別の持ち主には見えない

  mem.set("sf6dna_v3_guest_character_learning_progress", "{broken");
  assert.equal(progressLib.setLearningItemDone("guest", "ryu", "combo:t-c1b", true, storage), null);
  assert.equal(mem.get("sf6dna_v3_guest_character_learning_progress"), "{broken");

  const before = { ryu: { done: ["a:b"], updatedAt: "x" } };
  const next = progressLib.toggleLearningItem(before, "ryu", "a:b", false);
  assert.deepEqual(before.ryu.done, ["a:b"]);
  assert.deepEqual(next.ryu.done, []);
  assert.equal(progressLib.toggleLearningItem(before, "Bad Slug", "a:b", true), null);
  assert.equal(progressLib.parseLearningProgress('{"ryu":{"done":["<script>"],"updatedAt":"x"}}'), null);
});

test("新しいファイルは外部AI・DB書き込み・通信を使わず、Ver.1.0の既存ファイルを読み込み元として変更しない", () => {
  for (const f of ["src/lib/character-learning-roadmap.ts", "src/lib/character-learning-progress.ts", "src/lib/practice-planner.ts", "src/components/character-learning-roadmap.tsx"]) {
    assert.doesNotMatch(read(f), /fetch\(|supabase|\.rpc\(|openai|anthropic|generate_ai|Math\.random/i, f);
  }
});

test("技：publicEvidence があっても Patch または出典が欠けていれば学習候補にしない", () => {
  const withEvidence = (publicEvidence) => ({ ...move("t-e1", "special"), status: "draft", publicEvidence });
  const ids = (m) => { const b = bundle(); b.moves = [m]; return roadmapLib.buildCharacterLearningRoadmap("ryu", b).stages[0].items.filter((i) => i.kind === "move").map((i) => i.sourceId); };
  assert.deepEqual(ids(withEvidence({ patch: "p", verification: "verified", sources: ["s"] })), ["t-e1"]);
  assert.deepEqual(ids(withEvidence({ patch: null, verification: "verified", sources: ["s"] })), []);
  assert.deepEqual(ids(withEvidence({ patch: " ", verification: "verified", sources: ["s"] })), []);
  assert.deepEqual(ids(withEvidence({ patch: "p", verification: "verified", sources: [] })), []);
  assert.deepEqual(ids(withEvidence({ patch: "p", verification: "reviewed", sources: ["s"] })), []);
  assert.deepEqual(ids(withEvidence({})), []);
  const b = bundle(); b.moves = [withEvidence({ patch: null, verification: "verified", sources: [] })];
  assert.ok(roadmapLib.buildCharacterLearningRoadmap("ryu", b).stages[0].hiddenCount >= 1);
});

test("出典は空でない文字列の配列だけが有効（A04: [null] / [''] / [' '] / [{}] などは公開証拠にならない）", () => {
  const base = { patch: "p", verification: "verified" };
  for (const bad of [[null], [""], [" "], [{}], [1], [undefined], [["s"]], ["s", null], ["s", ""], ["s", " "], "s", { 0: "s", length: 1 }, null, undefined])
    assert.equal(roadmapLib.hasCompletePublicEvidence({ ...base, sources: bad }), false, JSON.stringify(bad));
  assert.equal(roadmapLib.hasCompletePublicEvidence({ ...base, sources: ["s"] }), true);
  assert.equal(roadmapLib.hasCompletePublicEvidence({ ...base, sources: ["a", "b"] }), true);
  assert.equal(roadmapLib.hasValidSources([]), false);
  // 技 / コンボ / 起き攻め / 練習の全ゲートで同じ判定になる
  for (const bad of [[null], [""], [" "], [{}]]) {
    const gate = { ...pub, sources: bad };
    const moveRow = { ...move("t-m1", "special"), status: "draft", publicEvidence: { patch: "p", verification: "verified", sources: bad } };
    const b = { moves: [moveRow], combos: [combo("t-x1", "1", 0, 0, gate)], setups: [setup("t-x2", "meaty", gate)], training: [training("t-x3", "anti_air", "beginner", gate)] };
    const r = roadmapLib.buildCharacterLearningRoadmap("ryu", b);
    assert.equal(r.stages.flatMap((s) => s.items).length, 0, JSON.stringify(bad));
    assert.ok(r.stages.some((s) => s.hiddenCount > 0), JSON.stringify(bad));
    assert.equal(roadmapLib.defaultLearningGate(gate), false, JSON.stringify(bad));
  }
  assert.equal(roadmapLib.defaultLearningGate({ ...pub, sources: ["s", "t"] }), true);
});

test("コンボ・起き攻め・練習：published かつ verified でも Patch と出典が無ければ公開しない（監査A03）", () => {
  const bare = { status: "published", verificationStatus: "verified" };
  const variants = {
    noPatch: { ...pub, patch: null }, blankPatch: { ...pub, patch: "  " },
    noSources: { ...pub, sources: [] }, missingSources: { ...pub, sources: undefined }, bare,
    notVerified: { ...pub, verificationStatus: "reviewed" },
  };
  for (const [name, gate] of Object.entries(variants)) {
    const b = { moves: [], combos: [combo("t-x1", "1", 0, 0, gate)], setups: [setup("t-x2", "meaty", gate)], training: [training("t-x3", "anti_air", "beginner", gate)] };
    const r = roadmapLib.buildCharacterLearningRoadmap("ryu", b);
    assert.equal(r.stages.flatMap((s) => s.items).length, 0, name);
    assert.ok(r.stages.some((s) => s.hiddenCount > 0), `${name}: 準備中として数える`);
  }
  // 条件がそろえば公開される
  const ok = roadmapLib.buildCharacterLearningRoadmap("ryu", { moves: [], combos: [combo("t-x1", "1", 0, 0)], setups: [setup("t-x2", "meaty")], training: [training("t-x3", "anti_air", "beginner")] });
  assert.deepEqual(ok.stages.flatMap((s) => s.items).map((i) => i.sourceId).sort(), ["t-x1", "t-x2", "t-x3"]);
  // 保管済みは Patch・出典があっても、数にも入れない
  const arch = roadmapLib.buildCharacterLearningRoadmap("ryu", { moves: [], combos: [combo("t-x1", "1", 0, 0, { ...pub, status: "archived" })], setups: [], training: [] });
  assert.equal(arch.stages.flatMap((s) => s.items).length, 0);
  assert.ok(arch.stages.every((s) => s.hiddenCount === 0));
});

test("共通チェックは攻略の根拠ではないと明示する", () => {
  assert.ok(roadmapLib.GENERIC_CHECKS.every((g) => g.attackStrategyEvidence === false));
  assert.match(roadmapLib.GENERIC_CHECKS_LABEL, /攻略の根拠ではありません/);
});

test("practice planner: 15 / 30 / 60 minutes keep totals and grow the number of slots", () => {
  const items = (n) => Array.from({ length: n }, (_, i) => ({ key: `move:t-${i}`, title: `項目${i}`, area: undefined }));
  const stages = ["basics", "basic_combos", "pressure", "advanced"].map((id, k) => ({ id, items: items(3).map((x) => ({ ...x, key: `${x.key}-${k}` })), generic: [] }));
  const roadmap = { characterSlug: "t-char", stages, recommendedArea: null, recommendedStage: null };
  const counts = {};
  for (const m of [15, 30, 60]) {
    const plan = plannerLib.planPracticeSession(roadmap, new Set(), { minutes: m });
    assert.equal(plan.blocks.reduce((a, b) => a + b.minutes, 0), m);
    assert.equal(new Set(plan.blocks.map((b) => b.key)).size, plan.blocks.length);
    counts[m] = plan.blocks.length;
  }
  assert.equal(counts[15], 3); // 2 items + review: unchanged from before
  assert.ok(counts[30] > counts[15] && counts[60] > counts[30]);
});
