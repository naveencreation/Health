/*
 * Pure maths for the Tools calculators (browser: window.TM, node: module.exports).
 * Standard published formulas (Epley, Mifflin-St Jeor, US Navy, DOTS, Wilks, FFMI) and a generic RPE chart.
 * Run `node js/tools-math.js` to execute the self-tests at the bottom.
 */
(function (root) {
  'use strict';
  var TM = {};
  function r1(n) { return Math.round(n * 10) / 10; }
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function roundTo(n, step) { return Math.round(n / step) * step; }
  TM.r1 = r1; TM.clamp = clamp; TM.roundTo = roundTo;
  TM.LB = 2.2046226218;

  /* ---- 1RM (Epley) ---- */
  TM.epley = function (w, reps) { return r1(w * (1 + reps / 30)); };
  TM.pctOf = function (oneRm, pct) { return oneRm * pct / 100; };

  /* ---- Plates: greedy per side, optionally limited to owned pairs ---- */
  TM.PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
  TM.PLATES_LB = [45, 35, 25, 10, 5, 2.5];
  // stock: { "20": 2, ... } pairs owned; empty / null = unlimited. Returns { bar, perSide: [{plate, n}], closest, exact }
  TM.plates = function (target, bar, sizes, stock) {
    var has = stock && Object.keys(stock).length > 0;
    var list = (has ? sizes.filter(function (p) { return stock[p] > 0; }) : sizes.slice()).sort(function (a, b) { return b - a; });
    if (target <= bar) return { bar: bar, perSide: [], closest: bar, exact: target === bar, justBar: true };
    var left = (target - bar) / 2, out = [], loaded = 0;
    list.forEach(function (p) {
      var max = has ? stock[p] : 99;
      var n = Math.min(max, Math.floor((left + 1e-9) / p));
      if (n > 0) { out.push({ plate: p, n: n }); left -= n * p; loaded += n * p; }
    });
    var closest = bar + loaded * 2;
    return { bar: bar, perSide: out, closest: Math.round(closest * 100) / 100, exact: Math.abs(left) < 1e-6, justBar: false };
  };

  /* ---- Warm-up ramp ---- */
  TM.WARMUP = [[0.4, 10], [0.6, 5], [0.8, 3], [0.9, 1]];
  TM.warmup = function (work, step) {
    return TM.WARMUP.map(function (r) { return { pct: r[0] * 100, reps: r[1], weight: roundTo(work * r[0], step) }; });
  };

  /* ---- RPE chart (generic, % of 1RM). RPE 10 row is the base; lower RPE = more reps in reserve ---- */
  TM.RPE10 = [100, 95.5, 92.2, 89.2, 86.3, 83.7, 81.1, 78.6, 76.2, 73.9, 70.7, 68.0, 65.3, 62.6, 60.0, 57.4]; // reps 1..16
  TM.rpePct = function (reps, rpe) {
    var x = clamp(reps, 1, 12) + (10 - clamp(rpe, 6, 10)); // equivalent reps at RPE 10
    var i = Math.floor(x), f = x - i, a = TM.RPE10[i - 1], b = TM.RPE10[Math.min(i, TM.RPE10.length - 1)];
    return (a + (b - a) * f) / 100;
  };
  TM.rpeLoad = function (w, reps, rpe, tReps, tRpe, step) {
    var oneRm = w / TM.rpePct(reps, rpe);
    return { oneRm: r1(oneRm), load: roundTo(oneRm * TM.rpePct(tReps, tRpe), step) };
  };

  /* ---- Body ---- */
  TM.bmi = function (kg, cm) { var m = cm / 100; return r1(kg / (m * m)); };
  TM.bmiCat = function (b) { return b < 18.5 ? 'Underweight' : b < 25 ? 'Normal' : b < 30 ? 'Overweight' : 'Obese'; };
  TM.bmr = function (sex, kg, cm, age) { return 10 * kg + 6.25 * cm - 5 * age + (sex === 'female' ? -161 : 5); };
  TM.tdee = function (sex, kg, cm, age, act) { return Math.round(TM.bmr(sex, kg, cm, age) * act); };
  TM.macros = function (kcal) { return { protein: Math.round(kcal * 0.3 / 4), carbs: Math.round(kcal * 0.4 / 4), fat: Math.round(kcal * 0.3 / 9) }; };
  TM.navy = function (sex, cm, neck, waist, hip) {
    var v;
    if (sex === 'female') v = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(cm)) - 450;
    else v = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(cm)) - 450;
    if (!isFinite(v)) return null;
    return r1(clamp(v, 3, 50));
  };
  TM.ffmi = function (sex, kg, cm, bf) {
    var lean = kg * (1 - bf / 100), m = cm / 100;
    var v = lean / (m * m) + 6.1 * (1.8 - m);
    var s = sex === 'female' ? v + 3 : v;
    var lvl = s < 18 ? 'Below average' : s < 20 ? 'Average' : s < 22 ? 'Above average' : s < 25 ? 'Excellent' : 'Exceptional';
    return { lean: r1(lean), ffmi: r1(v), level: lvl };
  };

  /* ---- Strength scores ---- */
  var DOTS = {
    male: [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093],
    female: [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706],
  };
  TM.dots = function (sex, bw, total) {
    var c = DOTS[sex === 'female' ? 'female' : 'male'], b = clamp(bw, 40, sex === 'female' ? 150 : 210);
    var d = c[0] + c[1] * b + c[2] * b * b + c[3] * b * b * b + c[4] * b * b * b * b;
    return r1(total * 500 / d);
  };
  var WILKS = {
    male: [-216.0475144, 16.2606339, -0.002388645, -0.00113732, 7.01863e-06, -1.291e-08],
    female: [594.31747775582, -27.23842536447, 0.82112226871, -0.00930733913, 0.00004731582, -0.00000009054],
  };
  TM.wilks = function (sex, bw, total) {
    var f = sex === 'female', c = WILKS[f ? 'female' : 'male'], b = f ? clamp(bw, 26.51, 154.53) : clamp(bw, 40, 201.9);
    var d = c[0] + c[1] * b + c[2] * Math.pow(b, 2) + c[3] * Math.pow(b, 3) + c[4] * Math.pow(b, 4) + c[5] * Math.pow(b, 5);
    return r1(total * 500 / d);
  };
  TM.level = function (score) { return score < 250 ? 'Beginner' : score < 325 ? 'Intermediate' : score < 400 ? 'Advanced' : score < 475 ? 'Very advanced' : 'Elite'; };

  /* ---- Nutrition ---- */
  TM.PROTEIN = { lose: [1.8, 2.2], hold: [1.4, 1.8], gain: [1.6, 2.2] };
  TM.protein = function (goal, kg) {
    var g = TM.PROTEIN[goal] || TM.PROTEIN.hold;
    return [roundTo(kg * g[0], 5), roundTo(kg * g[1], 5)];
  };
  TM.water = function (kg, minutes) { return r1((kg * 35 + minutes * 12) / 1000); };

  root.TM = TM;
  if (typeof module !== 'undefined' && module.exports) module.exports = TM;

  /* ---- Self-tests: `node js/tools-math.js` ---- */
  if (typeof module !== 'undefined' && typeof require !== 'undefined' && require.main === module) {
    var assert = require('assert');
    function near(a, b, e, m) { assert.ok(Math.abs(a - b) <= e, (m || '') + ' expected ' + b + ' got ' + a); }
    assert.strictEqual(TM.epley(100, 5), 116.7);
    assert.strictEqual(TM.epley(60, 10), 80);
    assert.strictEqual(TM.bmi(75, 175), 24.5);
    assert.strictEqual(TM.bmiCat(24.5), 'Normal'); assert.strictEqual(TM.bmiCat(30), 'Obese'); assert.strictEqual(TM.bmiCat(18.4), 'Underweight');
    assert.strictEqual(TM.bmr('male', 75, 175, 28), 1708.75);
    assert.strictEqual(TM.tdee('male', 75, 175, 28, 1.55), 2649);
    assert.strictEqual(TM.bmr('female', 60, 165, 30), 1320.25);
    var mc = TM.macros(2649); assert.deepStrictEqual([mc.protein, mc.carbs, mc.fat], [199, 265, 88]);
    // plates: 100 kg on a 20 kg bar = 40 per side = 25 + 15
    var p = TM.plates(100, 20, TM.PLATES_KG); assert.deepStrictEqual(p.perSide, [{ plate: 25, n: 1 }, { plate: 15, n: 1 }]); assert.ok(p.exact);
    p = TM.plates(142.5, 20, TM.PLATES_KG); assert.deepStrictEqual(p.perSide, [{ plate: 25, n: 2 }, { plate: 10, n: 1 }, { plate: 1.25, n: 1 }]);
    p = TM.plates(20, 20, TM.PLATES_KG); assert.ok(p.justBar);
    p = TM.plates(101, 20, TM.PLATES_KG); assert.ok(!p.exact); assert.strictEqual(p.closest, 100);
    p = TM.plates(100, 20, TM.PLATES_KG, { 20: 1, 10: 2 }); assert.deepStrictEqual(p.perSide, [{ plate: 20, n: 1 }, { plate: 10, n: 2 }]); assert.strictEqual(p.closest, 100);
    p = TM.plates(225, 45, TM.PLATES_LB); assert.deepStrictEqual(p.perSide, [{ plate: 45, n: 2 }]);
    assert.deepStrictEqual(TM.warmup(100, 2.5).map(function (s) { return s.weight; }), [40, 60, 80, 90]);
    assert.deepStrictEqual(TM.warmup(87, 2.5).map(function (s) { return s.weight; }), [35, 52.5, 70, 77.5]);
    near(TM.rpePct(1, 10), 1, 1e-9); near(TM.rpePct(5, 8), 0.811, 1e-9, 'rpe 5@8'); near(TM.rpePct(1, 9.5), 0.9775, 1e-3); near(TM.rpePct(3, 9), 0.89, 0.005);
    var rl = TM.rpeLoad(100, 5, 8, 3, 9, 2.5); near(rl.oneRm, 123.3, 0.2); assert.strictEqual(rl.load, 110);
    // Navy: 180 cm, neck 38, waist 85 -> about 13 %
    near(TM.navy('male', 180, 38, 85, 0), 16.1, 0.2, 'navy male');
    near(TM.navy('female', 165, 32, 75, 95), 27.5, 2, 'navy female');
    var ff = TM.ffmi('male', 80, 180, 15); near(ff.ffmi, 21.0, 0.1); assert.strictEqual(ff.lean, 68); assert.strictEqual(ff.level, 'Above average');
    // DOTS male 80 kg, 500 total ~ 345; Wilks male 80 kg coefficient ~ 0.69
    near(TM.dots('male', 80, 500), 345, 5, 'dots'); near(TM.wilks('male', 80, 500), 341.3, 1, 'wilks');
    near(TM.dots('female', 60, 300), 332.6, 1, 'dots f');
    assert.strictEqual(TM.level(249), 'Beginner'); assert.strictEqual(TM.level(400), 'Very advanced'); assert.strictEqual(TM.level(500), 'Elite');
    assert.deepStrictEqual(TM.protein('hold', 75), [105, 135]); assert.deepStrictEqual(TM.protein('lose', 75), [135, 165]);
    assert.strictEqual(TM.water(75, 60), 3.3);
    console.log('tools-math: all assertions passed');
  }
})(typeof window !== 'undefined' ? window : globalThis);
