// Shared input validation + evidence contracts for the Lab analysis tools (punish-finder, combo-calc, UI builds).
// Pure functions, no I/O, no imports (so the UI build can inline this file verbatim).
// Rules: never coerce silently. Invalid manual input throws an Error whose message names the field (Japanese + "整数"/"integer" where relevant).

const NUM_RE = /^-?\d+(\.\d+)?$/;

/** Number or strictly numeric string -> number. undefined/null/"" -> undefined (= "not provided"). Anything else throws. */
export function toNumberOrThrow(value, label) {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") {
    const s = value.trim();
    if (s === "") return undefined;
    if (!NUM_RE.test(s)) throw new Error(`${label}は数値で入力してください（入力: ${JSON.stringify(value)}）`);
    return Number(s);
  }
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${label}は有限の数値で入力してください（invalid: ${String(value)}）`);
  return value;
}

function rangeCheck(n, label, min, max) {
  if (min !== undefined && n < min) throw new Error(`${label}は${min}以上で入力してください（入力: ${n}）`);
  if (max !== undefined && n > max) throw new Error(`${label}は${max}以下で入力してください（入力: ${n}）`);
}

/** Integer-only (frame values etc.). Returns undefined when not provided. Throws on 1.5, NaN, "abc", out of range. */
export function validateInteger(value, label, { min, max } = {}) {
  const n = toNumberOrThrow(value, label);
  if (n === undefined) return undefined;
  if (!Number.isInteger(n)) throw new Error(`${label}は整数で入力してください（入力された値: ${n}）`);
  rangeCheck(n, label, min, max);
  return n;
}

/** Finite number in range (gauge bars, percent). */
export function validateNumber(value, label, { min, max } = {}) {
  const n = toNumberOrThrow(value, label);
  if (n === undefined) return undefined;
  rangeCheck(n, label, min, max);
  return n;
}

// Ranges are deliberately generous sanity bounds, not game rules.
export const LIMITS = Object.freeze({
  blockFrame: { min: -99, max: 99 },
  approachFrames: { min: 0, max: 600 },
  wakeFrame: { min: 1, max: 600 },
  driveBars: { min: 0, max: 6 },
  saStocks: { min: 0, max: 10 },
  healthPercent: { min: 0, max: 100 },
  baseDamage: { min: 0, max: 20000 },
  scalingPercent: { min: 0, max: 200 },
});
export const ROUNDING_MODES = Object.freeze(["floor", "round", "ceil"]);

/** Gauge input shared by Punish Finder and Combo Calculator. Returns nulls for "not provided". Throws on invalid. */
export function validateGauge(g) {
  if (g === undefined || g === null) return { driveBars: null, saStocks: null, healthPercent: null };
  if (typeof g !== "object") throw new Error("ゲージ入力が不正です（invalid gauge）");
  const d = validateNumber(g.driveBars, "Dゲージ（本数）", LIMITS.driveBars);
  const s = validateInteger(g.saStocks, "SAゲージ（本数）", LIMITS.saStocks);
  const h = validateNumber(g.healthPercent, "体力（%）", LIMITS.healthPercent);
  return { driveBars: d ?? null, saStocks: s ?? null, healthPercent: h ?? null };
}

/** Manual block frame / approach frames (both integer frame counts). */
export const validateBlockFrame = (v) => validateInteger(v, "ガード時フレーム", LIMITS.blockFrame);
export const validateApproachFrames = (v) => validateInteger(v, "移動フレーム数", LIMITS.approachFrames);
export const validateWakeFrame = (v) => validateInteger(v, "起き上がりフレーム", LIMITS.wakeFrame);

// ---- evidence contracts shared by Punish Finder and Combo Calculator -------------------------------------------------

export const patchKnown = (patch) => typeof patch === "string" && patch.trim() !== "" && !/UNCONFIRMED|未確認|未確定|unknown/i.test(patch);

/**
 * OD drive cost evidence contract: odCostsByMove[moveKey] = { bars, patch, controlType, source }.
 * Adopted only when bars is a number in (0,6], patch is known and equals the requested targetPatch, controlType equals the requested one,
 * and source is a non-empty string. Otherwise bars = null (unknown). Never assumes a default.
 * NOTE: `source` is a free string; it is NOT proof of in-game measurement (integration must tie it to a fixed verification record).
 */
export function resolveOdCostEvidence(move, { odCostsByMove, targetPatch, controlType } = {}) {
  if (!move?.cost?.od) return { bars: 0, source: null };
  const entry = odCostsByMove?.[move.key];
  if (Number.isFinite(entry?.bars) && entry.bars > 0 && entry.bars <= 6 &&
      patchKnown(entry.patch) && entry.patch === targetPatch && ["classic", "modern"].includes(controlType) &&
      entry.controlType === controlType && typeof entry.source === "string" && entry.source.trim()) {
    return { bars: entry.bars, source: entry.source };
  }
  return { bars: null, source: null };
}
