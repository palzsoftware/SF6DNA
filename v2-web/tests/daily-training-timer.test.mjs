import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const js = ts.transpileModule(readFileSync(new URL("../src/lib/daily-training-timer.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const m = { exports: {} }; new Function("module", "exports", js)(m, m.exports);
const { FIVE_MINUTES_MS, resetTrainingTimer, remainingTrainingTime, startTrainingTimer, pauseTrainingTimer } = m.exports;

test("a fresh timer is exactly five minutes and not running", () => {
  const t = resetTrainingTimer();
  assert.equal(FIVE_MINUTES_MS, 300000);
  assert.deepEqual(t, { remainingMs: 300000, runningSince: null });
  assert.equal(remainingTrainingTime(t, 9e12), 300000, "a stopped timer never counts down");
});

test("start, pause and resume accumulate elapsed time without drift", () => {
  let t = startTrainingTimer(resetTrainingTimer(), 1000);
  assert.equal(remainingTrainingTime(t, 61000), 240000);
  t = pauseTrainingTimer(t, 61000);
  assert.deepEqual(t, { remainingMs: 240000, runningSince: null });
  assert.equal(remainingTrainingTime(t, 999999), 240000, "paused time does not move");
  t = startTrainingTimer(t, 100000);
  t = pauseTrainingTimer(t, 130000);
  assert.equal(t.remainingMs, 210000);
});

test("starting twice does not restart the clock; pausing twice is idempotent", () => {
  const a = startTrainingTimer(resetTrainingTimer(), 5000);
  assert.equal(startTrainingTimer(a, 9000), a, "second start keeps the original start time");
  const p = pauseTrainingTimer(a, 15000);
  assert.deepEqual(pauseTrainingTimer(p, 99999), p);
});

test("remaining time is clamped at zero and a finished timer cannot be started again", () => {
  const t = startTrainingTimer(resetTrainingTimer(), 0);
  assert.equal(remainingTrainingTime(t, 10 * 60 * 1000), 0);
  const done = pauseTrainingTimer(t, 10 * 60 * 1000);
  assert.equal(done.remainingMs, 0);
  assert.equal(startTrainingTimer(done, 1), done);
});

test("a clock that moves backwards never adds time", () => {
  const t = startTrainingTimer(resetTrainingTimer(), 50000);
  assert.equal(remainingTrainingTime(t, 40000), 300000);
  assert.equal(pauseTrainingTimer(t, 40000).remainingMs, 300000);
});
