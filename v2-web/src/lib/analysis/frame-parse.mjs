// Parsing helpers for official frame-table strings (official TXT, captured 2026-10-23).
// Rule: never guess. Anything that is not a plain integer or a recognised range is returned with ok:false
// so callers can show "未確認" instead of computing with it.

const FULL = /[０-９－ー−―‐]/g;
const toHalf = (s) => String(s).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[－−―‐]/g, "-");

/** "-4" -> {ok:true,min:-4,max:-4}; "-4～5" -> {min:-4,max:5}; "122※" -> {ok:true,min:122,max:122,note:true}; "※"/"　"/null -> {ok:false}. */
export function parseFrameValue(raw) {
  if (raw === null || raw === undefined) return { ok: false, reason: "null" };
  let s = toHalf(raw).replace(/　/g, " ").trim();
  if (s === "" || s === "ー" || s === "-") return { ok: false, reason: "blank", raw: String(raw) };
  let note = false;
  if (/※/.test(s)) { note = true; s = s.replace(/※/g, "").trim(); }
  if (/^[+-]?\d+$/.test(s)) { const n = Number(s); return { ok: true, min: n, max: n, note, raw: String(raw) }; }
  const m = /^([+-]?\d+)\s*[～~〜]\s*([+-]?\d+)$/.exec(s);
  if (m) { const a = Number(m[1]), b = Number(m[2]); return { ok: true, min: Math.min(a, b), max: Math.max(a, b), range: true, note, raw: String(raw) }; }
  return { ok: false, reason: "unparsed", raw: String(raw) };
}

/** Knockdown marker in the hit column ("D"). */
export function parseHitFrame(raw) {
  if (raw === null || raw === undefined) return { kind: "unknown" };
  const s = toHalf(raw).replace(/　/g, " ").trim();
  if (s === "D") return { kind: "down" };
  const v = parseFrameValue(s);
  return v.ok ? { kind: "frame", min: v.min, max: v.max } : { kind: "unknown", raw: String(raw) };
}

/** Invulnerability / armor windows from the official notes, e.g. "1-12F 完全無敵". Windows only; kinds are kept as written. */
export function parseWindows(notes) {
  const out = [];
  for (const n of notes ?? []) {
    const t = toHalf(n).replace(/　/g, " ");
    const m = /^(\d+)\s*[-～~]\s*(\d+)\s*F\s*(.*)$/.exec(t.trim());
    if (!m) continue;
    const label = m[3].trim();
    let kind = null;
    if (/完全無敵/.test(label)) kind = "full-invuln";
    else if (/打撃.*投げ.*無敵|打撃・投げに対して無敵/.test(label)) kind = "strike-throw-invuln";
    else if (/空中判定/.test(label) && /無敵/.test(label)) kind = "airborne-partial-invuln";
    else if (/アーマー/.test(label)) kind = "armor";
    else if (/空中判定/.test(label)) kind = "airborne";
    else if (/無敵/.test(label)) kind = "partial-invuln";
    if (kind) out.push({ from: Number(m[1]), to: Number(m[2]), kind, text: label });
  }
  return out;
}

/** Official correction entries, e.g. "始動補正20%", "コンボ補正20%", "即時補正10%", "乗算補正15％". Kept as written plus a numeric percent. */
export function parseCorrections(list) {
  const out = [];
  for (const raw of list ?? []) {
    const t = toHalf(raw).replace(/％/g, "%").replace(/[※\s]/g, "");
    const m = /^(始動|コンボ|即時|乗算)補正(\d+)%$/.exec(t);
    if (m) out.push({ kind: { 始動: "starter", コンボ: "combo", 即時: "immediate", 乗算: "multiplier" }[m[1]], percent: Number(m[2]), text: String(raw) });
    else if (t) out.push({ kind: "unparsed", text: String(raw) });
  }
  return out;
}

/** Resource cost read from the official skill name / command. Gauge amounts are NOT in the data except where noted. */
export function parseCost(skill, command) {
  const name = String(skill ?? "");
  const cost = { sa: 0, od: false, ca: false, form: null, conditional: null };
  // A leading [形態] or 【形態】 marks a state the move needs; both spellings appear in the official table.
  const form = /^(?:\[([^\]]+)\]|【([^】]+)】)/.exec(name);
  if (form) cost.form = form[1] ?? form[2];
  const body = name.replace(/^(?:\[[^\]]+\]|【[^】]+】)/, "").trim();
  const sa = /^SA([123])\b/.exec(body);
  if (sa) cost.sa = Number(sa[1]);
  if (/^CA\b/.test(body)) { cost.ca = true; cost.sa = 3; }
  if (/^OD\b/.test(body)) cost.od = true;
  const cond = /^[（(]([^）)]+)[）)]/.exec(String(command ?? "").trim());
  if (cond) cost.conditional = cond[1];
  return cost;
}
