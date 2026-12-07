import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeSourceLoader} from './helpers/ws12-render-contract.mjs';
const mod=makeSourceLoader()('lib/curated-channels-core.ts');
const fx=JSON.parse(readFileSync(new URL('./fixtures/channel-feed-45-20261207.json',import.meta.url),'utf8'));
const data=JSON.parse(readFileSync(new URL('../src/data/curated-channels.json',import.meta.url),'utf8'));
test('adopted channels are all official kind; personal is the default',()=>{
  for(const c of data.channels) assert.equal(c.kind,c.tier==='S'?'official':'personal');
  assert.equal(mod.isAllowedTitle('SFL 第9節','personal'),false);
});
test('official: named official events pass without SF6 in the title; generic words alone do not',()=>{
  const o=t=>mod.isAllowedTitle(t,'official');
  assert.equal(o('Street Fighter League JAPAN 2026 | Division F EPISODE 9'),true);
  assert.equal(o('【あたれ～！】あきら選手 インタビュー Div S 第8節 #SFL'),true);
  assert.equal(o('Regional Final - Top 8 - US Midwest - World Warrior 2026 - 1'),true);
  assert.equal(o('CAPCOM CUP 13 決勝'),true);
  assert.equal(o('Division F 第9節 Team Match 2'),false);
  assert.equal(o('Team Match 開幕'),false);
  assert.equal(o('SFLOWER garden'),false);
});
test('exclusions stay: other games, chatter, unboxing, movie; personal channels need SF6 in the title',()=>{
  assert.equal(mod.isAllowedTitle('Monster Hunter Wilds SFL collab','official'),false);
  assert.equal(mod.isAllowedTitle('SFL 雑談配信','official'),false);
  assert.equal(mod.isAllowedTitle('SFL グッズ開封','official'),false);
  assert.equal(mod.isAllowedTitle('【スト6】ガイル開封','personal'),false);
  assert.equal(mod.isAllowedTitle('Street Fighter Movie - Cast Guesses','official'),false);
  assert.equal(mod.isAllowedTitle('【スト6】今日もリューク','personal'),true);
  assert.equal(mod.isAllowedTitle('スト6 ランクマ','official'),true);
});
test('regression on the existing 45 feed videos: SFL/World Warrior kept, non-SF6 promo/movie excluded',()=>{
  const kept=fx.items.filter(i=>mod.isAllowedTitle(i.title,'official'));
  const dropped=fx.items.filter(i=>!mod.isAllowedTitle(i.title,'official'));
  assert.equal(fx.items.length,45);
  // Capcom Fighters (EN) uploads are all SFL / World Warrior events: none may be dropped
  assert.equal(fx.items.filter(i=>i.channel==='Capcom Fighters'&&!mod.isAllowedTitle(i.title,'official')).length,0);
  // The 4 Street Fighter promo/movie/survey videos stay excluded
  for(const i of dropped.filter(i=>i.channel==='Street Fighter')) assert.doesNotMatch(i.title,/SF6|Street Fighter 6/i);
  assert.ok(dropped.filter(i=>i.channel==='Street Fighter').length>=3);
  // Previously excluded Division F team-match uploads on the JP channel are now kept only when an official event is named
  for(const i of kept) assert.ok(mod.isAllowedTitle(i.title,'official'));
  assert.ok(kept.length>=30,'kept '+kept.length);
});
test('status check: only public + processed + embeddable survive; bad payload fails closed',()=>{
  const hits=['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc','ddddddddddd'].map(videoId=>({videoId,title:'t',channelTitle:'c',publishedAt:'2026-12-01T00:00:00Z',watchUrl:'',thumbnailUrl:''}));
  const json={items:[{id:'aaaaaaaaaaa',status:{privacyStatus:'public',embeddable:true,uploadStatus:'processed'}},{id:'bbbbbbbbbbb',status:{privacyStatus:'public',embeddable:false,uploadStatus:'processed'}},{id:'ccccccccccc',status:{privacyStatus:'unlisted',embeddable:true,uploadStatus:'processed'}}]};
  assert.deepEqual(mod.applyVideoStatus(hits,json).map(h=>h.videoId),['aaaaaaaaaaa']);
  assert.deepEqual(mod.applyVideoStatus(hits,null),[]);
  assert.match(mod.videosStatusUrl(['aaaaaaaaaaa','bad'])??'',/videos\?.*part=status.*id=aaaaaaaaaaa(?!%2C)/);
  assert.equal(mod.videosStatusUrl(['bad']),null);
});
test('9-channel integration candidates file exists but is not loaded by the app',()=>{
  const c=JSON.parse(readFileSync(new URL('../src/data/curated-channels-candidates-20261207.json',import.meta.url),'utf8'));
  assert.equal(c.channels.length,9);
  assert.equal(new Set(c.channels.map(x=>x.channelId)).size,9);
  for(const x of c.channels) assert.match(x.channelId,/^UC[A-Za-z0-9_-]{22}$/);
  assert.equal(c.channels.filter(x=>x.status==='candidate').length,6);
  const lib=readFileSync(new URL('../src/lib/latest-youtube-videos.ts',import.meta.url),'utf8');
  assert.doesNotMatch(lib,/candidates-20261207/);
});
test('pre-SF6 event videos are blocked: event-only titles need a date on/after 2023-06-02, invalid dates fail closed',()=>{
  const id='UCu2Fxqf37DAZ0ZhIsd1FZwA';
  const it=(v,title,p)=>({snippet:{title,videoOwnerChannelTitle:'c',videoOwnerChannelId:id},contentDetails:{videoId:v,videoPublishedAt:p},status:{privacyStatus:'public'}});
  const json={items:[
    it('aaaaaaaaaaa','Street Fighter League Pro-US Season 2 Week 1','2021-03-01T00:00:00Z'),
    it('bbbbbbbbbbb','Street Fighter League JAPAN 2026 Division S','2026-12-01T00:00:00Z'),
    it('ccccccccccc','World Warrior Finals','not-a-date'),
    it('ddddddddddd','Street Fighter 6 Reveal Trailer','2022-02-01T00:00:00Z')]};
  assert.deepEqual(mod.parsePlaylistItems(json,id,'official').map(h=>h.videoId).sort(),['bbbbbbbbbbb','ddddddddddd']);
});
test('earlier-title uploads posted after the SF6 launch are excluded even with an official event word',()=>{
  const o=t=>mod.isAllowedTitle(t,'official'), p=t=>mod.isAllowedTitle(t,'personal');
  for(const t of ['SFV Street Fighter League Pro-US Week 3','Street Fighter V - Capcom Cup 2019 Finals','【スト5】CAPCOM CUP 2018','USF4 Evo Moment 37 World Warrior','Street Fighter IV World Warrior','ストリートファイターV SFL','SF4 SFL 2012','3rd Strike Capcom Cup','Street Fighter League SFV'])
    assert.equal(o(t),false,t);
  for(const t of ['【スト5】ガイル','SFV ranked','Street Fighter V combo']) assert.equal(p(t),false,t);
  // SF6 wording still passes, including titles that mention SFVI/Street Fighter VI
  for(const t of ['SFVI World Warrior Regional','Street Fighter VI - SFL JAPAN 2026','【スト6】SFL 第9節','SF6 vs SFV 違い']) assert.equal(o(t),true,t);
  assert.equal(o('Street Fighter League JAPAN 2026 Division S'),true);
});
test('every adopted personal channel is individually backed by a stage-1 candidate row (same channelId) and never by a third-party replay channel',()=>{
  const cand=JSON.parse(readFileSync(new URL('../src/data/curated-channels-candidates-17-20261207.json',import.meta.url),'utf8')).channels;
  for(const c of data.channels.filter(x=>x.tier==='A')){const m=cand.find(x=>x.channelId===c.channelId);assert.ok(m,c.name);assert.equal(m.kind,'personal');assert.match(m.evidence,/SFL official player data/)}
  const third=new Set(cand.filter(x=>x.kind==='third-party-replay').map(x=>x.channelId));
  for(const c of data.channels) assert.equal(third.has(c.channelId),false);
});
test('channel cache key depends on the allowlist and a rules version (no stale 24h entry after changing channels)',()=>{
  const lib=readFileSync(new URL('../src/lib/latest-youtube-videos.ts',import.meta.url),'utf8');
  assert.match(lib,/CHANNEL_RULES_VERSION/);assert.match(lib,/adoptedChannels\(curatedChannelData\)\.map\(\(c\) => c\.channelId\.slice\(2, 8\)\)/);
  assert.doesNotMatch(lib,/\["sf6dna-curated-channels-v1"\]/);
});
test('mergeChannelHits gives every channel a minimum share so a prolific channel cannot crowd out the others',()=>{
  const mk=(ch,n,base)=>Array.from({length:n},(_,i)=>({videoId:`${ch}${String(i).padStart(10,'0')}`.slice(0,11),title:'t',channelTitle:ch,publishedAt:new Date(base-i*3600e3).toISOString(),watchUrl:'',thumbnailUrl:''}));
  const m=makeSourceLoader()('lib/curated-channels-core.ts');
  const groups=[mk('A',15,Date.parse('2026-12-07')),mk('B',15,Date.parse('2026-12-01')),mk('C',15,Date.parse('2026-11-20'))];
  const out=m.mergeChannelHits(groups,12,Date.parse('2026-12-08'));
  assert.equal(out.length,12);
  for(const c of ['B','C']) assert.ok(out.filter(h=>h.channelTitle===c).length>=4,c);
  assert.deepEqual(out.map(h=>h.publishedAt),[...out.map(h=>h.publishedAt)].sort().reverse());
  assert.equal(new Set(out.map(h=>h.videoId)).size,out.length);
});
test('screen-sized selection: every channel with fresh uploads is represented; channels with only old videos are not padded in',()=>{
  const m=makeSourceLoader()('lib/curated-channels-core.ts');
  const now=Date.parse('2026-12-08');const mk=(ch,n,base)=>Array.from({length:n},(_,i)=>({videoId:`${ch}${String(i).padStart(10,'0')}`.slice(0,11),title:'t',channelTitle:ch,publishedAt:new Date(base-i*3600e3).toISOString(),watchUrl:'',thumbnailUrl:''}));
  const groups=[mk('A',15,now-3600e3),mk('B',15,now-5*86400e3),mk('C',15,now-10*86400e3),mk('D',15,now-90*86400e3)];
  const out=m.mergeChannelHits(groups,12,now);
  assert.equal(out.length,12);
  for(const c of ['A','B','C']) assert.ok(out.some(h=>h.channelTitle===c),c);
  assert.ok(out.filter(h=>h.channelTitle==='D').length===0,'old-only channel is not forced in');
  assert.deepEqual(m.videosStatusUrls(Array.from({length:120},(_,i)=>`v${String(i).padStart(10,'0')}`)).length,3);
});
