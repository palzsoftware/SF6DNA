// Builds the frame index (per-character move table) from the product's official TXT canonical data.
// Pure function: no I/O. Ported unchanged in logic from the Lab's scripts/build-frame-index.mjs.
import { parseFrameValue, parseHitFrame, parseWindows, parseCorrections, parseCost } from "./frame-parse.mjs";

const SLUG = { deejay: "dee-jay" }; // official TXT uses "deejay"; product slug is "dee-jay"


// Supplementary rows (":sha:" keys, embedded frame JSON) whose numbers disagree with a same-name official web row
// are NOT used for analysis until each one is checked against the official pages (owner decision 2026-12-09, option C).
// Only evidence-based conflicts are held (never all supplementary rows). A held row never removes a move: the web row
// with the same name stays. Add a key to HELD_RESOLVED once it has been verified, and it returns to the index.
export const HELD_RESOLVED = new Set();
// Per-row classification from the official-page check of 2026-12-09 (live Frame Data tables, read in a browser).
// Rows not listed here get the generic reason; the test suite requires every held row to be classified.
export const HELD_NOTES = {
  "sagat:sha:bf494af0473a9cf2d069": "同一技（中タイガーショット）だが、ガード+13・ヒット+13・ダメージ1400は公式の現行表（+3/+3/700）と一致しません",
  "sagat:sha:e393aae7f6112d51c034": "内部名は強タイガーショット（発生12F）だが表示名はグランドタイガーショット。数値（+9/1400）はどちらの公式行とも一致しません",
  "sagat:sha:8c684a349e9fd8b55af9": "内部名はOD グランドタイガーショット（発生12F）だが表示名はOD タイガーショット。ガード+9・ダメージ1200は公式（-1/800）と一致しません",
  "ed:sha:48767800e65f8b4dfb1a": "SA3 サイコチェンバーと同一技。発生・ガード・ダメージは公式と一致し、ヒット欄だけ -64（公式はD）",
  "c-viper:sha:4b0a1afb4f40a895e13c": "OD バーニングキックのボタン別の行。ガード+8は公式の-4と一致しません",
  "c-viper:sha:5a8984846dbd9cf973de": "OD バーニングキックのボタン別の行。ガード+8は公式の-4と一致しません",
  "c-viper:sha:b75efff92f78be96e952": "OD バーニングキックのボタン別の行。ガード+8は公式の-4と一致しません",
  "c-viper:sha:aa186db2aade09afea43": "公式ではOD セイスモハンマー（発生19F・ガード-6）。この行はガード-8で一致しません。同名の公式行が残るためそちらを使用",
  "c-viper:sha:b5d16439bd8ae54961be": "公式ではOD セイスモハンマー（発生19F・ガード-6）。この行はガード-8で一致しません。同名の公式行が残るためそちらを使用",
  "c-viper:sha:7d88168d1d24d19620fe": "公式ではOD セイスモハンマー（発生19F・ガード-6）。この行はガード-8で一致しません。同名の公式行が残るためそちらを使用",
  "c-viper:sha:c783659a4c6724207dc2": "_HJ（ハイジャンプキャンセル後）の弱サンダー。公式の弱 サンダースラップ（17F/-4/900）とヒット欄だけ違い（行1・公式2）、別状態かどうかは未確認",
  "c-viper:sha:c1dbef2a83247c26e56a": "_HJの強サンダー。公式の強 サンダースラップ（7F/-24/900）と、ガード-23・ダメージ1800が一致しません。別状態かどうかは未確認",
  "c-viper:sha:2b722523e3947d58a291": "_HJの弱バーニングキック。発生23Fは公式と同じだが硬直8F・ガード+10（公式は硬直20F・-2）。別状態の可能性があるが未確認",
  "c-viper:sha:0e02fa8bfa6628204ce3": "_HJの中バーニングキック。発生25Fは公式と同じだが硬直8F・ガード+10（公式は硬直20F・-2）。別状態の可能性があるが未確認",
  "c-viper:sha:e8f364a606e933f2f59d": "_HJの強バーニングキック。発生27Fは公式と同じだが硬直8F・ガード+10（公式は硬直20F・-2）。別状態の可能性があるが未確認",
  "alex:sha:4b47256350719fa6f267": "公式のSA2 スレッジクロスハンマー（13F・ガード-29・ダメージ3000）と発生・ガードは同じだが、ダメージ900が一致しません。表示名メテオリティスの対応は未確認",
  "c-viper:sha:e0ff197dd5d43ed829c1": "_HJのセービングフォース（Lv3相当・発生69F）。公式Lv3はガード-10・ヒットDだが、この行はガード-13。別状態かどうかは未確認",
  "c-viper:sha:70e3d2cf6b200625e9e7": "_HJのODセービングフォース（Lv3相当・発生67F）。公式はガード-10・ヒットDだが、この行はガード-11。別状態かどうかは未確認",
  "c-viper:sha:5289a256e972b33503a4": "_HJのODセービングフォース（Lv3相当・発生67F）。公式はガード-10・ヒットDだが、この行はガード-11。別状態かどうかは未確認",
  "c-viper:sha:b614513088c6b6042ad7": "_HJのODセービングフォース（Lv3相当・発生67F）。公式はガード-10・ヒットDだが、この行はガード-11。別状態かどうかは未確認",
  "mai:sha:54d3fe4f64dca35f5dfe": "公式の[ブースト]ムササビの舞（発生21・ダメージ1100）と一致する別状態の行ですが、表示名に状態がなくガード欄も空のため保留",
};
const norm = (v) => String(v ?? "").replace(/\s+/g, "");
// Official web rows are named in full ("弱 サンダースラップ"); supplementary rows use short names and a "_HJ" suffix
// (the high-jump-cancel variant, which the official table marks as cancelable but lists no separate row for).
// Only for looking up a comparison row: the move keeps its own name.
const twinName = (slug, skill) => {
  let n = norm(skill).replace(/_HJ$/, "");
  if (slug === "c-viper") n = n.replace(/サンダー(?!スラップ)/, "サンダースラップ").replace(/セイスモ(?!ハンマー)/, "セイスモハンマー");
  if (slug === "c-viper") n = n.replace(/^(OD)?セービングフォース$/, "$1セービングフォース(Lv3)"); // the _HJ rows carry Lv3 numbers (69F / 67F)
  if (slug === "alex" && n === "SA2メテオリティス") n = "SA2スレッジクロスハンマー"; // same startup/block as the official SA2 row, display name differs
  return n;
};
const sig = (r) => [r.startup_frame, r.block_frame, r.hit_frame, r.damage].map(norm);
export function findHeldSupplementaryKeys(canon) {
  const web = new Map();
  for (const [k, rec] of Object.entries(canon)) {
    if (k.includes(":sha:")) continue;
    const id = `${rec.characterSlug}|${twinName(rec.characterSlug, rec.raw.skill)}`;
    if (!web.has(id)) web.set(id, []);
    web.get(id).push(sig(rec.raw));
  }
  const held = new Map();
  for (const [k, rec] of Object.entries(canon)) {
    if (!k.includes(":sha:") || HELD_RESOLVED.has(k)) continue;
    const a = sig(rec.raw);
    if (a[0] === "") continue; // no startup: cannot enter any analysis result anyway
    const candidates = web.get(`${rec.characterSlug}|${twinName(rec.characterSlug, rec.raw.skill)}`);
    if (!candidates) continue; // no same-name web row: nothing to compare against, kept
    const agrees = candidates.some((b) => a.every((x, i) => x === "" || x === b[i]));
    if (!agrees) held.set(k, HELD_NOTES[k] ?? "公式の同名の行と数値が一致しないため、照合が終わるまで分析結果に使いません");
  }
  return held;
}

export function buildFrameIndex(canon, idsFile) {
  const ids = idsFile.characters;
  // No prototype: user-supplied slugs such as "constructor" / "__proto__" must be "unknown character", never an inherited property.
  const characters = Object.create(null);
  for (const [slug, v] of Object.entries(ids)) characters[slug] = { slug, name: v.name, id: v.id, moves: [] };
  const heldKeys = findHeldSupplementaryKeys(canon);
  const held = [];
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
    const move = {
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
    };
    if (heldKeys.has(key)) held.push({ key, name: skill, reason: heldKeys.get(key) });
    else ch.moves.push(move);
  }

  return {
    source: "SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json (official TXT captured 2026-10-23)",
    patch: "UNCONFIRMED (official table does not state the game version)",
    moveCount: Object.values(characters).reduce((n, c) => n + c.moves.length, 0),
    held,
    skipped,
    characters,
  };
}
