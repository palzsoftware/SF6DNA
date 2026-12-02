// フレーム検索の純粋ロジック（DOM・fetch に依存しない）。画面は search.mjs、検査は search.test.mjs。
import {
  classifyFrameSearchValue, matchesFrameSearchBounds, compareFrameSearchValues, eligibleComparisonIds,
} from "./frame-search-adapter.mjs";

export const MAX_COMPARE = 4;
export const PAGE_SIZE = 100;

/** URL・画面で扱う項目ID。範囲項目は [最小ID, 最大ID, 対象フィールド, 表示名]。 */
export const TEXT_FIELDS = ["chr", "typ", "txt", "srt", "dir"];
export const BOUND_FIELDS = [
  { min: "sMin", max: "sMax", field: "startup", label: "発生" },
  { min: "bMin", max: "bMax", field: "block", label: "ガード時有利/不利" },
  { min: "aMin", max: "aMax", field: "active", label: "持続F数" },
];
export const BOUND_IDS = BOUND_FIELDS.flatMap((b) => [b.min, b.max]);
export const URL_FIELDS = [...TEXT_FIELDS, ...BOUND_IDS];
export const SORT_KEYS = new Set(["startup", "active", "recovery", "block"]);

/** 画面の項目 → 値の入れ物。未指定は空文字。 */
export function emptyState() {
  return Object.fromEntries([...URL_FIELDS.map((id) => [id, ""]), ["dir", "asc"]]);
}

/** 1つの範囲入力を検査する。空は未指定。整数以外（小数・指数・文字）は error。全角数字・全角マイナスは半角にそろえる。 */
export function parseBound(textValue) {
  const raw = String(textValue ?? "").trim();
  if (raw === "") return { value: undefined, error: null };
  const text = raw.normalize("NFKC").replace(/[−－ー―‐]/g, "-");
  if (!/^[+-]?\d+$/.test(text) || !Number.isSafeInteger(Number(text))) {
    return { value: undefined, error: "整数で入力してください（例：-4、12）。" };
  }
  return { value: Number(text), error: null };
}

/**
 * 範囲入力をまとめて検査する。
 * errors: [{ id, message }]（非整数・最小>最大）。bounds は error が無い項目だけ。
 */
export function validateBounds(state) {
  const bounds = {};
  const errors = [];
  for (const b of BOUND_FIELDS) {
    const lo = parseBound(state[b.min]);
    const hi = parseBound(state[b.max]);
    if (lo.error) errors.push({ id: b.min, message: `${b.label}の最小値：${lo.error}` });
    if (hi.error) errors.push({ id: b.max, message: `${b.label}の最大値：${hi.error}` });
    if (!lo.error && !hi.error && lo.value !== undefined && hi.value !== undefined && lo.value > hi.value) {
      errors.push({ id: b.min, message: `${b.label}：最小値（${lo.value}）が最大値（${hi.value}）より大きくなっています。` });
    }
    bounds[b.field] = [lo.error ? undefined : lo.value, hi.error ? undefined : hi.value];
  }
  return { bounds, errors };
}

/** 公式フレーム索引から行を作る。数値は共有アダプタ経由で、注記・不明値を数値にしない。 */
export function buildRows(index, parseFrameValue) {
  const rows = [];
  for (const [slug, ch] of Object.entries(index.characters)) {
    for (const m of ch.moves) {
      const raw = { startup: m.startupRaw ?? m.startup, active: m.active, recovery: m.recovery, block: m.blockRaw };
      rows.push({
        id: m.key, slug, charName: ch.name ?? slug, name: m.name, command: m.command ?? "", type: m.type, raw,
        v: Object.fromEntries(Object.entries(raw).map(([f, r]) => [f, classifyFrameSearchValue(f, r, parseFrameValue)])),
      });
    }
  }
  return rows;
}

function baseMatch(r, state, query) {
  return (!state.chr || r.slug === state.chr) && (!state.typ || r.type === state.typ)
    && (!query || r.name.toLowerCase().includes(query) || r.command.toLowerCase().includes(query));
}

/**
 * 検索を実行する。入力エラーがあるときは結果を出さない（blocked=true）。エラーの条件を黙って外して件数だけ出すことはしない。
 * unknownExcluded: 範囲指定した項目が数値として読めないため結果から外した技の数。
 */
export function runSearch(rows, state) {
  const { bounds, errors } = validateBounds(state);
  if (errors.length) return { blocked: true, errors, list: [], unknownExcluded: 0, activeBoundFields: [] };
  const q = String(state.txt ?? "").trim().toLowerCase();
  const activeBoundFields = BOUND_FIELDS.filter((b) => bounds[b.field].some((x) => x !== undefined));
  const base = rows.filter((r) => baseMatch(r, state, q));
  let list = base.filter((r) => Object.entries(bounds).every(([f, [lo, hi]]) => matchesFrameSearchBounds(r.v[f], lo, hi)));
  const unknownExcluded = base.filter((r) => activeBoundFields.some((b) => r.v[b.field].kind === "unknown")).length;
  const key = SORT_KEYS.has(state.srt) ? state.srt : "";
  if (key) list = list.slice().sort((a, c) => compareFrameSearchValues(a.v[key], c.v[key], state.dir === "desc" ? "desc" : "asc"));
  return { blocked: false, errors: [], list, unknownExcluded, activeBoundFields };
}

/** 状態 → URL クエリ。既定値（昇順・空）は書かない。私的な情報は含まれない。 */
export function stateToParams(state, compare) {
  const p = new URLSearchParams();
  for (const id of URL_FIELDS) if (state[id] && !(id === "dir" && state[id] === "asc")) p.set(id, state[id]);
  if (compare.length) p.set("cmp", compare.join(","));
  return p;
}

/** URL クエリ → 状態と比較ID。未知のキーは無視し、比較は存在するIDだけを最大4件まで。 */
export function paramsToState(params, byId) {
  const state = emptyState();
  for (const id of URL_FIELDS) if (params.has(id)) state[id] = params.get(id);
  if (state.dir !== "desc") state.dir = "asc";
  const compare = eligibleComparisonIds((params.get("cmp") ?? "").split(",").filter(Boolean), byId);
  return { state, compare };
}

/** 比較の切り替え。上限は4件で、5件目は追加しない。 */
export function toggleCompare(compare, id, byId) {
  if (compare.includes(id)) return compare.filter((x) => x !== id);
  if (compare.length >= MAX_COMPARE) return compare;
  return eligibleComparisonIds([...compare, id], byId);
}
