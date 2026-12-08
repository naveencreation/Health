/* builder:profile - shared UI kit for the profile / settings / tools screens: sub-navigation stack, rows, steppers, generic sheets, path-bound state. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, TM = window.TM, esc = P2.esc, ic = P2.icon, U = P2.u;
  var PF = (P2.pf = { stack: [], tool: {}, ob: null });

  /* ---- Navigation with a back stack (sub-screens of Profile) ---- */
  PF.open = function (name, params, o) {
    o = o || {};
    if (o.reset) PF.stack.length = 0;
    else if (P2.view.name) PF.stack.push({ name: P2.view.name, params: P2.view.params });
    if (PF.stack.length > 30) PF.stack.shift();
    P2.go(name, params || {}, { anim: 'fade' });
  };
  PF.back = function () {
    var prev = PF.stack.pop();
    if (prev) P2.go(prev.name, prev.params, { anim: 'fade' }); else P2.go('profile', {}, { anim: 'fade' });
  };
  PF.enter = function (scn, route) {
    PF.stopTimer && PF.stopTimer();
    P2.enterScenario(scn || 'planned', route || 'home');
    if (scn !== 'first') Dt.seedProfile(false);
    PF.stack.length = 0; PF.tool = {}; PF.ui.q = ''; PF.ui.sq = false; PF.cp = null; PF.rp = null; PF.br = null;
  };
  PF.has = function (route) { return !!P2.routes[route]; };
  PF.toast = function (t, s, icon) { P2.toast({ title: t, sub: s, icon: icon || 'information-circle-outline' }); };
  var tabAct = P2.A.tab;
  P2.A.tab = function (el, ev) { PF.stack.length = 0; tabAct(el, ev); };
  P2.A['pf-back'] = function () { PF.back(); };
  P2.A['pf-go'] = function (el) {
    var r = el.getAttribute('data-r'), p = {}; var raw = el.getAttribute('data-p'); if (raw) { try { p = JSON.parse(raw); } catch (e) { p = {}; } }
    if (!PF.has(r)) return PF.toast(el.getAttribute('data-t') || 'Not built yet', 'This screen is built in another pass', 'time-outline');
    PF.open(r, p);
  };
  PF.go = function (r, p, label, cls) { return 'data-a="pf-go" data-r="' + r + '"' + (p ? ' data-p="' + esc(JSON.stringify(p)) + '"' : '') + (label ? ' data-t="' + esc(label) + '"' : ''); };

  /* ---- Path-bound state ---- */
  var ROOT = { cfg: function () { return Dt.cfg; }, prof: function () { return Dt.prof; }, tool: function () { return PF.tool; }, ob: function () { return PF.ob; }, ui: function () { return PF.ui; } };
  PF.ui = {};
  PF.get = function (path) {
    var p = path.split('.'), o = ROOT[p[0]]();
    for (var i = 1; i < p.length; i++) { if (o == null) return undefined; o = o[p[i]]; }
    return o;
  };
  PF.set = function (path, val, quiet) {
    var p = path.split('.'), o = ROOT[p[0]]();
    for (var i = 1; i < p.length - 1; i++) { if (o[p[i]] == null) o[p[i]] = {}; o = o[p[i]]; }
    o[p[p.length - 1]] = val;
    if (p[0] === 'cfg') Dt.applyCfg();
    if (p[0] === 'prof') { PF.tool = {}; Dt.applyCfg(); }
    if (!quiet) P2.render();
  };
  function dv(el, k) { var v = el.getAttribute('data-' + k); if (v === null) return undefined; try { return JSON.parse(v); } catch (e) { return v; } }
  PF.dv = dv;
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  PF.disp = function (u, v) { return u === 'w' ? U.toW(v) : u === 'l' ? U.toL(v) : v; };
  PF.undisp = function (u, v) { return u === 'w' ? U.fromW(v) : u === 'l' ? U.fromL(v) : v; };
  function rnd(v) { return Math.round(v * 1000) / 1000; }
  PF.nfmt = function (v) { return P2.fmt.num(Math.round(v * 10) / 10); };

  /* ---- Layout atoms ---- */
  PF.hdr = function (title, sub, right) {
    return '<div class="pf-hdr"><button class="round-btn" data-a="pf-back" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="pf-ht"><div class="pf-t">' + esc(title) + '</div>' +
      (sub ? '<div class="pf-s">' + esc(sub) + '</div>' : '') + '</div>' + (right || '') + '</div>';
  };
  PF.page = function (hdr, body, cls) { return hdr + '<div class="scroll pf-scroll ' + (cls || '') + '">' + body + '</div>'; };
  PF.lbl = function (t, extra) { return '<div class="pf-lbl">' + esc(t) + (extra || '') + '</div>'; };
  PF.group = function (rows, cls) { return '<div class="card pf-group ' + (cls || '') + '">' + rows.join('') + '</div>'; };
  PF.row = function (o) {
    var tag = o.act ? 'button' : 'div';
    return '<' + tag + ' class="pf-row' + (o.cls ? ' ' + o.cls : '') + '"' + (o.act ? ' data-a="' + o.act + '" ' + (o.attrs || '') : '') + (o.id ? ' data-row="' + o.id + '"' : '') + '>' +
      (o.icon ? '<span class="pf-ico' + (o.tone ? ' ' + o.tone : '') + '">' + ic(o.icon, 18) + '</span>' : '') +
      '<span class="pf-rt"><span class="pf-rl">' + o.label + '</span>' + (o.hint ? '<span class="pf-rh">' + o.hint + '</span>' : '') + '</span>' +
      (o.value !== undefined ? '<span class="pf-rv">' + o.value + '</span>' : '') + (o.right || '') + (o.chev ? '<span class="pf-chev">' + ic('chevron-forward', 16) + '</span>' : '') + '</' + tag + '>';
  };
  PF.sw = function (on) { return '<span class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '"></span>'; };
  PF.toggle = function (o) { // {path,label,hint,icon,id,hidden}
    return PF.row({ act: 'pf-flip', attrs: 'data-b="' + o.path + '"', label: o.label, hint: o.hint, icon: o.icon, id: o.id, right: PF.sw(PF.get(o.path)) });
  };
  PF.seg = function (path, opts, cur, cls) {
    return '<div class="pf-seg ' + (cls || '') + '" role="group">' + opts.map(function (o) {
      o = typeof o === 'object' ? o : { v: o, l: o };
      return '<button class="' + (o.v === cur ? 'on' : '') + '" data-a="pf-set" data-b="' + path + '" data-v="' + esc(JSON.stringify(o.v)) + '" aria-pressed="' + (o.v === cur) + '">' + esc(o.l) + '</button>';
    }).join('') + '</div>';
  };
  PF.segRow = function (label, path, opts, cur, hint, id) { return '<div class="pf-row col"' + (id ? ' data-row="' + id + '"' : '') + '><span class="pf-rt"><span class="pf-rl">' + label + '</span></span>' + PF.seg(path, opts, cur) + (hint ? '<span class="pf-rh">' + hint + '</span>' : '') + '</div>'; };
  PF.pills = function (path, opts, cur) { // wrap of pill chips (single select)
    return '<div class="pf-pills">' + opts.map(function (o) {
      return '<button class="pf-pill' + (o.v === cur ? ' on' : '') + '" data-a="pf-set" data-b="' + path + '" data-v="' + esc(JSON.stringify(o.v)) + '">' + esc(o.l) + '</button>';
    }).join('') + '</div>';
  };
  /* stepper row: o = {path, label, hint, min, max, step, u, fmt(v), jump, title, id}. value kept in internal units, min/max/step in display units */
  PF.stepper = function (o) {
    var v = PF.get(o.path), a = 'data-b="' + o.path + '" data-min="' + o.min + '" data-max="' + o.max + '"' + (o.u ? ' data-u="' + o.u + '"' : '') + (o.jump !== undefined ? ' data-j="' + o.jump + '"' : '');
    var show = o.fmt ? o.fmt(v) : PF.nfmt(PF.disp(o.u, v));
    return '<div class="pf-row" ' + (o.id ? 'data-row="' + o.id + '"' : '') + '><span class="pf-rt"><span class="pf-rl">' + o.label + '</span>' + (o.hint ? '<span class="pf-rh">' + o.hint + '</span>' : '') + '</span>' +
      '<span class="pf-step"><button data-a="pf-step" data-hold data-d="' + (-o.step) + '" ' + a + ' aria-label="Decrease ' + esc(o.label) + '">' + ic('remove', 18) + '</button>' +
      '<button class="v" data-a="pf-num" ' + a + ' data-step="' + o.step + '" data-title="' + esc(o.title || o.label) + '" data-unit="' + esc(o.unit || '') + '" aria-label="Type ' + esc(o.label) + '">' + show + '</button>' +
      '<button data-a="pf-step" data-hold data-d="' + o.step + '" ' + a + ' aria-label="Increase ' + esc(o.label) + '">' + ic('add', 18) + '</button></span></div>';
  };
  PF.choiceRow = function (o) { // {path,label,hint,opts,title,icon,id,value}
    return PF.row({ act: 'pf-pick', attrs: 'data-b="' + o.path + '" data-t="' + esc(o.title || o.label) + '" data-o="' + esc(JSON.stringify(o.opts)) + '"' + (o.sub ? ' data-sub="' + esc(o.sub) + '"' : ''), label: o.label, hint: o.hint,
      icon: o.icon, id: o.id, value: esc(o.value !== undefined ? o.value : PF.get(o.path)), chev: true });
  };
  PF.empty = function (icon, t, s, btn, act, attrs) {
    return '<div class="pf-empty">' + ic(icon, 28) + '<b>' + esc(t) + '</b><span>' + esc(s) + '</span>' + (btn ? '<button class="btn btn-primary" data-a="' + act + '" ' + (attrs || '') + '>' + btn + '</button>' : '') + '</div>';
  };

  /* ---- Generic actions ---- */
  P2.A['pf-set'] = function (el) { PF.set(el.getAttribute('data-b'), dv(el, 'v')); };
  P2.A['pf-flip'] = function (el) { var p = el.getAttribute('data-b'); PF.set(p, !PF.get(p)); };
  P2.A['pf-step'] = function (el) {
    var path = el.getAttribute('data-b'), u = el.getAttribute('data-u') || '', d = +el.getAttribute('data-d'), min = +el.getAttribute('data-min'), max = +el.getAttribute('data-max');
    var cur = rnd(PF.disp(u, PF.get(path))), j = el.getAttribute('data-j');
    var nv = j !== null && cur <= min && d > 0 ? +j : clamp(rnd(cur + d), min, max);
    if (nv === cur) { P2.motion.limit(el); return false; }
    P2.motion.haptic('light');
    PF.set(path, rnd(PF.undisp(u, nv)));
  };
  P2.A['pf-num'] = function (el) {
    var path = el.getAttribute('data-b'), u = el.getAttribute('data-u') || '';
    P2.sheet.open('pf-num', { title: el.getAttribute('data-title'), path: path, u: u, min: +el.getAttribute('data-min'), max: +el.getAttribute('data-max'), step: +el.getAttribute('data-step') || 1,
      unit: el.getAttribute('data-unit') || '', v: rnd(PF.disp(u, PF.get(path))) });
  };
  P2.A['pf-pick'] = function (el) {
    var opts = dv(el, 'o').map(function (o) { return typeof o === 'object' ? o : { v: o, l: String(o) }; });
    P2.sheet.open('pf-choice', { title: el.getAttribute('data-t'), sub: el.getAttribute('data-sub') || '', opts: opts, path: el.getAttribute('data-b'), cur: PF.get(el.getAttribute('data-b')) });
  };

  /* ---- Generic sheets ---- */
  P2.sheetDefs['pf-choice'] = function (p) {
    return { title: esc(p.title), sub: p.sub ? esc(p.sub) : '', body: p.opts.map(function (o, i) {
      return '<button class="opt' + (o.v === p.cur ? ' sel' : '') + '" data-a="pf-choice-pick" data-k="' + i + '"><span class="grow"><div class="ot">' + esc(o.l) + '</div>' + (o.s ? '<div class="os">' + esc(o.s) + '</div>' : '') + '</span>' +
        (o.v === p.cur ? '<span class="tick">' + ic('checkmark', 20) + '</span>' : '') + '</button>';
    }).join('') };
  };
  P2.A['pf-choice-pick'] = function (el) {
    var t = P2.sheet.top(), o = t.props.opts[+el.getAttribute('data-k')];
    P2.sheet.close();
    if (t.props.set) t.props.set(o.v); else PF.set(t.props.path, o.v);
  };

  P2.sheetDefs['pf-num'] = function (p) {
    var v = clamp(p.v, p.min, p.max), step = p.step || 1, snap = Math.min(p.max, Math.max(p.min, Math.round((v - p.min) / step) * step + p.min));
    return { title: esc(p.title), body:
      '<div data-ruler data-min="' + p.min + '" data-max="' + p.max + '" data-step="' + step + '" data-value="' + rnd(snap) + '" data-unit="' + esc(p.unit || '') + '" data-label="' + esc(p.title) + '" data-pick="pf-num"></div>' +
      '<div class="sec-lbl">Or type it</div><input class="num-input" id="pf-num-typed" inputmode="decimal" value="' + PF.nfmt(v) + '" data-i="pf-num-in" aria-label="Type a value"/>',
      foot: '<button class="btn btn-primary btn-block" data-a="pf-num-done">Done</button>' };
  };
  P2.motion.pickers['pf-num'] = function (val) {
    var t = P2.sheet.top(); if (!t || t.name !== 'pf-num') return;
    t.props.v = val;
    var inp = document.getElementById('pf-num-typed'); if (inp) inp.value = PF.nfmt(val);
  };
  P2.A['pf-num-step'] = function (el) { var t = P2.sheet.top().props; t.v = clamp(rnd(clamp(t.v, t.min, t.max) + (+el.getAttribute('data-d'))), t.min, t.max); P2.sheet.render(); };
  P2.I['pf-num-rng'] = function (el) { var t = P2.sheet.top().props; t.v = +el.value; var v = document.getElementById('pf-num-val'); if (v) v.firstChild.nodeValue = PF.nfmt(t.v); };
  P2.I['pf-num-in'] = function (el) {
    var n = parseFloat(String(el.value).replace(',', '.'));
    if (!isNaN(n)) { P2.sheet.top().props.v = n; var h = document.querySelector('#sheets [data-ruler]'); if (h && h._picker) h._picker.setValue(n, false); }
  };
  P2.A['pf-num-done'] = function () {
    var t = P2.sheet.top().props, v = clamp(t.v, t.min, t.max);
    P2.sheet.close();
    if (t.set) t.set(v); else PF.set(t.path, rnd(PF.undisp(t.u, v)));
  };

  P2.sheetDefs['pf-text'] = function (p) {
    return { title: esc(p.title), sub: p.sub ? esc(p.sub) : '', body: '<input class="txt-input" data-i="pf-text-in" maxlength="' + (p.max || 60) + '" placeholder="' + esc(p.hint || '') + '" value="' + esc(p.val || '') + '" aria-label="' + esc(p.title) + '"/>',
      foot: '<button class="btn btn-primary btn-block" data-a="pf-text-ok">' + esc(p.ok || 'Save') + '</button>',
      after: function (root) { var i = root.querySelector('input'); if (i && !P2.reducedMotion) setTimeout(function () { i.focus(); }, 280); } };
  };
  P2.I['pf-text-in'] = function (el) { P2.sheet.top().props.val = el.value; };
  P2.A['pf-text-ok'] = function () {
    var t = P2.sheet.top().props, v = (t.val || '').trim();
    if (!v && !t.blank) return PF.toast('Add a name first', '', 'alert-circle-outline');
    P2.sheet.close(); t.done(v);
  };

  P2.sheetDefs['pf-confirm'] = function (p) {
    return { title: esc(p.title), body: '<p class="pf-p">' + esc(p.body) + '</p>',
      foot: '<button class="btn ' + (p.danger ? 'btn-danger' : 'btn-primary') + ' btn-block" data-a="pf-confirm-ok">' + esc(p.ok || 'Confirm') + '</button><button class="btn btn-ghost btn-block" data-a="sheet-close">' + esc(p.cancel || 'Cancel') + '</button>' };
  };
  P2.A['pf-confirm-ok'] = function () { var t = P2.sheet.top().props; P2.sheet.close(); t.done(); };
  PF.confirm = function (title, body, ok, done, danger) { P2.sheet.open('pf-confirm', { title: title, body: body, ok: ok, done: done, danger: danger !== false }); };
  PF.prompt = function (title, val, hint, done, sub, max) { P2.sheet.open('pf-text', { title: title, val: val, hint: hint, done: done, sub: sub, max: max }); };

  /* ---- Exercise picker (searchable) ---- */
  P2.sheetDefs['pf-expick'] = function (p) {
    var q = (p.q || '').toLowerCase(), list = Dt.exercises.filter(function (e) { return !q || e.name.toLowerCase().indexOf(q) >= 0; });
    if (p.timedFirst) list = list.slice().sort(function (a, b) { return (b.type === 'time') - (a.type === 'time'); });
    return { title: esc(p.title || 'Pick an exercise'), cls: 'tall',
      body: '<div class="search-box" style="margin-bottom:10px">' + ic('search', 18) + '<input data-i="pf-expick-q" placeholder="Search exercises" value="' + esc(p.q || '') + '" aria-label="Search exercises"/></div>' +
        (p.none ? '<button class="opt' + (!p.cur ? ' sel' : '') + '" data-a="pf-expick-pick" data-id=""><span class="grow"><div class="ot">' + esc(p.none) + '</div></span></button>' : '') +
        list.map(function (e) { return '<button class="opt" data-a="pf-expick-pick" data-id="' + e.id + '" style="min-height:52px">' + (P2.W ? P2.W.art(e.id, 36, { static: true }) : '') + '<span class="grow"><div class="ot">' + esc(e.name) + '</div><div class="os">' + esc(Dt.muscleLabel(e.p)) + ' · ' + esc(e.equipment) + '</div></span></button>'; }).join('') +
        (list.length ? '' : '<div class="empty"><b>No match</b>Try another word.</div>') };
  };
  P2.I['pf-expick-q'] = function (el) {
    var t = P2.sheet.top().props; t.q = el.value;
    var pos = el.selectionStart; P2.sheet.render();
    var i = document.querySelector('#sheets input[data-i="pf-expick-q"]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) {} }
  };
  P2.A['pf-expick-pick'] = function (el) { var t = P2.sheet.top().props; P2.sheet.close(); t.done(el.getAttribute('data-id') || null); };
  PF.pickExercise = function (title, done, o) { var p = { title: title, done: done }; for (var k in (o || {})) p[k] = o[k]; P2.sheet.open('pf-expick', p); };

  /* ---- Tool state seeded from the profile ---- */
  PF.toolState = function (id) {
    if (!PF.tool[id]) PF.tool[id] = PF.toolDefaults(id);
    return PF.tool[id];
  };
  PF.toolDefaults = function (id) {
    var p = Dt.prof, bw = p.weight;
    var D0 = {
      rm: { weight: 100, reps: 5, pct: 75 },
      bmi: { height: p.height, weight: bw },
      cal: { sex: p.sex, age: p.age, height: p.height, weight: bw, act: p.activity },
      bf: { sex: p.sex, height: p.height, neck: (Dt.measLatest('neck') || { v: 38 }).v, waist: (Dt.measLatest('abdomen') || Dt.measLatest('waist') || { v: 84 }).v, hip: (Dt.measLatest('hips') || { v: 95 }).v },
      ffmi: { sex: p.sex, height: p.height, weight: bw, bf: 15 },
      plates: { target: 100, bar: Dt.activePlaceObj() ? Dt.activePlaceObj().bar : U.defaultBar(), custom: false },
      warm: { work: 100 },
      rpe: { weight: 100, reps: 5, rpe: 8, tReps: 3, tRpe: 9 },
      dots: { sex: p.sex, bw: bw, squat: 140, bench: 100, dead: 180 },
      wilks: { sex: p.sex, bw: bw, squat: 140, bench: 100, dead: 180 },
      protein: { goal: 'hold', weight: bw },
      water: { weight: bw, minutes: 60 },
    };
    return D0[id] || {};
  };
})();

