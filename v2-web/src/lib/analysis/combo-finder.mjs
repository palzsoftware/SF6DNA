// Combo Finder extension — standalone candidate for Ver.1.3.
// It does NOT re-implement the Ver.1.0 combo search (starter / position / PC-CH / control / Drive / SA / damage).
// The product functions are injected (comboFacets, matchesComboSearch, sortComboResults), so the same module runs
// against the real src/lib/combo-search.ts in tests and inside the product later.
// Added here: structured "成立条件" tags, 対応Patch (reference version), difficulty *hint*, data-completeness, and the Punish link.
// Rule: only what the card text says is read. Missing values stay missing; nothing is estimated.

const DIST = [["密着", "contact"], ["近距離", "near"], ["中距離", "mid"], ["遠距離", "far"]];
const STATE = [["立ち食らい", "stand-hit"], ["しゃがみ食らい", "crouch-hit"], ["空中食らい", "air-hit"], ["カウンター", "counter"], ["パニッシュカウンター", "punish-counter"], ["パニカン", "punish-counter"]];
const RESOURCE = [["SA1", "sa1"], ["SA2", "sa2"], ["SA3", "sa3"], ["ドライブラッシュ", "drive-rush"], ["ドライブゲージ", "drive-gauge"], ["Dゲージ", "drive-gauge"], ["OD", "od"]];
const HARD_WORDS = [["目押し", "link"], ["ディレイ", "delay"], ["ジャスト", "just"], ["最速", "fastest"], ["猶予", "tight-window"]];

const norm = (s) => String(s ?? "").normalize("NFKC");

/** Split "中央／近距離" etc. into tagged conditions. Unmatched fragments are kept as written in `rest`. */
export function parseCondition(text) {
  const t = norm(text);
  const tags = [];
  const used = new Set();
  const take = (table, group) => { for (const [word, id] of table) if (t.includes(norm(word)) && !used.has(`${group}:${id}`)) { used.add(`${group}:${id}`); tags.push({ group, id, word }); } };
  take(DIST, "distance"); take(STATE, "state"); take(RESOURCE, "resource");
  if (/中央/.test(t)) tags.push({ group: "position", id: "center", word: "中央" });
  // "端" counts as a corner mention unless it is part of another word (先端・末端・極端・端末・両端)
  if (/端/.test(t.replace(/先端|末端|極端|端末|両端/g, "")) && !/画面端以外/.test(t)) tags.push({ group: "position", id: "corner", word: "画面端" });
  // fragments split by / ／ ・ 、 that no table matched are shown as free text (never dropped)
  const rest = t.split(/[／/・、,]/).map((x) => x.trim()).filter(Boolean).filter((frag) => !tags.some((g) => frag.includes(norm(g.word))));
  return { raw: String(text ?? ""), tags, rest };
}

/** Patch label from the card's reference version. The reference date is NOT a confirmed game Patch. */
export function patchOf(card) {
  const v = String(card.referenceVersion ?? "");
  const m = /(\d{4}-\d{2}-\d{2})/.exec(v);
  return { referenceDate: m ? m[1] : null, text: v || null, confirmed: Boolean(card.verifiedStats && Object.values(card.verifiedStats).some((x) => x !== null && x !== undefined)), label: m ? `資料時点 ${m[1]}（対応Patch未確認）` : "対応Patch未確認（資料の時点も記載なし）" };
}

/** Difficulty *hint*: only explicit words in the card text. No score is invented; absence means "記載なし", not "easy". */
export function difficultyHint(card) {
  const text = norm([card.commandRaw, card.description, card.condition, card.title].join(" "));
  const words = HARD_WORDS.filter(([w]) => text.includes(norm(w))).map(([w, id]) => ({ word: w, id }));
  return { level: words.length ? "needs-practice" : "unknown", words, note: words.length ? "原文に練習が必要な表記があります（難易度の数値ではありません）" : "難易度の記載なし" };
}

/**
 * Conservative normaliser for the FIRST step of a free-text combo command, so it can be matched to an official move name.
 * Only removes decoration that never changes which move is meant: a trailing hit-type word (PC / CH / ヒット), a leading
 * Drive Rush marker ((DR) / DR / ドライブラッシュ ), and the short crouch spelling 屈 -> しゃがみ. Anything else is returned unchanged
 * (and so stays unresolved). It never guesses a move; the result must still resolve to exactly one official name.
 */
export function normalizeFirstStepToken(raw) {
  let t = norm(raw).trim();
  const flags = [];
  const lead = /^(?:\(DR\)|DR\s+|ドライブラッシュ\s+)/.exec(t);
  if (lead) { t = t.slice(lead[0].length).trim(); flags.push("drive-rush"); }
  const tail = /\s*(?:PC|CH|ヒット時?|カウンター)\s*$/.exec(t);
  if (tail) { t = t.slice(0, tail.index).trim(); flags.push(/PC/.test(tail[0]) ? "pc" : /CH|カウンター/.test(tail[0]) ? "ch" : "hit"); }
  t = t.replace(/^屈(?=[弱中強])/, "しゃがみ");
  return { token: t, flags, changed: t !== norm(raw).trim() };
}

