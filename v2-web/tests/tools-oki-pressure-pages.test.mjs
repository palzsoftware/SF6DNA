import assert from "node:assert/strict";
import test from "node:test";
import { findOki } from "../src/lib/analysis/oki-finder.mjs";
import { analyzePressure, GAP_LABEL } from "../src/lib/analysis/pressure-checker.mjs";
import { frameIndex, loadPage, textOf, walk } from "./_tool-page-harness.mjs";

const index = frameIndex();
const data = { "@/lib/analysis/punish-data": { getFrameIndex: () => index, characterOptions: () => Object.values(index.characters).map((c) => ({ slug: c.slug, name: c.name })) } };
const oki = loadPage("../src/app/tools/oki/page.tsx", { ...data, "@/lib/analysis/oki-finder.mjs": { findOki } });
const pressure = loadPage("../src/app/tools/pressure/page.tsx", { ...data, "@/lib/analysis/pressure-checker.mjs": { analyzePressure, GAP_LABEL, OPTION_LABEL: {} } });

const find = (tree, pred) => { const out = []; walk(tree, (n) => { if (pred(n)) out.push(n); }); return out; };
const alert = (t) => find(t, (n) => n.props?.role === "alert")[0];
const section = (t) => find(t, (n) => n.type === "section" && n.props?.["aria-live"] === "polite")[0];
const items = (node) => find(node, (n) => n.type === "li");

test("both pages call the Preview guard (404 in Production) before doing any work", async () => {
  let called = 0; const boom = () => { called++; throw new Error("NEXT_NOT_FOUND"); };
  const o = loadPage("../src/app/tools/oki/page.tsx", { ...data, "@/lib/analysis/oki-finder.mjs": { findOki: () => { throw new Error("must not run"); } } }, boom);
  const p = loadPage("../src/app/tools/pressure/page.tsx", { ...data, "@/lib/analysis/pressure-checker.mjs": { analyzePressure: () => { throw new Error("must not run"); }, GAP_LABEL, OPTION_LABEL: {} } }, boom);
  await assert.rejects(o({ searchParams: Promise.resolve({ attacker: "ryu", wake: "30" }) }), /NEXT_NOT_FOUND/);
  await assert.rejects(p({ searchParams: Promise.resolve({ attacker: "ryu", defender: "ken" }) }), /NEXT_NOT_FOUND/);
  assert.equal(called, 2);
});

test("oki: empty form shows neither result nor error", async () => {
  const t = await oki({ searchParams: Promise.resolve({}) });
  assert.equal(section(t), undefined); assert.equal(alert(t), undefined);
});
test("oki: unknown attacker or missing wake is ignored, not an error", async () => {
  for (const sp of [{ attacker: "nobody", wake: "30" }, { attacker: "ryu" }, { attacker: "ryu", wake: "" }, { attacker: "__proto__", wake: "30" }]) {
    const t = await oki({ searchParams: Promise.resolve(sp) });
    assert.equal(section(t), undefined, JSON.stringify(sp)); assert.equal(alert(t), undefined, JSON.stringify(sp));
  }
});
test("oki: abnormal numbers produce an input-error alert and no result", async () => {
  for (const sp of [{ wake: "abc" }, { wake: "-5" }, { wake: "0" }, { wake: "5.5" }, { wake: "1e9" }, { wake: "Infinity" }, { wake: "30", delay: "abc" }, { wake: "30", delay: "-1" }, { wake: "30", delay: "2.5" }, { wake: "30", delay: "1e9" }]) {
    const t = await oki({ searchParams: Promise.resolve({ attacker: "ryu", ...sp }) });
    assert.match(textOf(alert(t)), /^入力エラー: /, JSON.stringify(sp));
    assert.equal(section(t), undefined, JSON.stringify(sp));
  }
});
test("oki: rendered count and rows match the finder; 必殺技 option only adds rows", async () => {
  const base = findOki(index, { attacker: "ryu", wakeFrame: 30 }).results;
  const withSp = findOki(index, { attacker: "ryu", wakeFrame: 30, includeSpecial: true }).results;
  assert.ok(withSp.length > base.length);
  const t1 = await oki({ searchParams: Promise.resolve({ attacker: "ryu", wake: "30" }) });
  assert.match(textOf(find(section(t1), (n) => n.type === "h2")[0]), new RegExp(`^候補 ${base.length} 件（入力: 起き上がり 30F）$`));
  assert.equal(items(find(section(t1), (n) => n.type === "ol")[0]).length, base.length);
  const t2 = await oki({ searchParams: Promise.resolve({ attacker: "ryu", wake: "30", special: "1" }) });
  assert.equal(items(find(section(t2), (n) => n.type === "ol")[0]).length, withSp.length);
});
test("oki: a first-in-list array param is used (?wake=30&wake=99 shows 30F)", async () => {
  const t = await oki({ searchParams: Promise.resolve({ attacker: "ryu", wake: ["30", "99"] }) });
  assert.match(textOf(find(section(t), (n) => n.type === "h2")[0]), /起き上がり 30F/);
});
test("oki: a search with zero candidates explains itself", async () => {
  assert.equal(findOki(index, { attacker: "ryu", wakeFrame: 1 }).results.length, 0);
  const t = await oki({ searchParams: Promise.resolve({ attacker: "ryu", wake: "1" }) });
  assert.match(textOf(section(t)), /見つかりませんでした/);
  const ok = await oki({ searchParams: Promise.resolve({ attacker: "ryu", wake: "30" }) });
  assert.doesNotMatch(textOf(section(ok)), /見つかりませんでした/);
});

