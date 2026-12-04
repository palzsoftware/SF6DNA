import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groupStrategyCards, availableAxes, childMatches, parentKey } from "../src/lib/strategy-card-grouping.ts";

const cards = JSON.parse(readFileSync(new URL("../src/lib/strategy-research-cards-20261118.json", import.meta.url), "utf8"));
const hold = new Set(JSON.parse(readFileSync(new URL("../src/lib/strategy-reference-source-hold-20261120.json", import.meta.url), "utf8")).holdCardIds);
const shown = cards.filter(card => !hold.has(card.id));
const byChar = (slug, category) => shown.filter(card => card.characterSlug === slug && card.category === category);

test("grouping never drops, duplicates or renames a record id (all 32 characters, 4 kinds)", () => {
  for (const slug of new Set(shown.map(card => card.characterSlug))) {
    for (const category of ["combo", "setplay", "pressure", "counter"]) {
      const input = byChar(slug, category);
      const ids = groupStrategyCards(input).flatMap(group => group.children.map(child => child.id));
      assert.deepEqual([...ids].sort(), input.map(card => card.id).sort(), `${slug} ${category}`);
    }
  }
});

test("Luke counter cards for the three Sand Blast strengths become one parent with 弱/中/強 children", () => {
  const groups = groupStrategyCards(byChar("luke", "counter"));
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].children.map(child => child.label), ["弱", "中", "強"]);
  assert.deepEqual(groups[0].children.map(child => child.id), ["guide-ref:LK26-COUNTER-001", "guide-ref:LK26-COUNTER-002", "guide-ref:LK26-COUNTER-003"]);
  assert.equal(groups[0].title, "相手のサンドブラスト");
});

test("Luke 弱ナックル締め set-plays are one parent; distinct combos stay separate", () => {
  const setplay = groupStrategyCards(byChar("luke", "setplay"));
  const input = byChar("luke", "setplay");
  assert.equal(setplay.length, 1);
  assert.equal(setplay[0].children.length, input.length, "every shown record is a child; none is dropped");
  assert.ok(input.length >= 2);
  assert.equal(groupStrategyCards(byChar("luke", "combo")).length, byChar("luke", "combo").length);
});

test("axis chips list only values that exist and only when there is a real choice", () => {
  const [group] = groupStrategyCards(byChar("luke", "counter"));
  assert.deepEqual(availableAxes(group.children), [{ axis: "strength", values: ["弱", "中", "強"] }]);
  assert.ok(childMatches(group.children[0], "strength", "弱"));
  assert.ok(!childMatches(group.children[0], "strength", "OD"), "OD does not exist for this parent, so it is not selectable");
  assert.deepEqual(availableAxes([group.children[0]]), []);
});

test("SA finish and hit state are read only from the record's own text", () => {
  const base = { id: "t", category: "combo", title: "x", commandJapanese: "", condition: "", position: "" };
  const [sa2] = groupStrategyCards([{ ...base, commandJapanese: "立ち強P → 弱FN → SA2" }]);
  assert.equal(sa2.children[0].traits.finish, "SA2");
  const [none] = groupStrategyCards([{ ...base, commandJapanese: "立ち強P → 弱FN → 中ライジングアッパー" }]);
  assert.equal(none.children[0].traits.finish, "必殺技");
  assert.equal(none.children[0].traits.hit, undefined, "no hit state is invented");
  assert.equal(parentKey({ ...base, category: "setplay", title: "単独タイトル" }), "", "a set-play without a parent/child title is never grouped");
});

