// Practical counterplay entry: frame candidate vs practical option vs verified punish are kept apart.
// Pure validation; no data is generated here. Entries come from src/data/counterplay-entries.json (empty until reviewed data exists).
export const SITUATIONS = ["after-normal-guard", "after-special-guard", "after-invincible-guard", "after-super-guard", "punish-counter-start", "after-just-parry", "after-projectile-just-parry", "projectile-pass-through", "poke-whiff-punish", "drive-impact-punish-counter", "burnout"];
export const KINDS = ["frame_candidate", "practical_option", "verified_punish"]; // verified_punish needs full evidence
export const VERIFICATION = ["unverified_reference", "source_checked", "in_game_verified"];
const need = (cond, msg, errs) => { if (!cond) errs.push(msg); };
const isId = (v) => typeof v === "string" && /^[a-z0-9:_-]+$/i.test(v);

export function validateEntry(e) {
  const errs = [];
  need(e && typeof e === "object", "entry must be an object", errs);
  if (errs.length) return errs;
  need(isId(e.id), "id", errs);
  need(isId(e.myCharacter) && isId(e.opponentCharacter), "characters", errs);
  need(isId(e.opponentMoveId), "opponentMoveId (official move id)", errs);
  need(e.opponentVariantId == null || isId(e.opponentVariantId), "opponentVariantId", errs);
  need(SITUATIONS.includes(e.situation), "situation", errs);
  need(KINDS.includes(e.kind), "kind", errs);
  need(VERIFICATION.includes(e.verification), "verification", errs);
  need(typeof e.defense === "string" && e.defense.length > 0, "defense (how to defend)", errs);
  need(e.starter == null || isId(e.starter.moveId), "starter.moveId", errs);
  need(e.comboId == null || isId(e.comboId), "comboId", errs);
  need(Array.isArray(e.conditions), "conditions[] (distance/position/gauge/counter state; may be empty only if explicitly 'unknown')", errs);
  for (const k of ["distance", "position", "gauge", "risk", "patch", "damage"]) need(k in e, `${k} (use null when unconfirmed; never guess)`, errs);
  need(e.damage === null || (typeof e.damage === "object" && Number.isInteger(e.damage.value) && e.damage.sourceUrl && e.damage.patch), "damage must be null or {value,sourceUrl,patch}", errs);
  need(Array.isArray(e.sources), "sources[]", errs);
  need(e.distance == null || ["near", "mid", "far"].includes(e.distance), "distance must be near|mid|far|null", errs);
  need(e.position == null || ["center", "corner"].includes(e.position), "position must be center|corner|null", errs);
  need(e.gauge == null || (typeof e.gauge === "object" && (e.gauge.sa == null || Number.isInteger(e.gauge.sa)) && (e.gauge.drive == null || Number.isInteger(e.gauge.drive))), "gauge must be null or {sa,drive}", errs);
  if (e.kind === "verified_punish") {
    need(e.verification !== "unverified_reference", "verified_punish cannot be unverified_reference", errs);
    need(e.sources?.length > 0 && e.patch && e.distance && e.position && e.gauge != null, "verified_punish needs sources, patch, distance, position, gauge", errs);
    need(e.verification === "in_game_verified" || e.kind !== "verified_punish", "verified_punish requires in_game_verified", errs);
  }
  if (e.kind === "frame_candidate") need(e.verification !== "in_game_verified" || e.sources?.length > 0, "frame_candidate in_game_verified needs sources", errs);
  return errs;
}

/** Group by claim strength so the UI never mixes frame candidates with confirmed punishes. */
export function groupByKind(entries) {
  const g = { verified_punish: [], practical_option: [], frame_candidate: [] };
  for (const e of entries) if (validateEntry(e).length === 0) g[e.kind].push(e);
  return g;
}
export function entriesFor(entries, me, opp) {
  return entries.filter((e) => e.myCharacter === me && e.opponentCharacter === opp);
}

export const DISTANCES = ["near", "mid", "far"];
export const POSITIONS = ["center", "corner"];
/** Entry fields: distance in DISTANCES|null, position in POSITIONS|null, gauge {sa:int|null, drive:int|null}|null (required minimum).
 * Returns "match" | "mismatch" | "unknown". unknown (null on the entry) is never treated as a match: the UI shows 条件未確認. */
export function matchConditions(entry, want = {}) {
  let unknown = false;
  if (want.distance) { if (entry.distance == null) unknown = true; else if (entry.distance !== want.distance) return "mismatch"; }
  if (want.position) { if (entry.position == null) unknown = true; else if (entry.position !== want.position) return "mismatch"; }
  if (want.sa != null || want.drive != null) {
    const g = entry.gauge;
    if (g == null) unknown = true;
    else {
      if (want.sa != null) { if (g.sa == null) unknown = true; else if (g.sa > want.sa) return "mismatch"; }
      if (want.drive != null) { if (g.drive == null) unknown = true; else if (g.drive > want.drive) return "mismatch"; }
    }
  }
  return unknown ? "unknown" : "match";
}
export function applyConditions(entries, want) {
  return entries.map((e) => ({ e, m: matchConditions(e, want) })).filter((x) => x.m !== "mismatch");
}
/** Split a route string into steps for the visual route (display only; text is never generated). */
export function routeSteps(route) {
  return typeof route === "string" ? route.split(/\s*(?:＞|>|→|⇒)\s*/).map((s) => s.trim()).filter(Boolean) : [];
}
