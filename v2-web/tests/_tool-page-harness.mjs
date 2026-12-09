// Loads an analysis tool page.tsx with its UI imports stubbed and the REAL analysis libs + official frame data,
// so tests can call the async server component and inspect the element tree it returns.
import fs from "node:fs";
import ts from "typescript";
import { buildFrameIndex } from "../src/lib/analysis/build-frame-index.mjs";

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), "utf8");
export function frameIndex() {
  const idx = buildFrameIndex(JSON.parse(read("../src/data/SF6DNA_WS5_OFFICIAL_TXT_CANONICAL_20261026.json")), JSON.parse(read("../src/data/character-videos/character-ids.json")));
  delete idx.characters.arjun;
  return idx;
}
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
export function loadPage(rel, libs, guard = () => {}) {
  const js = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const m = { exports: {} };
  const Marker = (name) => Object.assign(() => null, { displayName: name });
  const stubs = {
    "react/jsx-runtime": jsx,
    "@/components/ad-zone": { AdZone: Marker("AdZone") },
    "next/link": { default: Marker("Link") },
    "@/lib/character-analysis-links": { toolReturnLinks: (kind, slug) => [{ href: `/characters/${slug}?from=${kind}`, label: kind }] },
    "@/lib/analysis/preview-guard": { assertAnalysisPreview: guard },
    "../_components/analysis": {
      AnalysisHero: Marker("AnalysisHero"), CharSelect: Marker("CharSelect"), Notes: Marker("Notes"), PATCH_NOTE: "PATCH",
      one: (v) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "", num: (v) => (v === "" ? undefined : Number(v)),
    },
    ...libs,
  };
  new Function("module", "exports", "require", js)(m, m.exports, (n) => { if (!(n in stubs)) throw new Error(`unstubbed import ${n}`); return stubs[n]; });
  return m.exports.default;
}
export function walk(node, visit) {
  if (node == null || typeof node !== "object") return;
  if (Array.isArray(node)) return node.forEach((n) => walk(n, visit));
  visit(node);
  walk(node.props?.children, visit);
}
export function textOf(node) {
  let out = "";
  const rec = (n) => { if (n == null || typeof n === "boolean") return; if (typeof n === "string" || typeof n === "number") { out += n; return; } if (Array.isArray(n)) return n.forEach(rec); rec(n.props?.children); };
  rec(node); return out;
}
