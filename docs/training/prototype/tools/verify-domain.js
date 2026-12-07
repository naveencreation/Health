const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const ctx = {
  window: { addEventListener: () => {} },
  document: { addEventListener: () => {}, getElementById: () => null, querySelectorAll: () => [] },
  localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = v; } },
  console,
  Date, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, isNaN, Set,
};
ctx.window.P = ctx.window.P || {};
ctx.P = ctx.window.P;

const files = [
  'js/core/p.js',
  'js/core/haptics.js',
  'js/core/ui.js',
  'js/data/ionicons.js',
  'js/data/art.js',
  'js/data/bodymap.js',
  'js/data/exercises.js',
  'js/data/sample.js',
  'js/core/store.js',
  'js/core/router.js',
  'js/domain/search.js',
  'js/domain/e1rm.js',
  'js/domain/rpe.js',
  'js/domain/plates.js',
  'js/domain/warmup.js',
  'js/domain/volume.js',
  'js/domain/prs.js',
  'js/domain/progression.js',
  'js/domain/muscles.js',
  'js/domain/kcal.js',
  'js/components/exerciseArt.js',
  'js/components/bodyMap.js',
  'js/components/charts.js',
  'js/components/pill.js',
  'js/components/setRow.js',
  'js/components/keypad.js',
  'js/components/restDock.js',
  'js/screens/existing.js',
  'js/screens/train.js',
  'js/screens/trainStart.js',
  'js/screens/trainLibrary.js',
  'js/screens/trainExercise.js',
  'js/screens/trainBodymap.js',
  'js/screens/trainLive.js',
  'js/screens/trainComplete.js',
  'js/screens/trainRoutines.js',
  'js/screens/trainHistory.js',
  'js/screens/trainProgress.js',
  'js/screens/trainSettings.js',
  'js/debug.js',
  'js/core/actions.js',
];

for (const f of files) {
  const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
  vm.runInNewContext(code, ctx, { filename: f });
}

const P = ctx.window.P;
P.store.init();

// Assertions
assert.strictEqual(P.EXERCISES.length, 42, '42 exercises expected');
assert.strictEqual(P.domain.e1rm(100, 1), 100, '1-rep e1RM must equal weight');
assert.strictEqual(P.domain.e1rm(100, 5), 116.7, '5-rep Epley e1RM');
const pl = P.domain.plates(102.5, P.store.get().gyms[0]);
assert.strictEqual(pl.loadedKg, 102.5);
assert.strictEqual(pl.exact, true);
assert.strictEqual(pl.perSide.map(x => x.kg).join(','), '25,15,1.25');
const wu = P.domain.warmup(100, P.store.get().gyms[0]);
assert.strictEqual(wu.length, 4);
assert.strictEqual(P.domain.resolveRestSec('bench-press'), 120);
assert.strictEqual(P.domain.resolveRestSec('bicep-curl'), 90);
const searchRes = P.domain.searchExercises({ query: 'inc db' });
assert.ok(searchRes.some(e => e.id === 'incline-dumbbell-press'), 'alias search inc db');

// Refined Option C2 assertions
assert.strictEqual(P.domain.isWorkoutAddBackDefaultOn('moderate'), false);
assert.strictEqual(P.domain.isWorkoutAddBackDefaultOn('sedentary'), true);
const burnOff = P.domain.dailyBurnSummary(P.store.get());
assert.strictEqual(burnOff.stepsKcal, 257);
assert.strictEqual(burnOff.addBackOn, false);
assert.strictEqual(burnOff.workoutAddedKcal, 0);

// Option B navigation stack check
P.router.hubSection('train.library');
assert.strictEqual(P.router.current().id, 'train.library');
assert.strictEqual(P.router.back(), true);
assert.strictEqual(P.router.current().id, 'train');
assert.strictEqual(P.router.back(), true);
assert.strictEqual(P.router.current().id, 'today');

// Check every screen renders without throwing
const screenIds = [
  'today', 'train', 'train.start', 'train.library', 'train.exercise', 'train.bodymap',
  'train.complete', 'train.routines', 'train.routineEdit', 'train.program',
  'train.history', 'train.session', 'train.progress', 'train.exerciseProgress', 'train.muscles',
  'train.settings', 'train.gyms', 'train.gymEdit', 'train.tools', 'train.customExercise',
  'train.licences', 'nomzo', 'insights', 'profile', 'stepTracker',
];
for (const sid of screenIds) {
  const html = P.screens[sid].render({});
  assert.ok(typeof html === 'string' && html.length > 50, `Screen ${sid} rendered non-empty HTML`);
}
P.domain.startWorkoutFromRoutine('rout_push');
const liveHtml = P.screens['train.live'].render({});
assert.ok(liveHtml.includes('Bench Press'), 'Live session renders Bench Press');

console.log('ALL PROTOTYPE SMOKE & DOMAIN TESTS PASSED:', screenIds.length + 1, 'screens verified.');
