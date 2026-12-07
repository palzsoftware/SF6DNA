import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSourceLoader} from './helpers/ws12-render-contract.mjs';
const m=makeSourceLoader()('lib/match-dedupe.ts');
const base=(o={})=>({videoId:'aaaaaaaaaaa',segment:0,channelId:'UC1',publishedAt:'2026-12-01T00:00:00Z',a:{name:'DOGURA',character:'Elena'},b:{name:'MAGO',character:'Mai'},...o});
test('same video ID and segment is SAME; other segments of one video are different matches',()=>{
  assert.equal(m.compareMatches(base(),base()),'SAME');
  assert.equal(m.compareMatches(base(),base({segment:1,a:{name:'DOGURA',character:'Elena'},b:{name:'MAGO',character:'Mai'}})),'DIFFERENT');
});
test('same match on another channel (date + winner + rounds agree) is DUPLICATE',()=>{
  const x=base({matchDate:'2026-11-30',winner:'dogura',rounds:[{winner:'dogura'},{winner:'mago'},{winner:'dogura'}]});
  const y=base({videoId:'bbbbbbbbbbb',channelId:'UC2',matchDate:'2026-11-30',winner:'DOGURA',rounds:[{winner:'DOGURA'},{winner:'MAGO'},{winner:'DOGURA'}]});
  assert.equal(m.compareMatches(x,y),'DUPLICATE');
});
test('same player, same day, different match is never dropped: different result => DIFFERENT; no result => HOLD',()=>{
  const x=base({matchDate:'2026-11-30',winner:'dogura'}), y=base({videoId:'bbbbbbbbbbb',matchDate:'2026-11-30',winner:'mago'});
  assert.equal(m.compareMatches(x,y),'DIFFERENT');
  const p=base({publishedAt:'2026-11-30T00:00:00Z'}), q=base({videoId:'bbbbbbbbbbb',publishedAt:'2026-11-30T05:00:00Z'});
  assert.equal(m.compareMatches(p,q),'HOLD');
});
test('re-upload on a later day is still compared; a different match day is DIFFERENT',()=>{
  const x=base({matchDate:'2026-11-30',winner:'dogura',durationSec:200}), y=base({videoId:'bbbbbbbbbbb',publishedAt:'2026-12-05T00:00:00Z',matchDate:'2026-11-30',winner:'dogura',durationSec:201});
  assert.equal(m.compareMatches(x,y),'DUPLICATE');
  assert.equal(m.compareMatches(x,{...y,matchDate:'2026-12-02'}),'DIFFERENT');
});
test('name and character spelling variants and left/right swap resolve to one pair',()=>{
  const x=base({a:{name:'DOGURA',character:'C.Viper'},b:{name:'Ｍａｇｏ',character:'舞'},matchDate:'2026-11-30',winner:'dogura'});
  const y=base({videoId:'bbbbbbbbbbb',a:{name:'mago',character:'Mai'},b:{name:'dogura',character:'C. ヴァイパー'.replace('. ','.')},matchDate:'2026-11-30',winner:'Dogura'});
  assert.equal(m.pairKey(x),m.pairKey(y));
  assert.equal(m.compareMatches(x,y),'DUPLICATE');
  assert.equal(m.normalizeCharacter('Dee Jay'),'deejay');assert.equal(m.normalizeCharacter('A.K.I.'),'aki');
});
test('replay ID decides when both exist',()=>{
  assert.equal(m.compareMatches(base({replayId:'R1'}),base({videoId:'bbbbbbbbbbb',replayId:'R1'})),'DUPLICATE');
  assert.equal(m.compareMatches(base({replayId:'R1'}),base({videoId:'bbbbbbbbbbb',replayId:'R2'})),'DIFFERENT');
});
test('multi-match video: segments indexed separately; groups keep one representative, duplicates in the ledger, holds separate',()=>{
  const recs=[
    base({videoId:'vvvvvvvvvvv',segment:0,matchesInVideo:3,a:{name:'kincho',character:'Terry'},b:{name:'x1',character:'Rashid'}}),
    base({videoId:'vvvvvvvvvvv',segment:1,matchesInVideo:3,a:{name:'kincho',character:'Terry'},b:{name:'x2',character:'Mai'}}),
    base({videoId:'wwwwwwwwwww',channelId:'UC2',publishedAt:'2026-12-03T00:00:00Z',matchDate:'2026-11-30',winner:'dogura'}),
    base({videoId:'bbbbbbbbbbb',channelId:'UC3',publishedAt:'2026-12-04T00:00:00Z',matchDate:'2026-11-30',winner:'dogura',rounds:[{winner:'dogura'}]}),
    base({videoId:'ccccccccccc',channelId:'UC4',publishedAt:'2026-12-05T00:00:00Z'}),
  ];
  const g=m.groupMatches(recs);
  const dog=g.find(x=>x.representative.videoId==='wwwwwwwwwww');
  assert.ok(dog);assert.deepEqual(dog.duplicates.map(d=>d.videoId),['bbbbbbbbbbb']);assert.deepEqual(dog.holds.map(d=>d.videoId),['ccccccccccc']);
  assert.equal(g.filter(x=>x.representative.videoId==='vvvvvvvvvvv').length,2);
  const idx=m.indexMatches(recs);assert.equal(idx.byVideo.get('vvvvvvvvvvv').length,2);assert.equal(idx.byPlayer.get('kincho').length,2);
});
test('existing favorites/watched keep working: every merged video ID resolves to the representative',()=>{
  const recs=[base({videoId:'wwwwwwwwwww',publishedAt:'2026-12-03T00:00:00Z',matchDate:'2026-11-30',winner:'dogura'}),base({videoId:'bbbbbbbbbbb',publishedAt:'2026-12-04T00:00:00Z',matchDate:'2026-11-30',winner:'dogura'})];
  const alias=m.buildAliasMap(m.groupMatches(recs));
  assert.equal(alias.get('bbbbbbbbbbb'),'wwwwwwwwwww');assert.equal(alias.get('wwwwwwwwwww'),'wwwwwwwwwww');
});
import {readFileSync} from 'node:fs';
test('17-channel candidate file: unique ids, kinds separated, not loaded by the app',()=>{
  const c=JSON.parse(readFileSync(new URL('../src/data/curated-channels-candidates-17-20261207.json',import.meta.url),'utf8'));
  assert.equal(c.channels.length,17);assert.equal(new Set(c.channels.map(x=>x.channelId)).size,17);
  assert.equal(c.channels.filter(x=>x.kind==='third-party-replay').length,8);assert.equal(c.channels.filter(x=>x.kind==='personal').length,6);assert.equal(c.channels.filter(x=>x.kind==='official').length,3);
  for(const x of c.channels) assert.match(x.channelId,/^UC[A-Za-z0-9_-]{22}$/);
  assert.ok(c.quota.unitsPerDayIfAllFetched<=30);
  for(const f of ['latest-youtube-videos.ts','curated-channels-core.ts']) assert.doesNotMatch(readFileSync(new URL('../src/lib/'+f,import.meta.url),'utf8'),/candidates-17|match-dedupe/);
});
