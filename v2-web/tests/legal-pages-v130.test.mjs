import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {makeSourceLoader} from './helpers/ws12-render-contract.mjs';

const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const stubs={'next/link':{default:props=>React.createElement('a',props)}};

test('terms / privacy / disclaimer keep their approved wording and 制定日, and gain a table of contents',()=>{
  const phrases={
    'app/terms/page.tsx':['利用者は、法令および本規約に従ってSF6DNAを利用するものとします。','お問い合わせフォームへの自動送信や大量送信を禁止します。'],
    'app/privacy/page.tsx':['お問い合わせデータと、IPアドレスを復元できない形にした迷惑送信対策用の識別情報は、送信から180日以内に削除します。','ログイン中に送信した場合は、利用中のアカウントを識別する情報を関連付けます。'],
    'app/disclaimer/page.tsx':['SF6DNAは非公式のファン向け支援サイトであり、株式会社カプコンの公式サービスではありません。','Street Fighter、Street Fighter 6および関連する名称・画像・商標等の権利は、'],
  };
  for(const [f,list] of Object.entries(phrases)){const src=read(f).replace(/\s+/g,'');for(const p of list)assert.ok(src.includes(p.replace(/\s+/g,'')),f+': '+p);assert.match(read(f),/LegalLayout/);}
  for(const f of ['app/terms/page.tsx','app/privacy/page.tsx','app/disclaimer/page.tsx'])assert.match(read(f),/enacted="2026年9月4日"/,'制定日は維持（改訂日は改訂時に追記）');
  const L=makeSourceLoader({...stubs,'@/components/visual-icon':{VisualIcon:()=>null}})('components/legal-layout.tsx');
  const html=renderToStaticMarkup(React.createElement(L.LegalLayout,{eyebrow:'T',title:'題',sections:[{id:'s1',title:'一',body:React.createElement('p',null,'x')},{id:'s2',title:'二',body:React.createElement('p',null,'y')}],enacted:'2026年9月4日',current:'/terms'}));
  assert.match(html,/aria-label="目次"/);assert.match(html,/href="#s1"/);assert.match(html,/id="s2"/);assert.match(html,/制定日: 2026年9月4日/);
  assert.doesNotMatch(html,/href="\/terms"/,'the current page is not listed in related pages');
  assert.match(read('components/legal-layout.module.css'),/@media \(max-width: 860px\)/);
});

test('legal pages are not decorated with unverified claims: no ad / analytics / delivered-ads wording was added to the live policy',()=>{
  for(const f of ['app/terms/page.tsx','app/privacy/page.tsx','app/disclaimer/page.tsx'])assert.doesNotMatch(read(f),/AdSense|広告Cookie|パーソナライズ広告|アクセス解析/,f);
});

test('sources are grouped by kind from already-approved sources only; unknown kinds fall to その他 and nothing is invented',()=>{
  const g=makeSourceLoader({'@/lib/public-sources':{}})('lib/public-source-groups.ts');
  const s=(sourceType,reliabilityLevel,title,publisher=null)=>({id:title,title,url:'https://x.example/'+title,publisher,sourceType,reliabilityLevel,publishedAt:null,accessedAt:null});
  const list=[s('official_patch_notes','official','Ver.2.0'),s('official_movelist','official','技表'),s('official_frame_data','official','フレーム'),s('official','official','SFL JAPAN 2026 公式','CAPCOM'),s('official_guide','official','ガイド'),s('community_guide','community','攻略'),s('community_video','community','動画'),s('weird_type','unknown','???')];
  const groups=g.groupPublicSources(list);
  assert.deepEqual(groups.map(x=>x.key),['capcom','frame','command','update','tournament','guide','other']);
  assert.deepEqual(groups.find(x=>x.key==='tournament').sources.map(x=>x.title),['SFL JAPAN 2026 公式']);
  assert.equal(groups.reduce((n,x)=>n+x.sources.length,0),list.length);
  assert.deepEqual(g.groupPublicSources([]),[]);
  const page=read('app/sources/page.tsx');
  assert.match(page,/SF6DNA_PUBLIC_SOURCE_LIST_ENABLED !== "true"/,'the existing public gate is unchanged');
  assert.match(page,/研究参照/);assert.match(page,/出典確認/);assert.match(page,/実機検証/);assert.match(page,/製品公開承認/);
  assert.match(page,/リンクがあるだけで、すべての内容を実機検証済みとは限りません/);
  assert.match(read('lib/public-sources.ts'),/list_public_sources/);
});

test('contact form keeps its submit contract (payload, honeypot, double-submit guard) and shows required/optional and per-field errors',()=>{
  const src=read('components/contact-form.tsx');
  assert.match(src,/fetch\("\/api\/contact"/);assert.match(src,/JSON\.stringify\(payload\)/);assert.match(src,/const payload = \{ category, message, email, targetUrl, website \}/);
  assert.match(src,/sendingRef\.current/);assert.match(src,/contact-form__honeypot/);assert.match(src,/validateContactPayload\(payload\)/);
  assert.match(src,/必須/);assert.match(src,/任意/);assert.match(src,/aria-invalid/);assert.match(src,/role=\{result\.kind === "ok" \? "status" : "alert"\}/);
  assert.match(src,/180日以内に削除/);assert.match(src,/href="\/privacy"/);
  assert.doesNotMatch(src,/localStorage|sessionStorage/);
  // the server contract is untouched
  const route=read('app/api/contact/route.ts');assert.match(route,/submit_contact/);assert.match(route,/hasForeignOrigin/);assert.match(route,/MAX_REQUEST_BYTES/);
  const page=read('app/contact/page.tsx');assert.match(page,/保存したデータは180日以内に削除します/);assert.match(page,/PUBLIC_CONTACT_MAILTO/);
});

test('FAQ keeps its search/category/accordion and answers match the implemented behaviour',()=>{
  const faq=read('app/faq/page.tsx');
  for(const q of ['診断はどのような仕組み','今日の15分練習','お気に入りとCollection','アカウント保存と端末保存','保存したデータは削除','動画は自動で取得','確認状態','データはどのパッチ基準','訂正を依頼'])assert.ok(faq.includes(q),q);
  assert.match(faq,/FaqBrowser/);
  assert.match(faq,/公開に向けて確認中/);assert.doesNotMatch(faq,/自動取得を(開始|提供)しています/);
  assert.match(read('components/faq-browser.tsx'),/faq-search/);
  const about=read('app/about/page.tsx');
  for(const t of ['診断で自分を知る','15分練習で課題に取り組む','キャラクター攻略を調べる','Player図鑑・動画から学ぶ','履歴から振り返る'])assert.ok(about.includes(t),t);
  assert.doesNotMatch(about,/AIコーチ(を|は)(利用|提供)/);
});
