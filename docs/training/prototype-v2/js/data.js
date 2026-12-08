/*
 * Sample data + state + selectors. In-memory only.
 * Anchor: "today" is Tue 17 Nov 2026 (matches the reference screenshot's date). Scenarios move it.
 */
(function () {
  'use strict';
  var P = window.P, P2 = window.P2, PG = P2.progression, D = P2.d;
  var Dt = (P2.data = {});

  /* ---- Muscles (our body map slugs) ---- */
  Dt.MUSCLES = {
    chest: 'Chest', deltoids: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearm: 'Forearms',
    trapezius: 'Traps', 'upper-back': 'Back', 'lower-back': 'Lower back', abs: 'Abs', obliques: 'Obliques',
    quadriceps: 'Quads', hamstring: 'Hamstrings', gluteal: 'Glutes', calves: 'Calves', adductors: 'Adductors',
  };
  Dt.FAMILIES = {
    push: { label: 'PUSH DAY', muscles: ['chest', 'deltoids', 'triceps'] },
    pull: { label: 'PULL DAY', muscles: ['upper-back', 'biceps', 'trapezius'] },
    legs: { label: 'LEG DAY', muscles: ['quadriceps', 'hamstring', 'gluteal', 'calves'] },
  };
  Dt.FAMILY_ORDER = ['push', 'pull', 'legs'];
  Dt.muscleLabel = function (s) { return Dt.MUSCLES[s] || s; };
  Dt.muscleList = function (slugs) { return slugs.map(Dt.muscleLabel).join(' · '); };

  /* ---- Exercises: v1 catalogue + our own muscle mapping to body map slugs ---- */
  var MAP = {
    'bench-press': ['chest', ['triceps', 'deltoids']], 'incline-dumbbell-press': ['chest', ['deltoids', 'triceps']],
    'dumbbell-bench-press': ['chest', ['triceps', 'deltoids']], 'cable-fly': ['chest', ['deltoids']],
    'push-up': ['chest', ['triceps', 'deltoids', 'abs']], 'overhead-press': ['deltoids', ['triceps']],
    'lateral-raise': ['deltoids', ['trapezius']], 'face-pull': ['deltoids', ['upper-back', 'trapezius']],
    'deadlift': ['lower-back', ['gluteal', 'hamstring', 'upper-back']], 'romanian-deadlift': ['hamstring', ['gluteal', 'lower-back']],
    'barbell-row': ['upper-back', ['biceps', 'deltoids']], 'lat-pulldown': ['upper-back', ['biceps']],
    'pull-up': ['upper-back', ['biceps', 'abs']], 'chin-up': ['biceps', ['upper-back']],
    'squat': ['quadriceps', ['gluteal', 'abs']], 'front-squat': ['quadriceps', ['abs', 'gluteal']],
    'leg-press': ['quadriceps', ['gluteal', 'hamstring']], 'bulgarian-split-squat': ['quadriceps', ['gluteal', 'abs']],
    'leg-extension': ['quadriceps', []], 'leg-curl': ['hamstring', ['calves']], 'hip-thrust': ['gluteal', ['hamstring']],
    'glute-bridge': ['gluteal', ['hamstring']], 'bicep-curl': ['biceps', ['forearm']], 'hammer-curl': ['biceps', ['forearm']],
    'preacher-curl': ['biceps', ['forearm']], 'tricep-pushdown': ['triceps', ['deltoids']], 'skull-crusher': ['triceps', ['deltoids']],
    'dip': ['triceps', ['chest', 'deltoids']], 'plank': ['abs', ['deltoids']], 'hanging-leg-raise': ['abs', ['forearm']],
    'rowing': ['upper-back', ['quadriceps']], 'bent-over-rear-delt-raise': ['deltoids', ['upper-back']],
    'goblet-squat': ['quadriceps', ['gluteal', 'abs']], 'kettlebell-swing': ['gluteal', ['hamstring', 'abs']],
    'leg-press-calf-raise': ['calves', []], 'tricep-kickback': ['triceps', ['deltoids']], 'farmer-carry': ['forearm', ['trapezius', 'abs']],
    'crunch': ['abs', []], 'russian-twist': ['obliques', ['abs']], 'treadmill-incline-walk': ['quadriceps', ['gluteal', 'calves']],
    'calf-raise': ['calves', []], 'burpee': ['quadriceps', ['chest', 'deltoids', 'abs']],
  };
  var JUMP = { Dumbbell: 2, Kettlebell: 4 };
  Dt.exercises = [];
  Dt.ex = {};
  (P.EXERCISES || []).forEach(function (e) {
    var m = MAP[e.id]; if (!m) return;
    var type = e.exerciseType === 'weight_reps' ? 'weight' : e.exerciseType === 'bodyweight_reps' ? 'reps' : 'time';
    var o = {
      id: e.id, name: e.name, type: type, equipment: e.equipment, p: m[0], s: m[1],
      rest: e.defaultRestSec || 90, jump: JUMP[e.equipment] || 2.5, art: !!(P.ART && P.ART[e.id]), compound: e.isCompound,
    };
    Dt.exercises.push(o); Dt.ex[o.id] = o;
  });
  Dt.addCustomExercise = function (name, muscle, equipment) {
    var id = 'custom-' + Date.now().toString(36);
    var o = { id: id, name: name, type: 'weight', equipment: equipment || 'Dumbbell', p: muscle, s: [], rest: 90, jump: 2.5, art: false, custom: true };
    Dt.exercises.push(o); Dt.ex[id] = o; return o;
  };
  Dt.WARMUP_POOL = ['burpee', 'glute-bridge', 'push-up', 'russian-twist', 'crunch', 'calf-raise'];
  Dt.CARDIO_POOL = ['rowing', 'treadmill-incline-walk', 'kettlebell-swing', 'burpee'];

  /* ---- Routines ---- */
  function R(kind, extra) { var o = { kind: kind }; for (var k in (extra || {})) o[k] = extra[k]; return o; }
  Dt.routines = [
    { id: 'push', name: 'Push', family: 'push', tone: '#C7D2FE', items: [
      { ex: 'bench-press', sets: 4, reps: 8, rule: R('linear') },
      { ex: 'incline-dumbbell-press', sets: 3, reps: 8, rule: R('double', { repMin: 8, repMax: 12 }) },
      { ex: 'overhead-press', sets: 3, reps: 8, rule: R('linear') },
      { ex: 'lateral-raise', sets: 3, reps: 12, rule: R('double', { repMin: 12, repMax: 15, jump: 1 }) },
      { ex: 'tricep-pushdown', sets: 3, reps: 10, rule: R('amrap', { target: 10 }) },
      { ex: 'dip', sets: 3, reps: 8, rule: R('linear', { repsOnly: true }) },
    ] },
    { id: 'pull', name: 'Pull', family: 'pull', tone: '#BBF7D0', items: [
      { ex: 'barbell-row', sets: 4, reps: 8, rule: R('linear') },
      { ex: 'lat-pulldown', sets: 3, reps: 8, rule: R('double', { repMin: 8, repMax: 12 }) },
      { ex: 'face-pull', sets: 3, reps: 12, rule: R('double', { repMin: 12, repMax: 18 }) },
      { ex: 'bicep-curl', sets: 3, reps: 10, rule: R('volume', { repMin: 8, repMax: 12, maxSets: 5, baseSets: 3 }) },
      { ex: 'hammer-curl', sets: 3, reps: 10, rule: R('double', { repMin: 8, repMax: 12 }) },
      { ex: 'pull-up', sets: 3, reps: 6, rule: R('linear', { repsOnly: true }) },
    ] },
    { id: 'legs', name: 'Legs', family: 'legs', tone: '#FED7AA', items: [
      { ex: 'squat', sets: 4, reps: 6, rule: R('linear') },
      { ex: 'romanian-deadlift', sets: 3, reps: 8, rule: R('linear') },
      { ex: 'leg-press', sets: 3, reps: 8, rule: R('double', { repMin: 8, repMax: 12, jump: 5 }) },
      { ex: 'leg-curl', sets: 3, reps: 10, rule: R('double', { repMin: 10, repMax: 14 }) },
      { ex: 'calf-raise', sets: 4, reps: 15, rule: R('linear', { repsOnly: true }) },
      { ex: 'hanging-leg-raise', sets: 3, reps: 8, rule: R('linear', { repsOnly: true }) },
    ] },
  ];
  Dt.routine = function (id) { return Dt.routines.filter(function (r) { return r.id === id; })[0]; };
  Dt.ruleFor = function (exId, routineId) {
    var ex = Dt.ex[exId];
    var items = [];
    (routineId ? [Dt.routine(routineId)] : Dt.routines).forEach(function (r) { if (r) r.items.forEach(function (i) { if (i.ex === exId) items.push(i); }); });
    var rule = items.length ? items[0].rule : { kind: 'linear' };
    var o = {}; for (var k in rule) o[k] = rule[k];
    o.jump = o.jump || (ex && ex.jump) || 2.5;
    if (ex && ex.type !== 'weight') o.repsOnly = true;
    return PG.rule(o);
  };

  /* ---- History simulation (uses the real progression engine so NEXT lines are coherent) ---- */
  var BASE = { // exId -> starting weight
    'bench-press': 70, 'incline-dumbbell-press': 22, 'overhead-press': 40, 'lateral-raise': 8, 'tricep-pushdown': 30, dip: 0,
    'barbell-row': 62.5, 'lat-pulldown': 55, 'face-pull': 20, 'bicep-curl': 12, 'hammer-curl': 12, 'pull-up': 0,
    squat: 85, 'romanian-deadlift': 75, 'leg-press': 140, 'leg-curl': 40, 'calf-raise': 0, 'hanging-leg-raise': 0,
  };
  var STALL = { // exId -> occurrence indexes that miss reps on the last set
    'overhead-press': [3, 4, 5], 'barbell-row': [0, 1, 2], 'lateral-raise': [1], 'bench-press': [3], squat: [2], 'dip': [1],
  };
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

  var SESSIONS = [
    ['2026-10-26', 'push'], ['2026-10-27', 'pull'], ['2026-10-29', 'legs'], ['2026-10-31', 'push'],
    ['2026-11-02', 'push'], ['2026-11-03', 'pull'], ['2026-11-07', 'legs'],
    ['2026-11-09', 'push'], ['2026-11-10', 'pull'], ['2026-11-12', 'legs'], ['2026-11-14', 'push'],
    ['2026-11-16', 'push'],
  ];

  Dt.histFor = function (exId, hist) {
    var out = [];
    (hist || Dt.S.history).slice().sort(function (a, b) { return b.ts - a.ts; }).forEach(function (s) {
      s.exercises.forEach(function (e) {
        if (e.exId === exId) out.push({ date: s.date, light: !!s.light, sets: e.sets });
      });
    });
    return out;
  };

  Dt.prCheck = function (exId, set, hist, extraPrior) {
    if (!set || (set.kind && set.kind !== 'working')) return false;
    var ex = Dt.ex[exId];
    var prior = [];
    Dt.histFor(exId, hist).forEach(function (h) { if (!h.light) h.sets.forEach(function (s) { if (!s.kind || s.kind === 'working') prior.push(s); }); });
    (extraPrior || []).forEach(function (s) { if (s !== set && (!s.kind || s.kind === 'working') && s.done !== false) prior.push(s); });
    if (!prior.length) return false;
    if (ex && ex.type === 'weight') {
      var bw = 0, bs = 0;
      prior.forEach(function (s) { bw = Math.max(bw, s.weight || 0); bs = Math.max(bs, (s.weight || 0) * (s.reps || 0)); });
      return (set.weight || 0) > bw || (set.weight || 0) * (set.reps || 0) > bs;
    }
    var br = 0; prior.forEach(function (s) { br = Math.max(br, s.reps || 0); });
    return (set.reps || 0) > br;
  };

  function simulate(upTo) {
    var hist = [], occ = {};
    SESSIONS.forEach(function (row, idx) {
      if (row[0] > upTo) return;
      hist.push(Dt.buildSession(row[0], row[1], hist, occ, idx));
    });
    return hist;
  }
  Dt.buildSession = function (date, routineId, hist, occ, idx) {
    var r = Dt.routine(routineId);
    var exs = r.items.map(function (it) {
      var ex = Dt.ex[it.ex];
      var h = Dt.histFor(it.ex, hist);
      var rule = Dt.ruleFor(it.ex, routineId);
      var planned;
      if (!h.length) {
        planned = [];
        for (var i = 0; i < it.sets; i++) planned.push({ reps: it.reps, weight: BASE[it.ex] || 0, kind: 'working' });
      } else planned = PG.openingSets(ex.type, h, rule, { autoProgress: true, count: rule.kind === 'volume' ? undefined : it.sets });
      var o = occ[it.ex] = (occ[it.ex] === undefined ? 0 : occ[it.ex] + 1);
      var miss = STALL[it.ex] ? STALL[it.ex].indexOf(o) >= 0 : (o > 0 && hash(it.ex + idx) % 4 === 0);
      var sets = planned.map(function (s, k) {
        var reps = s.reps;
        if (miss && k === planned.length - 1) reps = Math.max(1, reps - 2);
        return { reps: reps, weight: s.weight || 0, kind: 'working', done: true };
      });
      return { exId: it.ex, sets: sets };
    });
    var s = {
      id: 's_' + date, date: date, ts: D.parse(date).getTime() + 18 * 3600000, routineId: routineId, name: r.name, family: r.family,
      durationSec: (44 + (hash(date) % 15)) * 60 + (hash(date + 'x') % 60), light: false, exercises: exs,
    };
    // PRs, counted against everything before this session
    var prs = 0, list = [];
    exs.forEach(function (e) {
      var best = null;
      e.sets.forEach(function (st) { if (Dt.prCheck(e.exId, st, hist, e.sets.slice(0, e.sets.indexOf(st)))) { if (!best || st.weight * st.reps > best.weight * best.reps) best = st; } });
      if (best) { prs++; list.push({ exId: e.exId, reps: best.reps, weight: best.weight }); }
    });
    s.prs = prs; s.prList = list;
    Dt.tally(s);
    return s;
  };
  Dt.tally = function (s) {
    var vol = 0, n = 0;
    s.exercises.forEach(function (e) {
      e.sets.forEach(function (st) { if ((!st.kind || st.kind === 'working') && st.done !== false) { vol += (st.weight || 0) * (st.reps || 0); n++; } });
    });
    s.volume = vol; s.setCount = n; return s;
  };

  /* ---- State ---- */
  Dt.PLAN = { 0: ['push'], 1: ['pull'], 3: ['legs'], 5: ['push'] };
  Dt.S = null;

  Dt.scenario = function (name) {
    var today = '2026-11-17', history = simulate('2026-11-16'), plan = JSON.parse(JSON.stringify(Dt.PLAN));
    var seq = Dt.routines; // reset custom exercises' leftovers not needed
    if (name === 'done') {
      history.push(Dt.buildSession('2026-11-17', 'pull', history, countOcc(history), 99));
    } else if (name === 'rest') {
      today = '2026-11-18';
      history.push(Dt.buildSession('2026-11-17', 'pull', history, countOcc(history), 99));
    } else if (name === 'noplan') {
      plan = {};
    } else if (name === 'first') {
      plan = {}; history = [];
    }
    Dt.S = {
      scenario: name || 'planned', today: today, plan: plan, overrides: {}, daysOff: {}, checkins: {}, weeklyGoal: 4,
      history: history, session: null, parked: false, favs: { 'bench-press': 1, 'barbell-row': 1, squat: 1, 'overhead-press': 1 },
      dontSuggest: {}, autoProgress: false, train: null, lastFinish: null, units: 'kg',
    };
    return Dt.S;
  };
  function countOcc(hist) {
    var occ = {};
    hist.slice().sort(function (a, b) { return a.ts - b.ts; }).forEach(function (s) {
      s.exercises.forEach(function (e) { occ[e.exId] = occ[e.exId] === undefined ? 0 : occ[e.exId] + 1; });
    });
    return occ;
  }

  /* ---- Selectors ---- */
  var S = function () { return Dt.S; };
  Dt.hasPlan = function () { return Object.keys(S().plan).some(function (k) { return S().plan[k].length; }); };
  Dt.planFor = function (date) {
    var s = S();
    if (s.overrides[date] !== undefined) return s.overrides[date];
    return s.plan[D.dow(date)] || [];
  };
  Dt.sessionsOn = function (date) { return S().history.filter(function (x) { return x.date === date; }); };
  Dt.trained = function (date) { return Dt.sessionsOn(date).length > 0 || !!S().checkins[date]; };
  Dt.todaysRoutines = function () {
    var s = S();
    var ids = Dt.planFor(s.today);
    var done = Dt.sessionsOn(s.today).map(function (x) { return x.routineId; });
    return { ids: ids, pending: ids.filter(function (id) { return done.indexOf(id) < 0; }), doneIds: ids.filter(function (id) { return done.indexOf(id) >= 0; }) };
  };
  Dt.isRestDay = function (date) {
    return !!S().daysOff[date] || (Dt.hasPlan() && Dt.planFor(date).length === 0);
  };
  Dt.streak = function () {
    var s = S(), d = s.today, n = 0;
    var first = s.history.reduce(function (m, x) { return x.date < m ? x.date : m; }, s.today);
    for (var c = D.diff(s.today, D.add(first, -1)); c > 0; c--) { // bounded
      if (Dt.trained(d)) { n++; d = D.add(d, -1); }
      else if (d === s.today) d = D.add(d, -1);
      else if (Dt.isRestDay(d)) d = D.add(d, -1);
      else break;
      if (d < first) break;
    }
    return n;
  };
  Dt.weekStats = function (dateKey) {
    var s = S(), ws = D.weekStart(dateKey || s.today), we = D.add(ws, 6);
    var vol = 0, sets = 0, prs = 0, days = {};
    s.history.forEach(function (x) { if (x.date >= ws && x.date <= we) { vol += x.volume; sets += x.setCount; prs += x.prs || 0; days[x.date] = 1; } });
    Object.keys(s.checkins).forEach(function (k) { if (k >= ws && k <= we && s.checkins[k]) days[k] = 1; });
    var n = Object.keys(days).length;
    return { volume: vol, sets: sets, prs: prs, days: n, pct: Math.min(100, Math.round(n / s.weeklyGoal * 100)) };
  };
  Dt.suggestedFocus = function () {
    var s = S(), hist = s.history, fam;
    var last = hist.slice().sort(function (a, b) { return b.ts - a.ts; })[0];
    if (!last) fam = Dt.FAMILY_ORDER[D.dow(s.today) % 3];
    else {
      var cnt = {};
      hist.forEach(function (h) { if (D.dow(h.date) === D.dow(s.today)) cnt[h.family] = (cnt[h.family] || 0) + 1; });
      var habit = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
      if (habit && !(habit === last.family && D.diff(s.today, last.date) <= 1)) fam = habit;
      else fam = Dt.FAMILY_ORDER[(Dt.FAMILY_ORDER.indexOf(last.family) + 1) % 3];
    }
    var f = Dt.FAMILIES[fam];
    return { family: fam, label: f.label, muscles: f.muscles.slice(), has: !!last };
  };
  Dt.lastLine = function (exId) {
    var h = Dt.histFor(exId).filter(function (x) { return !x.light; })[0];
    if (!h) return null;
    return h.sets.filter(function (x) { return !x.kind || x.kind === 'working'; }).map(function (x) {
      return (x.weight ? P2.fmt.num(x.weight) + '×' : '') + x.reps;
    }).join(' · ');
  };
  Dt.daysAgo = function (exId) {
    var h = Dt.histFor(exId)[0];
    return h ? D.diff(S().today, h.date) : null;
  };
  Dt.routineLast = function (rid) {
    var l = S().history.filter(function (h) { return h.routineId === rid; }).sort(function (a, b) { return b.ts - a.ts; })[0];
    return l ? l.date : null;
  };
  Dt.relDay = function (date) {
    var n = D.diff(S().today, date);
    return n === 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago';
  };

  Dt.scenario('planned');
})();
