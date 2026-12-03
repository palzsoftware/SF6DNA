import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const src = readFileSync(new URL("../src/lib/ads-config.ts", import.meta.url), "utf8");
const m = { exports: {} };
new Function("module", "exports", ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports);
const { isAdsEnabled, adsTxtBody, adsClientId, isValidAdSlotId } = m.exports;
const ok = { NEXT_PUBLIC_ADS_ENABLED: "1", NEXT_PUBLIC_ADSENSE_CLIENT: "ca-pub-1234567890123456", NODE_ENV: "production" };

test("ads are disabled by default and in every non-approved state", () => {
  assert.equal(isAdsEnabled({}), false);
  assert.equal(isAdsEnabled({ ...ok, NEXT_PUBLIC_ADS_ENABLED: "0" }), false);
  assert.equal(isAdsEnabled({ ...ok, NEXT_PUBLIC_ADS_ENABLED: undefined }), false);
  assert.equal(isAdsEnabled({ ...ok, NEXT_PUBLIC_ADSENSE_CLIENT: "bad" }), false);
  assert.equal(isAdsEnabled({ ...ok, VERCEL_ENV: "preview" }), false);
  assert.equal(isAdsEnabled({ ...ok, NODE_ENV: "development" }), false);
  assert.equal(isAdsEnabled({ ...ok, VERCEL_ENV: "production" }), true);
});

test("ads.txt only when explicitly enabled with a valid publisher id", () => {
  assert.equal(adsTxtBody({}), null);
  assert.equal(adsTxtBody({ NEXT_PUBLIC_ADSENSE_CLIENT: "ca-pub-1234567890123456" }), null);
  assert.equal(adsTxtBody(ok), "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n");
  assert.equal(adsClientId({ NEXT_PUBLIC_ADSENSE_CLIENT: "x<script>" }), null);
  assert.equal(isValidAdSlotId("1234567890"), true);
  assert.equal(isValidAdSlotId("12ab"), false);
});

test("AdSlot is not mounted anywhere yet and needs consent before loading the script", () => {
  const slot = readFileSync(new URL("../src/components/ad-slot.tsx", import.meta.url), "utf8");
  assert.match(slot, /consent !== "granted"/);
  assert.match(slot, /if \(!clientId \|\| !isValidAdSlotId\(slotId\)\) return null/);
  for (const f of ["../src/app/layout.tsx", "../src/app/diagnosis/page.tsx"]) {
    assert.doesNotMatch(readFileSync(new URL(f, import.meta.url), "utf8"), /AdSlot/);
  }
});

test("placement limits match the Ver.1.0 spec and no page exceeds them", () => {
  const src = readFileSync(new URL("../src/lib/ad-placements.ts", import.meta.url), "utf8");
  const mod = { exports: {} };
  new Function("module", "exports", ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports);
  const { AD_LIMITS, AD_SLOTS, adMode } = mod.exports;
  const spec = { home: [2, 1], character: [3, 2], frames: [3, 2], combos: [3, 2], "analysis-tools": [1, 1], players: [2, 1], videos: [2, 1], "diagnosis-result": [1, 1], "diagnosis-run": [0, 0], "training-run": [0, 0], auth: [0, 0], "my-page": [0, 0] };
  for (const [page, [pc, mobile]] of Object.entries(spec)) {
    assert.deepEqual([AD_LIMITS[page].pc, AD_LIMITS[page].mobile], [pc, mobile], page);
    assert.ok(AD_SLOTS[page].filter((s) => s.devices.includes("pc")).length <= pc, `${page} pc slots`);
    assert.ok(AD_SLOTS[page].filter((s) => s.devices.includes("mobile")).length <= mobile, `${page} mobile slots`);
  }
  assert.equal(adMode({}, false), "off");
  assert.equal(adMode({ VERCEL_ENV: "preview" }, false), "off");
  assert.equal(adMode({ VERCEL_ENV: "preview", NEXT_PUBLIC_ADS_PREVIEW_DUMMY: "1" }, false), "dummy");
  assert.equal(adMode({ VERCEL_ENV: "production", NEXT_PUBLIC_ADS_PREVIEW_DUMMY: "1" }, false), "off");
  assert.equal(adMode({}, true), "live");
});
