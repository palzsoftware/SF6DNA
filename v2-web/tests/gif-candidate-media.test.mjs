import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const js = ts.transpileModule(readFileSync(new URL('../src/lib/gif-candidate-media.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} }; new Function('exports', 'module', 'require', js)(mod.exports, mod, () => ({})); const g = mod.exports;
const data = JSON.parse(readFileSync(new URL('../src/data/GIF_CARD_CONNECTION_CANDIDATES_20261207.json', import.meta.url), 'utf8'));
const row = data.rows[0]; const moves = [{ id: row.moveId, slug: row.moveSlug }];
const env = { VERCEL_ENV: 'preview', GIF_CANDIDATE_BASE_URL: 'https://example.test/gifs/' };

test('91 strictly passed rows: unique ids, full sha256, safe file names, no ADOPT_MINOR/REJECT', () => {
  assert.equal(data.rows.length, 91);
  assert.equal(new Set(data.rows.map(r => r.moveId)).size, 91);
  for (const r of data.rows) { assert.match(r.sha256, /^[a-f0-9]{64}$/); assert.match(r.file, /^[A-Za-z0-9][A-Za-z0-9._-]*\.gif$/); assert.doesNotMatch(r.qa, /MINOR|REJECT|NG/); assert.ok(r.bytes > 0); }
});
test('shown only in Preview with a configured safe base URL', () => {
  const m = g.gifCandidateMedia(data.rows, row.characterSlug, moves, env);
  assert.equal(m.get(row.moveId).mediaUrl, `https://example.test/gifs/${row.characterSlug}/${row.file}`);
  assert.equal(m.get(row.moveId).status, 'candidate_unapproved');
  assert.equal(g.gifCandidateMedia(data.rows, row.characterSlug, moves, { ...env, VERCEL_ENV: 'production' }).size, 0);
  assert.equal(g.gifCandidateMedia(data.rows, row.characterSlug, moves, { ...env, VERCEL_ENV: 'development' }).size, 0);
  assert.equal(g.gifCandidateMedia(data.rows, row.characterSlug, moves, { VERCEL_ENV: 'preview' }).size, 0);
  assert.equal(g.gifCandidateMedia(data.rows, row.characterSlug, moves, { ...env, GIF_CANDIDATE_BASE_URL: 'http://evil.test/x' }).size, 0);
  assert.equal(g.gifCandidateMedia(data.rows, row.characterSlug, moves, { ...env, GIF_CANDIDATE_BASE_URL: 'https://u:p@x.test/' }).size, 0);
});
test('exact moveId+slug only; other characters and mismatched slugs get nothing', () => {
  assert.equal(g.gifCandidateMedia(data.rows, 'ryu', moves, env).size === 0 || row.characterSlug === 'ryu', true);
  assert.equal(g.gifCandidateMedia(data.rows, row.characterSlug, [{ id: row.moveId, slug: 'other-slug' }], env).size, 0);
  assert.equal(g.gifCandidateMedia(data.rows, '../x', moves, env).size, 0);
});
