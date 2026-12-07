import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeSourceLoader} from './helpers/ws12-render-contract.mjs';
const mod=makeSourceLoader()('lib/player-candidates-directory.ts');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('48 candidates become 48 directory cards with team, hometown and SFL-registered characters (no main/sub claim)',()=>{
  const s=mod.candidatePlayerSummaries();
  assert.equal(s.length,48);assert.equal(new Set(s.map(p=>p.slug)).size,48);
  for(const p of s){assert.ok(p.teamName,p.slug);assert.ok(p.region,p.slug);assert.ok(p.characters.length>=1,p.slug);
    for(const c of p.characters){assert.equal(c.role,'sfl_registered');assert.match(c.characterSlug,/^[a-z-]+$/)}
    assert.equal(p.id.startsWith('candidate:'),true);assert.equal(p.imageUrl,null)}
});
test('every registered character name resolves to a slug (no silent drop)',()=>{
  const raw=JSON.parse(read('../src/data/player-research/profile-publication-candidates.json'));
  const s=mod.candidatePlayerSummaries();
  raw.forEach((c,i)=>assert.equal(s[i].characters.length,c.proposedPublic.sflRegisteredCharacters.value.split('・').length,c.playerSlug));
});
test('role label distinguishes SFL registration from main/sub',()=>{
  assert.match(read('../src/lib/player-labels.ts'),/sfl_registered: "SFL登録/);
});
test('preview page: preview-only, login + admin role, notFound otherwise, no DB writes, public /players untouched',()=>{
  const p=read('../src/app/tools/players-preview/page.tsx');
  assert.match(p,/assertAnalysisPreview\(\);/);assert.ok(p.indexOf('assertAnalysisPreview')<p.indexOf('getUser'));
  assert.match(p,/redirect\("\/auth\?next=\/tools\/players-preview"\)/);assert.match(p,/profile\?\.role !== "admin"\) notFound\(\)/);
  assert.doesNotMatch(p,/\.(insert|update|upsert|delete)\(/);assert.match(p,/robots: \{ index: false/);
  const pub=read('../src/app/players/page.tsx');assert.doesNotMatch(pub,/player-candidates-directory|candidatePlayerSummaries|detailAnchorBase/);
  assert.doesNotMatch(read('../src/lib/players.ts'),/player-candidates-directory|profile-publication-candidates/);
});
const load=makeSourceLoader();
test('existing directory filters work on the 48: by name, by team, by character; teams and characters are non-trivial',()=>{
  const f=load('lib/player-directory-filter.ts');const s=mod.candidatePlayerSummaries();
  const byName=s.filter(p=>f.playerMatchesQuery(p,'りゅうきち'));assert.ok(byName.length>=1&&byName.every(p=>p.displayName.includes('りゅうきち')||p.slug.includes('ryukichi')));
  const teams=[...new Set(s.map(p=>p.teamName))];assert.ok(teams.length>=8,'teams '+teams.length);
  const t=teams[0];assert.ok(s.filter(p=>f.playerMatchesFilters(p,{categories:[],characters:[],teams:[t]})).every(p=>p.teamName===t));
  const mai=s.filter(p=>f.playerMatchesFilters(p,{categories:[],characters:['mai'],teams:[]}));assert.ok(mai.length>=5&&mai.every(p=>p.characters.some(c=>c.characterSlug==='mai')));
});
