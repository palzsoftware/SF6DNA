import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeSourceLoader} from './helpers/ws12-render-contract.mjs';
const j=p=>JSON.parse(readFileSync(new URL('../src/data/player-research/'+p,import.meta.url),'utf8'));
const mod=makeSourceLoader()('lib/player-video-match-facts.ts');
const cand=j('video-match-facts.official-metadata-candidates.json').candidates;
test('34 official-metadata candidates: all PENDING today (rejected by the gate), all valid once approved, one fact per video, official channel only',()=>{
  assert.equal(cand.length,34);
  assert.equal(new Set(cand.map(c=>c.youtubeId+'|'+c.playerSlug)).size,34);
  for(const c of cand){assert.equal(c.basis,'official_metadata');assert.equal(c.approval,'PENDING');assert.equal(mod.isAcceptedFact(c),false);assert.ok(mod.OFFICIAL_CHANNELS.includes(c.channelName));assert.equal(c.startSeconds,undefined)}
  const sim=cand.map(c=>({...c,approval:'APPROVED'}));
  assert.equal(sim.filter(c=>mod.isAcceptedFact(c)).length,34);
  const players=[...new Set(cand.map(c=>c.playerSlug))];let n=0;for(const p of players)n+=[...mod.matchFactsForPlayer(p,sim).values()].flat().length;
  assert.equal(n,34);
});
test('the live facts file is untouched (still empty) so nothing is shown before owner approval',()=>{assert.deepEqual(j('video-match-facts.json'),[])});
