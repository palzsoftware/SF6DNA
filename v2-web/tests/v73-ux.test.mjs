import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("V73 diagnosis mobile layout: sticky back/next bar sits above the dock and keeps 48px taps", () => {
  const css = read("src/app/page-experience.css");
  const block = css.slice(css.indexOf("V73: 診断の質問画面"));
  assert.match(block, /@media \(max-width: 720px\)/);
  assert.match(block, /\.diagnosis-actions \{[^}]*position: sticky;/);
  // dock = 53px + bottom offset 8px => the bar must clear it (61px)
  assert.ok(block.includes("calc(max(8px, env(safe-area-inset-bottom)) + 61px)"));
  assert.match(block, /\.diagnosis-actions button \{ flex: 1 1 0; min-height: 48px; \}/);
  // the page title stays for assistive tech (clipped, not display:none) and only while the runner is shown
  assert.match(block, /:has\(\.diagnosis-runner\) > \.hero \{ position: absolute;/);
  assert.doesNotMatch(block.split(".diagnosis-runner) > .hero {")[1].split("}")[0], /display:\s*none/);
  const dock = read("src/app/mobile-refresh.css");
  assert.match(dock, /\.mobile-dock \{[^}]*bottom: max\(8px, env\(safe-area-inset-bottom\)\)/);
});

test("V73 diagnosis runner: scoring, option order and save guards are untouched by the layout change", () => {
  const runner = read("src/components/diagnosis-runner.tsx");
  assert.ok(runner.includes("totals[key] = (totals[key] ?? 0) + Number(value || 0)"));
  assert.ok(runner.includes('supabase.rpc("save_diagnosis_result_with_answers"'));
  assert.match(runner, /databaseSaveInFlight/);
  assert.match(runner, /className="diagnosis-actions"/);
});

test("V73 daily-15 card: references are collapsed, timer/complete/save controls are unchanged", () => {
  const refs = read("src/components/daily-training-references.tsx");
  assert.match(refs, /<details aria-label="この課題に合う参考資料">/);
  assert.match(refs, /<summary>この課題に合う参考資料<\/summary>/);
  const card = read("src/components/daily-training-quality-card.tsx");
  assert.doesNotMatch(card, /確認できていない設定があります。確認できない設定は使わず/);
  assert.match(card, /この練習を完了にする/);
  assert.match(card, /タイマーをリセット/);
  assert.match(card, /5分の計測を開始/);
  assert.match(card, /<h3>確認できていない設定<\/h3>/, "the unverified-settings note is kept inside the details section");
  const css = read("src/components/daily-training-quality-card.module.css");
  assert.match(css, /@media \(max-width: 600px\) \{[^}]*\.timerMain \{ grid-template-columns: 96px/s);
  assert.match(css, /\.controls button, \.soundControls button, \.complete \{ min-height: 44px;/);
});

test("V73 move cards: frame table uses four columns on phones without changing the data order", () => {
  const css = read("src/components/character-unified-page.module.css");
  const block = css.slice(css.indexOf("V73: スマホではフレーム表"));
  assert.match(block, /@media \(max-width: 640px\)/);
  assert.match(block, /\.frames \{ grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
  const page = read("src/components/character-unified-page.tsx");
  const order = ["startup", "active", "recovery", "total", "onHit", "onBlock", "damage"].map((k) => page.indexOf(`["${k}"`));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), "field order stays 発生→持続→硬直→全体→ヒット→ガード→ダメージ");
});

test("V74 move explorer: categories start closed, and search / category / deep link still open the target group", () => {
  const src = read("src/components/character-move-explorer.tsx");
  assert.ok(src.includes("open={active || (!enabled && index === 0) || group.items.some("), "no group is open by default while the explorer is enabled");
  // opening paths are unchanged: an active search/category/scheme filter, and a resolved deep-link target
  assert.match(src, /const active = enabled && \(Boolean\(query\.trim\(\)\) \|\| category !== "all" \|\| scheme !== "all" \|\| strength !== "all"\);/);
  // compat guard for the strength filter: default is "all" (no filtering), the control is hidden unless some item carries a strength,
  // deep links reset it, and the old filters (query/category/scheme) are still applied unchanged.
  assert.match(src, /const \[strength, setStrength\] = useState\("all"\);/);
  assert.match(src, /strength === "all" \|\| item\.strength === strength/);
  assert.match(src, /matchesMoveSearch\(item, query\) && matchesMoveScheme\(item, scheme\)/);
  assert.match(src, /hasStrength \? <div/);
  assert.match(src, /setScheme\("all"\);\s+setStrength\("all"\);/);
  assert.match(src, /visibleTarget && item\.id === visibleTarget\.id && item\.anchorId === visibleTarget\.anchorId/);
  assert.match(src, /focusMoveCardReference\(current, document\)/);
  // each group keeps its name and move count visible while closed
  assert.match(src, /<summary><strong>\{group\.label\}<\/strong><span>\{group\.items\.length\}技<\/span><\/summary>/);
  // move cards themselves (ids, media, frames) are untouched by this change
  assert.match(src, /group\.items\.map\(item => <MoveContent key=\{item\.id\} content=\{item\.content\} \/>\)/);
});

test("V78 low-height phones: option spacing is tightened only under a width and height limit, keeping 48px taps", () => {
  const css = read("src/app/page-experience.css");
  const block = css.slice(css.indexOf("V78: 高さの低いスマホ"));
  assert.ok(block.includes("@media (max-width: 720px) and (max-height: 700px)"));
  assert.ok(block.includes(".diagnosis-option { min-height: 48px;"));
  assert.ok(!block.includes("display: none"), "no content is hidden to gain space");
});

test("V78 phone footer links keep a 40px tap height without changing the link list", () => {
  const css = read("src/app/mobile-refresh.css");
  const block = css.slice(css.indexOf("V78: スマホのフッターリンク"));
  assert.ok(block.includes(".site-footer__nav a { display: flex; align-items: center; min-height: 40px; }"));
});

test("V79 move-card legend is collapsed by default and the players hero label matches the other pages", () => {
  const page = read("src/components/character-unified-page.tsx");
  assert.ok(page.includes("<details className={styles.legendDetails}><summary>表の見かた</summary>"));
  assert.ok(!page.includes("<details className={styles.legendDetails} open"), "legend is closed by default");
  assert.ok(page.includes("「確認中」は未確認項目です"), "the explanation of every state label is kept");
  assert.ok(read("src/app/players/page.tsx").includes('<p className="eyebrow">PLAYERS</p>'));
});
