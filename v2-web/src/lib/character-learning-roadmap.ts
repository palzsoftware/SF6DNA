/**
 * Ver.1.1 キャラクター学習ロードマップ（純粋関数・表示や保存はしない）。
 *
 * 方針
 * - 入力は既存のキャラデータ（DevicePreviewBundle の moves / combos / setups / training）と、
 *   既存の診断の改善フォーカス（daily-training の ImprovementFocus）だけ。新しい攻略データは作らない。
 * - 「公開してよい項目」だけを並べる。既定の判定は「status=published かつ verificationStatus=verified」。
 *   combos / setups / trainings も Patch と出典（sources）が空でないことを必須にする（status だけでは公開しない）。
 *   それ以外は数だけ数え、画面では「準備中」として扱う（未検証攻略を公開しない）。
 * - 確認用（Preview）では includeUnverified=true で未検証も並べられるが、各項目に unverified=true を付ける。
 * - 並び順は構造化された値（難易度・ゲージ消費・DBの並び）だけで決める。名前や説明文から推測しない。
 * - 外部AI APIは使わない。
 */
import type { DevicePreviewBundle } from "@/lib/device-preview";
import type { ImprovementFocus } from "@/lib/daily-training";

export type LearningStageId = "first_moves" | "basic_combos" | "core_checklist" | "step_up";
export type ChecklistArea = "anti_air" | "punish" | "oki";
export type LearningItemKind = "move" | "combo" | "setup" | "training" | "guide";

export type LearningItem = {
  /** 進捗の保存に使う安定ID（種類＋元データのID）。 */
  key: string;
  kind: LearningItemKind;
  sourceId: string;
  title: string;
  /** 元データにある補足（用途・目的など）。無ければ null。 */
  detail: string | null;
  /** 公開判定を通っていない項目（確認用表示のときだけ入る）。 */
  unverified: boolean;
  area?: ChecklistArea;
};

/**
 * SF6DNA共通の練習の目安（キャラ固有の攻略ではない）であることを示すチェック項目。
 * attackStrategyEvidence は常に false：Patch・出典に基づく攻略の根拠ではない。
 */
export type GenericCheck = { key: string; area: ChecklistArea; text: string; attackStrategyEvidence: false };

export type LearningStage = {
  id: LearningStageId;
  title: string;
  /** この段で何を目指すか（SF6DNAの学習方針。ゲーム公式の基準ではない）。 */
  goal: string;
  items: LearningItem[];
  /** 公開判定で外した件数。0より大きく items が空なら画面は「準備中」。 */
  hiddenCount: number;
  generic?: GenericCheck[];
};

export type CharacterLearningRoadmap = {
  characterSlug: string;
  stages: LearningStage[];
  /** 診断結果から最初に開く段（無ければ null）。 */
  recommendedStage: LearningStageId | null;
  recommendedArea: ChecklistArea | null;
};

type Bundle = Pick<DevicePreviewBundle, "moves" | "combos" | "setups" | "training">;
/**
 * 公開判定に使う行の形。combos / setups / trainings も、技の publicEvidence と同じく
 * 対象Patch（patch）・出典（sources）・検証状態（verificationStatus）がそろって初めて公開扱いになる。
 * status だけでは公開にならない。
 */
type Gated = { status: string; verificationStatus: string | null; patch?: string | null; sources?: readonly unknown[] | null };

export type RoadmapOptions = {
  /** 公開判定。既定は published かつ verified、かつ Patch と出典（sources）が空でないこと。 */
  isPublic?: (item: Gated) => boolean;
  /** 確認用：未検証も並べる（unverified=true を付ける）。公開画面では使わない。 */
  includeUnverified?: boolean;
  /** 診断の最上位の改善フォーカス。 */
  focus?: ImprovementFocus | null;
  /** 各段の最大件数。 */
  limitPerStage?: number;
};

