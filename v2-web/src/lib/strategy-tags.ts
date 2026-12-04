/**
 * Shared strategy tag vocabulary (icons + Japanese labels) for combo / setplay / sequence / counter cards.
 * A tag is assigned ONLY when its keyword literally appears in the route's own label/title; nothing is inferred.
 * Display only: no ids, saved data or publication state depend on this.
 */
export type StrategyTagId =
  | "throw" | "strike" | "shimmy" | "vjump" | "overhead" | "low" | "fuzzy" | "wait" | "antiMash" | "pressure" | "mixup" | "fShiki"
  | "meter" | "guard" | "parry" | "justParry" | "punish" | "interrupt" | "antiAir" | "projectile" | "cornerEscape";

export type StrategyTag = { id: StrategyTagId; label: string; group: "offense" | "defense" };

// Order matters: more specific keywords first (ジャストパリィ before パリィ).
const TAGS: readonly (StrategyTag & { keywords: readonly string[] })[] = [
  { id: "justParry", label: "ジャストパリィ", group: "defense", keywords: ["ジャストパリィ", "ジャスパ"] },
  { id: "parry", label: "パリィ", group: "defense", keywords: ["パリィ"] },
  { id: "punish", label: "確定反撃", group: "defense", keywords: ["確定反撃", "確反"] },
  { id: "interrupt", label: "割り込み", group: "defense", keywords: ["割り込み", "割込"] },
  { id: "antiAir", label: "対空", group: "defense", keywords: ["対空"] },
  { id: "projectile", label: "弾抜け", group: "defense", keywords: ["弾抜け"] },
  { id: "cornerEscape", label: "画面端脱出", group: "defense", keywords: ["画面端脱出", "端脱出"] },
  { id: "meter", label: "ゲージ管理", group: "defense", keywords: ["ゲージ管理"] },
  { id: "guard", label: "ガード", group: "defense", keywords: ["ガード"] },
  { id: "fShiki", label: "F式", group: "offense", keywords: ["F式"] },
  { id: "fuzzy", label: "詐欺飛び", group: "offense", keywords: ["詐欺飛び"] },
  { id: "vjump", label: "垂直ジャンプ", group: "offense", keywords: ["垂直ジャンプ", "垂直J"] },
  { id: "antiMash", label: "暴れ潰し", group: "offense", keywords: ["暴れ潰し"] },
  { id: "mixup", label: "表裏択", group: "offense", keywords: ["表裏択", "表裏"] },
  { id: "shimmy", label: "シミー", group: "offense", keywords: ["シミー"] },
  { id: "throw", label: "投げ重ね", group: "offense", keywords: ["投げ重ね", "投げ"] },
  { id: "strike", label: "打撃重ね", group: "offense", keywords: ["打撃重ね", "打撃"] },
  { id: "overhead", label: "中段", group: "offense", keywords: ["中段"] },
  { id: "low", label: "下段", group: "offense", keywords: ["下段"] },
  { id: "pressure", label: "固め", group: "offense", keywords: ["固め"] },
  { id: "wait", label: "様子見", group: "offense", keywords: ["様子見"] },
];

/** First matching tag for a route's own text, or null (no guess). */
export function strategyTagFor(text: string | null | undefined): StrategyTag | null {
  const value = text ?? "";
  for (const tag of TAGS) if (tag.keywords.some(keyword => value.includes(keyword))) return { id: tag.id, label: tag.label, group: tag.group };
  return null;
}

export const STRATEGY_TAGS: readonly StrategyTag[] = TAGS.map(({ id, label, group }) => ({ id, label, group }));
