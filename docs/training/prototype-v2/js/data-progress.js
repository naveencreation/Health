/*
 * Progress data layer (P2.pg). Extends the 3-week sample history in data.js with ~9 more weeks so charts look real,
 * and exposes pure selectors: e1RM, series, muscle sets, recovery model, heat grid, streak, awards, bodyweight, measures.
 * Reads Dt.S live, so a workout finished in the session flow shows up here.
 */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d;
  var pg = (P2.pg = { empty: false, heat: 'indigo', aim: 'auto', goalWeight: 80, hidePhotos: false, strengthEx: 'bench-press' });

  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function sum(a, f) { return a.reduce(function (n, x) { return n + (f ? f(x) : x); }, 0); }

  /* ---------- Pre-history: 24 Aug to 25 Oct (the data.js sample covers 26 Oct onward) ---------- */
  var BASE = {
    'bench-press': 70, 'incline-dumbbell-press': 22, 'overhead-press': 40, 'lateral-raise': 8, 'tricep-pushdown': 30,
    'barbell-row': 62.5, 'lat-pulldown': 55, 'face-pull': 20, 'bicep-curl': 12, 'hammer-curl': 12,
    squat: 85, 'romanian-deadlift': 75, 'leg-press': 140, 'leg-curl': 40, deadlift: 110,
  };
  var PRE = [], PRE_START = '2026-08-24', PRE_END = '2026-10-25';
  pg.ratingFor = function (date) {
    var h = hash(date + 'r');
    return { sleep: [4, 3, 5, 2, 4, 4, 3, 5, 2, 4][h % 10], energy: [3, 4, 4, 2, 5, 3, 4, 3, 2, 4][(h >> 3) % 10] };
  };
  pg.startHour = function (s) { return 17 + (hash(s.date + 'h') % 3) + (hash(s.date + 'm') % 4) * 0.25; };
  function mk(date, rid, prog) {
    var r = Dt.routine(rid), rate = pg.ratingFor(date);
    var f = 0.78 + 0.22 * prog; if (rate.sleep <= 2) f *= 0.95;
    var items = r.items.slice();
    if (rid === 'legs') items.splice(2, 0, { ex: 'deadlift', sets: 3, reps: 5 });
    var exs = items.map(function (it, idx) {
      var ex = Dt.ex[it.ex], w = BASE[it.ex] ? Math.round(BASE[it.ex] * f / ex.jump) * ex.jump : 0, sets = [];
      for (var i = 0; i < it.sets; i++) {
        var reps = it.reps + (w ? 0 : Math.round(prog * 2));
        if (i === it.sets - 1 && hash(date + it.ex) % 5 === 0) reps = Math.max(1, reps - 1);
        sets.push({ reps: reps, weight: w, kind: 'working', done: true });
      }
      return { exId: it.ex, sets: sets };
    });
    var s = { id: 'p_' + date, date: date, ts: D.parse(date).getTime() + 18 * 3600000, routineId: rid, name: r.name, family: r.family,
      durationSec: (42 + (hash(date) % 16)) * 60 + (hash(date + 'x') % 60), light: false, exercises: exs, prs: 0, prList: [], pre: true };
    Dt.tally(s); return s;
  }
  (function build() {
    var total = D.diff(PRE_END, PRE_START), plan = { 0: 'push', 1: 'pull', 3: 'legs', 5: 'push' }, d = PRE_START;
    while (d <= PRE_END) {
      var rid = plan[D.dow(d)];
      if (rid && hash(d) % 9 !== 0) PRE.push(mk(d, rid, D.diff(d, PRE_START) / total));
      d = D.add(d, 1);
    }
  })();

  pg.sessions = function () {
    if (pg.empty || !Dt.S) return [];
    var h = Dt.S.history || [], all = Dt.S.scenario === 'first' ? h.slice() : PRE.concat(h);
    return all.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0); });
  };
  pg.today = function () { return Dt.S.today; };
  pg.working = function (e) { return e.sets.filter(function (x) { return (!x.kind || x.kind === 'working') && x.done !== false; }); };
  pg.e1rm = function (w, r) { return r <= 1 ? w : w * (1 + r / 30); };   // Epley
  pg.round = function (n, p) { var k = Math.pow(10, p === undefined ? 1 : p); return Math.round(n * k) / k; };

  /* ---------- Per-exercise series ---------- */
  pg.exSeries = function (exId) {
    var ex = Dt.ex[exId], out = [];
    pg.sessions().forEach(function (s) {
      if (s.light) return;
      s.exercises.forEach(function (e) {
        if (e.exId !== exId) return;
        var w = pg.working(e); if (!w.length) return;
        var best = 0, top = 0, reps = 0, vol = 0, tot = 0;
        w.forEach(function (x) {
          if (x.weight > 0) best = Math.max(best, pg.e1rm(x.weight, x.reps));
          top = Math.max(top, x.weight || 0); reps = Math.max(reps, x.reps || 0); vol += (x.weight || 0) * (x.reps || 0); tot += x.reps || 0;
        });
        out.push({ date: s.date, e1rm: best, top: top, reps: reps, vol: vol, totalReps: tot, sets: w.length, kind: ex && ex.type });
      });
    });
    return out;
  };
  pg.tracked = function () {
    var cnt = {};
    pg.sessions().forEach(function (s) { if (!s.light) s.exercises.forEach(function (e) { var x = Dt.ex[e.exId]; if (x && x.type === 'weight' && pg.working(e).some(function (w) { return w.weight > 0; })) cnt[e.exId] = (cnt[e.exId] || 0) + 1; }); });
    return Object.keys(cnt).filter(function (k) { return cnt[k] >= 2; }).sort(function (a, b) { return cnt[b] - cnt[a]; }).map(function (k) { return { id: k, n: cnt[k] }; });
  };
  pg.rangeDays = { '30D': 30, '90D': 90, '1Y': 365, All: 99999 };
  pg.inRange = function (arr, range, key) {
    var from = D.add(pg.today(), -(pg.rangeDays[range] || 99999));
    return arr.filter(function (p) { return p[key || 'date'] >= from; });
  };

  /* ---------- Personal records ---------- */
  pg.records = function () {
    var by = {};
    pg.sessions().forEach(function (s) {
      if (s.light) return;
      s.exercises.forEach(function (e) {
        var ex = Dt.ex[e.exId]; if (!ex) return;
        pg.working(e).forEach(function (x) {
          var r = by[e.exId] || (by[e.exId] = { exId: e.exId, kind: ex.type === 'weight' && x.weight > 0 ? 'weight' : 'reps', e1rm: 0, weight: 0, reps: 0, date: s.date, vol: 0, bestVol: 0, bestVolDate: s.date });
          if (x.weight > 0) { var v = pg.e1rm(x.weight, x.reps); if (v > r.e1rm + 0.001) { r.e1rm = v; r.weight = x.weight; r.reps = x.reps; r.date = s.date; } }
          else if (x.reps > r.reps) { r.reps = x.reps; r.date = s.date; }
        });
        var vv = sum(pg.working(e), function (x) { return (x.weight || 0) * (x.reps || 0) || x.reps || 0; });
        var r2 = by[e.exId]; if (r2 && vv > r2.bestVol) { r2.bestVol = vv; r2.bestVolDate = s.date; }
      });
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) {
      if (a.kind !== b.kind) return a.kind === 'weight' ? -1 : 1;
      return b.e1rm - a.e1rm || b.reps - a.reps;
    });
  };

  /* ---------- Streak, week, heat grid ---------- */
  pg.dateSet = function () {
    var set = {}; pg.sessions().forEach(function (s) { set[s.date] = (set[s.date] || 0) + 1; });
    if (!pg.empty) Object.keys(Dt.S.checkins || {}).forEach(function (k) { if (Dt.S.checkins[k]) set[k] = set[k] || 0.5; });
    return set;
  };
  function restDay(d) { return !!Dt.S.daysOff[d] || (Dt.hasPlan() && Dt.planFor(d).length === 0); }
  pg.streakAt = function (date, set, noTodayGrace) {
    var d = date, n = 0, first = '2026-08-01', guard = 400;
    while (guard-- > 0 && d >= first) {
      if (set[d]) { n++; d = D.add(d, -1); }
      else if (d === date && !noTodayGrace) d = D.add(d, -1);
      else if (restDay(d)) d = D.add(d, -1);
      else break;
    }
    return n;
  };
  pg.streak = function () { return pg.empty ? 0 : pg.streakAt(pg.today(), pg.dateSet()); };
  pg.weekDays = function (date) {
    var ws = D.weekStart(date || pg.today()), set = pg.dateSet(), n = 0;
    for (var i = 0; i < 7; i++) if (set[D.add(ws, i)]) n++;
    return n;
  };
  pg.dailyVolume = function () {
    var v = {}; pg.sessions().forEach(function (s) { v[s.date] = (v[s.date] || 0) + (s.volume || 0); }); return v;
  };
  pg.heatGrid = function (weeks) {
    weeks = weeks || 12;
    var t = pg.today(), start = D.add(D.weekStart(t), -7 * (weeks - 1)), vols = pg.dailyVolume(), set = pg.dateSet();
    var lifted = Object.keys(vols).filter(function (k) { return k >= start && vols[k] > 0; }).sort(function (a, b) { return vols[a] - vols[b]; });
    var level = {}; lifted.forEach(function (k, i) { level[k] = 1 + Math.min(3, Math.floor(i / lifted.length * 4)); });
    var cols = [], prevM = -1;
    for (var w = 0; w < weeks; w++) {
      var cells = [], ws = D.add(start, 7 * w), m = D.parse(ws).getMonth();
      for (var i = 0; i < 7; i++) {
        var d = D.add(ws, i);
        cells.push({ date: d, future: d > t, level: d > t ? 0 : (level[d] || (set[d] ? 1 : 0)) });
      }
      cols.push({ label: m !== prevM ? D.MON[m] : '', cells: cells }); prevM = m;
    }
    return cols;
  };
  pg.totals = function () {
    var ss = pg.sessions();
    return { sessions: ss.length, sets: sum(ss, function (s) { return s.setCount || 0; }), sec: sum(ss, function (s) { return s.durationSec || 0; }), vol: sum(ss, function (s) { return s.volume || 0; }) };
  };
  pg.volumeWindow = function (end, days) {
    var from = D.add(end, -(days - 1));
    return sum(pg.sessions().filter(function (s) { return s.date >= from && s.date <= end; }), function (s) { return s.volume || 0; });
  };
  pg.volumeSpark = function () { // cumulative volume, 12 samples over 30 days
    var t = pg.today(), out = [], ss = pg.sessions();
    for (var i = 0; i < 12; i++) {
      var day = D.add(t, -Math.round(29 * (11 - i) / 11)), from = D.add(t, -29);
      out.push(sum(ss.filter(function (s) { return s.date >= from && s.date <= day; }), function (s) { return s.volume || 0; }));
    }
    return out;
  };

  /* ---------- Muscles ---------- */
  pg.MUSCLES = ['chest', 'deltoids', 'trapezius', 'upper-back', 'lower-back', 'biceps', 'triceps', 'forearm', 'abs', 'obliques', 'quadriceps', 'hamstring', 'gluteal', 'calves', 'adductors'];
  pg.setsByMuscle = function (from, to) {
    var m = {};
    pg.sessions().forEach(function (s) {
      if (s.date < from || s.date > to) return;
      s.exercises.forEach(function (e) {
        var ex = Dt.ex[e.exId]; if (!ex || ex.type === 'time') return;
        var n = pg.working(e).length;
        m[ex.p] = (m[ex.p] || 0) + n;
        ex.s.forEach(function (q) { m[q] = (m[q] || 0) + n / 2; });
      });
    });
    return m;
  };
  pg.target = 12;  // sets per muscle per week (default preset)
  pg.NOW_H = 9.7;  // phone clock 9:41
  pg.recovery = function () {
    var now = D.parse(pg.today()).getTime() - 12 * 3600000 + pg.NOW_H * 3600000;
    function at(extra) {
      var res = {};
      pg.MUSCLES.forEach(function (k) { res[k] = 0; });
      pg.sessions().forEach(function (s) {
        var h0 = (now + extra * 3600000 - (D.parse(s.date).getTime() - 12 * 3600000 + pg.startHour(s) * 3600000)) / 3600000;
        if (h0 < 0) return;
        var dose = {};
        s.exercises.forEach(function (e) {
          var ex = Dt.ex[e.exId]; if (!ex || ex.type === 'time') return;
          var n = pg.working(e).length;
          dose[ex.p] = (dose[ex.p] || 0) + n; ex.s.forEach(function (q) { dose[q] = (dose[q] || 0) + n / 2; });
        });
        Object.keys(dose).forEach(function (k) {
          var d = Math.min(1.6, dose[k] / 8), tau = 16 * (pg.recSpeed || 1) * (1 + 0.5 * Math.max(0, d - 1));
          res[k] += d * Math.exp(-h0 / tau);
        });
      });
      return res;
    }
    var f0 = at(0), out = {};
    pg.MUSCLES.forEach(function (k) {
      var pct = Math.max(0, Math.min(1, 1 - f0[k])), t50 = null, t80 = null;
      if (pct < 0.8) for (var h = 1; h <= 240; h++) { var r = 1 - at(h)[k]; if (t50 === null && r >= 0.5) t50 = h; if (r >= 0.8) { t80 = h; break; } }
      out[k] = { pct: pct, zone: pct < 0.5 ? 'fatigued' : pct < 0.8 ? 'recovering' : 'ready', t50: t50 || 0, t80: t80 || 0 };
    });
    return out;
  };
  pg.daysSince = function () {
    var out = {}, t = pg.today();
    pg.MUSCLES.forEach(function (k) { out[k] = null; });
    pg.sessions().forEach(function (s) {
      var seen = {};
      s.exercises.forEach(function (e) { var ex = Dt.ex[e.exId]; if (!ex || ex.type === 'time') return; seen[ex.p] = 1; ex.s.forEach(function (q) { seen[q] = 1; }); });
      Object.keys(seen).forEach(function (k) { var n = D.diff(t, s.date); if (out[k] === null || n < out[k]) out[k] = n; });
    });
    return out;
  };
  pg.RADAR = [
    ['Chest', ['chest']], ['Shoulders', ['deltoids']], ['Traps', ['trapezius']], ['Back', ['upper-back', 'lower-back']], ['Triceps', ['triceps']], ['Biceps', ['biceps']],
    ['Forearm', ['forearm']], ['Abs', ['abs', 'obliques']], ['Quads', ['quadriceps']], ['Calves', ['calves']], ['Hamstrings', ['hamstring']], ['Glutes', ['gluteal']],
  ];
  pg.radar = function () {
    var t = pg.today(), m = pg.setsByMuscle(D.add(t, -29), t);
    return pg.RADAR.map(function (r) { return { label: r[0], sets: Math.round(sum(r[1], function (k) { return m[k] || 0; })), slugs: r[1] }; });
  };
  pg.weekBars = function () {
    var ws = D.weekStart(pg.today()), out = [];
    for (var i = 0; i < 7; i++) { var d = D.add(ws, i); out.push({ date: d, sets: sum(pg.sessions().filter(function (s) { return s.date === d; }), function (s) { return s.setCount || 0; }) }); }
    return out;
  };

  /* ---------- Insights ---------- */
  pg.insights = function () {
    var out = [], t = pg.today(), ss = pg.sessions(); if (!ss.length) return out;
    var ws = D.weekStart(t), wk = sum(ss.filter(function (s) { return s.date >= ws; }), function (s) { return s.setCount; }), prev = [];
    for (var i = 1; i <= 4; i++) { var a = D.add(ws, -7 * i), b = D.add(a, 6); prev.push(sum(ss.filter(function (s) { return s.date >= a && s.date <= b; }), function (s) { return s.setCount; })); }
    var avg = sum(prev) / prev.length;
    if (wk >= 12 && avg > 0 && wk >= 1.5 * avg) out.push({ icon: 'speedometer-outline', text: Math.round((wk / avg - 1) * 100) + ' % more sets than your usual week. Watch your recovery.' });
    var ds = pg.daysSince(), worst = null;
    pg.MUSCLES.forEach(function (k) {
      var n = ds[k]; if (n === null || n <= 13) return;
      var c = ss.filter(function (s) { return s.date >= D.add(t, -56) && s.exercises.some(function (e) { var x = Dt.ex[e.exId]; return x && (x.p === k); }); }).length;
      if (c >= 2 && (!worst || n > worst.n)) worst = { k: k, n: n };
    });
    if (worst) out.push({ icon: 'time-outline', text: Dt.muscleLabel(worst.k) + ': ' + worst.n + ' days untouched.' });
    var m4 = pg.setsByMuscle(D.add(t, -27), t), push = (m4.chest || 0) + (m4.deltoids || 0) + (m4.triceps || 0), pull = (m4['upper-back'] || 0) + (m4.biceps || 0) + (m4.trapezius || 0);
    if (push + pull >= 20) {
      if (push >= 1.6 * pull) out.push({ icon: 'git-compare-outline', text: 'You push more than you pull: ' + Math.round(push) + ' sets against ' + Math.round(pull) + ' in four weeks.' });
      else if (pull >= 1.6 * push) out.push({ icon: 'git-compare-outline', text: 'You pull more than you push: ' + Math.round(pull) + ' sets against ' + Math.round(push) + ' in four weeks.' });
    }
    var best = null, keyIds = pg.KEY.map(function (k) { return k[0]; });
    pg.tracked().filter(function (tr) { return keyIds.indexOf(tr.id) >= 0; }).forEach(function (tr) {
      var se = pg.exSeries(tr.id), a = se.filter(function (p) { return p.date >= D.add(t, -28); }), b = se.filter(function (p) { return p.date < D.add(t, -28) && p.date >= D.add(t, -90); });
      if (!a.length || !b.length) return;
      var x = Math.max.apply(null, a.map(function (p) { return p.e1rm; })), y = Math.max.apply(null, b.map(function (p) { return p.e1rm; }));
      if (y > 0 && x / y > 1.03 && (!best || x / y > best.r)) best = { id: tr.id, r: x / y };
    });
    if (best) out.push({ icon: 'trending-up', text: Dt.ex[best.id].name + ': ' + Math.round((best.r - 1) * 100) + ' % stronger than last month.', ex: best.id });
    return out.slice(0, 3);
  };

  /* ---------- Strength balance ---------- */
  pg.KEY = [['squat', 'Squat', 1.0], ['deadlift', 'Deadlift', 1.2], ['bench-press', 'Bench press', 0.75], ['barbell-row', 'Row', 0.52], ['overhead-press', 'Overhead press', 0.45]];
  pg.balance = function () {
    var t = pg.today(), from = D.add(t, -120), rows = [];
    pg.KEY.forEach(function (k) {
      var se = pg.exSeries(k[0]).filter(function (p) { return p.date >= from; });
      if (se.length) rows.push({ id: k[0], name: k[1], prop: k[2], e1: Math.max.apply(null, se.map(function (p) { return p.e1rm; })) });
    });
    if (rows.length < 3) return null;
    rows.forEach(function (r) { r.norm = r.e1 / r.prop; });
    var sorted = rows.map(function (r) { return r.norm; }).sort(function (a, b) { return a - b; }), med = sorted[Math.floor(sorted.length / 2)];
    rows.forEach(function (r) { r.score = r.norm / med; r.diff = (med - r.norm) * r.prop; });
    var lag = rows.filter(function (r) { return r.score < 0.9; }).sort(function (a, b) { return a.score - b.score; })[0];
    return { rows: rows, lag: lag || null };
  };

  /* ---------- Sleep and energy ---------- */
  pg.sleepEnergy = function () {
    var ss = pg.sessions(), t = pg.today(), rel = [];
    ss.forEach(function (s) {
      if (s.light) return;
      var r = pg.ratingFor(s.date), ratios = [];
      s.exercises.forEach(function (e) {
        var ex = Dt.ex[e.exId]; if (!ex || ex.type !== 'weight') return;
        var best = 0, cur = 0;
        pg.working(e).forEach(function (x) { cur = Math.max(cur, x.weight > 0 ? pg.e1rm(x.weight, x.reps) : 0); });
        if (!cur) return;
        ss.forEach(function (o) { if (o.date < s.date && o.date >= D.add(s.date, -90)) o.exercises.forEach(function (oe) { if (oe.exId === e.exId) pg.working(oe).forEach(function (x) { if (x.weight > 0) best = Math.max(best, pg.e1rm(x.weight, x.reps)); }); }); });
        if (best) ratios.push(cur / best);
      });
      if (ratios.length) rel.push({ sleep: r.sleep, v: sum(ratios) / ratios.length });
    });
    var lo = rel.filter(function (x) { return x.sleep <= 3; }), hi = rel.filter(function (x) { return x.sleep >= 4; }), head;
    if (rel.length < 6 || lo.length < 2 || hi.length < 2) head = 'Keep rating your workouts';
    else {
      var d = (sum(lo, function (x) { return x.v; }) / lo.length) / (sum(hi, function (x) { return x.v; }) / hi.length) - 1;
      head = d < -0.02 ? 'On short-sleep days you lift ' + Math.round(-d * 100) + '% less' : 'Sleep barely changes your lifts';
    }
    var recent = ss.filter(function (s) { return s.date >= D.add(t, -29); }).map(function (s) { return pg.ratingFor(s.date); });
    return { head: head, n: rel.length, sleep: recent.length ? sum(recent, function (r) { return r.sleep; }) / recent.length : 0, energy: recent.length ? sum(recent, function (r) { return r.energy; }) / recent.length : 0 };
  };

  /* ---------- Bodyweight ---------- */
  function genBw() {
    var out = [], d = '2026-08-26', i = 0;
    while (d <= '2026-11-16') {
      if (hash(d + 'bw') % 3 !== 0) {
        var base = 84.6 - (i / 82) * 2.7, noise = ((hash(d) % 9) - 4) * 0.12;
        out.push({ date: d, kg: Math.round((base + noise) * 10) / 10, note: hash(d) % 11 === 0 ? 'After a long run' : '' });
      }
      d = D.add(d, 2 + (hash(d) % 2)); i += 2.5;
    }
    return out;
  }
  pg.bw = genBw();
  pg.bwList = function () { return pg.empty ? [] : pg.bw.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }); };
  pg.bwLatest = function () { var l = pg.bwList(); return l[l.length - 1] || null; };
  function lsq(pts) { // pts [{x,y}] -> slope, intercept
    var n = pts.length, sx = sum(pts, function (p) { return p.x; }), sy = sum(pts, function (p) { return p.y; });
    var sxx = sum(pts, function (p) { return p.x * p.x; }), sxy = sum(pts, function (p) { return p.x * p.y; });
    var den = n * sxx - sx * sx; if (!den) return { m: 0, b: sy / n };
    var m = (n * sxy - sx * sy) / den; return { m: m, b: (sy - m * sx) / n };
  }
  pg.lsq = lsq;
  pg.pace = function () {
    var l = pg.bwList(), t = pg.today(), w = l.filter(function (x) { return x.date >= D.add(t, -21); });
    if (w.length < 3 || D.diff(w[w.length - 1].date, w[0].date) < 7) return null;
    var f = lsq(w.map(function (x) { return { x: D.diff(x.date, w[0].date), y: x.kg }; }));
    var perWk = f.m * 7, last = w[w.length - 1].kg, pct = perWk / last * 100, aim = pg.aim;
    if (aim === 'auto') aim = pg.goalWeight < last - 0.5 ? 'lose' : pg.goalWeight > last + 0.5 ? 'gain' : 'hold';
    var st = { text: 'Tap to set what you aim for', tone: 'muted' };
    if (aim === 'lose') st = pct <= -0.5 && pct >= -1 ? { text: 'On pace', tone: 'good' } : pct < -1 ? { text: 'Faster than the range you set', tone: 'warn' } : pct < 0 ? { text: 'Slower than the range you set', tone: 'warn' } : { text: 'Going the other way', tone: 'bad' };
    else if (aim === 'gain') st = pct >= 0.25 && pct <= 0.5 ? { text: 'On pace', tone: 'good' } : pct > 0.5 ? { text: 'Faster than the range you set', tone: 'warn' } : pct > 0 ? { text: 'Slower than the range you set', tone: 'warn' } : { text: 'Going the other way', tone: 'bad' };
    else if (aim === 'hold') st = Math.abs(pct) <= 0.25 ? { text: 'On pace', tone: 'good' } : { text: 'Moving more than a hold allows', tone: 'warn' };
    return { perWk: perWk, aim: aim, status: st };
  };
  pg.weeklyAvg = function () {
    var l = pg.bwList(), ws = D.weekStart(pg.today()), out = [];
    for (var i = 7; i >= 0; i--) {
      var a = D.add(ws, -7 * i), b = D.add(a, 6), w = l.filter(function (x) { return x.date >= a && x.date <= b; });
      out.push({ date: a, kg: w.length ? sum(w, function (x) { return x.kg; }) / w.length : null });
    }
    return out;
  };
  pg.addBw = function (kg, note) {
    var t = pg.today(), ex = pg.bw.filter(function (x) { return x.date === t; })[0];
    if (ex) { ex.kg = kg; ex.note = note || ex.note; } else pg.bw.push({ date: t, kg: kg, note: note || '' });
  };

  /* ---------- Measures ---------- */
  pg.MEASURES = [['neck', 'Neck', 38.5, 38.2, 38], ['shoulders', 'Shoulders', 118, 119, 120], ['chest', 'Chest', 101, 102, 103], ['waist', 'Waist', 88, 86.5, 85], ['hips', 'Hips', 99, 98.5, 98], ['bicepL', 'Biceps L', 35, 35.5, 36], ['bicepR', 'Biceps R', 35.5, 36, 36.5], ['thigh', 'Thigh', 59, 59.5, 60], ['calf', 'Calf', 38, 38, 38.5]];
  pg.MDATES = ['2026-09-01', '2026-10-06', '2026-11-10'];
  pg.measureLog = {};
  pg.measureRows = function () {
    if (pg.empty || pg.noMeasures) return [];
    return pg.MEASURES.map(function (m, i) {
      var v = [m[2], m[3], m[4]]; if (pg.measureLog[m[0]] !== undefined) v.push(pg.measureLog[m[0]]);
      return { id: m[0], label: m[1], vals: v, latest: v[v.length - 1], first: v[0] };
    });
  };

  /* ---------- Photos (placeholder tiles; no real images) ---------- */
  pg.PHOTOS = [
    { date: '2026-08-30', poses: ['front', 'side', 'back'], kg: 84.5, tone: '#C7D2FE' }, { date: '2026-09-28', poses: ['front', 'side'], kg: 83.7, tone: '#BBF7D0' },
    { date: '2026-10-27', poses: ['front', 'side', 'back'], kg: 83.0, tone: '#FED7AA' }, { date: '2026-11-12', poses: ['front', 'back'], kg: 82.1, tone: '#FBCFE8' },
  ];
  pg.photoEntries = function () { return pg.empty || pg.noPhotos ? [] : pg.PHOTOS; };
  pg.MOMENTS = [
    ['2026-11-15', 'Squat rack setup', '#C7D2FE'], ['2026-11-12', '', '#BBF7D0'], ['2026-11-09', 'Pump check', '#FED7AA'], ['2026-11-03', '', '#E0E7FF'], ['2026-10-30', 'New gym wall', '#FDE68A'],
    ['2026-10-27', '', '#FBCFE8'], ['2026-10-20', 'Whiteboard plan', '#BAE6FD'], ['2026-10-14', '', '#DDD6FE'], ['2026-10-06', 'Plate setup', '#C7D2FE'], ['2026-09-29', '', '#BBF7D0'],
    ['2026-09-18', '', '#FED7AA'], ['2026-09-08', 'First deadlift 120', '#FDE68A'],
  ];

  /* ---------- Medals ---------- */
  pg.MEDALS = [
    ['first-step', 'First step', 'Onboarding done. The hard part is started.', 'workouts0', 1, 'footsteps-outline'],
    ['first-workout', 'First workout', 'One session in the bank.', 'sessions', 1, 'barbell-outline'],
    ['first-routine', 'First routine', 'A plan you can repeat.', 'routine', 1, 'albums-outline'],
    ['first-record', 'First record', 'A lift better than your last.', 'prEx', 1, 'ribbon-outline'],
    ['streak-3', 'Three in a row', 'Three days straight. This is how it starts.', 'streak', 3, 'flame-outline'],
    ['streak-7', 'Seven days', 'A whole week without breaking the chain.', 'streak', 7, 'flame-outline'],
    ['streak-30', 'Thirty days', 'A month of showing up.', 'streak', 30, 'flame'],
    ['streak-100', 'One hundred days', 'Triple digits. Few get here.', 'streak', 100, 'flame'],
    ['w10', 'Ten workouts', 'Double digits.', 'sessions', 10, 'fitness-outline'],
    ['w50', 'Fifty workouts', 'It is a habit now.', 'sessions', 50, 'fitness-outline'],
    ['w100', 'One hundred workouts', 'Triple digits of training.', 'sessions', 100, 'fitness'],
    ['w365', 'Three hundred and sixty-five', 'A workout for every day of a year.', 'sessions', 365, 'fitness'],
    ['v1', 'One tonne', 'You have lifted 1,000 kg in total.', 'vol', 1000, 'barbell'],
    ['v10', 'Ten tonnes', 'About a small truck.', 'vol', 10000, 'barbell'],
    ['v100', 'One hundred tonnes', 'A blue whale, give or take.', 'vol', 100000, 'barbell'],
    ['s100', 'One hundred sets', 'Reps add up.', 'sets', 100, 'layers-outline'],
    ['s1000', 'A thousand sets', 'One set at a time, a thousand times.', 'sets', 1000, 'layers'],
    ['h10', 'Ten hours', 'Ten hours under the bar.', 'hours', 10, 'time-outline'],
    ['h50', 'Fifty hours', 'More than two full days of work.', 'hours', 50, 'time-outline'],
    ['h100', 'One hundred hours', 'A serious chunk of life, well spent.', 'hours', 100, 'time'],
  ];
  pg.awards = function () {
    var ss = pg.sessions(), set = pg.dateSet(), run = { sessions: 0, sets: 0, vol: 0, hours: 0, streak: 0, prEx: 0 }, won = {}, best = {}, prSeen = {}, maxStreak = 0;
    if (!pg.empty) { won['first-step'] = '2026-08-20'; if (Dt.routines.length) won['first-routine'] = '2026-08-21'; }
    var order = {};
    pg.MEDALS.forEach(function (m) { order[m[0]] = m; });
    ss.forEach(function (s) {
      run.sessions++; run.sets += s.setCount || 0; run.vol += s.volume || 0; run.hours += (s.durationSec || 0) / 3600;
      run.streak = pg.streakAt(s.date, set, true); maxStreak = Math.max(maxStreak, run.streak);
      s.exercises.forEach(function (e) {
        var ex = Dt.ex[e.exId]; if (!ex || s.light) return;
        var cur = 0; pg.working(e).forEach(function (x) { cur = Math.max(cur, x.weight > 0 ? pg.e1rm(x.weight, x.reps) : x.reps); });
        if (best[e.exId] !== undefined && cur > best[e.exId] && !prSeen[e.exId]) { prSeen[e.exId] = 1; run.prEx++; }
        best[e.exId] = Math.max(best[e.exId] || 0, cur);
      });
      pg.MEDALS.forEach(function (m) { if (!won[m[0]] && m[3] !== 'workouts0' && m[3] !== 'routine' && run[m[3]] >= m[4]) won[m[0]] = s.date; });
    });
    var cur = { sessions: run.sessions, sets: run.sets, vol: run.vol, hours: run.hours, streak: maxStreak, prEx: run.prEx, workouts0: pg.empty ? 0 : 1, routine: pg.empty ? 0 : Dt.routines.length };
    return pg.MEDALS.map(function (m) {
      return { id: m[0], name: m[1], line: m[2], icon: m[5], goal: m[4], value: Math.min(cur[m[3]] || 0, m[4]), raw: cur[m[3]] || 0, won: won[m[0]] || null, metric: m[3] };
    });
  };

  /* ---------- Formatting helpers ---------- */
  pg.fmtVol = function (kg) { return kg >= 1000 ? [(Math.round(kg / 100) / 10).toFixed(1), 't'] : [String(Math.round(kg)), 'kg']; };
  pg.fmtTime = function (sec) { var h = sec / 3600; return h >= 1 ? [String(Math.round(h)), 'h'] : [String(Math.round(sec / 60)), 'min']; };
  pg.kg = function (n) { return P2.fmt.num(pg.round(n, 1)) + ' kg'; };
  pg.dateLong = function (k) { var dt = D.parse(k); return D.MON[dt.getMonth()] + ' ' + dt.getDate() + ', ' + dt.getFullYear(); };
  pg.reset = function () {
    pg.empty = false; pg.noMeasures = false; pg.noPhotos = false; pg.recSpeed = 1; pg.target = 12; pg.heat = 'indigo'; pg.aim = 'auto'; pg.goalWeight = 80; pg.hidePhotos = false; pg.strengthEx = 'bench-press'; pg.measureLog = {}; pg.bw = genBw();
  };
})();
