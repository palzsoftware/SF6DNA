import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

// V65 (V-1): 「同じ試合のフル配信」 links appear only for APPROVED full streams. PENDING / HOLD(excluded = unregistered) / unknown get no link;
// the approved clip card itself stays visible; video-list publication rules are not weakened.
const require = createRequire(import.meta.url);
function realModule(file) {
  const result = { exports: {} };
  const script = ts.transpileModule(readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const dir = file.slice(0, file.lastIndexOf("/") + 1);
  new Function("module", "exports", "require", script)(result, result.exports, name => {
    if (name.endsWith(".css")) return { default: {} };
    if (name.endsWith(".json")) {
      const path = name.startsWith("@/") ? `../src/${name.slice(2)}` : new URL(name, new URL(`../src/${dir}`, import.meta.url)).href;
      return { __esModule: true, default: JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) };
    }
    const local = name.startsWith("@/") ? name.slice(2) : name.startsWith(".") ? new URL(name, `file:///${dir}`).pathname.slice(1) : null;
    if (local) return realModule(local + (existsSync(new URL(`../src/${local}.tsx`, import.meta.url)) ? ".tsx" : ".ts"));
    return require(name);
  });
  return result.exports;
}
const reg = realModule("lib/registered-youtube-videos.ts");
const { PlayerRecommendedVideos } = realModule("components/player-recommended-videos.tsx");
const { approvedYoutubeIds, isApprovedFullStream } = realModule("lib/full-stream-approval.ts");
const PROD = "wnuxaxbrpudyypzdbdho";
const id = (n) => `V65fs${String(n).padStart(6, "0")}`; // 11 chars
const CLIP = id(1), FULL_OK = id(2), FULL_PENDING = id(3), FULL_HOLD = id(4), FULL_UNREG = id(5);
const clip = (key, full, extra = {}) => ({ key, playerSlug: "fx-player", title: `clip ${key}`, youtubeId: CLIP, channelName: "ch", kind: "大会対戦", reason: "r",
  relationConfirmed: true, publicationApproval: "APPROVED", sourceDate: "2026-11-01", sameMatchFullStream: full ? { youtubeId: full, startSeconds: 12 } : undefined, ...extra });
const binding = (key) => ({ environment: PROD, playerId: "00000000-0000-0000-0000-0000000000b1", playerSlug: "fx-player", recommendationKey: key });
const charRow = (youtubeId, approval) => ({ key: `c-${youtubeId}`, characterSlug: null, youtubeId, title: "t", channelName: "c", sourceDate: "2026-11-01", category: "対戦", origin: "o", playerSlug: null, caution: null, publicationApproval: approval });
// registries: FULL_OK approved; FULL_PENDING pending-only; FULL_HOLD not registered at all (held / excluded rows are not in the data); FULL_UNREG unknown.
const characters = [charRow(FULL_OK, "APPROVED"), charRow(FULL_PENDING, "PENDING")];
const linksFor = (fullId) => {
  const players = [clip("k1", fullId)];
  const cards = reg.registeredYouTubeVideos(PROD, false, { players, bindings: [binding("k1")], characters, supplements: [], tournaments: [] });
  return cards;
};

