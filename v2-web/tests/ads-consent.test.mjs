import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const load = (rel) => {
  const src = readFileSync(new URL(rel, import.meta.url), "utf8");
  const m = { exports: {} };
  new Function("module", "exports", ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports);
  return m.exports;
};
const { ADS_CONSENT_KEY, readAdsConsent, writeAdsConsent } = load("../src/lib/ads-consent.ts");
const mem = () => { const map = new Map(); return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => { map.set(k, v); }, removeItem: (k) => { map.delete(k); }, map }; };

test("only an explicit grant counts as consent; unknown values and missing storage never grant", () => {
  const s = mem();
  assert.equal(readAdsConsent(s), "unset");
  s.setItem(ADS_CONSENT_KEY, "yes");
  assert.equal(readAdsConsent(s), "unset");
  s.setItem(ADS_CONSENT_KEY, "granted");
  assert.equal(readAdsConsent(s), "granted");
  assert.equal(readAdsConsent(null), "denied");
  assert.equal(readAdsConsent({ getItem() { throw new Error("blocked"); } }), "denied");
});

test("consent can be granted, withdrawn and reset; a failed write is reported", () => {
  const s = mem();
  assert.equal(writeAdsConsent(s, "granted"), true);
  assert.equal(readAdsConsent(s), "granted");
  assert.equal(writeAdsConsent(s, "denied"), true);
  assert.equal(readAdsConsent(s), "denied");
  assert.equal(writeAdsConsent(s, "unset"), true);
  assert.equal(readAdsConsent(s), "unset");
  assert.equal(writeAdsConsent(null, "granted"), false);
  assert.equal(writeAdsConsent({ setItem() { throw new Error("quota"); }, removeItem() {} }, "granted"), false);
});

test("ad script is created only after consent is granted, never on unset/denied, and the settings control follows the same key", () => {
  const slot = readFileSync(new URL("../src/components/ad-slot.tsx", import.meta.url), "utf8");
  assert.match(slot, /consent !== "granted" \|\| pushed\.current\) return;/);
  assert.match(slot, /if \(consent !== "granted"\) return null;/);
  assert.ok(slot.includes("ADS_CONSENT_EVENT"));
  assert.ok(!/localStorage\.setItem\(CONSENT_KEY/.test(slot));
  const settings = readFileSync(new URL("../src/components/ad-consent-settings.tsx", import.meta.url), "utf8");
  assert.ok(settings.includes("writeAdsConsent") && settings.includes("ADS_CONSENT_EVENT"));
  assert.ok(settings.includes("同意しなくても、診断・検索・練習機能は同じように使えます"));
});

test("the consent control is mounted in the footer only when ads are enabled, and no ad zone exists on diagnosis, practice or auth pages", () => {
  const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /isAdsEnabled\(\) \? <AdConsentSettings \/> : null/);
  for (const f of ["../src/app/diagnosis/page.tsx", "../src/app/me/training/page.tsx", "../src/app/auth/page.tsx", "../src/components/diagnosis-runner.tsx", "../src/components/daily-training-quality-card.tsx"]) {
    let text = "";
    try { text = readFileSync(new URL(f, import.meta.url), "utf8"); } catch { continue; }
    assert.ok(!text.includes("AdZone") && !text.includes("AdSlot"), f);
  }
});
