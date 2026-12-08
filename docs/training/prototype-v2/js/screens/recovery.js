/* builder:profile - Recovery (study A section 9): screen, setup sheet, guided timer, breathing. Kept apart from lifting: never touches streak, volume or progression. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, F = P2.fmt, esc = P2.esc, ic = P2.icon, PF = P2.pf, U = P2.u;
  var K = Dt.RECOV_KINDS, FEEL = ['Worse', 'Bad', 'Okay', 'Good', 'Better'];
  function R() { return Dt.recov; }
  function heatMin(e) { return e.kind === 'sauna' || e.kind === 'contrast' ? e.heat * (e.rounds || 1) : 0; }
  function coldMin(e) { return e.kind === 'cold' ? e.cold : e.kind === 'contrast' ? e.cold * (e.rounds || 1) : 0; }
  function dayMin(e) { return e.kind === 'breath' ? e.min : heatMin(e) + coldMin(e); }
  function mmss(min) { return F.ms(Math.round(min * 60)); }
  function tempTxt(c) { return U.units() === 'lb' ? Math.round(c * 9 / 5 + 32) + ' °F' : c + ' °C'; }
  function detail(e) {
    if (e.kind === 'sauna') return e.heat + ' min' + (e.temp != null ? ' · ' + tempTxt(e.temp) : '') + ' · ' + e.rounds + (e.rounds === 1 ? ' round' : ' rounds') + (e.feel ? ' · ' + e.feel + '/5' : '');
    if (e.kind === 'cold') return mmss(e.cold) + (e.temp != null ? ' · ' + tempTxt(e.temp) : '') + (e.feel ? ' · ' + e.feel + '/5' : '');
    if (e.kind === 'contrast') return 'Heat ' + e.heat + ' min · Cold ' + mmss(e.cold) + ' · ' + e.rounds + ' rounds' + (e.feel ? ' · ' + e.feel + '/5' : '');
    return e.min + ' min · ' + (e.pattern || 'Box') + (e.holds && e.holds.length ? ' · Longest hold ' + F.ms(Math.max.apply(null, e.holds)) : '');
  }
  function week() {
    var t = Dt.S.today, ws = D.weekStart(t), days = [0, 0, 0, 0, 0, 0, 0], heat = 0, cold = 0, breath = 0;
    R().log.forEach(function (e) {
      if (e.date < ws || e.date > D.add(ws, 6)) return;
      days[D.diff(e.date, ws)] += dayMin(e); heat += heatMin(e); cold += coldMin(e); if (e.kind === 'breath') breath += e.min;
    });
    var lc = 0, lh = 0; R().log.forEach(function (e) { if (e.kind === 'cold') lc = Math.max(lc, e.cold); if (e.holds) e.holds.forEach(function (h) { lh = Math.max(lh, h); }); });
    return { ws: ws, days: days, heat: heat, cold: cold, breath: breath, longestCold: lc, longestHold: lh };
  }

  /* ---- Screen ---- */
  P2.routes.recovery = {
    chrome: 'full',
    render: function () {
      var w = week(), mx = Math.max.apply(null, w.days.concat([10])), r = R(), todayIdx = D.dow(Dt.S.today);
      function goal(kind, lbl, v, g, col) { return '<button class="pf-goal" data-a="pf-rgoal" data-k="' + kind + '" aria-label="' + lbl + ' goal"><span class="pf-gl">' + lbl + '</span><b>' + Math.round(v) + '<small> min</small></b><i><u style="width:' + Math.min(100, v / g * 100) + '%;background:' + col + '"></u></i><span>of ' + g + ' min this week</span></button>'; }
      var extras = [];
      if (w.breath) extras.push('Breathing: ' + Math.round(w.breath) + ' min'); if (w.longestCold) extras.push('Longest cold: ' + mmss(w.longestCold)); if (w.longestHold) extras.push('Longest hold: ' + F.ms(w.longestHold));
      var latest = r.log.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).slice(0, 30);
      return PF.page(PF.hdr('Recovery', '', '<span class="pf-tag" style="position:static">BETA</span>'),
        '<div class="card pf-week"><div class="pf-goals">' + goal('heat', 'HEAT', w.heat, r.goalHeat, 'var(--primary)') + goal('cold', 'COLD', w.cold, r.goalCold, 'var(--water-dark)') + '</div>' +
        '<div class="pf-wbars">' + w.days.map(function (m, i) { return '<span class="' + (i === todayIdx ? 'today' : '') + '"><i style="height:' + (m ? 6 + Math.round(m / mx * 40) : 3) + 'px"></i><em>' + 'MTWTFSS'.charAt(i) + '</em></span>'; }).join('') + '</div>' +
        (extras.length ? '<div class="pf-extras">' + extras.join(' · ') + '</div>' : '') + '</div>' +
        PF.lbl('LOG') + '<div class="pf-kinds2">' + Object.keys(K).map(function (k) {
          return '<button class="card pf-kind2 ' + K[k].tone + '" data-a="pf-rlog" data-k="' + k + '"><span class="pf-k2i">' + ic(K[k].icon, 24) + '</span><b>' + K[k].name + '</b><span>' + K[k].sub + '</span></button>'; }).join('') + '</div>' +
        PF.group([PF.row({ icon: 'accessibility-outline', label: 'Mobility and stretching', hint: 'Open the stretches in the library', act: 'pf-go', attrs: 'data-r="library" data-t="Library"', chev: true })]) +
        PF.lbl('LATEST') + (latest.length ? PF.group(latest.map(function (e) {
          return '<div class="pf-row"><button class="pf-rowtap" data-a="pf-redit" data-id="' + e.id + '"><span class="pf-ico ' + K[e.kind].tone + '">' + ic(K[e.kind].icon, 18) + '</span><span class="pf-rt"><span class="pf-rl">' + K[e.kind].name + '</span><span class="pf-rh">' + esc(detail(e)) + '</span></span><span class="pf-rv">' + D.md(e.date) + '</span></button>' +
            '<button class="round-btn sm" data-a="pf-rdel" data-id="' + e.id + '" aria-label="Delete entry">' + ic('trash-outline', 16) + '</button></div>';
        })) : '<div class="pf-empty"><span>Nothing yet. Log a sauna, a cold plunge or a few minutes of breathing: it stays apart from your workouts.</span></div>'));
    },
  };
  P2.A['pf-rgoal'] = function (el) {
    var k = el.getAttribute('data-k'), key = k === 'heat' ? 'goalHeat' : 'goalCold';
    P2.sheet.open('pf-num', { title: (k === 'heat' ? 'Heat' : 'Cold') + ' goal (minutes a week)', path: '', u: '', min: 0, max: 600, step: 5, unit: 'min', v: R()[key], set: function (v) { R()[key] = v; P2.render(); } });
  };
  P2.A['pf-rdel'] = function (el) { var id = el.getAttribute('data-id'); PF.confirm('Delete this entry?', '', 'Delete', function () { R().log = R().log.filter(function (e) { return e.id !== id; }); P2.render(); }); };
  P2.A['pf-redit'] = function (el) { var e = R().log.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (e.kind === 'breath') return PF.open('breathing', {}); openSetup(e.kind, e); };
  P2.A['pf-rlog'] = function (el) { var k = el.getAttribute('data-k'); if (k === 'breath') { PF.br = null; return PF.open('breathing', {}); } openSetup(k); };

  /* ---- Setup sheet ---- */
  function openSetup(kind, entry) {
    var d = { sauna: { heat: 15, rest: 5, rounds: 2, temp: null }, cold: { cold: 2, temp: null }, contrast: { heat: 4, cold: 3, rounds: 3 } }[kind];
    var s = { kind: kind, mode: entry ? 'form' : 'setup', id: entry ? entry.id : null, note: entry && entry.note || '', date: entry ? entry.date : Dt.S.today, time: '18:30', feel: entry && entry.feel || 3, err: false };
    for (var k in d) s[k] = entry && entry[k] !== undefined ? entry[k] : d[k];
    PF.ui.rs = s; P2.sheet.open('pf-recsetup', {});
  }
  function tempRow(path, v, min, max) {
    return v == null ? PF.row({ act: 'pf-rtemp', attrs: 'data-b="' + path + '" data-v="' + Math.round((min + max) / 2.5) + '"', label: 'Temperature', hint: 'Optional', value: 'Add', chev: true }) :
      PF.stepper({ path: path, label: 'Temperature', min: min, max: max, step: 1, fmt: tempTxt });
  }
  P2.A['pf-rtemp'] = function (el) { PF.set(el.getAttribute('data-b'), +el.getAttribute('data-v')); };
  P2.sheetDefs['pf-recsetup'] = function () {
    var s = PF.ui.rs, k = K[s.kind], rows = [], tip = '';
    if (s.mode === 'setup') {
      if (s.kind === 'sauna') rows = [PF.stepper({ path: 'ui.rs.heat', label: 'Minutes', min: 1, max: 60, step: 1, fmt: function (v) { return v + ' min'; } })].concat(s.rounds > 1 ? [PF.stepper({ path: 'ui.rs.rest', label: 'Rest between rounds', min: 0, max: 30, step: 1, fmt: function (v) { return v + ' min'; } })] : []).concat([tempRow('ui.rs.temp', s.temp, 40, 110), PF.stepper({ path: 'ui.rs.rounds', label: 'Rounds', min: 1, max: 10, step: 1 })]);
      if (s.kind === 'cold') rows = [PF.stepper({ path: 'ui.rs.cold', label: 'Goal', min: 0.5, max: 15, step: 0.5, fmt: mmss }), tempRow('ui.rs.temp', s.temp, 0, 20)];
      if (s.kind === 'contrast') rows = [PF.stepper({ path: 'ui.rs.heat', label: 'Heat', min: 1, max: 60, step: 1, fmt: function (v) { return v + ' min'; } }), PF.stepper({ path: 'ui.rs.cold', label: 'Cold', min: 0.5, max: 15, step: 0.5, fmt: mmss }), PF.stepper({ path: 'ui.rs.rounds', label: 'Rounds', min: 1, max: 10, step: 1 })];
      if (!R().tipSeen) tip = '<div class="pf-tip">' + ic('shield-checkmark-outline', 20) + '<span><b>Before you start</b>Drink water, get out if you feel dizzy and never do intense cold alone. If you have a heart or blood pressure condition, ask your doctor first.</span><button class="chip on" data-a="pf-tip-ok">Got it</button></div>';
      return { title: k.name, sub: k.sub, cls: 'tall', body: '<div class="pf-recart ' + k.tone + '">' + ic(k.icon, 40) + '</div>' + tip + PF.group(rows) + '<input class="txt-input" style="margin-top:10px" data-i="pf-rnote" placeholder="How did it feel? (optional)" value="' + esc(s.note) + '" aria-label="Note"/>',
        foot: '<button class="btn btn-primary btn-block" data-a="pf-rstart">Start timer</button><button class="btn-danger-link" style="color:var(--text-slate-700)" data-a="pf-rform">Log without the timer</button>' };
    }
    // form (log without timer, or edit)
    return { title: (s.id ? 'Edit ' : 'Log ') + k.name.toLowerCase(), cls: 'tall', body: '<div class="pf-recart small ' + k.tone + '">' + ic(k.icon, 28) + '</div>' +
      PF.group([s.kind === 'cold' ? PF.stepper({ path: 'ui.rs.cold', label: 'Time', min: 0.5, max: 60, step: 0.5, fmt: mmss }) : PF.stepper({ path: 'ui.rs.heat', label: s.kind === 'contrast' ? 'Heat' : 'Minutes', min: 1, max: 60, step: 1, fmt: function (v) { return v + ' min'; } })]
        .concat(s.kind === 'contrast' ? [PF.stepper({ path: 'ui.rs.cold', label: 'Cold', min: 0.5, max: 15, step: 0.5, fmt: mmss })] : []).concat(s.kind !== 'cold' ? [PF.stepper({ path: 'ui.rs.rounds', label: 'Rounds', min: 1, max: 10, step: 1 })] : [])) +
      PF.group(['<label class="pf-row"><span class="pf-rt"><span class="pf-rl">When</span></span><input class="pf-date" type="date" data-i="pf-rdate" value="' + s.date + '" aria-label="Date"/><input class="pf-date" type="time" data-i="pf-rtime" value="' + s.time + '" aria-label="Time"/></label>']) +
      (s.err ? '<div class="pf-err">That time hasn\'t come yet</div>' : '') + PF.lbl('HOW DID IT FEEL?') + PF.feel('ui.rs.feel', s.feel) + '<input class="txt-input" style="margin-top:10px" data-i="pf-rnote" placeholder="Note (optional)" value="' + esc(s.note) + '" aria-label="Note"/>',
      foot: '<button class="btn btn-primary btn-block" data-a="pf-rsave">Save</button>' };
  };
  PF.feel = function (path, cur) {
    return '<div class="pf-feel">' + FEEL.map(function (f, i) { return '<button class="' + (cur === i + 1 ? 'on' : '') + '" data-a="pf-set" data-b="' + path + '" data-v="' + (i + 1) + '" aria-pressed="' + (cur === i + 1) + '"><b>' + (i + 1) + '</b><span>' + f + '</span></button>'; }).join('') + '</div>';
  };
  P2.A['pf-tip-ok'] = function () { R().tipSeen = true; P2.sheet.render(); };
  P2.I['pf-rnote'] = function (el) { PF.ui.rs.note = el.value; };
  P2.I['pf-rdate'] = function (el) { if (el.value) PF.ui.rs.date = el.value; }; P2.I['pf-rtime'] = function (el) { if (el.value) PF.ui.rs.time = el.value; };
  P2.A['pf-rform'] = function () { PF.ui.rs.mode = 'form'; P2.sheet.render(); };
  function entryFrom(s) {
    var e = { id: s.id || 'r' + (R().seq++), kind: s.kind, date: s.date, feel: s.feel };
    ['heat', 'rest', 'rounds', 'cold', 'temp'].forEach(function (k) { if (s[k] !== undefined && s[k] !== null && !(s.kind === 'cold' && (k === 'heat' || k === 'rounds' || k === 'rest')) && !(s.kind === 'contrast' && (k === 'rest' || k === 'temp')) && !(s.kind === 'sauna' && k === 'cold')) e[k] = s[k]; });
    if (s.note) e.note = s.note; return e;
  }
  P2.A['pf-rsave'] = function () {
    var s = PF.ui.rs; if (s.date > Dt.S.today || (s.date === Dt.S.today && s.time > '23:59')) { s.err = true; return P2.sheet.render(); }
    var e = entryFrom(s), i = R().log.map(function (x) { return x.id; }).indexOf(e.id);
    if (i >= 0) R().log[i] = e; else R().log.unshift(e);
    P2.sheet.closeAll(); P2.render(); PF.toast('Saved', K[s.kind].name, 'checkmark-circle-outline');
  };

  /* ---- Guided timer ---- */
  function rphases(s) {
    var out = [];
    if (s.kind === 'sauna') for (var r = 0; r < s.rounds; r++) { out.push({ k: 'heat', dur: s.heat * 60, r: r }); if (r < s.rounds - 1 && s.rest > 0) out.push({ k: 'rest', dur: s.rest * 60, r: r }); }
    else if (s.kind === 'contrast') for (var q = 0; q < s.rounds; q++) { out.push({ k: 'heat', dur: s.heat * 60, r: q }); out.push({ k: 'cold', dur: Math.round(s.cold * 60), r: q }); }
    else out.push({ k: 'cold', dur: Math.round(s.cold * 60), r: 0, open: true });
    return out;
  }
  P2.A['pf-rstart'] = function () {
    var s = PF.ui.rs; P2.sheet.closeAll(true); P2.sheet.render();
    PF.rp = { s: JSON.parse(JSON.stringify(s)), ph: rphases(s), i: 0, left: 0, extra: 0, paused: false, done: false, elapsed: 0, feel: 3, saved: null, totalSec: 0 };
    PF.rp.left = PF.rp.ph[0].dur; PF.rp.totalSec = PF.rp.ph.reduce(function (a, p) { return a + p.dur; }, 0);
    PF.open('recovery-play', {}); PF.startTimer(rtick);
  };
  function rtick() {
    var p = PF.rp; if (!p || p.paused || p.done) return;
    p.elapsed++;
    if (p.left > 0) p.left--; else if (p.ph[p.i].open) p.extra++;
    if (p.left <= 0 && !(p.ph[p.i].open)) return rnext();
    rpaint();
  }
  function rnext() { var p = PF.rp; p.i++; if (p.i >= p.ph.length) return rfinish(); p.left = p.ph[p.i].dur; P2.render(); }
  function rfinish() {
    var p = PF.rp; p.done = true; PF.stopTimer();
    if (p.elapsed >= 10) {
      var s = p.s, ph = p.ph, heat = 0, cold = 0; ph.forEach(function (x, i) { if (i <= p.i) { var done = i < p.i ? x.dur : (x.dur - p.left); if (x.k === 'heat') heat += done; if (x.k === 'cold') cold += done + (x.open ? p.extra : 0); } });
      var e = entryFrom(s); e.date = Dt.S.today; if (s.kind === 'cold') e.cold = Math.round((cold || p.elapsed) / 30) / 2 || 0.5; if (s.kind === 'sauna') e.heat = Math.max(1, Math.round(heat / 60 / (s.rounds || 1))) ; e.feel = 3;
      R().log.unshift(e); p.saved = e;
    }
    P2.render();
  }
  function rpaint() {
    var p = PF.rp, ph = p.ph[p.i]; if (!ph) return;
    PF.setText('rp-num', p.left > 0 || !ph.open ? PF.clock(p.left) : '+' + PF.clock(p.extra)); PF.setRing('rp-ring', ph.open && p.left <= 0 ? 1 : 1 - p.left / ph.dur);
    PF.setText('rp-tot', PF.clock(p.elapsed) + ' / ' + PF.clock(p.totalSec));
  }
  var TONE = { heat: ['HEAT', 'var(--primary)'], cold: ['COLD', 'var(--water-dark)'], rest: ['REST', 'var(--text-secondary)'] };
  P2.routes['recovery-play'] = {
    chrome: 'full',
    render: function () {
      var p = PF.rp; if (!p) return '<div class="soon"><h2>No timer running</h2></div>';
      var s = p.s, k = K[s.kind];
      if (p.done) {
        var lines = []; if (s.kind !== 'cold') lines.push('Heat ' + s.heat + ':00'); if (s.kind !== 'sauna') lines.push('Cold ' + mmss(s.cold)); if (s.rounds > 1) lines.push(s.rounds + ' rounds');
        return '<div class="pf-cdone"><span class="pf-recart ' + k.tone + '">' + ic(k.icon, 40) + '</span><h1>Done</h1><p>' + (p.saved ? esc(lines.join(' · ')) : 'Too short to save (under 10 seconds)') + '</p>' + (p.saved ? PF.feel('ui.rpfeel', p.feel).replace(/pf-set" data-b="ui.rpfeel"/g, 'pf-rpfeel"') : '') + '<button class="btn btn-primary btn-block" data-a="pf-rp-exit">DONE</button></div>';
      }
      var ph = p.ph[p.i], t = TONE[ph.k], over = ph.open && p.left <= 0;
      return '<div class="pf-cplay"><div class="pf-cph"><button class="round-btn" data-a="pf-rp-exit" aria-label="Close">' + ic('close', 22) + '</button><div class="pf-ht"><div class="pf-t">' + k.name + '</div></div><span class="sp"></span></div>' +
        '<div class="pf-cring" style="margin-top:28px">' + PF.bigRing('rp-ring', 236, 14, t[1], over ? 1 : 1 - p.left / ph.dur) + '<div class="pf-cringc"><span style="color:' + t[1] + '">' + (over ? 'EXTRA' : t[0]) + '</span><b id="rp-num">' + (over ? '+' + PF.clock(p.extra) : PF.clock(p.left)) + '</b></div></div>' +
        '<div class="pf-rmeta">' + (s.rounds > 1 ? 'Round ' + (ph.r + 1) + ' of ' + s.rounds : '') + '</div><div class="pf-rmeta sub" id="rp-tot">' + PF.clock(p.elapsed) + ' / ' + PF.clock(p.totalSec) + '</div>' +
        '<div class="pf-rbtns"><button class="btn btn-ghost" data-a="pf-rp-pause">' + (p.paused ? 'Resume' : 'Pause') + '</button><button class="btn btn-ghost" data-a="pf-rp-next">Next</button><button class="btn btn-primary" data-a="pf-rp-finish">Finish</button></div></div>';
    },
  };
  P2.A['pf-rp-pause'] = function () { PF.rp.paused = !PF.rp.paused; P2.render(); };
  P2.A['pf-rp-next'] = function () { rnext(); };
  P2.A['pf-rp-finish'] = function () { rfinish(); };
  P2.A['pf-rpfeel'] = function (el) { var p = PF.rp; p.feel = +el.getAttribute('data-v'); if (p.saved) p.saved.feel = p.feel; P2.render(); };
  P2.A['pf-rp-exit'] = function () { PF.stopTimer(); PF.rp = null; PF.br = null; PF.back(); };

  /* ---- Breathing ---- */
  var PATTERNS = { Box: [['Breathe in', 4, 1], ['Hold', 4, 1], ['Breathe out', 4, 0.5], ['Hold', 4, 0.5]], Relax: [['Breathe in', 4, 1], ['Hold', 7, 1], ['Breathe out', 8, 0.5]], Even: [['Breathe in', 5, 1], ['Breathe out', 5, 0.5]] };
  function br() { if (!PF.br) PF.br = { pattern: 'Box', mins: 5, running: false, i: 0, left: 0, elapsed: 0, done: false, holds: [], round: 1, feel: 3, mode: 'steps', n: 0 }; return PF.br; }
  P2.routes.breathing = {
    chrome: 'full',
    render: function () {
      var b = br(), rem = Math.max(0, b.mins * 60 - b.elapsed), ret = b.pattern === 'Retention';
      var longest = Math.max.apply(null, [0].concat(R().log.map(function (e) { return e.holds ? Math.max.apply(null, [0].concat(e.holds)) : 0; })).concat(b.holds));
      if (b.done) return '<div class="pf-cdone"><span class="pf-recart rest">' + ic('cloud-outline', 40) + '</span><h1>Done</h1><p>' + (b.saved ? Math.round(b.elapsed / 6) / 10 + ' min · ' + b.pattern + (b.holds.length ? ' · Longest hold ' + F.ms(Math.max.apply(null, b.holds)) : '') : 'Too short to save (under 30 seconds)') + '</p>' + (b.saved ? PF.feel('ui.bfeel', b.feel).replace(/pf-set" data-b="ui.bfeel"/g, 'pf-bfeel"') : '') + '<button class="btn btn-primary btn-block" data-a="pf-rp-exit">DONE</button></div>';
      var chips = function (path, opts, cur) { return '<div class="pf-pills" style="justify-content:center">' + opts.map(function (o) { return '<button class="pf-pill' + (o.v === cur ? ' on' : '') + '"' + (b.running ? ' disabled' : '') + ' data-a="pf-bset" data-b="' + path + '" data-v="' + esc(JSON.stringify(o.v)) + '">' + o.l + '</button>'; }).join('') + '</div>'; };
      return PF.page(PF.hdr('Breathing', 'Sit or lie down, never in water or while driving.', ''), chips('pattern', ['Box', 'Relax', 'Even', 'Retention'].map(function (x) { return { v: x, l: x === 'Box' ? 'Box 4-4-4-4' : x === 'Relax' ? 'Relax 4-7-8' : x === 'Even' ? 'Even 5-5' : 'Retention' }; }), b.pattern) +
        (ret ? '' : chips('mins', [2, 5, 10].map(function (m) { return { v: m, l: m + ' min' }; }), b.mins)) +
        '<div class="pf-brwrap"><div class="pf-brcircle" id="br-circle" style="transform:scale(' + (b.scale || 0.5) + ');transition-duration:' + (b.td || 0.4) + 's"></div><div class="pf-brc"><b id="br-word">' + (b.running ? esc(b.word || '') : 'Ready') + '</b><span id="br-sec">' + (b.running ? Math.ceil(b.left) + 's' : '') + '</span></div></div>' +
        '<div class="pf-rmeta" id="br-rem">' + (ret ? 'Round ' + b.round + ' of 3' + (b.holds.length ? ' · Last hold ' + F.ms(b.holds[b.holds.length - 1]) : '') : F.ms(rem) + ' left') + '</div>' + (ret && longest ? '<div class="pf-rmeta sub">Longest hold ' + F.ms(longest) + '</div>' : '') +
        '<div class="pf-rbtns">' + (b.running ? (b.stopwatch ? '<button class="btn btn-primary btn-block" data-a="pf-br-release">Breathe</button>' : '') + '<button class="btn btn-ghost' + (b.stopwatch ? '' : ' btn-block') + '" data-a="pf-br-finish">Finish</button>' : '<button class="btn btn-primary btn-block" data-a="pf-br-start">Start</button>') + '</div>');
    },
  };
  P2.A['pf-bset'] = function (el) { var b = br(); b[el.getAttribute('data-b')] = PF.dv(el, 'v'); P2.render(); };
  function bphases() {
    var b = br(), out = [];
    if (b.pattern !== 'Retention') return PATTERNS[b.pattern].map(function (p) { return { w: p[0], d: p[1], sc: p[2] }; });
    return out;
  }
  function bstep() {
    var b = br(), ph;
    if (b.pattern === 'Retention') {
      b.n++;
      if (b.stage === 'breaths') { if (b.n > 60) { b.stage = 'hold'; b.stopwatch = true; b.held = 0; b.word = 'Breathe out and hold'; b.left = 0; b.scale = 0.5; b.td = 0.6; return P2.render(); } var inh = b.n % 2 === 1; b.word = inh ? 'Breathe in' : 'Breathe out'; b.left = 1.6; return bpaint(true, inh ? 1 : 0.5, 1.6); }
      if (b.stage === 'inhold') { b.stage = 'breaths'; b.n = 0; b.round++; if (b.round > 3) return bfinish(); return bstep(); }
      return;
    }
    var phs = bphases(); ph = phs[b.i % phs.length]; b.word = ph.w; b.left = ph.d; bpaint(true, ph.w === 'Hold' ? b.lastScale || 0.5 : ph.sc, ph.w === 'Hold' ? 0.1 : ph.d);
    if (ph.w !== 'Hold') b.lastScale = ph.sc;
  }
  function bpaint(full, scale, td) {
    var b = br(), c = document.getElementById('br-circle');
    if (c && scale !== undefined) { c.style.transitionDuration = td + 's'; c.style.transform = 'scale(' + scale + ')'; }
    b.scale = scale; b.td = td;
    PF.setText('br-word', b.word || ''); PF.setText('br-sec', b.stopwatch ? F.ms(b.held) : Math.ceil(b.left) + 's');
    if (b.pattern === 'Retention') PF.setText('br-rem', 'Round ' + Math.min(3, b.round) + ' of 3' + (b.holds.length ? ' · Last hold ' + F.ms(b.holds[b.holds.length - 1]) : '')); else PF.setText('br-rem', F.ms(Math.max(0, b.mins * 60 - b.elapsed)) + ' left');
  }
  function btick() {
    var b = br(); if (!b.running || b.done) return;
    b.elapsed += 0.1;
    if (b.stopwatch) { b.held += 0.1; return bpaint(false); }
    b.left -= 0.1;
    if (b.pattern !== 'Retention' && b.elapsed >= b.mins * 60) return bfinish();
    if (b.left <= 0.05) { b.i++; if (b.stage === 'inhold') return bstep(); bstep(); } else bpaint(false);
  }
  P2.A['pf-br-start'] = function () {
    var b = br(); b.running = true; b.elapsed = 0; b.i = 0; b.n = 0; b.round = 1; b.holds = []; b.stage = 'breaths'; b.stopwatch = false; b.done = false; b.scale = 0.5; b.lastScale = 0.5;
    P2.render(); bstep(); PF.startTimer(btick, 100);
  };
  P2.A['pf-br-release'] = function () {
    var b = br(); b.holds.push(Math.round(b.held)); b.stopwatch = false; b.stage = 'inhold'; b.word = 'Breathe in and hold'; b.left = 15; b.n = 0;
    P2.render(); bpaint(true, 1, 3);
  };
  function bfinish() { var b = br(); b.running = false; b.done = true; PF.stopTimer(); if (b.elapsed >= 30) { b.saved = { id: 'r' + (R().seq++), kind: 'breath', date: Dt.S.today, min: Math.max(1, Math.round(b.elapsed / 60)), pattern: b.pattern, holds: b.holds.slice(), feel: 3 }; R().log.unshift(b.saved); } else b.saved = null; P2.render(); }
  P2.A['pf-br-finish'] = function () { bfinish(); };
  P2.A['pf-bfeel'] = function (el) { var b = br(); b.feel = +el.getAttribute('data-v'); if (b.saved) b.saved.feel = b.feel; P2.render(); };
  PF.br = null;
  // the "done" feel pickers share one generic path for the live saved entry
  PF.ui.rpfeel = 3; PF.ui.bfeel = 3;

  /* ---- Registry ---- */
  P2.registerScreen({
    id: 'recovery', group: 'profile', label: 'Recovery',
    states: [{ id: 'screen', label: 'Recovery screen' }, { id: 'empty', label: 'Empty week' }, { id: 'sauna', label: 'Sauna setup sheet' }, { id: 'cold', label: 'Cold plunge setup sheet' }, { id: 'form', label: 'Log without timer' }, { id: 'timer', label: 'Guided timer' }, { id: 'breath', label: 'Breathing' }],
    enter: function (st) {
      PF.enter(); Dt.cfg.recovery = true;
      if (st === 'empty') R().log = [];
      
      PF.open('recovery', {}, { reset: true });
      if (st === 'sauna') openSetup('sauna'); if (st === 'cold') openSetup('cold');
      if (st === 'form') { openSetup('sauna'); PF.ui.rs.mode = 'form'; P2.sheet.render(); }
      if (st === 'timer') { openSetup('contrast'); R().tipSeen = true; P2.A['pf-rstart'](); PF.rp.elapsed = 95; PF.rp.left = PF.rp.ph[0].dur - 95; P2.render(); }
      if (st === 'breath') PF.open('breathing', {});
    },
    ref: { spec: {
      title: 'Recovery (no screenshot in the study)',
      layout: ['Header Recovery with BETA', 'Week card: HEAT and COLD goal blocks with progress bars ("of 60 min this week"), 7-bar chart of minutes per day, optional Breathing / Longest cold / Longest hold line', 'Log: Sauna, Cold plunge, Contrast, Breathing cards', 'Row Mobility and stretching (opens the Library)', 'Latest: up to 30 entries with a detail line, short date, delete', 'Setup sheet: tip card the first time, fields as steppers, note, Start timer and Log without the timer', 'Guided timer: big ring, phase label, countdown, Round x of y, elapsed / total, Pause, Next, Finish', 'Breathing: Box, Relax, Even or Retention, length chips, animated circle, Start and Finish'],
      states: ['Cold plunge is open-ended: after the goal it shows EXTRA counting up', 'Saved only when at least 10 s (timer) or 30 s (breathing); ends with the feel picker', 'Recovery never affects streak, volume or progression'] } },
    notes: {
      copied: ['Week card maths: heat = sauna + contrast heat, cold = cold + contrast cold; goals editable by tapping a block.', 'Setup fields and ranges (sauna 1-60 min, rest 0-30, 40-110 °C optional, 1-10 rounds; cold 0:30-15:00; contrast heat/cold/rounds), the safety tip, Start timer vs Log without the timer.', 'Timer phases, EXTRA overtime for the cold plunge, Next and Finish; breathing patterns and the retention cycle.'],
      changed: ['Breathing opens as a full page instead of a sheet so the circle has room.', 'Retention uses 30 breaths of about 3 s each and a 15 s recovery hold; no beeps, haptics or voice.', 'Our own simple glyphs replace the illustrations; heat uses the terracotta accent and cold the water blue.'],
    },
  });
})();
