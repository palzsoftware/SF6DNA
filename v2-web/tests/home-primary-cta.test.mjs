import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('HOME primary card ends in one button using theme variables only; guide number uses accent-contrast',()=>{
  const css=readFileSync(new URL('../src/app/training-lab-refresh.css',import.meta.url),'utf8');
  const m=css.match(/\.lab-home \.daily-card:first-child \.daily-card__arrow \{[^}]*\}/);assert.ok(m);
  assert.match(m[0],/min-height: 44px/);assert.match(m[0],/var\(--accent-contrast\)/);assert.doesNotMatch(m[0],/#[0-9a-fA-F]{3,6}/);
  assert.match(readFileSync(new URL('../src/components/home-start-guide.module.css',import.meta.url),'utf8'),/var\(--accent-contrast/);
});
