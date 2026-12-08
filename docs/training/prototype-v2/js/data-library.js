/*
 * Library / Routines / History support: P2.L namespace (state, back stack, helpers, charts, templates, routine mutators).
 * Loaded after data.js + widgets.js, before the screens in screens/library.js, exerciseDetail.js, routines.js,
 * routineEditor.js and history.js. Everything is in memory and resets with every scenario (Dt.scenario hook below).
 */
(function () {
  'use strict';
  var P = window.P, P2 = window.P2, Dt = P2.data, D = P2.d, esc = P2.esc, ic = P2.icon, F = P2.fmt, PG = P2.progression;
  var L = (P2.L = {});
  L.BODYKG = 81.4;

  /* ---------------- exercise metadata ---------------- */
  var SRC = {};
  (P.EXERCISES || []).forEach(function (e) { SRC[e.id] = e; });
  Dt.exercises.forEach(function (e) {
    var s = SRC[e.id] || {};
    e.level = s.level || 'Intermediate'; e.aliases = (s.aliases || []).slice(); e.steps = (s.steps || []).slice();
    e.logBy = e.type === 'weight' ? 'weight' : e.type === 'reps' ? 'reps' : 'time';
  });
  L.ZONES = [
    { id: 'chest', label: 'Chest', m: ['chest'] }, { id: 'shoulders', label: 'Shoulders', m: ['deltoids'] },
    { id: 'back', label: 'Back', m: ['upper-back', 'trapezius', 'lower-back'] }, { id: 'arms', label: 'Arms', m: ['biceps', 'triceps', 'forearm'] },
    { id: 'core', label: 'Core', m: ['abs', 'obliques'] }, { id: 'legs', label: 'Legs', m: ['quadriceps', 'gluteal', 'hamstring', 'calves', 'adductors'] },
  ];
  L.MUSCLE_ORDER = ['chest', 'upper-back', 'trapezius', 'lower-back', 'deltoids', 'biceps', 'triceps', 'forearm', 'abs', 'obliques', 'quadriceps', 'gluteal', 'hamstring', 'calves', 'adductors'];
  L.EQUIP = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight', 'Cardio'];
  L.LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
  L.TYPES = ['Strength', 'Calisthenics', 'Cardio', 'Stretch', 'Sport'];
  L.zone = function (id) { return L.ZONES.filter(function (z) { return z.id === id; })[0]; };
  L.typeOf = function (e) { return e.etype || (e.equipment === 'Cardio' ? 'Cardio' : e.equipment === 'Bodyweight' ? 'Calisthenics' : 'Strength'); };
  L.noKit = function (e) { return e.equipment === 'Bodyweight'; };

  /* ---------------- state ---------------- */
  var ROUTINES0 = JSON.stringify(Dt.routines), EX0 = Dt.exercises.length, seq = 1;
  L.uid = function (p) { return (p || 'x') + '_' + (seq++).toString(36); };
  L.PALETTE = [['Peach', '#FED7AA'], ['Violet', '#C7D2FE'], ['Sage', '#BBF7D0'], ['Sky', '#BAE6FD'], ['Sand', '#E7DFC9'], ['Pink', '#FBCFE8']];
  var plainRoutine = Dt.routine;
  Dt.routine = function (id) { return plainRoutine(id) || (L.st && L.st.archived.filter(function (r) { return r.id === id; })[0]); };

  L.fresh = function (name) {
    var hasPlan = Dt.hasPlan();
    var plans = [];
    if (hasPlan) {
      plans = [
        { id: 'pl1', name: 'Push Pull Legs', plan: JSON.parse(JSON.stringify(Dt.S.plan)) },
        { id: 'pl2', name: 'Light week', plan: { 0: ['push'], 2: ['pull'], 4: ['legs'] } },
      ];
    }
    return {
      lib: { q: '', fav: false, zone: null, muscle: null, type: null, equip: null, level: null, noKit: false, mine: false, inRoutines: false, archived: false },
      ex: {}, goals: {}, archivedEx: {}, trendRange: '90D', trendSeries: null, histRange: '90D', draft: null, focusId: null,
      plans: plans, activePlan: hasPlan ? 'pl1' : null, mode: 'fixed',
      rot: { steps: [{ id: 'st1', t: 'r', r: 'push' }, { id: 'st2', t: 'r', r: 'pull' }, { id: 'st3', t: 'r', r: 'legs' }, { id: 'st4', t: 'rest' }], done: 2 },
      archived: [], groupOrder: ['PPL'], collapsed: {}, archOpen: false,
      ed: { q: '', fav: false, inRoutines: false, noKit: false, mine: false, muscle: null, open: { map: false } },
      histMonth: Dt.S.today.slice(0, 7), expanded: {}, notes: {},
    };
  };

  L.resetData = function () {
    Dt.routines.length = 0;
    JSON.parse(ROUTINES0).forEach(function (r) { r.group = 'PPL'; r.colorIdx = r.id === 'push' ? 1 : r.id === 'pull' ? 2 : 0; Dt.routines.push(r); });
    for (var i = Dt.exercises.length - 1; i >= EX0; i--) { delete Dt.ex[Dt.exercises[i].id]; Dt.exercises.splice(i, 1); }
  };
  var origScenario = Dt.scenario;
  Dt.scenario = function (name) {
    L.resetData();
    var r = origScenario.apply(this, arguments);
    L.st = L.fresh(name);
    L.stack.length = 0;
    return r;
  };
  L.stack = [];
  L.resetData();
  L.st = L.fresh('planned');

  /* ---------------- navigation (back stack) ---------------- */
  var TABS = { home: 1, progress: 1, library: 1, profile: 1 };
  var origGo = P2.go;
  P2.go = function (name) {
    if (TABS[name]) L.stack.length = 0;
    return origGo.apply(this, arguments);
  };
  L.open = function (route, params) {
    var sc = P2.viewEl() && P2.viewEl().querySelector('.scroll');
    L.stack.push({ name: P2.view.name, params: P2.view.params || {}, top: sc ? sc.scrollTop : 0 });
    origGo(route, params || {}, { anim: 'up' });
  };
  L.back = function () {
    var b = P2.view.params && P2.view.params._back;
    if (b && !L.stack.length) return origGo(b.name, b.params || {}, { anim: 'fade' });
    var prev = L.stack.pop();
    if (!prev) return origGo('home', {}, { anim: 'fade' });
    origGo(prev.name, prev.params, { anim: 'fade' });
    var sc = P2.viewEl().querySelector('.scroll'); if (sc && prev.top) sc.scrollTop = prev.top;
  };
  P2.A['lib-back'] = function () { L.back(); };
  /** Used by registry enter(): reset stack, land on the route directly. */
  L.land = function (route, params, scenario) {
    P2.enterScenario(scenario || 'planned', 'home');
    L.stack.length = 0;
    origGo(route, params || {}, { anim: 'fade' });
  };

  /* ---------------- tiny UI builders ---------------- */
  L.hdr = function (title, opts) {
    opts = opts || {};
    return '<div class="hdr lhdr"><button class="round-btn" data-a="' + (opts.act || 'lib-back') + '" aria-label="Back">' + ic('chevron-back', 22) + '</button>' +
      '<div class="grow"><div class="ttl">' + esc(title) + '</div>' + (opts.sub ? '<div class="sub">' + esc(opts.sub) + '</div>' : '') + '</div>' + (opts.right || '<span class="sp"></span>') + '</div>';
  };
  L.rbtn = function (icon, act, label, attrs, cls) {
    return '<button class="round-btn' + (cls ? ' ' + cls : '') + '" data-a="' + act + '" aria-label="' + esc(label) + '" ' + (attrs || '') + '>' + ic(icon, 20) + '</button>';
  };
  L.seg = function (opts, cur, act, attr) {
    return '<div class="seg-ctl" role="tablist">' + opts.map(function (o) {
      return '<button role="tab" aria-selected="' + (o[0] === cur) + '" class="' + (o[0] === cur ? 'on' : '') + '" data-a="' + act + '" data-' + (attr || 'v') + '="' + o[0] + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  };
  L.chip = function (label, on, act, attrs, extra) {
    return '<button class="chip btnlike ' + (on ? 'on' : 'outline') + '" data-a="' + act + '" ' + (attrs || '') + '>' + esc(label) + (extra || '') + '</button>';
  };
  L.switchRow = function (title, sub, on, act, attrs) {
    return '<div class="opt"><span class="grow"><div class="ot">' + title + '</div>' + (sub ? '<div class="os">' + sub + '</div>' : '') + '</span>' +
      '<button class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '" aria-label="' + esc(title) + '" data-a="' + act + '" ' + (attrs || '') + '></button></div>';
  };
  L.stepper = function (val, act, attrs, label) {
    return '<span class="mini-stp"><button data-a="' + act + '" data-d="-1" ' + (attrs || '') + ' aria-label="Less ' + esc(label || '') + '">' + ic('remove', 18) + '</button>' +
      '<span class="v">' + val + '</span><button data-a="' + act + '" data-d="1" ' + (attrs || '') + ' aria-label="More ' + esc(label || '') + '">' + ic('add', 18) + '</button></span>';
  };
  L.empty = function (icon, title, text, btn) {
    return '<div class="lempty"><span class="ico">' + ic(icon, 26) + '</span><b>' + esc(title) + '</b><p>' + esc(text) + '</p>' + (btn || '') + '</div>';
  };
  L.kg = function (w) { return F.num(w) + ' kg'; };
  L.setLine = function (sets) {
    return sets.filter(function (x) { return !x.kind || x.kind === 'working'; }).map(function (x) { return (x.weight ? F.num(x.weight) + '×' : '') + x.reps; }).join(' · ');
  };

  /* ---------------- generic confirm + prompt sheets ---------------- */
  L.confirm = function (o) { L._c = o; P2.sheet.open('lconfirm', {}); };
  P2.sheetDefs.lconfirm = function () {
    var c = L._c || {};
    return {
      title: esc(c.title), sub: c.body ? esc(c.body) : '',
      foot: '<button class="btn ' + (c.danger ? 'btn-danger' : 'btn-primary') + ' btn-block" data-a="lconfirm-yes">' + esc(c.label || 'Confirm') + '</button><button class="btn btn-ghost btn-block" data-a="sheet-close">Cancel</button>',
    };
  };
  P2.A['lconfirm-yes'] = function () { var c = L._c; L._c = null; P2.sheet.close(); if (c && c.fn) c.fn(); };
  L.prompt = function (o) { L._p = { title: o.title, sub: o.sub, hint: o.hint, value: o.value || '', label: o.label || 'Save', fn: o.fn, max: o.max || 40 }; P2.sheet.open('lprompt', {}); };
  P2.sheetDefs.lprompt = function () {
    var p = L._p || {};
    return {
      title: esc(p.title), sub: p.sub ? esc(p.sub) : '',
      body: '<input class="txt-input" id="lp-input" data-i="lp-val" maxlength="' + p.max + '" placeholder="' + esc(p.hint || '') + '" value="' + esc(p.value) + '" aria-label="' + esc(p.title) + '"/>',
      foot: '<button class="btn btn-primary btn-block" data-a="lp-ok">' + esc(p.label) + '</button>',
      after: function (el) { var i = el.querySelector('#lp-input'); if (i && !P2.reducedMotion) setTimeout(function () { i.focus(); }, 60); },
    };
  };
  P2.I['lp-val'] = function (el) { L._p.value = el.value; };
  P2.A['lp-ok'] = function () {
    var p = L._p; if (!p) return;
    if (!p.value.trim()) return P2.toast({ title: 'Type a name first', icon: 'create-outline' });
    L._p = null; P2.sheet.close(); p.fn(p.value.trim());
  };

  /* ---------------- progression helpers ---------------- */
  L.exSet = function (id) {
    var s = L.st.ex[id]; if (!s) s = L.st.ex[id] = {};
    return s;
  };
  L.ruleFor = function (id) {
    var base = Dt.ruleFor(id), o = L.st.ex[id] || {}, r = {};
    for (var k in base) r[k] = base[k];
    ['kind', 'jump', 'repMin', 'repMax'].forEach(function (k) { if (o[k] !== undefined) r[k] = o[k]; });
    if (o.assisted) r.assisted = true;
    return PG.rule(r);
  };
  L.restFor = function (id) { var o = L.st.ex[id]; return o && o.rest !== undefined ? o.rest : Dt.ex[id].rest; };
  L.e1rm = function (s) { return s.weight > 0 ? s.weight * (1 + s.reps / 30) : 0; };
  /** Chronological per-session points for an exercise (working sets only, light sessions skipped). */
  L.points = function (id) {
    var ex = Dt.ex[id], out = [];
    Dt.histFor(id).filter(function (h) { return !h.light; }).slice().reverse().forEach(function (h) {
      var ws = h.sets.filter(function (s) { return !s.kind || s.kind === 'working'; });
      if (!ws.length) return;
      var e = 0, hv = 0, rp = 0, vol = 0;
      ws.forEach(function (s) { e = Math.max(e, L.e1rm(s)); hv = Math.max(hv, s.weight || 0); rp = Math.max(rp, s.reps || 0); vol += (s.weight || 0) * (s.reps || 0); });
      out.push({ date: h.date, e1rm: e, heavy: hv, reps: rp, vol: vol || ws.reduce(function (n, s) { return n + s.reps; }, 0), sets: ws.length, line: L.setLine(ws), ws: ws, totalReps: ws.reduce(function (n, s) { return n + s.reps; }, 0) });
    });
    return out;
  };
  L.SERIES = function (id) {
    var ex = Dt.ex[id], pts = L.points(id), has = pts.some(function (p) { return p.e1rm > 0; }), list = [];
    if (ex.type === 'weight' && has) {
      list.push({ k: 'e1rm', label: 'Est. 1RM', unit: 'kg', f: function (p) { return p.e1rm; } }, { k: 'heavy', label: 'Heaviest set', unit: 'kg', f: function (p) { return p.heavy; } });
    }
    list.push({ k: 'reps', label: ex.type === 'time' ? 'Longest' : 'Most reps', unit: ex.type === 'time' ? 's' : 'reps', f: function (p) { return p.reps; } });
    if (ex.type === 'weight') list.push({ k: 'vol', label: 'Volume', unit: 'kg', f: function (p) { return p.vol; } });
    else list.push({ k: 'tr', label: 'Total reps', unit: ex.type === 'time' ? 's' : 'reps', f: function (p) { return p.totalReps; } });
    list.push({ k: 'sets', label: 'Sets', unit: 'sets', f: function (p) { return p.sets; } });
    return list.filter(function (s) { return pts.filter(function (p) { return s.f(p) > 0; }).length >= 2; });
  };
  L.RANGES = [['30D', 30], ['90D', 90], ['1Y', 365], ['All', 99999]];
  L.inRange = function (pts, key) {
    var days = L.RANGES.filter(function (r) { return r[0] === key; })[0][1], today = Dt.S.today;
    var a = pts.filter(function (p) { return D.diff(today, p.date) <= days; });
    // smallest range with at least 3 points when sparse
    if (a.length < 3) for (var i = 0; i < L.RANGES.length; i++) { var d2 = L.RANGES[i][1]; a = pts.filter(function (p) { return D.diff(today, p.date) <= d2; }); if (a.length >= 3) break; }
    return a;
  };
  /** Least-squares slope per day over {x(days), y}. */
  L.slope = function (xs, ys) {
    var n = xs.length; if (n < 2) return 0;
    var mx = xs.reduce(function (a, b) { return a + b; }, 0) / n, my = ys.reduce(function (a, b) { return a + b; }, 0) / n, num = 0, den = 0;
    for (var i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) * (xs[i] - mx); }
    return den ? num / den : 0;
  };

  /* ---------------- charts (our own SVG) ---------------- */
  function smooth(pts) {
    if (pts.length < 3) return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6, c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      var lo = Math.min(p1[1], p2[1]), hi = Math.max(p1[1], p2[1]);
      d += ' C' + c1x.toFixed(1) + ' ' + Math.max(lo, Math.min(hi, c1y)).toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + Math.max(lo, Math.min(hi, c2y)).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d;
  }
  /**
   * chart({ pts:[{date,v}], w, h, big, focus }) -> html (svg + hit buttons). big adds grid, labels, trend line.
   */
  L.chart = function (o) {
    var pts = o.pts, w = o.w, h = o.h, big = !!o.big, padL = 6, padR = big ? 38 : 6, padT = big ? 10 : 6, padB = big ? 22 : 6;
    if (!pts.length) return '';
    var vs = pts.map(function (p) { return p.v; }), mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs);
    if (mx === mn) { mx += 1; mn -= 1; }
    var span = mx - mn; mn -= span * 0.12; mx += span * 0.12;
    var t0 = D.parse(pts[0].date).getTime(), t1 = D.parse(pts[pts.length - 1].date).getTime(), ts = t1 - t0 || 1;
    function X(p, i) { return padL + (pts.length === 1 ? (w - padL - padR) / 2 : (t1 === t0 ? i / (pts.length - 1) : (D.parse(p.date).getTime() - t0) / ts)) * (w - padL - padR); }
    function Y(v) { return padT + (1 - (v - mn) / (mx - mn)) * (h - padT - padB); }
    var xy = pts.map(function (p, i) { return [X(p, i), Y(p.v)]; });
    var line = smooth(xy), area = line + ' L' + xy[xy.length - 1][0].toFixed(1) + ' ' + (h - padB) + ' L' + xy[0][0].toFixed(1) + ' ' + (h - padB) + ' Z';
    var g = '', i;
    if (big) {
      for (i = 0; i < 4; i++) {
        var gy = padT + i * (h - padT - padB) / 3, val = mx - i * (mx - mn) / 3;
        g += '<line x1="' + padL + '" x2="' + (w - padR + 4) + '" y1="' + gy + '" y2="' + gy + '" stroke="var(--border)" stroke-width="1"/><text x="' + (w - padR + 8) + '" y="' + (gy + 4) + '" class="ch-t">' + (Math.abs(val) >= 100 ? Math.round(val) : Math.round(val * 10) / 10) + '</text>';
      }
      var ticks = pts.length > 2 ? [0, Math.floor((pts.length - 1) / 2), pts.length - 1] : pts.map(function (p, k) { return k; });
      ticks.forEach(function (k) { g += '<text x="' + Math.max(14, Math.min(w - padR - 10, xy[k][0])) + '" y="' + (h - 4) + '" text-anchor="middle" class="ch-t">' + D.md(pts[k].date) + '</text>'; });
    }
    var trend = '';
    if (big && pts.length >= 3) {
      var xs = pts.map(function (p) { return (D.parse(p.date).getTime() - t0) / 86400000; }), sl = L.slope(xs, vs), my = vs.reduce(function (a, b) { return a + b; }, 0) / vs.length, mxx = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length;
      var ya = my + sl * (xs[0] - mxx), yb = my + sl * (xs[xs.length - 1] - mxx);
      trend = '<line x1="' + xy[0][0].toFixed(1) + '" y1="' + Y(ya).toFixed(1) + '" x2="' + xy[xy.length - 1][0].toFixed(1) + '" y2="' + Y(yb).toFixed(1) + '" stroke="var(--text-muted)" stroke-width="1.5" stroke-dasharray="4 4"/>';
    }
    var dots = xy.map(function (p, k) {
      var f = o.focus === k;
      return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (f ? 5.5 : big ? 3.2 : (k === xy.length - 1 ? 3.5 : 0)) + '" fill="' + (f ? 'var(--training)' : '#fff') + '" stroke="var(--training)" stroke-width="2"/>';
    }).join('');
    var cross = o.focus != null && xy[o.focus] ? '<line x1="' + xy[o.focus][0].toFixed(1) + '" x2="' + xy[o.focus][0].toFixed(1) + '" y1="' + padT + '" y2="' + (h - padB) + '" stroke="var(--training-border)" stroke-width="1.5"/>' : '';
    var svg = '<svg data-draw viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" preserveAspectRatio="none" role="img" aria-label="' + esc(o.label || 'Chart') + '">' + g + cross +
      '<path d="' + area + '" fill="var(--training)" opacity=".10"/>' + trend + '<path d="' + line + '" fill="none" stroke="var(--training)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' + dots + '</svg>';
    var hits = o.act ? xy.map(function (p, k) { return '<button class="ch-hit" style="left:calc(' + (p[0] / w * 100).toFixed(2) + '% - 18px)" data-a="' + o.act + '" data-i="' + k + '" aria-label="' + D.md(pts[k].date) + '"></button>'; }).join('') : '';
    return '<div class="chart-box" style="height:' + h + 'px">' + svg + hits + '</div>';
  };

  /* ---------------- routine mutators ---------------- */
  L.touch = function (r) {
    if (r.items.length) {
      var f = Dt.ex[r.items[0].ex]; if (f) Object.keys(Dt.FAMILIES).forEach(function (k) { if (Dt.FAMILIES[k].muscles.indexOf(f.p) >= 0) r.family = k; });
    }
    r.family = r.family || 'push';
  };
  L.groups = function () {
    var order = L.st.groupOrder.slice();
    Dt.routines.forEach(function (r) { if (r.group && order.indexOf(r.group) < 0) order.push(r.group); });
    L.st.groupOrder = order.filter(function (g) { return Dt.routines.some(function (r) { return r.group === g; }) || L.st.keepGroups && L.st.keepGroups[g]; });
    return L.st.groupOrder;
  };
  L.newRoutine = function (name, group) {
    var idx = Dt.routines.length % 6, r = { id: L.uid('r'), name: name || 'New routine', family: 'push', tone: L.PALETTE[idx][1], colorIdx: idx, group: group || null, items: [] };
    Dt.routines.push(r); return r;
  };
  L.dupRoutine = function (id) {
    var o = Dt.routine(id), c = JSON.parse(JSON.stringify(o));
    c.id = L.uid('r'); c.name = o.name + ' (copy)';
    var i = Dt.routines.indexOf(o); Dt.routines.splice(i + 1, 0, c); return c;
  };
  L.planSnapshot = function () { return JSON.stringify({ plan: Dt.S.plan, ov: Dt.S.overrides, plans: L.st.plans, rot: L.st.rot }); };
  L.planRestore = function (snap) { var o = JSON.parse(snap); Dt.S.plan = o.plan; Dt.S.overrides = o.ov; L.st.plans = o.plans; L.st.rot = o.rot; };
  L.stripFromPlans = function (id) {
    var S = Dt.S;
    Object.keys(S.plan).forEach(function (k) { S.plan[k] = S.plan[k].filter(function (x) { return x !== id; }); if (!S.plan[k].length) delete S.plan[k]; });
    Object.keys(S.overrides).forEach(function (k) { S.overrides[k] = S.overrides[k].filter(function (x) { return x !== id; }); });
    L.st.plans.forEach(function (p) { Object.keys(p.plan).forEach(function (k) { p.plan[k] = p.plan[k].filter(function (x) { return x !== id; }); }); });
    L.st.rot.steps = L.st.rot.steps.filter(function (s) { return s.r !== id; });
  };
  L.syncActivePlan = function () {
    var ap = L.st.plans.filter(function (p) { return p.id === L.st.activePlan; })[0];
    if (ap) ap.plan = JSON.parse(JSON.stringify(Dt.S.plan));
  };
  L.deleteRoutine = function (id) {
    var r = Dt.routine(id), snap = L.planSnapshot(), at = Dt.routines.indexOf(r), arch = L.st.archived.indexOf(r) >= 0;
    L.stripFromPlans(id);
    if (arch) L.st.archived.splice(L.st.archived.indexOf(r), 1); else Dt.routines.splice(at, 1);
    return function () { if (arch) L.st.archived.push(r); else Dt.routines.splice(at, 0, r); L.planRestore(snap); };
  };
  L.archiveRoutine = function (id) {
    var r = Dt.routine(id), snap = L.planSnapshot(), at = Dt.routines.indexOf(r);
    L.stripFromPlans(id); Dt.routines.splice(at, 1); L.st.archived.push(r);
    return function () { L.st.archived.splice(L.st.archived.indexOf(r), 1); Dt.routines.splice(at, 0, r); L.planRestore(snap); };
  };
  L.restoreRoutine = function (id) {
    var r = L.st.archived.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    L.st.archived.splice(L.st.archived.indexOf(r), 1); Dt.routines.push(r);
  };
  L.routineMuscles = function (r) {
    var seen = {}, out = [];
    r.items.forEach(function (i) { var e = Dt.ex[i.ex]; if (e && !seen[e.p]) { seen[e.p] = 1; out.push(e.p); } });
    return out;
  };
  L.caption = function (r) {
    var last = Dt.routineLast(r.id), n = D.diff(Dt.S.today, last || '2000-01-01');
    if (last && n <= 7) return n === 0 ? 'Done today' : n === 1 ? 'Done yesterday' : 'Done ' + n + ' days ago';
    return (r.group ? r.group + ' · ' : '') + r.items.length + (r.items.length === 1 ? ' exercise' : ' exercises');
  };
  /** The folder tile used by Home and Routines. */
  L.folder = function (r, withStart) {
    var fig = r.items.length ? '<span class="rf-fig">' + P2.W.fig(L.routineMuscles(r).slice(0, 4), 34, ['front']) + '</span>' : '';
    return '<div class="rfolder"><span class="tab"></span><div class="body"><span class="paper" style="background:' + r.tone + '"></span><span class="paper p2" style="background:' + r.tone + '"></span>' + fig +
      '<span class="nm"><span class="r1"><b>' + esc(r.name) + '</b>' + ic('chevron-forward', 13) + '</span><span class="meta">' + esc(L.caption(r)) + '</span></span>' +
      '<button class="rf-open" data-a="routine-edit" data-id="' + r.id + '" aria-label="Open ' + esc(r.name) + '"></button>' +
      '<button class="rf-more" data-a="routine-menu" data-id="' + r.id + '" aria-label="' + esc(r.name) + ' menu">' + ic('ellipsis-vertical', 18) + '</button></div>' +
      (withStart ? (r.items.length ? '<button class="rf-start" data-a="start-routine" data-id="' + r.id + '">' + ic('play', 14) + 'Start workout</button>' : '<button class="rf-start" data-a="routine-edit" data-id="' + r.id + '">' + ic('add', 16) + 'Add exercises</button>') : '') + '</div>';
  };

  /* ---------------- ready-made templates (our own programmes, built from our catalogue) ---------------- */
  function T(ex, sets, reps) { return { ex: ex, sets: sets, reps: reps }; }
  L.TEMPLATES = [
    { id: 'full', name: 'Full Body', blurb: 'Three whole-body days with a day off between. A calm place to start.', days: [
      { name: 'Full Body A', items: [T('squat', 3, 8), T('bench-press', 3, 8), T('barbell-row', 3, 8), T('plank', 3, 40)] },
      { name: 'Full Body B', items: [T('romanian-deadlift', 3, 8), T('overhead-press', 3, 8), T('lat-pulldown', 3, 10), T('hanging-leg-raise', 3, 8)] },
      { name: 'Full Body C', items: [T('leg-press', 3, 10), T('incline-dumbbell-press', 3, 10), T('pull-up', 3, 6), T('bicep-curl', 2, 12)] } ] },
    { id: 'ppl', name: 'Push Pull Legs', blurb: 'Pressing, pulling and legs on their own days. Run it three or six days a week.', days: [
      { name: 'Push', items: [T('bench-press', 4, 8), T('overhead-press', 3, 8), T('incline-dumbbell-press', 3, 10), T('lateral-raise', 3, 15), T('tricep-pushdown', 3, 12)] },
      { name: 'Pull', items: [T('barbell-row', 4, 8), T('lat-pulldown', 3, 10), T('face-pull', 3, 15), T('bicep-curl', 3, 10), T('hammer-curl', 2, 12)] },
      { name: 'Legs', items: [T('squat', 4, 6), T('romanian-deadlift', 3, 8), T('leg-press', 3, 10), T('leg-curl', 3, 12), T('calf-raise', 4, 15)] } ] },
    { id: 'ul', name: 'Upper Lower', blurb: 'Two upper days, two lower days. Every muscle twice a week.', days: [
      { name: 'Upper 1', items: [T('bench-press', 4, 6), T('barbell-row', 4, 6), T('overhead-press', 3, 8), T('lat-pulldown', 3, 10), T('tricep-pushdown', 2, 12)] },
      { name: 'Lower 1', items: [T('squat', 4, 6), T('romanian-deadlift', 3, 8), T('leg-curl', 3, 10), T('calf-raise', 3, 15)] },
      { name: 'Upper 2', items: [T('incline-dumbbell-press', 4, 8), T('pull-up', 4, 6), T('lateral-raise', 3, 15), T('hammer-curl', 3, 10), T('skull-crusher', 3, 10)] },
      { name: 'Lower 2', items: [T('deadlift', 3, 5), T('leg-press', 3, 10), T('bulgarian-split-squat', 3, 8), T('hanging-leg-raise', 3, 10)] } ] },
    { id: 'five', name: 'One Muscle a Day', blurb: 'Five days, one focus each. Lots of volume, long recovery.', days: [
      { name: 'Chest', items: [T('bench-press', 4, 8), T('incline-dumbbell-press', 3, 10), T('cable-fly', 3, 12), T('push-up', 2, 15)] },
      { name: 'Back', items: [T('deadlift', 3, 5), T('barbell-row', 4, 8), T('lat-pulldown', 3, 10), T('face-pull', 3, 15)] },
      { name: 'Shoulders', items: [T('overhead-press', 4, 8), T('lateral-raise', 4, 15), T('bent-over-rear-delt-raise', 3, 15)] },
      { name: 'Arms', items: [T('bicep-curl', 3, 10), T('preacher-curl', 3, 10), T('skull-crusher', 3, 10), T('tricep-pushdown', 3, 12)] },
      { name: 'Legs', items: [T('squat', 4, 8), T('leg-extension', 3, 12), T('leg-curl', 3, 12), T('calf-raise', 4, 15)] } ] },
    { id: 'two', name: 'Two-Day Basics', blurb: 'Two alternating sessions built on a handful of big lifts. Add weight every time.', days: [
      { name: 'Basics A', items: [T('squat', 5, 5), T('bench-press', 5, 5), T('barbell-row', 5, 5)] },
      { name: 'Basics B', items: [T('squat', 5, 5), T('overhead-press', 5, 5), T('deadlift', 1, 5)] } ] },
    { id: 'nokit', name: 'No Kit', blurb: 'A bar to hang from and some floor. Two bodyweight sessions.', days: [
      { name: 'Home A', items: [T('push-up', 4, 12), T('pull-up', 3, 6), T('glute-bridge', 3, 15), T('plank', 3, 45)] },
      { name: 'Home B', items: [T('dip', 3, 8), T('chin-up', 3, 6), T('burpee', 3, 10), T('hanging-leg-raise', 3, 8)] } ] },
    { id: 'db', name: 'Dumbbells Only', blurb: 'Three sessions with one pair of dumbbells and a bench.', days: [
      { name: 'Dumbbell Push', items: [T('dumbbell-bench-press', 4, 10), T('incline-dumbbell-press', 3, 10), T('lateral-raise', 3, 15), T('tricep-kickback', 3, 12)] },
      { name: 'Dumbbell Pull', items: [T('bent-over-rear-delt-raise', 3, 15), T('hammer-curl', 3, 10), T('bicep-curl', 3, 10), T('farmer-carry', 3, 40)] },
      { name: 'Dumbbell Legs', items: [T('goblet-squat', 4, 10), T('bulgarian-split-squat', 3, 8), T('romanian-deadlift', 3, 10), T('calf-raise', 4, 15)] } ] },
    { id: 'glute', name: 'Legs and Glutes', blurb: 'Two lower-body days with hip work up front.', days: [
      { name: 'Glute Focus', items: [T('hip-thrust', 4, 10), T('romanian-deadlift', 3, 10), T('bulgarian-split-squat', 3, 8), T('glute-bridge', 2, 15)] },
      { name: 'Quad Focus', items: [T('front-squat', 4, 6), T('leg-press', 3, 12), T('leg-extension', 3, 12), T('calf-raise', 4, 15)] } ] },
  ];
  L.addTemplate = function (t) {
    var made = [];
    t.days.forEach(function (d, i) {
      var r = L.newRoutine(d.name, t.name);
      r.colorIdx = (Dt.routines.length + i) % 6; r.tone = L.PALETTE[r.colorIdx][1];
      r.items = d.items.map(function (x) { return { ex: x.ex, sets: x.sets, reps: x.reps, rule: { kind: 'linear' } }; });
      L.touch(r); made.push(r.id);
    });
    if (L.st.groupOrder.indexOf(t.name) < 0) L.st.groupOrder.push(t.name);
    return function () { made.forEach(function (id) { Dt.routines.splice(Dt.routines.indexOf(Dt.routine(id)), 1); }); };
  };

  /* ---------------- registry helper: which registry entry does a route belong to ---------------- */
  P2.routeScreen = P2.routeScreen || {};
})();
