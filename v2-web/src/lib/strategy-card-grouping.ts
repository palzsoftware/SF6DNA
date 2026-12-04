/**
 * Display-only grouping of existing strategy records into parent cards with switchable child routes.
 * No record is merged, dropped or renamed: every child keeps its own id, and traits are read only from
 * text the record already carries (nothing is inferred or invented). Pure functions: no I/O, no DB.
 */
export type GroupableCard = {
  id: string; category: "combo" | "setplay" | "pressure" | "counter";
  title: string; commandJapanese: string; condition: string; position: string;
};
export type RouteTraits = {
  strength?: "弱" | "中" | "強" | "OD";
  finish?: "SA1" | "SA2" | "SA3" | "CA" | "必殺技";
  hit?: "通常ヒット" | "カウンター" | "パニッシュカウンター";
  drive?: boolean;
  position?: "中央" | "画面端";
};
export type RouteChild = { id: string; label: string; traits: RouteTraits };
export type RouteGroup = { key: string; title: string; children: RouteChild[] };

const SEP = /\s*(?:→|＞|>|⇒)\s*/;
const steps = (text: string) => text.split(SEP).map(step => step.trim()).filter(Boolean);
const clean = (step: string) => step.replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, "").trim();

export function routeTraits(card: GroupableCard): RouteTraits {
  const text = `${card.title} ${card.commandJapanese} ${card.condition}`;
  const traits: RouteTraits = {};
  const last = steps(card.commandJapanese).at(-1) ?? "";
  const finish = /SA\s*([123])/.exec(last)?.[1];
  if (finish) traits.finish = `SA${finish}` as "SA1" | "SA2" | "SA3";
  else if (/(^|\s)CA(\s|$)/.test(last)) traits.finish = "CA";
  else if (card.category === "combo" && last) traits.finish = "必殺技";
  if (/パニッシュカウンター|パニカン|\bPC\b/.test(text)) traits.hit = "パニッシュカウンター";
  else if (/カウンター|\bCH\b/.test(text)) traits.hit = "カウンター";
  else if (card.category === "combo" && /通常ヒット|ヒット/.test(text)) traits.hit = "通常ヒット";
  if (/ドライブ|ラッシュ|パリィ|(^|[^A-Za-z])DR([^A-Za-z]|$)|\bOD\b/.test(text)) traits.drive = true;
  if (/画面端|端/.test(`${card.position} ${card.condition} ${card.title}`)) traits.position = "画面端";
  else if (/中央/.test(`${card.position} ${card.condition} ${card.title}`)) traits.position = "中央";
  const opponent = card.category === "counter" ? (/相手[：:]\s*(.+)/.exec(card.commandJapanese)?.[1] ?? "") : card.title;
  const strength = /^(弱|中|強|OD)/.exec(opponent.replace(/\s+/g, ""))?.[1];
  if (strength && card.category === "counter") traits.strength = strength as RouteTraits["strength"];
  return traits;
}

/** Parent key: records that share this key are shown as one parent card. Empty string = never grouped. */
export function parentKey(card: GroupableCard): string {
  const route = steps(card.commandJapanese);
  if (card.category === "counter") {
    const opponent = /相手[：:]\s*(.+)/.exec(card.commandJapanese)?.[1]?.replace(/\s+/g, "") ?? "";
    const base = opponent.replace(/^(弱|中|強|OD)/, "");
    return base ? `counter|${base}` : "";
  }
  if (card.category === "setplay") {
    const head = card.title.split(/→|＞/)[0]?.trim();
    return head && card.title.includes("→") ? `setplay|${head}` : "";
  }
  if (card.category === "pressure") return route.length >= 2 ? `pressure|${clean(route[0])}` : "";
  return route.length >= 3 ? `combo|${route.slice(0, 2).map(clean).join(">")}` : "";
}

function childLabel(card: GroupableCard, traits: RouteTraits): string {
  if (card.category === "counter" && traits.strength) return traits.strength;
  if (card.category === "setplay") return card.title.split(/→|＞/).slice(1).join("→").trim() || card.title;
  if (card.category === "pressure") return steps(card.commandJapanese).slice(1).join("→") || card.title;
  const parts = [traits.hit, traits.drive ? "Drive消費" : null, traits.finish ? (traits.finish === "必殺技" ? "必殺技締め" : `${traits.finish}締め`) : null, traits.position]
    .filter((part): part is string => Boolean(part));
  return parts.length ? parts.join("・") : card.title;
}

/** Groups cards (input order preserved). A group with one child is a plain card. */
export function groupStrategyCards<T extends GroupableCard>(cards: readonly T[]): RouteGroup[] {
  const groups: RouteGroup[] = [];
  const byKey = new Map<string, RouteGroup>();
  for (const card of cards) {
    const key = parentKey(card);
    const traits = routeTraits(card);
    const child: RouteChild = { id: card.id, label: childLabel(card, traits), traits };
    const existing = key ? byKey.get(key) : undefined;
    if (existing) { existing.children.push(child); continue; }
    const group: RouteGroup = { key: key || `single|${card.id}`, title: card.title, children: [child] };
    if (key) byKey.set(key, group);
    groups.push(group);
  }
  for (const group of groups) {
    if (group.children.length < 2) continue;
    const seen = new Map<string, number>();
    for (const child of group.children) {
      const n = (seen.get(child.label) ?? 0) + 1; seen.set(child.label, n);
      if (n > 1) child.label = `${child.label} (${n})`;
    }
    const first = group.children[0];
    group.title = group.key.startsWith("counter|") ? `相手の${group.key.slice(8)}`
      : group.key.startsWith("setplay|") ? group.key.slice(8)
      : group.key.startsWith("pressure|") ? `${group.key.slice(9)} 始動の連携`
      : group.key.startsWith("combo|") ? `${group.key.slice(6).replace(">", " → ")} 始動` : first.label;
  }
  return groups;
}

export type AxisKey = "strength" | "finish" | "hit" | "drive" | "position";
export const AXIS_LABEL: Record<AxisKey, string> = { strength: "強度", finish: "締め", hit: "ヒット状況", drive: "Drive", position: "画面位置" };
/** Only values that at least one child actually has, and only axes with 2+ distinct values (nothing unregistered is selectable). */
export function availableAxes(children: readonly RouteChild[]): { axis: AxisKey; values: string[] }[] {
  const result: { axis: AxisKey; values: string[] }[] = [];
  for (const axis of Object.keys(AXIS_LABEL) as AxisKey[]) {
    const values = [...new Set(children.map(child => axis === "drive" ? (child.traits.drive ? "Drive消費あり" : "Drive消費なし") : (child.traits[axis] as string | undefined)).filter((value): value is string => Boolean(value)))];
    if (values.length >= 2) result.push({ axis, values });
  }
  return result;
}
export function childMatches(child: RouteChild, axis: AxisKey, value: string): boolean {
  return axis === "drive" ? (child.traits.drive ? "Drive消費あり" : "Drive消費なし") === value : child.traits[axis] === value;
}
