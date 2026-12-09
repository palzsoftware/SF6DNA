import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("my pages gate: closed in Production by default, open in Preview/Development, one explicit switch", () => {
  const src = read("src/lib/my-pages-gate.ts");
  assert.match(src, /export const MY_PAGES_PUBLIC = false as boolean;/, "default must stay closed until the owner opens it");
  assert.match(src, /MY_PAGES_PUBLIC \|\| isAnalysisPreviewAllowed\(env\)/);
});
test("every my-page entry point uses the single gate (no stray preview guards left)", () => {
  for (const p of ["src/app/me/page.tsx", "src/app/me/dashboard/page.tsx", "src/app/me/collection/page.tsx"]) {
    const s = read(p);
    assert.match(s, /assertMyPagesOpen\(\)/, p);
    assert.doesNotMatch(s, /assertAnalysisPreview/, p);
  }
  assert.match(read("src/components/collection-add.tsx"), /isMyPagesOpen\(\)/);
  assert.match(read("src/components/my-ui.tsx"), /showMe = isMyPagesOpen\(\)/);
});