/**
 * 技を「公開済み」とみなす条件。publicEvidence があっても、対象Patchまたは出典が欠けているものは公開扱いにしない
 * （出典・Patchが辿れない技を学習候補に出さない）。
 */
export function hasCompletePublicEvidence(evidence: unknown): boolean {
  if (evidence === null || typeof evidence !== "object") return false;
  const e = evidence as { patch?: unknown; verification?: unknown; sources?: unknown };
  return e.verification === "verified"
    && typeof e.patch === "string" && e.patch.trim() !== ""
    && hasValidSources(e.sources);
}

/** 出典は「空でない文字列」の配列だけを有効とする（[null] / [''] / [' '] / [{}] / 数値などは出典と認めない）。 */
export function hasValidSources(sources: unknown): boolean {
  return Array.isArray(sources) && sources.length > 0
    && sources.every((s) => typeof s === "string" && s.trim() !== "");
}

/**
 * 技以外（combos / setups / trainings）の既定の公開判定。status と verificationStatus だけでは足りず、
 * 技の hasCompletePublicEvidence と同じく Patch が空でなく、出典が1件以上あることを求める。
 */
export const defaultLearningGate = (item: Gated) =>
  item.status === "published" && item.verificationStatus === "verified"
  && hasCompletePublicEvidence({ patch: item.patch, verification: item.verificationStatus, sources: item.sources });

/** trainings.training_type / setups.setup_type の構造化値 → チェックリストの区分。DBで実在する値だけを載せる。 */
const TRAINING_AREA: Record<string, ChecklistArea> = {
  anti_air: "anti_air", anti_air_conversion: "anti_air", zoning_anti_air: "anti_air",
  punish: "punish", whiff_punish: "punish", punish_oki: "punish",
  oki: "oki", oki_meaty: "oki", oki_mix: "oki", oki_command_throw: "oki", safe_jump: "oki",
};
const SETUP_AREA: Record<string, ChecklistArea> = {
  oki: "oki", meaty: "oki", corner_oki: "oki", throw_oki: "oki", safe_jump: "oki", safejump: "oki",
};

/** 診断の改善フォーカス → 最初に開く段・区分。対応が無いフォーカスは null（無理に結び付けない）。 */
const FOCUS_LINK: Partial<Record<ImprovementFocus, { stage: LearningStageId; area: ChecklistArea | null }>> = {
  anti_air: { stage: "core_checklist", area: "anti_air" },
  punish: { stage: "core_checklist", area: "punish" },
  offense: { stage: "core_checklist", area: "oki" },
  execution: { stage: "basic_combos", area: null },
};

export const CHECKLIST_AREA_LABELS: Record<ChecklistArea, string> = {
  anti_air: "対空", punish: "確定反撃", oki: "起き攻め",
};

/** 共通チェックの見出し注記。画面ではこの文言で「攻略の根拠ではない」ことを示す。 */
export const GENERIC_CHECKS_LABEL = "SF6DNA共通の練習の目安（攻略の根拠ではありません）";

/** キャラに依らない練習の確認項目（SF6DNA独自の目安。キャラ固有の技・フレームは書かない）。 */
export const GENERIC_CHECKS: readonly GenericCheck[] = [
  { key: "generic:anti_air:decide", area: "anti_air", text: "対空に使う技を1つに決めている", attackStrategyEvidence: false },
  { key: "generic:anti_air:record", area: "anti_air", text: "相手役の前ジャンプを記録して、待ってから対空を出せた", attackStrategyEvidence: false },
  { key: "generic:punish:list", area: "punish", text: "反撃できると確認できている相手の技を1つ書き出した", attackStrategyEvidence: false },
  { key: "generic:punish:route", area: "punish", text: "ガード後に出す反撃技を1つに決めて練習した", attackStrategyEvidence: false },
  { key: "generic:oki:one", area: "oki", text: "ダウンを取ったあとの行動を1つ決めて、毎回同じ位置から練習した", attackStrategyEvidence: false },
  { key: "generic:oki:check", area: "oki", text: "起き攻めが相手に通らなかった場面を1つ振り返った", attackStrategyEvidence: false },
];

