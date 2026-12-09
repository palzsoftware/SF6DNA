import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {makeSourceLoader} from './helpers/ws12-render-contract.mjs';

const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const view=makeSourceLoader()('lib/collection-view.ts');
const idx={'guide-ref:A':{characterSlug:'luke',category:'combo'},'guide-ref:B':{characterSlug:'luke',category:'setplay'},'guide-ref:C':{characterSlug:'ryu',category:'pressure'},'guide-ref:D':{characterSlug:'ken',category:'counter'}};
const item=(kind,ref,at)=>({id:`${kind}:${ref}`,kind,ref,label:ref,addedAt:at});

test('collection groups saved items by kind, keeps ids, and opens the saved child route',()=>{
  const items=[item('combo','guide-ref:A','2026-12-01'),item('combo','guide-ref:B','2026-12-02'),item('combo','guide-ref:C','2026-12-03'),item('combo','guide-ref:D','2026-12-04'),item('combo','finder-1','2026-12-05'),item('video','abc','2026-12-06'),item('player','tokido','2026-12-07'),item('move','m1','2026-12-08'),item('character','luke','2026-12-09')];
  const groups=view.collectionGroups(items,idx);
  assert.deepEqual(groups.map(g=>g.key),['combo','setplay','pressure','counter','move','video','player','character']);
  const combo=groups[0].entries;
  assert.deepEqual(combo.map(e=>e.item.id),['combo:finder-1','combo:guide-ref:A'],'newest first; unknown combo ids stay in コンボ without a link');
  assert.equal(combo[0].href,null);
  assert.equal(combo[1].href,'/characters/luke?tab=combos#route-guide-ref%3AA');
  assert.equal(groups[1].entries[0].href,'/characters/luke?tab=setplay#route-guide-ref%3AB');
  assert.equal(groups[2].entries[0].href,'/characters/ryu?tab=sequences#route-guide-ref%3AC');
  assert.equal(groups[3].entries[0].href,'/characters/ken?tab=counters#route-guide-ref%3AD');
  assert.equal(groups[4].entries[0].href,null);assert.equal(groups[5].entries[0].href,'/videos/abc');assert.equal(groups[6].entries[0].href,'/players/tokido');
  assert.deepEqual(view.collectionGroups([],idx),[]);
  // the same card id must be reachable by the existing #route- anchor of the strategy group
  assert.match(read('components/strategy-card-group.tsx'),/hash\.replace\(\/\^#\(route-\)\?\/, ""\)/);
});

test('practice summary never invents days: only saved sessions of that plan date count',()=>{
  const s=makeSourceLoader()('lib/practice-summary.ts');
  const now=new Date('2026-12-04T03:00:00Z');
  const mk=(dateKey,done)=>({plan:{dateKey},completedAt:done?'2026-12-03T10:00:00Z':null,completedIds:[]});
  const week=s.weekStrip([mk('2026-12-04',false),mk('2026-12-03',true),mk('2026-12-01',true)],now);
  assert.equal(week.length,7);assert.equal(week.at(-1).dateKey,'2026-12-04');
  assert.equal(week.find(d=>d.dateKey==='2026-12-03').state,'done');assert.equal(week.find(d=>d.dateKey==='2026-12-04').state,'part');assert.equal(week.find(d=>d.dateKey==='2026-12-02').state,'none');
  assert.deepEqual(s.weekStrip([],now).map(d=>d.state),Array(7).fill('none'));
  assert.equal(s.todaySession([],now),null);
  assert.deepEqual(s.practiceTotals([mk('a',true),mk('b',false)]),{total:2,completed:1});
});

test('my navigation links to Preview-only pages only where they exist; /me is guarded and never opens Production',()=>{
  const ui=makeSourceLoader({'next/image':{default:'img'},'next/link':{default:props=>React.createElement('a',props)},'@/lib/my-pages-gate':{isMyPagesOpen:()=>false}})('components/my-ui.tsx');
  const html=(showMe)=>renderToStaticMarkup(React.createElement(ui.MyNav,{current:'/favorites',showMe}));
  assert.ok(!html(false).includes('/me/dashboard')&&!html(false).includes('/me/collection'));
  assert.ok(html(true).includes('href="/me/dashboard"')&&html(true).includes('href="/me/collection"'));
  for(const href of ['/my-characters','/favorites','/diagnosis/history','/me/training/history'])assert.ok(html(false).includes(`href="${href}"`),href);
  assert.match(html(false),/aria-current="page"/);
  const me=read('app/me/page.tsx');assert.match(me,/assertMyPagesOpen\(\)/);assert.match(me,/redirect\("\/me\/dashboard"\)/);
  assert.match(read('app/me/dashboard/page.tsx'),/assertMyPagesOpen\(\)/);assert.match(read('app/me/collection/page.tsx'),/assertMyPagesOpen\(\)/);
});

test('the redesign is display-only: no new storage, no DB, no network, and the storage keys are untouched',()=>{
  for(const f of ['components/my-ui.tsx','components/favorite-videos.tsx','lib/collection-view.ts','lib/practice-summary.ts']){
    const src=read(f);assert.doesNotMatch(src,/localStorage|sessionStorage|\.setItem|indexedDB|fetch\(|supabase/i,f);
  }
  const dash=read('components/my-dashboard-summary.tsx');assert.doesNotMatch(dash,/setItem|toggleCollectionItem|setWeakMatchup|saveRankRecord|setCharacterStatus|setFavoriteCharacter/);
  const extras=read('lib/personal-extras.ts');assert.match(extras,/sf6dna_v3_\$\{kind\}|sf6dna_v3_guest_\$\{kind\}/);
  // empty states always give the next step
  for(const f of ['components/my-dashboard-summary.tsx','components/personal-extras-manager.tsx','components/practice-history.tsx','components/diagnosis-history-tool.tsx','components/favorite-videos.tsx'])assert.match(read(f),/<Empty /,f);
  // storage honesty: never claims cross-device sync
  assert.match(read('components/my-dashboard-summary.tsx'),/端末間では同期されません/);assert.doesNotMatch(read('components/my-dashboard-summary.tsx'),/同期済み|自動で同期/);
});

test('light/dark: shared my-screen styles use theme variables only',()=>{
  const css=read('components/my-ui.module.css');
  assert.doesNotMatch(css,/#0[0-9a-f]{5}\b|#1[0-9a-f]{5}\b|@media \(prefers-color-scheme/i);
  assert.match(css,/var\(--surface\)/);assert.match(css,/var\(--border\)/);assert.match(css,/var\(--accent\)/);
});

test('V134 regression: the my-pages nav row is confined to the page width (it widened the whole page to 778px on phones)', () => {
  const css = readFileSync(new URL('../src/components/my-ui.module.css', import.meta.url), 'utf8');
  const tsx = readFileSync(new URL('../src/components/my-ui.tsx', import.meta.url), 'utf8');
  assert.match(css, /\.navWrap \{ min-width: 0; max-width: 100%; \}/);
  assert.match(css, /\.nav \{ display: flex; min-width: 0; max-width: 100%; gap: 6px; overflow-x: auto;/);
  assert.match(tsx, /<nav aria-label="マイ機能" className=\{styles\.navWrap\}>/);
});

test('V136 15-min practice: the four non-drill items get a kind label that matches their steps (not a blanket replay label); timer, completion and text untouched', () => {
  const card = readFileSync(new URL('../src/components/daily-training-quality-card.tsx', import.meta.url), 'utf8');
  for (const label of ["ゲージ管理の実践", "技性能・知識の確認", "癖の確認・改善", "練習の振り返り"]) assert.ok(card.includes(label), label);
  assert.doesNotMatch(card, /リプレイの確認が必要|REPLAY_FOCUSES/);
  assert.doesNotMatch(card, /localStorage|fetch\(|supabase/);
  assert.match(card, /onComplete\(\)/); assert.match(card, /resetTrainingTimer/);
});

test('saved frame-table moves open the comparison view; malformed move refs stay unlinked',()=>{
  const e=ref=>view.entryFor(item('move',ref,'2026-12-09'),idx);
  assert.equal(e('ken:web:321').href,'/tools/frames?cmp=ken%3Aweb%3A321');
  assert.equal(e('ken:web:321').hint,'ken');
  assert.equal(e('m1').href,null);
  assert.equal(e('../x:web:1').href,null);
  assert.equal(e('ken:web:1"><script>').href,null);
});

test('my characters: set characters link to the dictionary page and its combos / counters tabs',()=>{
  const src=read('components/my-character-manager.tsx');
  assert.ok(src.includes('href={`/characters/${c.slug}`}>詳細'));
  assert.ok(src.includes('href={`/characters/${c.slug}?tab=combos`}>コンボ'));
  assert.ok(src.includes('href={`/characters/${c.slug}?tab=counters`}>対策'));
  assert.match(src,/releaseFeatures\.publicStrategyContent \? <><Link[\s\S]*tab=combos[\s\S]*tab=counters[\s\S]*<\/> : null/,'tab links only while strategy content is public (hidden in Production until released)');
});