/* builder:profile - hooks into shared registries (route to viewer-screen mapping, Home folder tiles). */
(function () {
  'use strict';
  var P2 = window.P2, PF = P2.pf;
  P2.routeScreen = P2.routeScreen || {};
  var RS = P2.routeScreen, pv = function () { return P2.view.params || {}; };
  RS.settings = function () { var c = pv().cat; return { id: 'settings', state: c ? (c === 'home' ? 'homecat' : c) : (PF.ui.sq ? 'search' : 'home') }; };
  RS.about = function () { return { id: 'settings', state: 'about' }; };
  RS.help = function () { return { id: 'settings', state: 'help' }; };
  RS.tools = function () { return { id: 'tools', state: 'list' }; };
  RS.tool = function () { return { id: 'tools', state: pv().id }; };
  RS.notes = function () { return { id: 'notes' }; };
  RS.noteedit = function () { return { id: 'notes', state: 'edit' }; };
  RS.places = function () { return { id: 'places' }; };
  RS.gympass = function () { return { id: 'gympass', state: 'list' }; };
  RS.passshow = function () { return { id: 'gympass', state: 'show' }; };
  RS.measures = function () { return P2.screens.measures ? { id: 'measures' } : null; };
  RS.circuits = function () { return { id: 'circuits', state: 'list' }; };
  RS['circuit-play'] = function () { return { id: 'circuits', state: 'play' }; };
  RS.recovery = function () { return { id: 'recovery', state: 'screen' }; };
  RS['recovery-play'] = function () { return { id: 'recovery', state: 'timer' }; };
  RS.breathing = function () { return { id: 'recovery', state: 'breath' }; };
  RS.onboarding = function () { return { id: 'onboarding', state: String(PF.ob ? PF.ob.page : 0) }; };
  // Home folder tiles (Tools, Journal) are "soon" placeholders in home.js: route them without editing that file
  var soon = P2.A.soon;
  P2.A.soon = function (el, ev) {
    var t = el.getAttribute('data-t');
    if (t === 'Tools') return PF.open('tools', {});
    if (t === 'Journal') return PF.open('notes', {});
    return soon(el, ev);
  };
})();
