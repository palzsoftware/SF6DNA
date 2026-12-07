import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
test("CSPはReport-Onlyのみ(ブロックしない)で、強制CSPヘッダーは設定しない", () => {
  assert.match(src, /key: "Content-Security-Policy-Report-Only"/);
  assert.doesNotMatch(src, /key: "Content-Security-Policy"/);
});
test("CSP方針: 外部オリジンは画像(YouTubeサムネ・GitHub raw)とSupabase接続のみ、frame/object/baseは制限", () => {
  const block = src.slice(src.indexOf("const cspReportOnly"), src.indexOf("const nextConfig"));
  for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'"]) assert.ok(block.includes(d), d);
  assert.ok(block.includes("img-src 'self' data: blob: https://i.ytimg.com https://raw.githubusercontent.com"));
  assert.ok(block.includes("connect-src 'self' https://*.supabase.co wss://*.supabase.co"));
  assert.doesNotMatch(block, /googlesyndication|youtube\.com/, "広告・埋め込みは未導入のため許可しない");
});
test("既存のセキュリティヘッダーを維持", () => {
  for (const k of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security"]) assert.ok(src.includes(k), k);
});

test("CSP Report-OnlyはProductionでは付与せず、外部の報告収集先(report-uri/report-to)を持たない", () => {
  assert.match(src, /process\.env\.VERCEL_ENV === "production" \? \[\]/);
  assert.doesNotMatch(src, /report-uri|report-to|Reporting-Endpoints/i);
});