test("approved full stream: link is shown on the approved clip card", () => {
  const cards = linksFor(FULL_OK);
  const card = cards.find(c => c.id === `youtube:${CLIP}`);
  assert.ok(card);
  assert.ok(card.supportingLinks.some(l => l.url.includes(FULL_OK)));
});
test("PENDING full stream: no link, approved clip card is kept", () => {
  const card = linksFor(FULL_PENDING).find(c => c.id === `youtube:${CLIP}`);
  assert.ok(card, "approved clip stays");
  assert.deepEqual(card.supportingLinks, []);
});
test("HOLD / excluded full stream (not in any approved registry): no link", () => {
  const card = linksFor(FULL_HOLD).find(c => c.id === `youtube:${CLIP}`);
  assert.ok(card); assert.deepEqual(card.supportingLinks, []);
});
test("unregistered full stream: no link", () => {
  const card = linksFor(FULL_UNREG).find(c => c.id === `youtube:${CLIP}`);
  assert.ok(card); assert.deepEqual(card.supportingLinks, []);
});
test("approved clip body is kept for every case and no card is created for the unapproved full stream", () => {
  for (const f of [FULL_OK, FULL_PENDING, FULL_HOLD, FULL_UNREG, undefined]) {
    const cards = linksFor(f);
    assert.ok(cards.some(c => c.id === `youtube:${CLIP}`), String(f));
    assert.ok(!cards.some(c => [FULL_PENDING, FULL_HOLD, FULL_UNREG].map(x => `youtube:${x}`).includes(c.id)), `${f}: no card for an unapproved full stream`);
  }
});
test("a PENDING clip is still not shown (publication rule unchanged)", () => {
  const players = [clip("k1", FULL_OK, { publicationApproval: "PENDING" })];
  const cards = reg.registeredYouTubeVideos(PROD, false, { players, bindings: [binding("k1")], characters, supplements: [], tournaments: [] });
  assert.ok(!cards.some(c => c.id === `youtube:${CLIP}`));
});
test("helper fails closed", () => {
  assert.equal(isApprovedFullStream(FULL_OK, undefined), false);
  assert.equal(isApprovedFullStream(undefined, new Set([FULL_OK])), false);
  assert.equal(isApprovedFullStream(FULL_OK, approvedYoutubeIds([{ youtubeId: FULL_OK, publicationApproval: "APPROVED" }])), true);
  assert.equal(isApprovedFullStream(FULL_PENDING, approvedYoutubeIds([{ youtubeId: FULL_PENDING, publicationApproval: "PENDING" }])), false);
});
test("Player page component: link only for approved full streams; missing approved set = only APPROVED rows among the items; clip card stays", () => {
  const render = (full, approved) => renderToStaticMarkup(React.createElement(PlayerRecommendedVideos, { playerSlug: "fx-player", items: [clip("k1", full)], approvedFullStreamIds: approved }));
  const ok = render(FULL_OK, new Set([FULL_OK]));
  assert.ok(ok.includes(`data-same-match-full-stream="${FULL_OK}"`));
  for (const [full, approved] of [[FULL_PENDING, new Set([FULL_OK])], [FULL_HOLD, new Set([FULL_OK])], [FULL_UNREG, new Set()], [FULL_OK, undefined]]) {
    const html = render(full, approved);
    assert.ok(!html.includes("data-same-match-full-stream"), `${full}`);
    assert.ok(!html.includes(full), `${full} not linked at all`);
    assert.ok(html.includes(`data-recommendation-key="k1"`), "clip card stays");
  }
});
test("the real data: no PENDING-only or unknown full stream is linked from the projection", () => {
  const players = JSON.parse(readFileSync(new URL("../src/data/player-research/videos.json", import.meta.url), "utf8"));
  const approved = approvedYoutubeIds(players, JSON.parse(readFileSync(new URL("../src/data/character-videos/registered.json", import.meta.url), "utf8")), JSON.parse(readFileSync(new URL("../src/data/tournament-videos/registered.json", import.meta.url), "utf8")));
  const cards = reg.registeredYouTubeVideos(PROD, false);
  for (const c of cards) for (const l of c.supportingLinks ?? []) {
    const m = l.url.match(/v=([A-Za-z0-9_-]{11})/);
    assert.ok(m && approved.has(m[1]), `unapproved supporting link ${l.url}`);
  }
  assert.ok(!cards.some(c => (c.supportingLinks ?? []).some(l => l.url.includes("BDKiKN1KD0s"))), "BDKiKN1KD0s is not linked");
});

test("local review mode (draftPreview / preview) keeps showing every unapproved row as before; public mode never links a PENDING full stream", () => {
  const html = renderToStaticMarkup(React.createElement(PlayerRecommendedVideos, { playerSlug: "fx-player", items: [clip("k1", FULL_PENDING)], draftPreview: true, approvedFullStreamIds: new Set() }));
  assert.ok(html.includes(`data-same-match-full-stream="${FULL_PENDING}"`), "local review only");
  const players = [clip("k1", FULL_PENDING)];
  const local = reg.registeredYouTubeVideos(PROD, true, { players, bindings: [binding("k1")], characters, supplements: [], tournaments: [] }).find(c => c.id === `youtube:${CLIP}`);
  assert.ok(local.supportingLinks.some(l => l.url.includes(FULL_PENDING)), "local review only");
  const pub = reg.registeredYouTubeVideos(PROD, false, { players, bindings: [binding("k1")], characters, supplements: [], tournaments: [] }).find(c => c.id === `youtube:${CLIP}`);
  assert.deepEqual(pub.supportingLinks, []);
});
