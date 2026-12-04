import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {makeSourceLoader} from './helpers/ws12-render-contract.mjs';
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const consent=makeSourceLoader({})('lib/youtube-consent.ts');

function load({cookie,enabled=true,calls}){
  return makeSourceLoader({
    'next/headers':{cookies:async()=>({get:name=>name===consent.YOUTUBE_CONSENT_COOKIE&&cookie!==undefined?{value:cookie}:undefined})},
    '@/lib/latest-youtube-videos':{getLatestVideoShelves:async()=>{calls.n++;return [{category:'all',label:'新着',state:'OK',fetchedAt:null,items:[{videoId:'abcdefghijk',title:'API由来タイトルXYZ',channelTitle:'API由来チャンネル',watchUrl:'https://www.youtube.com/watch?v=abcdefghijk',thumbnailUrl:'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg',publishedAt:'2026-12-01T00:00:00Z'}]}];}},
    '@/components/youtube-consent-prompt':{YouTubeConsentPrompt:()=>React.createElement('div',{'data-youtube-consent':'required'},'同意して新着動画を表示'),YouTubeConsentWithdraw:()=>React.createElement('button',{'data-youtube-withdraw':'1'},'同意を撤回')},
    '@/lib/latest-youtube-core':{latestVideoEnabled:()=>enabled},
    '@/lib/youtube-consent':consent,
  })('components/latest-youtube-videos.tsx');
}
const render=async m=>{const el=await m.LatestYouTubeVideos();return el===null?'':renderToStaticMarkup(el)};

test('without consent nothing is fetched and no API-derived value reaches the markup (HTML / RSC payload)',async()=>{
  for(const cookie of [undefined,'','0','v2']){
    const calls={n:0};const html=await render(load({cookie,calls}));
    assert.equal(calls.n,0,'the API layer is not called without consent: '+cookie);
    assert.match(html,/data-youtube-consent="required"/);
    assert.doesNotMatch(html,/API由来|abcdefghijk|i\.ytimg\.com|watch\?v=/);
  }
});
test('with consent the shelf is fetched and rendered as before; when the feature is disabled nothing renders and no prompt appears',async()=>{
  const calls={n:0};const html=await render(load({cookie:'v1',calls}));
  assert.equal(calls.n,1);assert.match(html,/API由来タイトルXYZ/);assert.match(html,/data-youtube-withdraw/);assert.doesNotMatch(html,/data-youtube-consent/);
  const c2={n:0};assert.equal(await render(load({cookie:undefined,enabled:false,calls:c2})),'');assert.equal(c2.n,0);
});
test('the consent cookie is first-party, separate from ads consent, and set only by the explicit button',()=>{
  assert.equal(consent.YOUTUBE_CONSENT_COOKIE,'sf6dna-youtube-consent');assert.notEqual(consent.YOUTUBE_CONSENT_COOKIE,'sf6dna-ads-consent');
  const prompt=read('components/youtube-consent-prompt.tsx');
  assert.match(prompt,/SameSite=Lax/);assert.match(prompt,/onClick=\{agree\}/);assert.match(prompt,/YouTube利用規約/);assert.match(prompt,/policies\.google\.com\/privacy/);
  assert.match(prompt,/ほかの機能は利用できます/);
  assert.doesNotMatch(read('components/ad-slot.tsx'),/sf6dna-youtube-consent/);
});
test('API-derived data on other pages is local-only (auto video search needs SF6DNA_AUTO_VIDEO_LOCAL and no Vercel env); diagnosis/practice pages do not touch the consent',()=>{
  assert.match(read('lib/auto-youtube-videos.ts'),/SF6DNA_AUTO_VIDEO_LOCAL === "1" &&\s*!process\.env\.VERCEL && !process\.env\.VERCEL_ENV/);
  for(const f of ['components/diagnosis-runner.tsx','components/daily-training-quality-card.tsx','components/my-dashboard-summary.tsx'])assert.doesNotMatch(read(f),/youtube-consent/,f);
});
test('withdrawal removes the cookie (Max-Age=0) and the prompt links to the SF6DNA privacy policy',()=>{
  const prompt=read('components/youtube-consent-prompt.tsx');
  assert.match(prompt,/Max-Age=0/);assert.match(prompt,/href="\/privacy"/);assert.match(prompt,/同意を撤回/);
  assert.equal(consent.youtubeConsentGranted(undefined),false);
});