export function stepCount(card) {
  const s = norm(card.commandRaw);
  return s ? s.split(/→|>|＞|⇒/).filter((x) => x.trim()).length : 0;
}

/** Convert one strategy card (category "combo") into the product's ComboSearchSource. Numbers come from reported/verified stats only. */
export function toSearchSource(card) {
  const v = card.verifiedStats ?? {};
  const r = card.reportedStats ?? {};
  const pick = (k) => (v[k] ?? r[k] ?? null);
  return {
    name: card.title, purpose: card.description, command: card.commandRaw, starter: null, startCondition: card.condition,
    position: card.position, damage: pick("damage"), drive: pick("drive"), sa: pick("sa"), controlLabel: card.controlLabel,
  };
}

const MISSING_FIELDS = [["damage", (c, f) => f.damage === null], ["drive", (c, f) => f.drive === null], ["sa", (c, f) => f.sa === null], ["position", (c, f) => f.position === "unknown"], ["starter", (c, f) => f.starter === null], ["hit", (c, f) => f.hit === "unknown"], ["control", (c, f) => f.control === "unknown"]];

/** @param product { comboFacets, matchesComboSearch, sortComboResults, DEFAULT_COMBO_SEARCH } from src/lib/combo-search.ts */
export function createComboFinder(product) {
  const { comboFacets, matchesComboSearch, sortComboResults, DEFAULT_COMBO_SEARCH } = product;
  function enrich(card) {
    const source = toSearchSource(card);
    let facets = comboFacets(source);
    const condition = parseCondition(card.condition);
    // The product reads only "画面中央"/"画面端"; cards often say just "中央". Fill the position from the condition tags and say so.
    let positionSource = facets.position === "unknown" ? null : "product";
    const posTags = condition.tags.filter((t) => t.group === "position");
    if (facets.position === "unknown" && posTags.length === 1) { facets = { ...facets, position: posTags[0].id }; positionSource = "condition-text"; }
    const missing = MISSING_FIELDS.filter(([, test]) => test(card, facets)).map(([name]) => name);
    return {
      card, id: card.id, characterSlug: card.characterSlug, title: card.title, command: card.commandRaw, commandJapanese: card.commandJapanese,
      facets, positionSource, condition, patch: patchOf(card), difficulty: difficultyHint(card), steps: stepCount(card), missing,
      damageSource: card.verifiedStats?.damage != null ? "verified" : card.reportedStats?.damage != null ? "reported" : null,
      caution: card.caution ?? null, notice: card.referenceNotice ?? null,
    };
  }
  /**
   * @param cards strategy cards (any category; only "combo" is searched)
   * @param params product ComboSearchParams plus { character?, difficulty?: "all"|"needs-practice"|"unknown", patchDate?: "all"|"YYYY-MM-DD", conditionTag?: string, requireNumbers?: boolean }
   */
  function search(cards, params = {}) {
    const base = { ...DEFAULT_COMBO_SEARCH, ...params };
    const rows = cards.filter((c) => c.category === "combo" && (!params.character || c.characterSlug === params.character)).map(enrich);
    let out = rows.filter((r) => matchesComboSearch(r.facets, base));
    if (params.difficulty && params.difficulty !== "all") out = out.filter((r) => r.difficulty.level === params.difficulty);
    if (params.patchDate && params.patchDate !== "all") out = out.filter((r) => r.patch.referenceDate === params.patchDate);
    if (params.conditionTag) out = out.filter((r) => r.condition.tags.some((t) => `${t.group}:${t.id}` === params.conditionTag));
    if (params.requireNumbers) out = out.filter((r) => r.facets.damage !== null);
    out = sortComboResults(out, (r) => r.facets, base.sort);
    return { total: rows.length, count: out.length, results: out, coverage: coverage(rows) };
  }
  return { enrich, search, coverage };
}

/** How much of the combo data is actually filterable — shown to the user so empty filters are not mistaken for "no combo exists". */
export function coverage(rows) {
  const n = rows.length;
  const cnt = (f) => rows.filter(f).length;
  return {
    total: n,
    withDamage: cnt((r) => r.facets.damage !== null), withDrive: cnt((r) => r.facets.drive !== null), withSa: cnt((r) => r.facets.sa !== null),
    withPosition: cnt((r) => r.facets.position !== "unknown"), withHitType: cnt((r) => r.facets.hit !== "unknown"), withStarter: cnt((r) => r.facets.starter !== null),
    withControl: cnt((r) => r.facets.control !== "unknown"), withPatchDate: cnt((r) => r.patch.referenceDate !== null), patchConfirmed: cnt((r) => r.patch.confirmed),
    difficultyHinted: cnt((r) => r.difficulty.level !== "unknown"),
  };
}

/** Punish Finder -> Combo Finder: a punish lands on a recovering opponent, so the product's PC filter is preselected (still only a filter). */
export function punishToComboQuery(punishResult, attackerSlug) {
  return { character: attackerSlug, starter: punishResult?.comboStarter ?? "all", hit: "pc", note: "確反は相手の硬直中に当たるためパニッシュカウンターとして絞り込みます（フィルタのみ・成立の保証ではありません）" };
}
