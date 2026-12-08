/* builder:profile - Timed circuits (study A section 8): list, editor sheet, full-screen interval player. Also the shared 1 s ticker and big ring used by Recovery. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, F = P2.fmt, esc = P2.esc, ic = P2.icon, PF = P2.pf, W = P2.W;

  /* ---- Shared helpers (also used by recovery.js) ---- */
  var tick = null, tickFn = null;
  PF.startTimer = function (fn, ms) { PF.stopTimer(); tickFn = fn; tick = setInterval(fn, ms || 1000); };
  PF.stopTimer = function () { if (tick) clearInterval(tick); tick = null; tickFn = null; };
  var TIMER_ROUTES = { 'circuit-play': 1, 'recovery-play': 1, breathing: 1 };
  P2.on('route', function (name) { if (!TIMER_ROUTES[name]) PF.stopTimer(); });
  PF.bigRing = function (id, size, stroke, color, pct) {
    var r = (size - stroke) / 2, c = 2 * Math.PI * r;
    return '<svg class="pf-bring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--surface-high)" stroke-width="' + stroke + '"/>' +
      '<circle id="' + id + '" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - pct)).toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')" data-c="' + c.toFixed(1) + '"/></svg>';
  };
  PF.setRing = function (id, pct) { var e = document.getElementById(id); if (e) e.setAttribute('stroke-dashoffset', (+e.getAttribute('data-c') * (1 - Math.max(0, Math.min(1, pct)))).toFixed(1)); };
  PF.setText = function (id, t) { var e = document.getElementById(id); if (e) e.textContent = t; };
  PF.clock = function (sec) { return F.mmss(sec); };

  Dt.circuitLog = [];
  function cir(id) { return Dt.circuits.filter(function (c) { return c.id === id; })[0]; }
  function nameOf(ex) { return Dt.ex[ex] ? Dt.ex[ex].name : ex; }

  /* ---- List (the section that sits under Routines) ---- */
  P2.routes.circuits = {
    chrome: 'full',
    render: function () {
      var cs = Dt.circuits;
      return PF.page(PF.hdr('Timed circuits', 'Work and rest by the clock', '<button class="round-btn accent" data-a="pf-circuit-new" aria-label="New circuit">' + ic('add', 22) + '</button>'),
        (cs.length ? cs.map(function (c) {
          return '<div class="card pf-circ"><button class="pf-circ-t" data-a="pf-circuit-edit" data-id="' + c.id + '"><b>' + esc(c.name) + '</b><span>' + c.steps.length + ' exercises · ' + c.rounds + ' rounds · ' + F.ms(Dt.circuitTotal(c)) + '</span><em>' + c.steps.map(function (s) { return esc(nameOf(s.ex)); }).join(' · ') + '</em></button>' +
            '<button class="pf-circ-play" data-a="pf-circuit-play" data-id="' + c.id + '" aria-label="Start ' + esc(c.name) + '">' + ic('play', 22) + '</button></div>';
        }).join('') : '') +
        '<button class="pf-dashed" data-a="pf-circuit-new">' + ic('timer-outline', 26) + '<b>New circuit</b><span>Work and rest by the clock, round after round</span></button>');
    },
  };
  P2.A['pf-circuit-new'] = function () {
    PF.ui.ce = { id: null, name: '', rounds: 3, roundRest: 60, steps: [] }; P2.sheet.open('pf-circuit', {});
  };
  P2.A['pf-circuit-edit'] = function (el) { PF.ui.ce = JSON.parse(JSON.stringify(cir(el.getAttribute('data-id')))); P2.sheet.open('pf-circuit', {}); };

  /* ---- Editor sheet ---- */
  function total(c) { return Dt.circuitTotal(c); }
  P2.sheetDefs['pf-circuit'] = function () {
    var c = PF.ui.ce;
    var steps = c.steps.map(function (s, i) {
      return '<div class="pf-cstep"><span class="pf-mv"><button data-a="pf-cs-move" data-i="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move up">' + ic('chevron-up', 16) + '</button><button data-a="pf-cs-move" data-i="' + i + '" data-d="1"' + (i === c.steps.length - 1 ? ' disabled' : '') + ' aria-label="Move down">' + ic('chevron-down', 16) + '</button></span>' +
        (W ? W.art(s.ex, 40, { static: true }) : '') + '<span class="grow"><div class="ot">' + esc(nameOf(s.ex)) + '</div><span class="pf-cchips"><button class="chip" data-a="pf-cs-time" data-i="' + i + '" data-f="work">Work ' + s.work + ' s</button>' +
        (i < c.steps.length - 1 ? '<button class="chip pf-rest" data-a="pf-cs-time" data-i="' + i + '" data-f="rest">Rest ' + s.rest + ' s</button>' : '') + '</span></span>' +
        '<button class="round-btn sm" data-a="pf-cs-dup" data-i="' + i + '" aria-label="Duplicate">' + ic('copy-outline', 16) + '</button><button class="round-btn sm" data-a="pf-cs-rm" data-i="' + i + '" aria-label="Remove">' + ic('close', 16) + '</button></div>';
    }).join('');
    return { title: c.id ? 'Edit circuit' : 'New circuit', cls: 'tall', body: '<input class="txt-input" data-i="pf-cname" maxlength="60" placeholder="Name, like Core finisher" value="' + esc(c.name) + '" aria-label="Circuit name"/>' +
      PF.group([PF.stepper({ path: 'ui.ce.rounds', label: 'Rounds', min: 1, max: 50, step: 1 })].concat(c.rounds > 1 ? [PF.stepper({ path: 'ui.ce.roundRest', label: 'Rest between rounds', min: 0, max: 600, step: 15, fmt: function (v) { return v ? F.ms(v) : 'No timer'; } })] : [])) +
      (c.steps.length ? '' : '<div class="hint" style="margin:10px 2px">Add the exercises in the order you\'ll do them. One can go twice, like a side plank for each side.</div>') + steps +
      '<button class="btn btn-ghost btn-block" style="margin-top:10px" data-a="pf-cs-add">' + ic('add', 18) + 'Add exercise</button>',
      foot: '<div class="pf-ctotal">' + c.steps.length + ' exercises · ' + c.rounds + ' rounds · ' + F.ms(total(c)) + '</div><button class="btn btn-primary btn-block" data-a="pf-circuit-save">Save</button>' + (c.id ? '<button class="btn-danger-link" data-a="pf-circuit-del">Delete</button>' : '') };
  };
  P2.I['pf-cname'] = function (el) { PF.ui.ce.name = el.value; };
  P2.A['pf-cs-move'] = function (el) { var s = PF.ui.ce.steps, i = +el.getAttribute('data-i'), d = +el.getAttribute('data-d'), t = s[i]; s[i] = s[i + d]; s[i + d] = t; P2.sheet.render(); };
  P2.A['pf-cs-dup'] = function (el) { var s = PF.ui.ce.steps, i = +el.getAttribute('data-i'); s.splice(i + 1, 0, JSON.parse(JSON.stringify(s[i]))); P2.sheet.render(); };
  P2.A['pf-cs-rm'] = function (el) { PF.ui.ce.steps.splice(+el.getAttribute('data-i'), 1); P2.sheet.render(); };
  P2.A['pf-cs-add'] = function () {
    PF.pickExercise('Pick an exercise', function (id) {
      if (!id) return; var s = PF.ui.ce.steps, prev = s[s.length - 1];
      s.push({ ex: id, work: prev ? prev.work : 40, rest: prev ? prev.rest : 15 });
    }, { timedFirst: true });
  };
  P2.A['pf-cs-time'] = function (el) {
    var i = +el.getAttribute('data-i'), f = el.getAttribute('data-f'), s = PF.ui.ce.steps[i];
    P2.sheet.open('pf-num', { title: f === 'work' ? 'Work time' : 'Rest time', path: '', u: '', min: f === 'work' ? 5 : 0, max: 600, step: 5, unit: 'seconds', v: s[f], set: function (v) { s[f] = Math.round(v); } });
  };
  P2.A['pf-circuit-save'] = function () {
    var c = PF.ui.ce; if (!c.steps.length) return PF.toast('Add at least one exercise', '', 'alert-circle-outline');
    c.name = c.name.trim() || 'Circuit ' + (Dt.circuits.length + 1);
    if (c.id) { var i = Dt.circuits.map(function (x) { return x.id; }).indexOf(c.id); Dt.circuits[i] = c; } else { c.id = 'c' + (Dt.circuitSeq++); Dt.circuits.push(c); }
    P2.sheet.closeAll(); P2.render();
  };
  P2.A['pf-circuit-del'] = function () {
    var c = PF.ui.ce; PF.confirm('Delete ' + c.name + '?', 'Workouts you already did with it stay in your history.', 'Delete', function () { Dt.circuits = Dt.circuits.filter(function (x) { return x.id !== c.id; }); P2.sheet.closeAll(); P2.render(); });
  };

  /* ---- Player ---- */
  function phases(c) {
    var out = [{ k: 'lead', dur: 5 }], n = c.steps.length;
    for (var r = 0; r < c.rounds; r++) {
      c.steps.forEach(function (s, i) {
        out.push({ k: 'work', dur: s.work, step: i, round: r });
        if (i < n - 1 && s.rest > 0) out.push({ k: 'rest', dur: s.rest, step: i, round: r });
      });
      if (r < c.rounds - 1 && c.roundRest > 0) out.push({ k: 'round', dur: c.roundRest, step: n - 1, round: r });
    }
    return out;
  }
  function cp() { return PF.cp; }
  P2.A['pf-circuit-play'] = function (el) {
    var c = cir(el.getAttribute('data-id')); PF.cp = { c: c, ph: phases(c), i: 0, left: 5, paused: false, done: false, elapsed: 0 };
    PF.open('circuit-play', { id: c.id }); PF.startTimer(onTick);
  };
  function onTick() {
    var s = cp(); if (!s || s.paused || s.done) return;
    s.elapsed++; s.left--;
    if (s.left <= 0) return advance(1);
    paint();
  }
  function advance(d) {
    var s = cp(); s.i += d;
    if (s.i < 0) s.i = 0;
    if (s.i >= s.ph.length) { s.done = true; PF.stopTimer(); Dt.circuitLog.push({ circuit: s.c.name, sec: s.elapsed }); return P2.render(); }
    s.left = s.ph[s.i].dur; P2.render();
  }
  function paint() {
    var s = cp(), p = s.ph[s.i]; if (!p) return;
    PF.setText('cp-num', s.left >= 60 ? PF.clock(s.left) : String(s.left)); PF.setRing('cp-ring', 1 - s.left / p.dur);
  }
  var LBL = { lead: ['GET READY', 'var(--text-secondary)'], work: ['WORK', 'var(--training)'], rest: ['REST', 'var(--protein-dark)'], round: ['REST BETWEEN ROUNDS', 'var(--protein-dark)'] };
  P2.routes['circuit-play'] = {
    chrome: 'full',
    render: function () {
      var s = cp(); if (!s) return '<div class="soon"><h2>No circuit running</h2></div>';
      if (s.done) return '<div class="pf-cdone"><span class="pf-bigcheck">' + ic('checkmark', 56) + '</span><h1>Circuit done</h1><p>' + PF.clock(s.elapsed) + ' · saved to your history</p><b>' + esc(s.c.name) + '</b><button class="btn btn-primary btn-block" data-a="pf-cp-exit">DONE</button></div>';
      var p = s.ph[s.i], l = LBL[p.k], c = s.c, nextStep = p.k === 'work' ? c.steps[p.step + 1] : p.k === 'lead' ? c.steps[0] : c.steps[Math.min(c.steps.length - 1, p.k === 'round' ? 0 : p.step + 1)];
      var cur = c.steps[p.step === undefined ? 0 : p.step], showEx = p.k === 'rest' || p.k === 'round' || p.k === 'lead' ? nextStep : cur;
      var dots = c.steps.map(function (x, i) { var st = p.step === undefined ? -1 : p.step; return '<i class="' + (i === st && p.k === 'work' ? 'cur' : i < st || (i === st && p.k !== 'work' && p.k !== 'lead') ? 'past' : '') + '"></i>'; }).join('');
      return '<div class="pf-cplay"><div class="pf-cph"><button class="round-btn" data-a="pf-cp-stop" aria-label="Stop">' + ic('close', 22) + '</button><div class="pf-ht"><div class="pf-t">' + esc(c.name) + '</div></div><span class="chip">Round ' + Math.min(c.rounds, (p.round || 0) + 1) + ' of ' + c.rounds + '</span></div>' +
        '<div class="pf-dotbar">' + dots + '</div><div class="pf-cring">' + PF.bigRing('cp-ring', 230, 14, l[1], 1 - s.left / p.dur) + '<div class="pf-cringc"><span style="color:' + l[1] + '">' + l[0] + '</span><b id="cp-num">' + (s.left >= 60 ? PF.clock(s.left) : s.left) + '</b></div></div>' +
        '<div class="card pf-cex">' + (W && showEx ? W.art(showEx.ex, 64) : '') + '<span class="grow">' + (p.k !== 'work' ? '<div class="eyebrow">UP NEXT</div>' : '') + '<b>' + esc(showEx ? nameOf(showEx.ex) : '') + '</b>' +
        (p.k === 'work' ? '<span class="pf-nx">' + (nextStep ? 'Next: ' + esc(nameOf(nextStep.ex)) : 'Last one, then done') + '</span>' : '') + '</span></div>' +
        '<div class="pf-cctl"><button class="round-btn" data-a="pf-cp-skip" data-d="-1" aria-label="Previous">' + ic('play-skip-back', 22) + '</button><button class="pf-cpp" data-a="pf-cp-pause" aria-label="' + (s.paused ? 'Resume' : 'Pause') + '">' + ic(s.paused ? 'play' : 'pause', 34) + '</button><button class="round-btn" data-a="pf-cp-skip" data-d="1" aria-label="Next">' + ic('play-skip-forward', 22) + '</button></div></div>';
    },
  };
  P2.A['pf-cp-pause'] = function () { cp().paused = !cp().paused; P2.render(); };
  P2.A['pf-cp-skip'] = function (el) { advance(+el.getAttribute('data-d')); };
  P2.A['pf-cp-exit'] = function () { PF.stopTimer(); PF.cp = null; PF.back(); };
  P2.A['pf-cp-stop'] = function () {
    var s = cp(); s.paused = true; P2.render();
    PF.confirm('Stop the circuit?', 'What you\'ve done so far is saved to your history.', 'Stop', function () { Dt.circuitLog.push({ circuit: s.c.name, sec: s.elapsed }); PF.stopTimer(); PF.cp = null; PF.back(); });
  };

  P2.registerScreen({
    id: 'circuits', group: 'profile', label: 'Timed circuits',
    states: [{ id: 'list', label: 'List' }, { id: 'empty', label: 'Empty' }, { id: 'editor', label: 'Editor sheet' }, { id: 'play', label: 'Player (work)' }, { id: 'rest', label: 'Player (rest)' }, { id: 'done', label: 'Done view' }],
    enter: function (st) {
      PF.enter();
      if (st === 'empty') Dt.circuits = [];
      else if (!Dt.circuits.length) { Dt.circuits = [{ id: 'c1', name: 'Core finisher', rounds: 3, roundRest: 60, steps: [{ ex: 'plank', work: 40, rest: 15 }, { ex: 'russian-twist', work: 40, rest: 15 }, { ex: 'crunch', work: 40, rest: 15 }, { ex: 'glute-bridge', work: 40, rest: 15 }] }]; Dt.circuitSeq = 5; }
      PF.open('circuits', {}, { reset: true });
      if (st === 'editor') P2.A['pf-circuit-edit']({ getAttribute: function () { return Dt.circuits[0].id; } });
      if (st === 'play' || st === 'rest' || st === 'done') {
        P2.A['pf-circuit-play']({ getAttribute: function () { return Dt.circuits[0].id; } });
        var s = cp(); s.i = st === 'rest' ? 2 : 1; s.left = s.ph[s.i].dur - 12; s.paused = st !== 'play'; if (st === 'done') { s.done = true; s.elapsed = 12 * 60 + 30; PF.stopTimer(); } P2.render();
      }
    },
    ref: { spec: {
      title: 'Timed circuits (no screenshot in the study)',
      layout: ['Eyebrow TIMED CIRCUITS with a small plus; empty card "New circuit"', 'Card per circuit: name, "6 exercises · 3 rounds · 12:30", exercise names, round play button', 'Editor sheet: name, Rounds (1-50, default 3), Rest between rounds, reorderable steps with Work / Rest chips, duplicate and remove, Add exercise, total line, Save, Delete', 'Player: close, name, Round X of Y pill, step dots, big ring clock with WORK / REST / GET READY, exercise card (UP NEXT during rests), skip-back, pause, skip-forward'],
      states: ['5 s Get ready lead-in, then work and rest per step, Rest between rounds between rounds', 'Stop asks "Stop the circuit?"', 'Done view: green check, "Circuit done", time and circuit name, DONE'] } },
    notes: {
      copied: ['Defaults: 40 s work, 15 s rest copied from the previous step, 3 rounds, 1:00 between rounds; work minimum 5 s.', 'Phase order with the 5 s lead-in and no rest after the last step.', 'Ring fills as the phase elapses; WORK in the accent colour, REST in green; stop confirmation text; done view.'],
      changed: ['Up / down arrows replace drag handles. No beeps or haptics in a static prototype.', 'Finishing keeps the log in memory only (Dt.circuitLog), not in the History list, so the History screen is untouched.', 'A list screen is added here; the real entry is a section under Routines.'],
    },
  });
})();
