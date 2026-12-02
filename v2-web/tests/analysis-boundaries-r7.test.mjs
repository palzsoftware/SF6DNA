import test from "node:test";
import assert from "node:assert/strict";
const load = (name) => import(new URL(`../src/lib/analysis/${name}`, import.meta.url).href);
const { findPunishes } = await load("punish-finder.mjs");
const { calculateCombo } = await load("combo-calc.mjs");
const { analyzePressure } = await load("pressure-checker.mjs");
const { findOki } = await load("oki-finder.mjs");
const patch = "synthetic-v2";
const move = (key,extra={}) => ({
  key,name:key,type:"NORMAL",command:"LP",commandModern:"弱",startup:4,active:"4-5",
  damage:133,block:{min:-1,max:-1},notes:[],
  cost:{sa:0,od:false,ca:false,conditional:null,form:null},
  ...extra,
});
const make = (a,b=[]) => ({patch,characters:{attacker:{moves:a},defender:{moves:b}}});
const punish = (index,q={}) => findPunishes(index,{
  attacker:"attacker",defender:"defender",blockFrame:-6,controlType:"classic",targetPatch:patch,...q
});
test("far exact timing equality never confirms in-game reach",()=>{
  const r=punish(make([move("six",{startup:6})]),{distance:"far",approachFrames:0}).results[0];
  assert.equal(r.approachMargin,0);
  assert.equal(r.frameVerdict,"FITS");
  assert.equal(r.inGameVerdict,"UNVERIFIED");
  assert.equal(r.tier,"DISTANCE_ADJUSTED");
});
test("an OD resource lead from a different operation type stays unknown",()=>{
  const index=make([move("od",{type:"SPECIAL",cost:{sa:0,od:true,ca:false}})]);
  const r=punish(index,{gauge:{driveBars:1.5},odCostsByMove:{od:{bars:2,patch,controlType:"modern",source:"fixture"}}}).results[0];
  assert.equal(r.needs.driveBars,null);
  assert.equal(r.tier,"RESOURCE_UNVERIFIED");
});
test("one unknown OD in a two-OD combo prevents a plausible partial cost from being shown as total",()=>{
  const index=make(["a","b"].map(k=>move(k,{type:"SPECIAL",cost:{sa:0,od:true,ca:false}})));
  const r=calculateCombo(index,{character:"attacker",controlType:"classic",targetPatch:patch,
    steps:[{moveKey:"a"},{moveKey:"b"}],odCostsByMove:{a:{bars:2,patch,controlType:"classic",source:"fixture"}}});
  assert.equal(r.gauge.need.driveBars,null);
  assert.equal(r.gauge.need.odUnknown,1);
  assert.equal(r.gauge.complete,false);
});
test("rounding and a super floor apply separately per synthetic step",()=>{
  const index=make([move("hit"),move("sa",{type:"SUPER",damage:1001,notes:["最低保障ダメージ 40%"],cost:{sa:2,od:false,ca:false}})]);
  const q={character:"attacker",steps:[{moveKey:"hit"},{moveKey:"sa"}],dataPatch:patch};
  const r=calculateCombo(index,q,{status:"VERIFIED",rounding:"floor",hitScalingPercent:[73,15]},undefined,[]);
  assert.deepEqual(r.steps.map(x=>x.damage),[97,400]);
  assert.equal(r.total,497);
  assert.equal(r.status,"USER_RULESET");
});
test("different Patch gives a reference-only result even when timing fits at contact",()=>{
  const r=punish(make([move("normal")]),{targetPatch:"synthetic-v1"}).results[0];
  assert.equal(r.timingBasis,"REFERENCE_ONLY");
  assert.equal(r.inGameVerdict,"UNVERIFIED");
});
test("block range across zero prevents a categorical pressure result",()=>{
  const index=make([move("start",{block:{min:3,max:5}}),move("finish")],[move("reply")]);
  const r=analyzePressure(index,{attacker:"attacker",defender:"defender",targetPatch:patch,
    steps:[{moveKey:"start"},{moveKey:"finish"}]});
  assert.deepEqual(r.gaps[0].G,{worst:-1,best:1});
  assert.equal(r.verdict,"PARTIAL");
});
test("an exact Oki boundary is conditional and never consumes a multi-segment move as one interval",()=>{
  const index=make([move("one"),move("segmented",{active:"4-5,8-9"})]);
  const r=findOki(index,{attacker:"attacker",wakeFrame:5,maxDelay:0});
  assert.equal(r.skipped.multiSegment,1);
  assert.deepEqual(r.results.map(x=>x.key),["one"]);
  assert.deepEqual(r.results[0].depthRange,{min:1,max:1});
});
