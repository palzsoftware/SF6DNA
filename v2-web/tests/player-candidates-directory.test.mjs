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
const vid=load('lib/player-candidates-videos.ts');
test('connection: all 48 players have approved+confirmed videos; PENDING/unconfirmed are never returned',()=>{
  const s=mod.candidatePlayerSummaries();
  for(const p of s){const v=vid.approvedVideosForPlayer(p.slug);assert.ok(v.length>=1,p.slug);for(const x of v)assert.match(x.youtubeId,/^[A-Za-z0-9_-]{11}$/)}
  const fake=[{playerSlug:'x',youtubeId:'aaaaaaaaaaa',title:'t',channelName:'c',kind:'k',reason:'r',relationConfirmed:true,publicationApproval:'PENDING'},{playerSlug:'x',youtubeId:'bbbbbbbbbbb',title:'t',channelName:'c',kind:'k',reason:'r',relationConfirmed:false,publicationApproval:'APPROVED'},{playerSlug:'x',youtubeId:'ccccccccccc',title:'t',channelName:'c',kind:'k',reason:'r',relationConfirmed:true,publicationApproval:'APPROVED'},{playerSlug:'x',youtubeId:'bad',title:'t',channelName:'c',kind:'k',reason:'r',relationConfirmed:true,publicationApproval:'APPROVED'}];
  assert.deepEqual(vid.approvedVideosForPlayer('x',fake).map(v=>v.youtubeId),['ccccccccccc']);
});
test('official 34: every match is reachable from BOTH players with own/opponent perspective swapped, still PENDING',()=>{
  const raw=JSON.parse(read('../src/data/player-research/video-match-facts.official-metadata-candidates.json')).candidates;
  assert.equal(raw.length,34);
  for(const f of raw){
    const a=vid.officialMatchupsForPlayer(f.playerSlug).find(m=>m.youtubeId===f.youtubeId);
    assert.ok(a);assert.equal(a.ownCharacterSlug,f.playerCharacterSlug);assert.equal(a.approval,'PENDING');
    const b=a.opponentSlug&&vid.officialMatchupsForPlayer(a.opponentSlug).find(m=>m.youtubeId===f.youtubeId);
    assert.ok(b,'opponent side '+f.youtubeId);assert.equal(b.ownCharacterSlug,f.opponentCharacterSlug);assert.equal(b.opponentCharacterSlug,f.playerCharacterSlug);
  }
});
test('detail page: preview-only, login+admin, read-only, links use validated YouTube IDs',()=>{
  const p=read('../src/app/tools/players-preview/[slug]/page.tsx');
  assert.ok(p.indexOf('assertAnalysisPreview')<p.indexOf('getUser'));assert.match(p,/profile\?\.role !== "admin"\) notFound\(\)/);
  assert.doesNotMatch(p,/\.(insert|update|upsert|delete)\(/);assert.match(p,/robots: \{ index: false/);
  assert.match(read('../src/lib/player-candidates-videos.ts'),/YT_ID\.test/);
});
