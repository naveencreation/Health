/* builder:profile - Tools list + the 12 calculators (study C section 10). Maths lives in js/tools-math.js. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, esc = P2.esc, ic = P2.icon, PF = P2.pf, U = P2.u, TM = window.TM;

  var TOOLS = [
    { id: 'rm', name: '1RM', desc: 'Estimated one-rep max', icon: 'trophy-outline', title: '1RM Calculator', group: 'Strength' },
    { id: 'bmi', name: 'BMI', desc: 'Body mass index', icon: 'speedometer-outline', title: 'BMI', group: 'Body' },
    { id: 'cal', name: 'Calories', desc: 'Calories & macros', icon: 'flame-outline', title: 'Calories & Macros', group: 'Nutrition' },
    { id: 'bf', name: 'Body fat', desc: 'Body fat percentage', icon: 'body-outline', title: 'Body Fat', group: 'Body' },
    { id: 'ffmi', name: 'FFMI', desc: 'How much muscle for your height', icon: 'fitness-outline', title: 'FFMI', group: 'Body' },
    { id: 'plates', name: 'Plates', desc: 'Barbell plate calculator', icon: 'disc-outline', title: 'Plate Calculator', group: 'Strength' },
    { id: 'warm', name: 'Warm-up', desc: 'Ramp-up sets', icon: 'trending-up-outline', title: 'Warm-up Sets', group: 'Strength' },
    { id: 'rpe', name: 'RPE load', desc: 'Weight for the effort you want', icon: 'options-outline', title: 'Load by RPE', group: 'Strength' },
    { id: 'dots', name: 'Strength level', desc: 'Your strength for your bodyweight', icon: 'medal-outline', title: 'Strength level (DOTS)', group: 'Strength' },
    { id: 'wilks', name: 'Wilks', desc: 'The classic powerlifting score', icon: 'ribbon-outline', title: 'Wilks score', group: 'Strength' },
    { id: 'protein', name: 'Protein', desc: 'How much protein a day', icon: 'egg-outline', title: 'Protein', group: 'Nutrition' },
    { id: 'water', name: 'Water', desc: 'How much to drink a day', icon: 'water-outline', title: 'Water', group: 'Nutrition' },
  ];
  var BY = {}; TOOLS.forEach(function (t) { BY[t.id] = t; });
  P2.tools = TOOLS;

  /* DOTS / Wilks seed from the user's best logged lifts when there are any */
  var baseDef = PF.toolDefaults;
  PF.toolDefaults = function (id) {
    var o = baseDef(id);
    if (id === 'dots' || id === 'wilks') {
      var best = function (ex) { var b = 0; Dt.S.history.forEach(function (s) { s.exercises.forEach(function (e) { if (e.exId === ex) e.sets.forEach(function (x) { if (x.weight && x.reps) b = Math.max(b, TM.epley(x.weight, x.reps)); }); }); }); return b ? Math.round(b / 2.5) * 2.5 : 0; };
      o.squat = best('squat') || o.squat; o.bench = best('bench-press') || o.bench;
    }
    return o;
  };

  /* ---- Input helpers (state lives in PF.tool[id], kg / cm internally) ---- */
  function st(id) { return PF.toolState(id); }
  function wFmt(v) { return PF.nfmt(U.toW(v)) + ' ' + U.units(); }
  function lFmt(v) { return PF.nfmt(U.toL(v)) + ' ' + U.lenUnit(); }
  function lift(id, f, label, min, max) { return PF.stepper({ path: 'tool.' + id + '.' + f, label: label, min: min, max: max, step: Dt.cfg.weightStep, u: 'w', fmt: wFmt, unit: U.units() }); }
  function body(id, f, label, min, max) { return PF.stepper({ path: 'tool.' + id + '.' + f, label: label, min: Math.round(U.toW(min)), max: Math.round(U.toW(max)), step: U.units() === 'lb' ? 1 : 0.5, u: 'w', fmt: wFmt, unit: U.units() }); }
  function len(id, f, label, min, max) { return PF.stepper({ path: 'tool.' + id + '.' + f, label: label, min: Math.round(U.toL(min)), max: Math.round(U.toL(max)), step: 1, u: 'l', fmt: lFmt, unit: U.lenUnit() }); }
  function num(id, f, label, min, max, step, suffix, dec) { return PF.stepper({ path: 'tool.' + id + '.' + f, label: label, min: min, max: max, step: step, fmt: function (v) { return PF.nfmt(v) + (suffix || ''); } }); }
  function sex(id) { return PF.segRow('SEX', 'tool.' + id + '.sex', [{ v: 'male', l: 'Male' }, { v: 'female', l: 'Female' }], st(id).sex); }
  function card(rows) { return '<div class="card pf-group">' + rows.join('') + '</div>'; }
  function loadStep() { return U.units() === 'lb' ? 5 : 2.5; }
  function placeInfo() { var pl = Dt.activePlaceObj(); return { bar: pl && pl.bar ? pl.bar : U.defaultBar(), stock: pl ? pl.plates : null, name: pl ? pl.name : null }; }
  function platesFor(wDisp, bar) { var pi = placeInfo(); return TM.plates(wDisp, bar === undefined ? pi.bar : bar, U.plates(), pi.stock); }
  function perSideText(r) { return r.perSide.length ? r.perSide.map(function (x) { return PF.nfmt(x.plate) + (x.n > 1 ? '×' + x.n : ''); }).join(' · ') : 'Just the bar'; }

  /* ---- Per tool: { res, hint, inputs, extra } ---- */
  var CALC = {
    rm: function () {
      var s = st('rm'), rm = TM.epley(s.weight, s.reps), load = rm * s.pct / 100, ld = U.toW(load), r = platesFor(ld);
      var shown = ld <= r.bar ? Math.round(ld / loadStep()) * loadStep() : r.closest;
      return { res: U.fmtW(rm), hint: 'Estimated 1-rep max (Epley formula)',
        inputs: [lift('rm', 'weight', 'WEIGHT LIFTED', 0, 600), num('rm', 'reps', 'REPS PERFORMED', 1, 20, 1), num('rm', 'pct', 'PERCENTAGE', 30, 100, 5, '%')],
        extra: '<button class="card pf-pct" data-a="pf-plates" data-w="' + shown + '"><span><b>' + s.pct + '% of your max</b><span>' + esc(perSideText(platesFor(shown))) + ' per side</span></span><strong>' + PF.nfmt(shown) + ' ' + U.units() + '</strong></button>' +
          '<div class="pg-bar big" role="img" aria-label="' + s.pct + '% of your max"><i style="width:' + Math.max(0, Math.min(100, s.pct)) + '%"></i></div>' };
    },
    bmi: function () { var s = st('bmi'), b = TM.bmi(s.weight, s.height); return { res: String(b), hint: TM.bmiCat(b), inputs: [len('bmi', 'height', 'HEIGHT', 100, 250), body('bmi', 'weight', 'WEIGHT', 30, 250)], note: 'Under 18.5 underweight, under 25 normal, under 30 overweight, otherwise obese. It ignores muscle, so read it as a rough guide.' }; },
    cal: function () {
      var s = st('cal'), k = TM.tdee(s.sex, s.weight, s.height, s.age, s.act), m = TM.macros(k);
      return { res: k.toLocaleString('en-US') + ' kcal', hint: 'Estimated daily maintenance',
        inputs: [sex('cal'), num('cal', 'age', 'AGE', 10, 90, 1), len('cal', 'height', 'HEIGHT', 100, 250), body('cal', 'weight', 'WEIGHT', 30, 250), '<div class="pf-row col"><span class="pf-rt"><span class="pf-rl">ACTIVITY LEVEL</span></span>' + PF.pills('tool.cal.act', [{ v: 1.2, l: 'Sedentary' }, { v: 1.375, l: 'Light' }, { v: 1.55, l: 'Moderate' }, { v: 1.725, l: 'Active' }], s.act) + '</div>'],
        extra: '<div class="pf-macros">' + [['PROTEIN', m.protein, '30%'], ['CARBS', m.carbs, '40%'], ['FAT', m.fat, '30%']].map(function (x) { return '<div class="card"><span>' + x[0] + '</span><b>' + x[1] + ' g</b><em>' + x[2] + '</em></div>'; }).join('') + '</div>', note: 'Mifflin-St Jeor resting rate times your activity factor. The split is 30% protein, 40% carbs, 30% fat.' };
    },
    bf: function () {
      var s = st('bf'), f = s.sex === 'female', v = TM.navy(s.sex, s.height, s.neck, s.waist, s.hip);
      return { res: v === null ? '—' : v + ' %', hint: v === null ? 'Check the girths: waist must be larger than neck' : 'US Navy method estimate',
        inputs: [sex('bf'), len('bf', 'height', 'HEIGHT', 100, 250), len('bf', 'neck', 'NECK (BELOW THE ADAM\'S APPLE)', 20, 60), len('bf', 'waist', f ? 'WAIST (NARROWEST POINT)' : 'ABDOMEN (AT THE NAVEL)', 40, 200)].concat(f ? [len('bf', 'hip', 'HIP (WIDEST POINT)', 40, 200)] : []),
        note: Dt.measLatest('neck') ? 'Girths start from your latest logged measurements.' : 'Log your girths under Measurements and they fill in here.' };
    },
    ffmi: function () {
      var s = st('ffmi'), r = TM.ffmi(s.sex, s.weight, s.height, s.bf);
      return { res: String(r.ffmi), hint: r.level + ' · Lean mass: ' + U.fmtW(r.lean), inputs: [sex('ffmi'), len('ffmi', 'height', 'HEIGHT', 100, 250), body('ffmi', 'weight', 'WEIGHT', 30, 300), num('ffmi', 'bf', 'BODY FAT', 3, 60, 0.5, ' %')],
        note: 'Fat-free mass index, adjusted for height. Under 18 below average, 20 average, 22 above average, 25 excellent. For women the score is read three points higher.' };
    },
    plates: function () {
      var s = st('plates'), pi = placeInfo(), bars = U.units() === 'lb' ? [45, 35, 15] : [20, 15, 10], r = TM.plates(s.target, s.bar, U.plates(), pi.stock);
      var inputs = [PF.stepper({ path: 'tool.plates.target', label: 'TARGET WEIGHT', min: 0, max: 600, step: Dt.cfg.weightStep, fmt: function (v) { return PF.nfmt(v) + ' ' + U.units(); } }),
        '<div class="pf-row col"><span class="pf-rt"><span class="pf-rl">BAR WEIGHT</span></span><div class="pf-pills">' + bars.map(function (b) { return '<button class="pf-pill' + (s.bar === b && !s.custom ? ' on' : '') + '" data-a="pf-bar" data-v="' + b + '">' + b + ' ' + U.units() + '</button>'; }).join('') +
        '<button class="pf-pill' + (s.custom ? ' on' : '') + '" data-a="pf-bar-custom">' + (s.custom ? s.bar + ' ' + U.units() : 'Custom') + '</button></div>' + (pi.name ? '<span class="pf-rh">Plate stock from ' + esc(pi.name) + '</span>' : '') + '</div>'];
      var list = r.justBar ? '<div class="pf-bare">Just the bar.</div>' : r.perSide.map(function (x) { return '<div class="pf-prow"><b>' + PF.nfmt(x.plate) + ' ' + U.units() + '</b><span>× ' + x.n + ' per side</span></div>'; }).join('');
      return { res: PF.nfmt(s.target) + ' ' + U.units(), hint: 'Total barbell weight', inputs: inputs, rawDisp: true,
        extra: PF.lbl('PER SIDE') + '<div class="card pf-plist">' + (list || '<div class="pf-bare">Nothing fits.</div>') + (!r.exact && !r.justBar ? '<div class="pf-closest">Closest you can load: ' + PF.nfmt(r.closest) + ' ' + U.units() + '</div>' : '') + '</div>' };
    },
    warm: function () {
      var s = st('warm'), w = U.toW(s.work), rows = TM.warmup(w, loadStep());
      return { res: PF.nfmt(w) + ' ' + U.units(), hint: 'Working weight target', inputs: [lift('warm', 'work', 'WORKING WEIGHT', 0, 600)],
        extra: PF.lbl('RAMP-UP') + '<div class="card pf-plist">' + rows.map(function (r) { return '<div class="pf-prow"><span>' + r.pct + '% · ' + r.reps + ' reps</span><b>' + PF.nfmt(r.weight) + ' ' + U.units() + '</b></div>'; }).join('') + '</div>' };
    },
    rpe: function () {
      var s = st('rpe'), r = TM.rpeLoad(s.weight, s.reps, s.rpe, s.tReps, s.tRpe, U.fromW(loadStep()));
      return { res: U.fmtW(r.load), hint: 'For ' + s.tReps + ' reps at RPE ' + PF.nfmt(s.tRpe),
        inputs: ['<div class="pf-sub">A set you just did</div>', lift('rpe', 'weight', 'WEIGHT LIFTED', 0, 600), num('rpe', 'reps', 'REPS PERFORMED', 1, 12, 1), num('rpe', 'rpe', 'EFFORT (RPE)', 6, 10, 0.5), '<div class="pf-sub">What you want to do</div>', num('rpe', 'tReps', 'REPS', 1, 12, 1), num('rpe', 'tRpe', 'EFFORT (RPE)', 6, 10, 0.5)],
        note: 'Estimated 1RM: ' + U.fmtW(r.oneRm) + '. RPE 10 means you couldn\'t do one more; 8 means you had two left. The percentages come from a generic RPE chart.' };
    },
    dots: function () { return score('dots', TM.dots, 'The Dots score replaced Wilks in 2020 and compares lifters across body weights.'); },
    wilks: function () { return score('wilks', TM.wilks, 'DOTS replaced it in 2020, but many meets still use Wilks.'); },
    protein: function () {
      var s = st('protein'), r = TM.protein(s.goal, s.weight);
      return { res: r[0] + '-' + r[1] + ' g', hint: 'Grams a day, spread over your meals', inputs: [PF.segRow('GOAL', 'tool.protein.goal', [{ v: 'lose', l: 'Lose' }, { v: 'hold', l: 'Hold' }, { v: 'gain', l: 'Gain' }], s.goal), body('protein', 'weight', 'WEIGHT', 30, 250)],
        note: 'Lose 1.8 to 2.2, hold 1.4 to 1.8, gain 1.6 to 2.2 grams per kilogram of bodyweight, rounded to 5 g.' };
    },
    water: function () {
      var s = st('water'), l = TM.water(s.weight, s.minutes);
      return { res: l + ' L', hint: 'Litres a day, food included', inputs: [body('water', 'weight', 'WEIGHT', 30, 250), num('water', 'minutes', 'TRAINING A DAY', 0, 300, 15, ' min')], note: 'About 35 ml per kg of bodyweight plus 12 ml for each minute of training.' };
    },
  };
  function score(id, fn, note) {
    var s = st(id), total = s.squat + s.bench + s.dead, v = fn(s.sex, s.bw, total);
    return { res: String(v), hint: TM.level(v), inputs: [sex(id), body(id, 'bw', 'BODYWEIGHT', 30, 250), '<div class="pf-sub">Your best lifts</div>', lift(id, 'squat', 'SQUAT', 0, 600), lift(id, 'bench', 'BENCH PRESS', 0, 500), lift(id, 'dead', 'DEADLIFT', 0, 600)],
      note: 'Total: ' + U.fmtW(total) + '. Beginner under 250, intermediate 325, advanced 400, very advanced 475, then elite. ' + note };
  }

  /* ---- Screens ---- */
  P2.routes.tools = {
    chrome: 'full',
    render: function () {
      var more = [['journal-outline', 'Journal', Dt.notes.length + ' notes', 'notes'], ['location-outline', 'My places', 'Plates, dumbbells and gear', 'places'], ['body-outline', 'Measurements', 'Neck to calf', 'measures'], ['qr-code-outline', 'Gym pass', Dt.passes.length + ' saved', 'gympass'],
        ['timer-outline', 'Timed circuits', Dt.circuits.length + ' circuits', 'circuits'], ['snow-outline', 'Recovery', 'Sauna, cold, breathing', 'recovery']];
      return PF.page(PF.hdr('TOOLS', '12 calculators for your training'), '<div class="pf-grid">' + TOOLS.map(function (t) {
        return '<button class="card pf-tool" data-a="pf-go" data-r="tool" data-p="' + esc(JSON.stringify({ id: t.id })) + '"><span class="pf-tart">' + ic(t.icon, 26) + '</span><b>' + t.name + '</b><span>' + t.desc + '</span></button>';
      }).join('') + '</div>' + PF.lbl('MORE FROM TRAINING') + PF.group(more.map(function (m) {
        return PF.row({ icon: m[0], label: m[1], hint: m[2], act: 'pf-go', attrs: 'data-r="' + m[3] + '" data-t="' + m[1] + '"', chev: true });
      })));
    },
  };
  P2.routes.tool = {
    chrome: 'full',
    render: function (p) {
      var t = BY[p.id] || TOOLS[0], c = CALC[t.id]();
      return PF.page(PF.hdr(t.title, ''), '<div class="card pf-result"><span class="pf-rk">RESULT</span><b>' + esc(c.res) + '</b><span class="pf-rhint">' + esc(c.hint) + '</span></div>' +
        '<div class="card pf-group">' + c.inputs.join('') + '</div>' + (c.extra || '') + (c.note ? '<p class="pf-note2">' + esc(c.note) + '</p>' : ''));
    },
  };
  P2.A['pf-bar'] = function (el) { var s = st('plates'); s.bar = +el.getAttribute('data-v'); s.custom = false; P2.render(); };
  P2.A['pf-bar-custom'] = function () {
    var s = st('plates');
    P2.sheet.open('pf-num', { title: 'Bar weight', path: 'tool.plates.bar', u: '', min: 1, max: 60, step: 1, unit: U.units(), v: s.bar, set: function (v) { s.bar = v; s.custom = true; P2.render(); } });
  };
  P2.A['pf-plates'] = function (el) { P2.sheet.open('pf-plates', { w: +el.getAttribute('data-w') }); };
  P2.openPlates = function (wDisp) { P2.sheet.open('pf-plates', { w: wDisp }); };
  P2.sheetDefs['pf-plates'] = function (p) {
    var r = platesFor(p.w), pi = placeInfo();
    return { title: PF.nfmt(p.w) + ' ' + U.units(), sub: 'Bar ' + pi.bar + ' ' + U.units() + (pi.name ? ' · ' + esc(pi.name) : ''), body: (r.justBar ? '<div class="pf-bare">Just the bar.</div>' : '<div class="card pf-plist">' + r.perSide.map(function (x) {
      return '<div class="pf-prow"><b>' + PF.nfmt(x.plate) + ' ' + U.units() + '</b><span>× ' + x.n + ' per side</span></div>'; }).join('') + '</div>') + (!r.exact && !r.justBar ? '<div class="pf-closest">Closest you can load: ' + PF.nfmt(r.closest) + ' ' + U.units() + '</div>' : ''),
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  };

  /* ---- Registry ---- */
  P2.registerScreen({
    id: 'tools', group: 'profile', label: 'Tools & calculators',
    states: [{ id: 'list', label: 'Tools list' }].concat(TOOLS.map(function (t) { return { id: t.id, label: t.title }; })),
    enter: function (st) {
      PF.enter();
      if (!st || st === 'list') return PF.open('tools', {}, { reset: true });
      PF.open('tools', {}, { reset: true }); PF.open('tool', { id: st });
    },
    ref: { spec: { title: 'Tools (no screenshot in the study)', layout: ['Header TOOLS, "12 calculators for your training"', '2-column grid of cards: line-art tile, name, one-line description', 'Detail: header with title, RESULT card (40px result and a grey hint), input card of stepper rows', '1RM: weight, reps, percentage, plus an "x% of your max" card with plates per side', 'Plates: target, bar chips (20 / 15 / 10 kg or 45 / 35 / 15 lb, Custom), PER SIDE list, "Closest you can load"', 'Calories also shows three macro cards; Body fat shows hip only for women'], states: ['All inputs seeded from the profile and reset when it changes', 'The plate maths uses the active place\'s bar and plate stock'] } },
    notes: {
      copied: ['The 12 tools in list order with their input defaults, ranges and steppers (tap the value to type).', 'Formulas: Epley 1RM, Mifflin-St Jeor, US Navy, FFMI with height adjustment, DOTS and Wilks polynomials with bodyweight clamps, RPE chart, plates greedy per side with owned pairs.', 'Result card, hint line, "Closest you can load", the x% of max shortcut to the plate sheet.'],
      changed: ['Our own tool glyphs (Ionicons tiles) replace the line-art illustrations.', 'The RPE table is the widely published generic chart (RPE 10 base, one rep in reserve per RPE point), not copied from the source.', 'Inputs follow the unit setting; the maths in js/tools-math.js is covered by node-runnable asserts.', 'A "More from Training" group links Journal, Places, Measurements, Gym pass, Circuits and Recovery.'],
    },
  });
})();