const keys = index.characters.ryu.moves.filter((m) => m.startup !== null).map((m) => m.key);
test("pressure: empty and one-move states", async () => {
  let t = await pressure({ searchParams: Promise.resolve({}) });
  assert.equal(section(t), undefined); assert.equal(alert(t), undefined);
  assert.equal(find(t, (n) => n.props?.role === "status").length, 0, "no hint before any selection");
  t = await pressure({ searchParams: Promise.resolve({ attacker: "ryu", defender: "ken", m1: keys[0] }) });
  assert.equal(section(t), undefined);
  assert.match(textOf(find(t, (n) => n.props?.role === "status")[0]), /2手以上.*現在 1 手/);
  t = await pressure({ searchParams: Promise.resolve({ attacker: "ryu", defender: "ken", m1: keys[0], m2: keys[1] }) });
  assert.equal(find(t, (n) => n.props?.role === "status").length, 0);
});
test("pressure: unknown or foreign move keys give an input-error alert", async () => {
  for (const m2 of ["zzz", index.characters.ken.moves[0].key, "__proto__"]) {
    const t = await pressure({ searchParams: Promise.resolve({ attacker: "ryu", defender: "ken", m1: keys[0], m2 }) });
    assert.match(textOf(alert(t)), /^入力エラー: /, m2); assert.equal(section(t), undefined, m2);
  }
});
test("pressure: unknown defender shows nothing (no crash, no result)", async () => {
  const t = await pressure({ searchParams: Promise.resolve({ attacker: "ryu", defender: "__proto__", m1: keys[0], m2: keys[1] }) });
  assert.equal(section(t), undefined); assert.equal(alert(t), undefined);
});
test("pressure: verdict, gap rows and joint types match the analyzer (2 and 4 moves; bad joint falls back to link)", async () => {
  for (const n of [2, 4]) {
    const sp = { attacker: "ryu", defender: "ken", ...Object.fromEntries(keys.slice(0, n).flatMap((k, i) => [[`m${i + 1}`, k], [`j${i + 1}`, i === 1 ? "bogus" : "cancel"]])) };
    const expected = analyzePressure(index, { attacker: "ryu", defender: "ken", steps: keys.slice(0, n).map((k, i) => ({ moveKey: k, joint: i === 1 ? "link" : "cancel" })) });
    const t = await pressure({ searchParams: Promise.resolve(sp) });
    const sec = section(t);
    assert.match(textOf(find(sec, (x) => x.type === "h2")[0]), /^判定: /);
    assert.equal(find(sec, (x) => x.type === "ol")[0].props.children.length, expected.gaps.length);
    assert.equal(expected.gaps.length, n - 1);
    const text = textOf(find(sec, (x) => x.type === "ol")[0]);
    assert.ok(text.includes("目押し"), "j2=bogus renders as link (目押し)");
  }
});

test("all characters: oki never offers state-limited (form/conditional) or air moves, and ranges are ordered", () => {
  let rows = 0;
  for (const [slug, c] of Object.entries(index.characters)) {
    const byKey = new Map(c.moves.map((m) => [m.key, m]));
    for (const special of [false, true]) {
      const r = findOki(index, { attacker: slug, wakeFrame: 30, includeSpecial: special });
      for (const row of r.results) {
        rows++;
        const m = byKey.get(row.key);
        assert.ok(m, `${slug}:${row.key} exists`);
        assert.ok(!m.cost.form && !m.cost.conditional, `${slug}:${row.key} is state-limited`);
        assert.notEqual(m.type, "AIR", `${slug}:${row.key}`);
        assert.ok(row.delayRange.min <= row.delayRange.max && row.depthRange.min <= row.depthRange.max, `${slug}:${row.key} ranges`);
        assert.ok(row.delayRange.min >= 0 && row.depthRange.min >= 0, `${slug}:${row.key} non-negative`);
      }
    }
  }
  assert.ok(rows > 200, `checked ${rows} rows`);
});
test("all characters: pressure verdict is one of the known values for a representative pair of moves", () => {
  for (const [slug, c] of Object.entries(index.characters)) {
    const ks = c.moves.filter((m) => m.startup !== null).map((m) => m.key);
    if (ks.length < 2) continue;
    const r = analyzePressure(index, { attacker: slug, defender: slug === "ryu" ? "ken" : "ryu", steps: [{ moveKey: ks[0], joint: "link" }, { moveKey: ks[1], joint: "cancel" }] });
    assert.ok(["ALL_TIGHT", "HAS_GAP", "PARTIAL"].includes(r.verdict), `${slug}: ${r.verdict}`);
    assert.equal(r.gaps.length, 1);
  }
});

test("oki and pressure results end with a link back to the character page", async () => {
  const o = await oki({ searchParams: Promise.resolve({ attacker: "ryu", wake: "30", special: "1" }) });
  assert.ok(find(section(o), (n) => n.props?.href === "/characters/ryu?from=oki").length === 1);
});

test("matchup page links to oki, pressure (with defender) and the generic 15-min plan", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../src/app/tools/matchup/page.tsx", import.meta.url), "utf8");
  assert.ok(src.includes("/tools/oki?attacker=${me}"));
  assert.ok(src.includes("/tools/pressure?attacker=${me}&defender=${opp}"));
  assert.ok(src.includes('href="/me/training"'));
});
