import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
function load(path, deps = {}) {
  const js = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const m = { exports: {} };
  new Function('module', 'exports', 'require', js)(m, m.exports, name => { if (!(name in deps)) throw new Error(name); return deps[name]; });
  return m.exports;
}
let seen = [];
const { POST } = load('../src/app/api/diagnosis/recommend/route.ts', {
  'next/server': { NextResponse: { json: (body, options) => Response.json(body, options) } },
  '@/lib/bounded-json': load('../src/lib/bounded-json.ts'),
  '@/lib/character-recommendations': { recommendCharacters: async (scores, limit) => { seen.push({ scores, limit }); return [{ slug: 'x' }]; } },
});
const req = (body, raw) => new Request('https://example.com/api/diagnosis/recommend', { method: 'POST', body: raw ?? JSON.stringify(body) });
test('valid scores are forwarded; limit is clamped to 1..10', async () => {
  seen = [];
  assert.equal((await POST(req({ scores: { a_1: 50 }, limit: 999 }))).status, 200);
  assert.equal((await POST(req({ scores: { a_1: 50 }, limit: -3 }))).status, 200);
  assert.equal((await POST(req({ scores: { a_1: 50 }, limit: 'zzz' }))).status, 200);
  assert.deepEqual(seen.map(x => x.limit), [10, 1, 5]);
});
test('oversized body returns 413 and never reaches the recommender', async () => {
  seen = [];
  assert.equal((await POST(req({ scores: { a_1: 50 }, pad: 'x'.repeat(9000) }))).status, 413);
  assert.equal(seen.length, 0);
});
test('too many score keys and malformed JSON are rejected before the recommender', async () => {
  seen = [];
  const many = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`k_${i}`, 10]));
  assert.equal((await POST(req({ scores: many }))).status, 400);
  assert.equal((await POST(req(null, '{'))).status, 400);
  assert.equal((await POST(req({ scores: [] }))).status, 400);
  assert.equal(seen.length, 0);
});
test('invalid UTF-8 bodies return 400 invalid_json, not 500, and never reach the recommender', async () => {
  seen = [];
  const bad = [
    new Uint8Array([0x7b, 0x22, 0x73, 0x63, 0x6f, 0x72, 0x65, 0x73, 0x22, 0x3a, 0xff, 0xfe, 0x7d]), // {"scores":\xff\xfe}
    new Uint8Array([0xc0, 0xaf]), // overlong
    new Uint8Array([0xed, 0xa0, 0x80]), // lone surrogate
    new Uint8Array([0x7b, 0x22, 0x73, 0x63, 0x6f, 0x72, 0x65, 0x73, 0x22, 0x3a, 0x7b, 0x22, 0x61, 0x5f, 0x31, 0x22, 0x3a, 0x35, 0x30, 0x7d, 0x2c, 0x22, 0x78, 0x22, 0x3a, 0x22, 0x80, 0x22, 0x7d]), // valid shape + stray continuation byte
  ];
  for (const raw of bad) {
    const res = await POST(req(null, raw));
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error, 'invalid_json');
  }
  assert.equal(seen.length, 0);
  // limits unchanged: still 413 above 8192 bytes, valid UTF-8 (incl. multibyte) still accepted
  assert.equal((await POST(req(null, new Uint8Array(9000).fill(0x20)))).status, 413);
  assert.equal((await POST(req({ scores: { a_1: 50 }, note: 'テスト' }))).status, 200);
});