test("the research grid renders groups through StrategyCardGroup, keeps per-card anchors and the collection saves the selected child", () => {
  const grid = readFileSync(new URL("../src/components/character-strategy-research-grid.tsx", import.meta.url), "utf8");
  assert.match(grid, /groupStrategyCards\(cards\)/);
  assert.match(grid, /data-reference-card-id=/);
  const group = readFileSync(new URL("../src/components/strategy-card-group.tsx", import.meta.url), "utf8");
  assert.match(group, /refId=\{current\.id\}/);
  assert.match(group, /hidden=\{child\.id !== current\.id\}/);
  assert.match(group, /disabled=\{hidden\}/);
  assert.match(group, /#route-/);
});

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { makeSourceLoader } from "./helpers/ws12-render-contract.mjs";

test("SSR: Luke counter slot renders one parent with a 弱/中/強 radio switch, every child anchored, and no empty frame", () => {
  const env = { ...process.env };
  try {
    Object.assign(process.env, { VERCEL_ENV: "preview", NODE_ENV: "production" });
    const Slot = makeSourceLoader({ "server-only": {} })("components/character-strategy-slot.tsx").CharacterStrategySlot;
    const html = renderToStaticMarkup(React.createElement(Slot, { kind: "counter", characterSlug: "luke" }));
    assert.match(html, /role="radiogroup"/);
    assert.match(html, /相手のサンドブラスト/);
    for (const label of ["弱", "中", "強"]) assert.match(html, new RegExp(`role="radio"[^>]*>${label}<`));
    for (const id of ["LK26-COUNTER-001", "LK26-COUNTER-002", "LK26-COUNTER-003"]) {
      assert.match(html, new RegExp(`data-reference-card-id="guide-ref:${id}"`));
      assert.match(html, new RegExp(`id="route-guide-ref:${id}"`));
    }
    assert.equal((html.match(/data-route-panel=/g) || []).length, 3);
    assert.equal((html.match(/ hidden=""/g) || []).length, 2, "only the selected child is visible");
    assert.doesNotMatch(html, /今後のアップデートで追加予定|undefined|NaN/);
    const single = renderToStaticMarkup(React.createElement(Slot, { kind: "combo", characterSlug: "luke" }));
    assert.doesNotMatch(single, /role="radiogroup"/, "a single-route card shows no switcher");
  } finally { for (const k of Object.keys(process.env)) if (!(k in env)) delete process.env[k]; Object.assign(process.env, env); }
});

test("SSR (synthetic data): reference video cards render only for the selected child, open safely, and drop non-https links", () => {
  const { StrategyCardGroup } = makeSourceLoader({ "server-only": {} })("components/strategy-card-group.tsx");
  const traits = { strength: "弱" };
  const routes = ["a", "b"].map(id => ({ id: `syn:${id}`, label: id, traits, node: React.createElement("p", null, `panel-${id}`) }));
  const refs = { "syn:a": [
    { id: "v1", title: "合成動画A", channel: "合成ch", url: "https://www.youtube.com/watch?v=SYNTHETIC1", timestamp: "0:30" },
    { id: "v2", title: "危険リンク", url: "javascript:alert(1)" },
  ], "syn:b": [{ id: "v3", title: "合成動画B", url: "https://www.youtube.com/watch?v=SYNTHETIC2" }] };
  const html = renderToStaticMarkup(React.createElement(StrategyCardGroup, { kind: "counter", title: "合成親", routes, references: refs }));
  assert.match(html, /aria-label="参考動画"/);
  assert.match(html, /合成動画A/);
  assert.doesNotMatch(html, /合成動画B/, "references follow the selected child only");
  assert.doesNotMatch(html, /javascript:|危険リンク/);
  assert.match(html, /<a href="https:\/\/www\.youtube\.com\/watch\?v=SYNTHETIC1" target="_blank" rel="noopener noreferrer"/);
});

test("SSR: Luke counter cards describe the OPPONENT's move (not the player's command) and the strength is chosen in one place only", () => {
  const env = { ...process.env };
  try {
    Object.assign(process.env, { VERCEL_ENV: "preview", NODE_ENV: "production" });
    const Slot = makeSourceLoader({ "server-only": {} })("components/character-strategy-slot.tsx").CharacterStrategySlot;
    const html = renderToStaticMarkup(React.createElement(Slot, { kind: "counter", characterSlug: "luke" }));
    assert.doesNotMatch(html, /対策コマンド/, "the opponent's move is never labelled as the player's counter command");
    assert.match(html, /相手の行動/);
    assert.match(html, /相手：ルーク/);
    assert.match(html, /自分の対策（参考・未検証）/);
    assert.match(html, /ルークの弱サンドブラスト/);
    assert.match(html, /ガード後の相手F/);
    assert.doesNotMatch(html, /相手ガード時/);
    assert.equal((html.match(/aria-pressed=/g) || []).length, 0, "no second 弱/中/強 selector next to the route switcher");
    assert.equal((html.match(/role="radio"/g) || []).length, 3);
  } finally { for (const k of Object.keys(process.env)) if (!(k in env)) delete process.env[k]; Object.assign(process.env, env); }
});

import { strategyTagFor, STRATEGY_TAGS } from "../src/lib/strategy-tags.ts";

test("strategy tags: assigned only from literal keywords in the route's own text, never guessed", () => {
  assert.equal(strategyTagFor("DRシミー")?.id, "shimmy");
  assert.equal(strategyTagFor("DR投げ")?.id, "throw");
  assert.equal(strategyTagFor("ジャスパ後の反撃")?.id, "justParry");
  assert.equal(strategyTagFor("パリィ")?.id, "parry");
  assert.equal(strategyTagFor("弱")?.id, undefined, "a bare 弱/中/強 label gets no icon");
  assert.equal(strategyTagFor("端・詐欺飛び")?.id, "fuzzy");
  assert.equal(strategyTagFor("通常ヒット・Drive消費")?.id, undefined);
  assert.equal(strategyTagFor(null), null);
  assert.equal(new Set(STRATEGY_TAGS.map(t => t.id)).size, STRATEGY_TAGS.length);
  assert.ok(STRATEGY_TAGS.every(t => t.label.length > 0), "every tag has a Japanese label");
});

test("SSR: Luke setplay shows tag icons + Japanese labels on route chips, the key condition stays visible and the long explanation is folded", () => {
  const env = { ...process.env };
  try {
    Object.assign(process.env, { VERCEL_ENV: "preview", NODE_ENV: "production" });
    const Slot = makeSourceLoader({ "server-only": {} })("components/character-strategy-slot.tsx").CharacterStrategySlot;
    const html = renderToStaticMarkup(React.createElement(Slot, { kind: "setplay", characterSlug: "luke" }));
    for (const label of ["DR打撃", "DR投げ", "DRシミー"]) assert.match(html, new RegExp(`role="radio"[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?</svg>${label}<`));
    assert.match(html, /class="keyCond"|keyCond/);
    assert.match(html, /<details[^>]*><summary>用途・解説・注意を開く<\/summary>/);
    assert.doesNotMatch(html, /undefined|NaN/);
  } finally { for (const k of Object.keys(process.env)) if (!(k in env)) delete process.env[k]; Object.assign(process.env, env); }
});
