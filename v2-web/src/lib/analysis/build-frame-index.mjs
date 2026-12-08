// Builds the frame index (per-character move table) from the product's official TXT canonical data.
// Pure function: no I/O. Ported unchanged in logic from the Lab's scripts/build-frame-index.mjs.
import { parseFrameValue, parseHitFrame, parseWindows, parseCorrections, parseCost } from "./frame-parse.mjs";

const SLUG = { deejay: "dee-jay" }; // official TXT uses "deejay"; product slug is "dee-jay"

export function buildFrameIndex(canon, idsFile) {
  const ids = idsFile.characters;
  // No prototype: user-supplied slugs such as "constructor" / "__proto__" must be "unknown character", never an inherited property.
  const characters = Object.create(null);
  for (const [slug, v] of Object.entries(ids)) characters[slug] = { slug, name: v.name, id: v.id, moves: [] };
  const STRENGTH = /^(弱|中|強|OD)\s/;
  let skipped = 0;
  for (const [key, rec] of Object.entries(canon)) {
    const r = rec.raw;
    const slug = SLUG[rec.characterSlug] ?? rec.characterSlug;
    const ch = characters[slug];
    if (!ch) { skipped++; continue; }
    const skill = String(r.skill ?? "");
    const cost = parseCost(skill, r.command);
    const body = skill.replace(/^(?:\[[^\]]+\]|【[^】]+】)/, "").trim();
    const strength = (STRENGTH.exec(body) || [])[1] ?? (cost.od ? "OD" : null);
    const startup = parseFrameValue(r.startup_frame);
    const block = parseFrameValue(r.block_frame);
    const damage = parseFrameValue(r.damage);
    const attribute = r.attribute ? String(r.attribute).replace(/\u3000/g, "").trim() : null;
    ch.moves.push({
      key,
      name: skill,
      command: r.command ?? null,
      commandModern: r.command_modern ?? null,
      type: r.type ?? null,
      attribute,
      strength,
      cost: { sa: cost.sa, od: cost.od, ca: cost.ca, form: cost.form, conditional: cost.conditional },
      startup: startup.ok && !startup.range ? startup.min : null,
      startupRaw: r.startup_frame ?? null,
      active: r.active_frame ?? null,
      recovery: r.recovery_frame ?? null,
      total: parseFrameValue(r.frame).ok ? parseFrameValue(r.frame).min : null,
      block: block.ok ? { min: block.min, max: block.max } : null,
      blockRaw: r.block_frame ?? null,
      hit: parseHitFrame(r.hit_frame),
      damage: damage.ok && !damage.range ? damage.min : null,
      damageNote: damage.note ? true : false,
      corrections: parseCorrections(r.combo_correct),
      windows: parseWindows(r.note),
      notes: (r.note ?? []).map((n) => String(n).replace(/\u3000/g, " ").trim()).filter(Boolean),
      gauge: {
        saGain: r.sa_gauge_gain ?? null,
        driveGainHit: r.drive_gauge_gain_hit ?? null,
        driveGainParry: r.drive_gauge_gain_parry ?? null,
        driveLoseGuard: r.drive_gauge_lose_dguard ?? null,
        driveLosePunish: r.drive_gauge_lose_punish ?? null,
      },
    });
  }
  
  return {
    source: "SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json (official TXT captured 2026-10-23)",
    patch: "UNCONFIRMED (official table does not state the game version)",
    moveCount: Object.values(characters).reduce((n, c) => n + c.moves.length, 0),
    skipped,
    characters,
  };
}