const STAGE_META: Record<LearningStageId, { title: string; goal: string }> = {
  first_moves: { title: "まず覚える技", goal: "必殺技とSAの出し方を、トレーニングモードで1つずつ確認します。" },
  basic_combos: { title: "基本コンボ", goal: "簡単なものから順に、片側で安定してから反対側でも練習します。" },
  core_checklist: { title: "対空・確定反撃・起き攻め", goal: "試合でよく起きる3つの場面を、1つずつチェックします。" },
  step_up: { title: "中級へのステップアップ", goal: "基本ができたら、ゲージを使う形や状況限定の練習へ進みます。" },
};

function select<T extends Gated>(rows: readonly T[], opts: { isPublic: (item: Gated) => boolean; includeUnverified: boolean }) {
  const visible: Array<{ row: T; unverified: boolean }> = [];
  let hidden = 0;
  for (const row of rows) {
    if (row.status === "archived") continue; // 保管済みは学習対象に入れない（数にも入れない）
    if (opts.isPublic(row)) visible.push({ row, unverified: false });
    else if (opts.includeUnverified) visible.push({ row, unverified: true });
    else hidden += 1;
  }
  return { visible, hidden };
}

const toNumber = (value: unknown): number | null => {
  const n = typeof value === "number" ? value : typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** 難易度（小さい順）→ Dゲージ消費（0を先）→ SA消費（0を先）→ 元の並び。値が無いものは後ろ。 */
export function compareCombosForLearning(a: Bundle["combos"][number], b: Bundle["combos"][number]): number {
  const key = (c: Bundle["combos"][number]) => [toNumber(c.difficulty) ?? 99, c.driveCost ?? 99, c.saCost ?? 99];
  const [x, y] = [key(a), key(b)];
  for (let i = 0; i < x.length; i += 1) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

export function buildCharacterLearningRoadmap(characterSlug: string, bundle: Bundle, options: RoadmapOptions = {}): CharacterLearningRoadmap {
  const opts = { isPublic: options.isPublic ?? defaultLearningGate, includeUnverified: options.includeUnverified === true };
  const limit = Math.max(1, options.limitPerStage ?? 6);

  // 1. まず覚える技：必殺技・SA（moveType の構造化値）。DBの並びのまま。おすすめ度の判定はしない。
  // 技は行の検証状態を持たない。公開ゲートと本番の許可を通った技だけに付く publicEvidence があれば verified とみなす。
  const moveRows = bundle.moves
    .filter((m) => m.moveType === "special" || m.moveType === "super")
    // DBの技は status=draft のまま本番の許可で公開されるため、publicEvidence がある技は公開済みとして扱う（保管済みは除く）。
    .map((m) => hasCompletePublicEvidence(m.publicEvidence) && m.status !== "archived"
      ? { ...m, status: "published", verificationStatus: "verified", patch: m.publicEvidence?.patch, sources: m.publicEvidence?.sources }
      : { ...m, verificationStatus: m.frame?.verificationStatus ?? null });
  const moves = select(moveRows, opts);
  const firstMoves: LearningItem[] = moves.visible.slice(0, limit).map(({ row, unverified }) => ({
    key: `move:${row.id}`, kind: "move", sourceId: row.id, title: row.name,
    detail: row.usageSummaryJa ?? row.usageSummary ?? null, unverified,
  }));
  const beginnerTrainings = select(bundle.training.filter((t) => t.level === "beginner" && !TRAINING_AREA[t.trainingType ?? ""]), opts);

  // 2. 基本コンボ：難易度1〜2を簡単な順に。3以上は「ステップアップ」へ。
  const combos = select(bundle.combos, opts);
  const sortedCombos = combos.visible.slice().sort((a, b) => compareCombosForLearning(a.row, b.row));
  const isBasic = (c: Bundle["combos"][number]) => (toNumber(c.difficulty) ?? 99) <= 2;
  const comboItem = ({ row, unverified }: (typeof sortedCombos)[number]): LearningItem => ({
    key: `combo:${row.id}`, kind: "combo", sourceId: row.id, title: row.name, detail: row.purpose ?? null, unverified,
  });

  // 3. チェックリスト：trainings と setups の構造化された種類だけで区分する。
  const areaTrainings = select(bundle.training.filter((t) => TRAINING_AREA[t.trainingType ?? ""] && t.level !== "advanced"), opts);
  const okiSetups = select(bundle.setups.filter((s) => SETUP_AREA[s.setupType ?? ""]), opts);
  const checklist: LearningItem[] = [
    ...areaTrainings.visible.map(({ row, unverified }): LearningItem => ({
      key: `training:${row.id}`, kind: "training", sourceId: row.id, title: row.name, detail: row.purpose ?? null, unverified,
      area: TRAINING_AREA[row.trainingType ?? ""],
    })),
    ...okiSetups.visible.map(({ row, unverified }): LearningItem => ({
      key: `setup:${row.id}`, kind: "setup", sourceId: row.id, title: row.name, detail: row.description ?? null, unverified, area: "oki",
    })),
  ];

  // 4. ステップアップ：中級の練習と、難易度3以上のコンボ。
  const intermediate = select(bundle.training.filter((t) => t.level === "intermediate" && !TRAINING_AREA[t.trainingType ?? ""]), opts);

  const stages: LearningStage[] = [
    { id: "first_moves", ...STAGE_META.first_moves,
      items: [...firstMoves, ...beginnerTrainings.visible.slice(0, 2).map(({ row, unverified }): LearningItem => ({
        key: `training:${row.id}`, kind: "training", sourceId: row.id, title: row.name, detail: row.purpose ?? null, unverified }))],
      hiddenCount: moves.hidden + beginnerTrainings.hidden },
    { id: "basic_combos", ...STAGE_META.basic_combos,
      items: sortedCombos.filter((c) => isBasic(c.row)).slice(0, limit).map(comboItem),
      hiddenCount: combos.hidden },
    { id: "core_checklist", ...STAGE_META.core_checklist,
      items: checklist.slice(0, limit * 3),
      hiddenCount: areaTrainings.hidden + okiSetups.hidden,
      generic: [...GENERIC_CHECKS] },
    { id: "step_up", ...STAGE_META.step_up,
      items: [
        ...intermediate.visible.slice(0, limit).map(({ row, unverified }): LearningItem => ({
          key: `training:${row.id}`, kind: "training", sourceId: row.id, title: row.name, detail: row.purpose ?? null, unverified })),
        ...sortedCombos.filter((c) => !isBasic(c.row)).slice(0, limit).map(comboItem),
      ],
      hiddenCount: intermediate.hidden },
  ];

  const link = options.focus ? FOCUS_LINK[options.focus] ?? null : null;
  return { characterSlug, stages, recommendedStage: link?.stage ?? null, recommendedArea: link?.area ?? null };
}

/** 段ごとの達成数（進捗の key 集合から数える）。generic も分母に含める。 */
export function stageProgress(stage: LearningStage, done: ReadonlySet<string>) {
  const keys = [...stage.items.map((i) => i.key), ...(stage.generic ?? []).map((g) => g.key)];
  const completed = keys.filter((k) => done.has(k)).length;
  return { completed, total: keys.length };
}

/** 中級へ進む目安：基本の3段（技・基本コンボ・チェックリスト）で、表示されている項目の半分以上が完了。項目が無い段は判定に入れない。 */
export function isReadyForStepUp(roadmap: CharacterLearningRoadmap, done: ReadonlySet<string>): boolean {
  const basics = roadmap.stages.filter((s) => s.id !== "step_up").map((s) => stageProgress(s, done)).filter((p) => p.total > 0);
  return basics.length > 0 && basics.every((p) => p.completed * 2 >= p.total);
}
