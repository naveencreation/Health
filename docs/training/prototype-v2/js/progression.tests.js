/* Progression self-tests. Runs in node (`node js/progression.tests.js`) and in tests.html. */
(function (root) {
  'use strict';
  var PG = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./progression.js') : root.P2.progression;
  var results = [];

  function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function test(name, fn) {
    try { fn(); results.push({ name: name, ok: true }); }
    catch (e) { results.push({ name: name, ok: false, err: e.message }); }
  }
  function expect(actual, expected, label) {
    if (!eq(actual, expected)) throw new Error((label || 'value') + ': expected ' + JSON.stringify(expected) + ' got ' + JSON.stringify(actual));
  }
  function S(reps, weight, extra) { var o = { reps: reps, weight: weight, kind: 'working' }; for (var k in (extra || {})) o[k] = extra[k]; return o; }
  function H(sets, extra) { var o = { date: '2026-11-01', sets: sets }; for (var k in (extra || {})) o[k] = extra[k]; return o; }
  function summary(sug) { return sug.sets.map(function (s) { return s.weight + 'x' + s.reps; }).join(' '); }

  test('no history -> null', function () { expect(PG.suggest([], {}), null); });
  test('manual -> null', function () { expect(PG.suggest([H([S(8, 80)])], { kind: 'manual' }), null); });

  test('linear: all reps hit -> +jump, same reps, no reason', function () {
    var s = PG.suggest([H([S(8, 80), S(8, 80), S(8, 80)])], { kind: 'linear', jump: 2.5 });
    expect(summary(s), '82.5x8 82.5x8 82.5x8'); expect(s.dir, 'up'); expect(s.reason, null);
  });
  test('linear: a missed set -> same weight and reps with hint', function () {
    var s = PG.suggest([H([S(8, 80), S(8, 80), S(6, 80)])], { kind: 'linear' });
    expect(summary(s), '80x8 80x8 80x8'); expect(s.dir, 'same'); expect(s.reason, 'same weight until you hit every rep');
  });
  test('linear: more reps than set 1 counts as hit', function () {
    var s = PG.suggest([H([S(8, 80), S(9, 80)])], { kind: 'linear' });
    expect(summary(s), '82.5x8 82.5x8');
  });

  test('double: below top of range -> same weight, +1 rep each, capped', function () {
    var s = PG.suggest([H([S(8, 20), S(9, 20), S(12, 20)])], { kind: 'double', repMin: 8, repMax: 12, deloadAfter: 9 });
    expect(summary(s), '20x9 20x10 20x12'); expect(s.reason, 'same weight, one more rep');
  });
  test('double: all at top -> weight up, reps reset to bottom', function () {
    var s = PG.suggest([H([S(12, 20), S(12, 20), S(12, 20)])], { kind: 'double', repMin: 8, repMax: 12, jump: 2 });
    expect(summary(s), '22x8 22x8 22x8'); expect(s.dir, 'up');
  });

  test('volume: at top with room -> add a set first', function () {
    var s = PG.suggest([H([S(12, 30), S(12, 30), S(12, 30)])], { kind: 'volume', repMax: 12, maxSets: 5 });
    expect(s.n, 4); expect(s.reason, 'one more set'); expect(s.weight, 30);
  });
  test('volume: at top with max sets -> weight up, base sets, bottom reps', function () {
    var five = [S(12, 30), S(12, 30), S(12, 30), S(12, 30), S(12, 30)];
    var s = PG.suggest([H(five)], { kind: 'volume', repMin: 8, repMax: 12, maxSets: 5, baseSets: 3, jump: 2.5 });
    expect(summary(s), '32.5x8 32.5x8 32.5x8');
  });

  test('amrap: last set reaches target -> weight +1 jump', function () {
    var s = PG.suggest([H([S(5, 100), S(5, 100), S(7, 100)])], { kind: 'amrap', target: 5, jump: 2.5 });
    expect(s.weight, 102.5); expect(s.reason, 'last set: as many as you can');
  });
  test('amrap: last set reaches double the target -> +2 jumps', function () {
    var s = PG.suggest([H([S(5, 100), S(5, 100), S(10, 100)])], { kind: 'amrap', target: 5, jump: 2.5 });
    expect(s.weight, 105);
  });
  test('amrap: last set short -> deload after 1 miss', function () {
    var s = PG.suggest([H([S(5, 100), S(5, 100), S(3, 100)])], { kind: 'amrap', target: 5 });
    expect(s.dir, 'down'); expect(s.weight, 90);
  });

  test('deload after N misses at the same load', function () {
    var miss = function (w) { return H([S(8, w), S(8, w), S(6, w)]); };
    var s = PG.suggest([miss(60), miss(60), miss(60)], { kind: 'linear', deloadAfter: 3, deloadPct: 10, jump: 2.5 });
    expect(s.dir, 'down'); expect(s.weight, 55); expect(s.reason, 'lighter: 3 workouts in a row without every rep');
  });
  test('stall count stops when load changed', function () {
    var a = H([S(8, 60), S(8, 60), S(6, 60)]);
    var b = H([S(8, 57.5), S(8, 57.5), S(6, 57.5)]);
    expect(PG.stallCount(PG.usable([a, b, b]), PG.rule({ kind: 'linear' })), 1);
  });
  test('stall count stops after a session that hit the target', function () {
    var miss = H([S(8, 60), S(8, 60), S(6, 60)]);
    var ok = H([S(8, 60), S(8, 60), S(8, 60)]);
    expect(PG.stallCount(PG.usable([miss, ok, miss]), PG.rule({ kind: 'linear' })), 1);
  });
  test('double progression: adding reps at the same load is progress, not a stall', function () {
    var h = [H([S(10, 55), S(10, 55), S(8, 55)]), H([S(10, 55), S(9, 55), S(8, 55)]), H([S(9, 55), S(9, 55), S(8, 55)]), H([S(8, 55), S(8, 55), S(8, 55)])];
    var s = PG.suggest(h, { kind: 'double', repMin: 8, repMax: 12 });
    expect(s.dir, 'up'); expect(s.weight, 55);
  });
  test('double progression: no added reps for 3 sessions -> deload', function () {
    var x = H([S(9, 55), S(9, 55), S(8, 55)]);
    var s = PG.suggest([x, x, x, x], { kind: 'double', repMin: 8, repMax: 12 });
    expect(s.dir, 'down');
  });
  test('2 misses (< 3) do not deload', function () {
    var miss = function (w) { return H([S(8, w), S(8, w), S(6, w)]); };
    var s = PG.suggest([miss(60), miss(60)], { kind: 'linear', deloadAfter: 3 });
    expect(s.dir, 'same');
  });

  test('reps-only: all sets hit -> +1 rep each; else same', function () {
    expect(summary(PG.suggest([H([S(8, 0), S(8, 0), S(9, 0)])], { repsOnly: true })), '0x9 0x9 0x10');
    expect(summary(PG.suggest([H([S(8, 0), S(6, 0)])], { repsOnly: true })), '0x8 0x6');
  });

  test('effort cap: up becomes same when last time went past the cap', function () {
    var s = PG.suggest([H([S(8, 80, { rpe: 9.5 }), S(8, 80, { rpe: 9.5 })])], { kind: 'linear', effortCap: 8 });
    expect(s.dir, 'same'); expect(s.reason, 'same weight: last time went past RPE 8'); expect(s.weight, 80);
  });
  test('effort cap: not exceeded -> still up', function () {
    var s = PG.suggest([H([S(8, 80, { rpe: 7 }), S(8, 80, { rpe: 7.5 })])], { kind: 'linear', effortCap: 8 });
    expect(s.dir, 'up');
  });

  test('assisted: heavier means less assistance (weight goes down)', function () {
    var s = PG.suggest([H([S(8, 30), S(8, 30)])], { kind: 'linear', assisted: true, jump: 2.5 });
    expect(s.weight, 27.5);
  });

  test('warm-up and light sessions are ignored', function () {
    var light = H([S(8, 200), S(8, 200)], { light: true });
    var warm = [{ reps: 10, weight: 20, kind: 'warmup' }];
    var real = H(warm.concat([S(8, 80), S(8, 80)]));
    var s = PG.suggest([light, real], { kind: 'linear' });
    expect(summary(s), '82.5x8 82.5x8');
  });

  test('openingSets: never done -> 3 x 10 x 20 (reps-only 0 kg, time 30 s)', function () {
    expect(summary({ sets: PG.openingSets('weight', [], {}) }), '20x10 20x10 20x10');
    expect(summary({ sets: PG.openingSets('reps', [], {}) }), '0x10 0x10 0x10');
    expect(summary({ sets: PG.openingSets('time', [], {}) }), '0x30 0x30 0x30');
  });
  test('openingSets: done before, no auto-progression -> copy last; with it -> NEXT; routine count pads/trims', function () {
    var h = [H([S(8, 80), S(8, 80), S(8, 80)])];
    expect(summary({ sets: PG.openingSets('weight', h, { kind: 'linear' }, { autoProgress: false }) }), '80x8 80x8 80x8');
    expect(summary({ sets: PG.openingSets('weight', h, { kind: 'linear' }, { autoProgress: true }) }), '82.5x8 82.5x8 82.5x8');
    expect(PG.openingSets('weight', h, {}, { count: 4 }).length, 4);
    expect(PG.openingSets('weight', h, {}, { count: 2 }).length, 2);
  });
  test('warmupSets: 40/60/80 % ramp snapped to the step', function () {
    expect(PG.warmupSets(100, 2.5).map(function (s) { return s.weight + 'x' + s.reps; }).join(' '), '40x10 60x5 80x3');
  });

  var failed = results.filter(function (r) { return !r.ok; });
  if (typeof module !== 'undefined' && module.exports) {
    results.forEach(function (r) { console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.err ? '  -> ' + r.err : '')); });
    console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed');
    if (failed.length) process.exitCode = 1;
  } else if (root) {
    root.P2TestResults = results;
  }
})(typeof window !== 'undefined' ? window : null);
