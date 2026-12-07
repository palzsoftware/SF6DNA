import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync(new URL('../src/data/curated-channels.json',import.meta.url),'utf8'));
const src=readFileSync(new URL('../src/lib/curated-channels-core.ts',import.meta.url),'utf8');
const ledger=readFileSync(new URL('../src/lib/latest-youtube-videos.ts',import.meta.url),'utf8');
test('allowlist = 3 official S + 6 player-owned A (individually matched to SFL official links), valid ids, no duplicates',()=>{
  assert.equal(data.channels.length,9);
  for(const c of data.channels){assert.match(c.channelId,/^UC[A-Za-z0-9_-]{22}$/);assert.equal(c.status,'adopted')}
  assert.equal(data.channels.filter(c=>c.tier==='S'&&c.kind==='official').length,3);
  assert.equal(data.channels.filter(c=>c.tier==='A'&&c.kind==='personal').length,6);
  assert.equal(data.channels.filter(c=>c.kind==='third-party-replay').length,0);
  assert.equal(new Set(data.channels.map(c=>c.channelId)).size,9);
});
test('uses uploads playlist (UU) via playlistItems, not search; flag is off unless CURATED_CHANNEL_SHELF=1',()=>{
  assert.match(src,/UU\$\{channelId\.slice\(2\)\}/);assert.match(src,/playlistItems/);assert.doesNotMatch(src,/search\?/);
  assert.match(src,/CURATED_CHANNEL_SHELF === "1"/);
  assert.match(ledger,/curatedChannelShelfEnabled\(process\.env\)/);
});
test('shelf is wired to the allowlist only and registered videos stay on their own shelf',()=>{
  assert.match(ledger,/adoptedChannels\(curatedChannelData\)/);assert.match(ledger,/curatedIds/);
});
import {makeSourceLoader} from './helpers/ws12-render-contract.mjs';
const mod=makeSourceLoader()('lib/curated-channels-core.ts');
test('behavior: uploads playlist id, URL (no key), public-only, owner-channel filter, dedupe, adopted-only',()=>{
  const id='UCu2Fxqf37DAZ0ZhIsd1FZwA';
  assert.equal(mod.uploadsPlaylistId(id),'UUu2Fxqf37DAZ0ZhIsd1FZwA');assert.equal(mod.uploadsPlaylistId('bad'),null);
  const u=mod.playlistItemsUrl(id,15);assert.match(u,/playlistItems\?/);assert.doesNotMatch(u,/key=/);
  const it=(v,p,priv='public',owner=id)=>({snippet:{title:'SF6 t'+v,videoOwnerChannelTitle:'c',videoOwnerChannelId:owner},contentDetails:{videoId:v,videoPublishedAt:p},status:{privacyStatus:priv}});
  const hits=mod.parsePlaylistItems({items:[it('aaaaaaaaaaa','2026-12-01T00:00:00Z'),it('bbbbbbbbbbb','2026-12-02T00:00:00Z','private'),it('ccccccccccc','2026-12-03T00:00:00Z','public','UCxxxxxxxxxxxxxxxxxxxxxx'),it('aaaaaaaaaaa','2026-12-01T00:00:00Z')]},id);
  assert.deepEqual(hits.map(h=>h.videoId),['aaaaaaaaaaa']);
  assert.equal(mod.adoptedChannels({channels:[{channelId:id,name:'a',tier:'S',status:'adopted'},{channelId:'UCPGuorlvarThSlwJpyTHOmQ',name:'b',tier:'A',status:'pending'},{channelId:id,name:'dup',tier:'S',status:'adopted'}]}).length,1);
  assert.equal(mod.curatedChannelShelfEnabled({}),false);assert.equal(mod.curatedChannelShelfEnabled({CURATED_CHANNEL_SHELF:'1'}),true);
});

test('behavior: non-SF6 titles are excluded; SF6 title variants pass; duplicates across channels merge once',()=>{
  const id='UCu2Fxqf37DAZ0ZhIsd1FZwA';
  const it=(v,title,p='2026-12-01T00:00:00Z')=>({snippet:{title,videoOwnerChannelTitle:'c',videoOwnerChannelId:id},contentDetails:{videoId:v,videoPublishedAt:p},status:{privacyStatus:'public'}});
  const hits=mod.parsePlaylistItems({items:[it('aaaaaaaaaaa','【スト6】ランクマ'),it('bbbbbbbbbbb','Street Fighter 6 Tournament'),it('ccccccccccc','ストリートファイター６ 解説'),it('ddddddddddd','Tekken 8 highlights'),it('eeeeeeeeeee','雑談配信')]},id);
  assert.deepEqual(hits.map(h=>h.videoId).sort(),['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc']);
  const a=mod.parsePlaylistItems({items:[it('aaaaaaaaaaa','SF6 a')]},id);
  assert.equal(mod.mergeChannelHits([a,a]).length,1);
});
