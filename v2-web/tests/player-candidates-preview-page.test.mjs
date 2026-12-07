import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(here, "../src/app/tools/player-candidates/page.tsx"), "utf8");

test("確認ページは本番では404、未ログインはログインへ、noindex、動的描画", () => {
  assert.ok(page.indexOf("assertAnalysisPreview()") < page.indexOf("auth.getUser()"));
  assert.ok(page.indexOf("auth.getUser()") < page.indexOf("candidates.map"));
  assert.match(page, /\.from\("profiles"\)\.select\("role"\)/);
  assert.match(page, /profile\?\.role !== "admin"\) notFound\(\)/);
  assert.ok(page.indexOf('role !== "admin"') < page.indexOf("candidates.map"));
  assert.match(page, /redirect\("\/auth\?next=\/tools\/player-candidates"\)/);
  assert.match(page, /index: false, follow: false/);
  assert.match(page, /force-dynamic/);
});
test("承認フラグ・DB・RLSを変更せず、現在のメインは表示しない", () => {
  assert.doesNotMatch(page, /\.(insert|update|upsert|delete|rpc)\(|publicationApproval\s*[:=]\s*"APPROVED"/);
  assert.doesNotMatch(page, /currentMain|現在のメインキャラ\s*</);
  assert.match(page, /現在のメイン・サブとは別/);
});
test("候補ファイルを読む製品コードは確認ページと、管理者限定プレビュー用アダプタだけ", () => {
  const walk = d => readdirSync(d).flatMap(n => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : [f]; });
  const hits = walk(join(here, "../src")).filter(f => /\.(ts|tsx)$/.test(f) && readFileSync(f, "utf8").includes("profile-publication-candidates")).map(f => f.replaceAll("\\", "/").split("/src/")[1]);
  assert.deepEqual(hits.sort(), ["app/tools/player-candidates/page.tsx", "lib/player-candidates-directory.ts", "lib/player-candidates-videos.ts"]);
});
