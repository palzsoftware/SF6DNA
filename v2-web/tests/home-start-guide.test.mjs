import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {makeSourceLoader} from './helpers/ws12-render-contract.mjs';
const read=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');

test('HOME beginner guide: bubble + 3 ordered steps linking diagnosis → 15-min practice → characters, no promises',()=>{
  const m=makeSourceLoader({'next/link':{default:({href,children})=>React.createElement('a',{href},children)},'./home-start-guide.module.css':{default:new Proxy({}, {get:(_,k)=>String(k)})}})('components/home-start-guide.tsx');
  const html=renderToStaticMarkup(React.createElement(m.HomeStartGuide));
  assert.match(html,/はじめての方へ/);assert.match(html,/まずは診断。結果から、今日の15分練習につながります/);
  const hrefs=[...html.matchAll(/href="([^"]+)"/g)].map(x=>x[1]);
  assert.deepEqual(hrefs,['/diagnosis','/me/training','/characters']);
  assert.match(html,/保証するものではありません/);
  assert.doesNotMatch(html,/必ず|確実|上達します/);
});
test('HOME renders the guide before today\'s actions; guide is display-only and theme-variable styled',()=>{
  const page=read('app/page.tsx');
  assert.ok(page.indexOf('<HomeStartGuide />')>0&&page.indexOf('<HomeStartGuide />')<page.indexOf('aria-labelledby="today-title"'));
  assert.doesNotMatch(read('components/home-start-guide.tsx'),/localStorage|fetch\(|supabase|useState|"use client"/);
  const css=read('components/home-start-guide.module.css');
  assert.doesNotMatch(css,/#[0-9a-f]{6}\b|prefers-color-scheme/i);assert.match(css,/var\(--accent\)/);
});
