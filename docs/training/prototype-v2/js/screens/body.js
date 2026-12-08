/* Bodyweight sheet (+ log, aim, goal), Timeline (photos + muscle map), Compare. See B sections 7, 8, 9 and C section 4. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, pg = P2.pg, C = P2.pgc, W = P2.W, F = P2.fmt, esc = P2.esc, ic = P2.icon;
  var ui = P2.pgUi;
  var PH0 = JSON.parse(JSON.stringify(pg.PHOTOS));
  var st = { bwRange: '90D', draft: 80, note: '', tl: 'muscle', win: 30, remind: 30, cmp: { from: 0, to: 0, pose: 'front' }, };
  function dt(k) { var d = D.parse(k); return D.MON[d.getMonth()] + ' ' + d.getDate(); }
  function days(k) { return Math.round(D.parse(k).getTime() / 86400000); }

  /* ================= Bodyweight sheet ================= */
  P2.A['pg-bw-open'] = function () { P2.sheet.open('pgBw', {}); };
  P2.sheetDefs.pgBw = function () {
    var all = pg.bwList(), t = pg.today(), list = pg.inRange(all, st.bwRange), last = all[all.length - 1], goal = pg.goalWeight, pace = pg.pace(), wk = pg.weeklyAvg();
    var chg = list.length > 1 ? list[list.length - 1].kg - list[0].kg : 0;
    var body = '';
    body += '<div class="pg-bigrow"><div class="pg-big">' + (last ? F.num(last.kg) : '—') + '<small>kg</small></div></div><div class="hint">' + (list.length > 1 ? (chg > 0 ? '+' : '') + F.num(pg.round(chg, 1)) + ' kg in this period' : 'No change to show yet') + '</div>';
    body += '<div class="pg-segrow sm">' + ['30D', '90D', '1Y', 'All'].map(function (r) { return '<button class="pg-seg' + (st.bwRange === r ? ' on' : '') + '" data-a="pg-bw-range" data-r="' + r + '">' + r + '</button>'; }).join('') + '</div>';
    body += '<button class="pg-chartbtn" data-a="pg-bw-trend" aria-label="Open weight trend">' + C.spark(list.map(function (x) { return x.kg; }), { w: 340, h: 92 }) + '</button>';
    var gl = !last ? '' : Math.abs(last.kg - goal) < 0.3 ? 'Goal reached' : last.kg > goal ? F.num(pg.round(last.kg - goal, 1)) + ' kg to lose' : F.num(pg.round(goal - last.kg, 1)) + ' kg to gain';
    body += '<button class="row-btn" data-a="pg-goal-open"><span class="row-ico">' + ic('flag-outline', 20) + '</span><span class="grow"><div class="rb-t">Goal weight</div><div class="rb-s">' + gl + '</div></span><b class="pg-n">' + F.num(goal) + ' kg</b>' + ic('chevron-forward', 16) + '</button>';
    if (pace) body += '<button class="card pg-pace ' + pace.status.tone + '" data-a="pg-aim-open"><div class="eyebrow">Pace</div><div class="pg-bigrow"><b class="pg-pn">' + (pace.perWk > 0 ? '+' : '') + F.num(pg.round(pace.perWk, 2)) + ' kg/wk</b><span class="pg-st">' + pace.status.text + '</span></div><div class="hint">Trend of your weigh-ins from the last 3 weeks, so one salty dinner can\'t fool it.</div></button>';
    else body += '<button class="card pg-pace muted" data-a="pg-aim-open"><div class="eyebrow">Pace</div><div class="pg-st">Weigh in a few times over a week to see your pace</div></button>';
    var vals = wk.filter(function (w) { return w.kg !== null; }), mn = vals.length ? Math.min.apply(null, vals.map(function (w) { return w.kg; })) - 1 : 0;
    body += '<div class="sec-lbl">Weekly average</div>' + C.bars(wk.map(function (w, i) { return { label: D.md(w.date).replace(/ .*/, '').slice(0, 3) + ' ' + D.md(w.date).split(' ')[1], v: w.kg === null ? 0 : w.kg - mn, text: w.kg === null ? '' : F.num(pg.round(w.kg, 1)), hi: i === wk.length - 1 }; }), { h: 130, aria: 'Weekly average weight, last 8 weeks' });
    body += '<div class="pg-list">' + wk.slice().reverse().filter(function (w) { return w.kg !== null; }).map(function (w) { return '<div class="pg-lr"><span>Week of ' + dt(w.date) + '</span><b>' + F.num(pg.round(w.kg, 1)) + ' kg</b></div>'; }).join('') + '</div>';
    body += '<div class="sec-lbl">History</div><div class="pg-list">' + (all.slice(-30).reverse().map(function (x) {
      return '<div class="pg-lr"><span class="grow"><b>' + dt(x.date) + '</b>' + (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</span><b>' + F.num(x.kg) + ' kg</b><button class="round-btn sm" data-a="pg-bw-del" data-d="' + x.date + '" aria-label="Delete entry ' + dt(x.date) + '">' + ic('trash-outline', 16) + '</button></div>';
    }).join('') || '<div class="hint">Nothing logged yet.</div>') + '</div>';
    return { title: 'Bodyweight', sub: last ? D.long(last.date) : 'Track your weight over time', cls: 'tall', body: body, foot: '<button class="btn btn-primary btn-block" data-a="pg-bw-log">Log bodyweight</button>' };
  };
  P2.A['pg-bw-range'] = function (el) { st.bwRange = el.getAttribute('data-r'); P2.sheet.render(); };
  P2.A['pg-bw-trend'] = function () { P2.sheet.closeAll(); P2.pgGo('bwtrend', { kind: 'bw' }); };
  P2.A['pg-bw-del'] = function (el) {
    var d = el.getAttribute('data-d'), idx = -1; pg.bw.forEach(function (x, i) { if (x.date === d) idx = i; });
    if (idx < 0) return; var gone = pg.bw.splice(idx, 1)[0];
    P2.sheet.render(); P2.render();
    P2.toast({ title: 'Entry deleted', sub: dt(d) + ' · ' + F.num(gone.kg) + ' kg', icon: 'trash-outline', undo: function () { pg.bw.push(gone); P2.sheet.render(); P2.render(); } });
  };
  P2.A['pg-bw-log'] = function () { var l = pg.bwLatest(); st.draft = l ? l.kg : 75; st.note = ''; P2.sheet.open('pgBwLog', {}); };
  P2.sheetDefs.pgBwLog = function () {
    return { title: 'Log bodyweight', sub: 'Track your weight over time', body:
      '<div class="pg-bigin"><div class="pg-big" id="pg-bwv">' + st.draft.toFixed(1) + '<small>kg</small></div></div>' +
      '<div class="pg-ruler"><button class="round-btn" data-a="pg-bw-step" data-n="-0.1" aria-label="Lighter by 0.1">' + ic('remove', 20) + '</button><input type="range" min="25" max="300" step="0.1" value="' + st.draft + '" data-i="pg-bw-slide" aria-label="Weight in kilograms"/><button class="round-btn" data-a="pg-bw-step" data-n="0.1" aria-label="Heavier by 0.1">' + ic('add', 20) + '</button></div>' +
      '<input class="txt-input" data-i="pg-bw-note" placeholder="Add a note: how you feel, what you are trying... (optional)" value="' + esc(st.note) + '" aria-label="Note"/>',
      foot: '<button class="btn btn-primary btn-block" data-a="pg-bw-save">Save</button>', after: function (el) { var r = el.querySelector('input[type=range]'); if (r) r.style.setProperty('--pc', ((st.draft - 25) / 275 * 100) + '%'); } };
  };
  function showDraft() { var v = document.getElementById('pg-bwv'), r = document.querySelector('.pg-ruler input'); if (v) v.innerHTML = st.draft.toFixed(1) + '<small>kg</small>'; if (r) { r.value = st.draft; r.style.setProperty('--pc', ((st.draft - 25) / 275 * 100) + '%'); } }
  P2.I['pg-bw-slide'] = function (el) { st.draft = +el.value; showDraft(); };
  P2.I['pg-bw-note'] = function (el) { st.note = el.value; };
  P2.A['pg-bw-step'] = function (el) { st.draft = Math.max(25, Math.min(300, Math.round((st.draft + +el.getAttribute('data-n')) * 10) / 10)); showDraft(); };
  P2.A['pg-bw-save'] = function () {
    pg.addBw(Math.round(st.draft * 10) / 10, st.note); P2.sheet.closeAll(); P2.render();
    P2.toast({ title: 'Weight saved', sub: F.num(st.draft) + ' kg · ' + dt(pg.today()), icon: 'checkmark-circle' });
  };
  P2.A['pg-goal-open'] = function () { P2.sheet.open('pgGoal', {}); };
  P2.sheetDefs.pgGoal = function () {
    return { title: 'Goal weight', sub: 'The pace card and the progress line use it.', body: '<div class="stepper-big"><button class="round-btn" data-a="pg-goal-step" data-n="-0.5" aria-label="Lower goal">' + ic('remove', 22) + '</button><div class="val">' + F.num(pg.goalWeight) + '<small>kg</small></div><button class="round-btn" data-a="pg-goal-step" data-n="0.5" aria-label="Raise goal">' + ic('add', 22) + '</button></div>', foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  };
  P2.A['pg-goal-step'] = function (el) { pg.goalWeight = Math.max(30, pg.goalWeight + +el.getAttribute('data-n')); P2.sheet.render(); };
  P2.A['pg-aim-open'] = function () { P2.sheet.open('pgAim', {}); };
  P2.sheetDefs.pgAim = function () {
    var o = [['lose', 'Lose', '0.5 to 1% of your weight a week'], ['hold', 'Hold', 'Within 0.25% a week'], ['gain', 'Gain', '0.25 to 0.5% a week'], ['auto', 'Automatic', 'From your weight goal']];
    return { title: 'What are you aiming for?', sub: 'The card tells you if your weekly rate fits it', body: o.map(function (x) { return '<button class="opt' + (pg.aim === x[0] ? ' sel' : '') + '" data-a="pg-aim-set" data-v="' + x[0] + '"><span class="grow"><div class="ot">' + x[1] + '</div><div class="os">' + x[2] + '</div></span>' + (pg.aim === x[0] ? '<span class="tick">' + ic('checkmark', 20) + '</span>' : '') + '</button>'; }).join('') };
  };
  P2.A['pg-aim-set'] = function (el) { pg.aim = el.getAttribute('data-v'); P2.sheet.close(); P2.sheet.render(); };

  /* ================= Timeline ================= */
  function fmtRange(a, b) { return dt(a) + ' – ' + dt(b); }
  function photosList() { return pg.photoEntries(); }
  P2.routes.timeline = {
    chrome: 'full',
    render: function () {
      var photos = photosList(), nSess = pg.sessions().length;
      var sub = st.tl === 'photos' ? (photos.length ? photos.length + ' photo days' : 'No photos yet') : nSess + ' sessions logged';
      var h = '<div class="hdr"><button class="round-btn" data-a="pg-back" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="pg-ttl2"><b>Timeline</b><small>' + sub + '</small></div><span class="sp"></span></div>';
      h += '<div class="scroll pg" id="pg-tlscroll"><div class="pg-segrow big"><button class="pg-seg' + (st.tl === 'photos' ? ' on' : '') + '" data-a="pg-tl-mode" data-m="photos">' + ic('images-outline', 17) + ' Photos</button><button class="pg-seg' + (st.tl === 'muscle' ? ' on' : '') + '" data-a="pg-tl-mode" data-m="muscle">' + ic('body-outline', 17) + ' Muscle map</button></div>';
      h += st.tl === 'photos' ? photosView(photos) : muscleView();
      return h + '</div>' + (st.tl === 'photos' ? '<div class="pg-sticky"><button class="btn btn-primary btn-block" data-a="pg-photo-add">Add today\'s photos</button></div>' : '');
    },
    after: function () { P2.phoneEl.setAttribute('data-heat', pg.heat); },
  };
  P2.A['pg-tl-mode'] = function (el) { st.tl = el.getAttribute('data-m'); P2.render(); };
  function muscleView() {
    var t = pg.today(), n = st.win, out = '<div class="hint pg-subh">Built from your own sets, nothing to upload.</div><div class="sec-lbl">Group every · days</div><div class="pg-segrow">' +
      [15, 30, 60, 90].map(function (k) { return '<button class="pg-seg' + (st.win === k ? ' on' : '') + '" data-a="pg-tl-win" data-n="' + k + '">' + k + '</button>'; }).join('') + '<button class="pg-seg" data-a="pg-tl-win" data-n="45">Custom</button></div>' +
      '<div class="pg-legend" style="margin:14px 0"><span>Untouched</span><i class="ramp"></i><span>Full volume</span></div>';
    if (!pg.sessions().length) return out + '<div class="pg-emptycard">' + ic('body-outline', 30) + '<p>Log a session and your muscle map starts filling in here, no photos needed.</p></div>';
    var first = pg.sessions()[0].date, wins = [], end = t, i = 0;
    while (i < 12) {
      var start = D.add(end, -(n - 1)), ss = pg.sessions().filter(function (s) { return s.date >= start && s.date <= end; });
      if (ss.length || i === 0) wins.push({ a: start, b: end, ss: ss.length });
      if (start <= first) break; end = D.add(start, -1); i++;
    }
    return out + '<div class="pg-rail">' + wins.map(function (w, k) {
      var sets = pg.setsByMuscle(w.a, w.b), tg = pg.target * n / 7;
      return '<div class="pg-win"><i class="dot"></i><div class="pg-row"><b>' + fmtRange(w.a, w.b) + '</b><span class="hint">' + w.ss + ' sessions</span></div><div class="card pg-figs sm">' + P2.pgFigure(function (s) { return P2.pgHeat((sets[s] || 0) / tg); }, 190, null) + '</div>' + (k < wins.length - 1 ? '<span class="pg-gap">' + n + 'd</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  P2.A['pg-tl-win'] = function (el) { st.win = +el.getAttribute('data-n'); P2.render(); };
  function photosView(photos) {
    if (!photos.length) {
      return '<div class="pg-emptycard"><h3>Your first photo starts the clock</h3><p>Same pose, same spot, same light. In a year you will not believe it.</p><div class="pg-ghosts">' + ['front', 'side', 'back'].map(function (p) { return P2.pgPhoto('#E2E8F0', p, 64); }).join('') + '</div></div>';
    }
    var a = photos[0], b = photos[photos.length - 1], one = photos.length < 2, due = st.remind ? st.remind - D.diff(pg.today(), b.date) : null;
    var h = '<div class="card pg-card"><div class="pg-ba">' + (one ? '<span class="hint" style="padding:8px">Your next photo will show the before and after here.</span>' : P2.pgPhoto(a.tone, 'front', 74) + '<div class="pg-track"><i></i><i></i><i></i><i></i><u>' + D.diff(b.date, a.date) + ' days apart</u></div>' + P2.pgPhoto(b.tone, 'front', 74)) + '</div>' +
      (one ? '' : '<div class="pg-row"><span class="hint">' + (b.kg - a.kg > 0 ? '+' : '') + F.num(pg.round(b.kg - a.kg, 1)) + ' kg</span><button class="btn btn-muted" style="height:40px;font-size:12.5px" data-a="pg-cmp-open">Compare</button></div>') + '</div>';
    h += '<div class="sec-lbl">Remind me · days</div><div class="pg-segrow">' + [['Never', 0], ['15', 15], ['30', 30], ['60', 60], ['90', 90]].map(function (r) { return '<button class="pg-seg' + (st.remind === r[1] ? ' on' : '') + '" data-a="pg-tl-remind" data-n="' + r[1] + '">' + r[0] + '</button>'; }).join('') + '</div>' +
      (due !== null ? '<div class="pg-due' + (due <= 0 ? ' now' : '') + '">' + (due <= 0 ? 'Photo due: grab it today' : 'Next photo in ' + due + ' days') + '</div>' : '');
    h += '<div class="pg-rail">' + photos.slice().reverse().map(function (e, k, arr) {
      var idx = photos.indexOf(e), prev = k < arr.length - 1 ? arr[k + 1] : null;
      return '<div class="pg-win"><i class="dot"></i><div class="pg-row"><span><b>' + pg.dateLong(e.date) + '</b><small class="hint"> · Day ' + (D.diff(e.date, photos[0].date) + 1) + ' · ' + F.num(e.kg) + ' kg</small></span><button class="round-btn sm" data-a="pg-photo-del" data-i="' + idx + '" aria-label="Delete this day">' + ic('trash-outline', 16) + '</button></div>' +
        '<div class="pg-poses">' + ['front', 'side', 'back'].map(function (p) { return e.poses.indexOf(p) >= 0 ? '<button class="pg-posebtn" data-a="pg-pose-view" data-i="' + idx + '" data-p="' + p + '">' + P2.pgPhoto(e.tone, p) + '</button>' : '<button class="pg-pose-add" data-a="pg-pose-add" data-i="' + idx + '" data-p="' + p + '" aria-label="Add ' + p + ' photo">' + ic('add', 22) + '<em>' + p + '</em></button>'; }).join('') + '</div>' +
        (prev ? '<span class="pg-gap">' + D.diff(e.date, prev.date) + 'd</span>' : '') + '</div>';
    }).join('') + '</div><div style="height:70px"></div>';
    return h;
  }
  P2.A['pg-tl-remind'] = function (el) { st.remind = +el.getAttribute('data-n'); P2.render(); };
  P2.A['pg-photo-add'] = function () { P2.sheet.open('pgPose', {}); };
  P2.sheetDefs.pgPose = function () {
    return { title: 'Add today\'s photos', sub: 'Pick the pose to shoot first', body: ['front', 'side', 'back'].map(function (p) { return W.sheetRow('camera-outline', p.charAt(0).toUpperCase() + p.slice(1) + ' photo', 'Camera or gallery (simulated)', 'pg-pose-take', 'data-p="' + p + '"'); }).join('') };
  };
  function today() { var t = pg.today(), e = pg.PHOTOS.filter(function (x) { return x.date === t; })[0]; if (!e) { var l = pg.bwLatest(); e = { date: t, poses: [], kg: l ? l.kg : 82, tone: '#C7D2FE' }; pg.PHOTOS.push(e); } return e; }
  P2.A['pg-pose-take'] = function (el) { var e = today(), p = el.getAttribute('data-p'); if (e.poses.indexOf(p) < 0) e.poses.push(p); P2.sheet.closeAll(); P2.render(); P2.toast({ title: 'Photo added', sub: p + ' · today', icon: 'camera-outline' }); };
  P2.A['pg-pose-add'] = function (el) { var e = pg.PHOTOS[+el.getAttribute('data-i')], p = el.getAttribute('data-p'); e.poses.push(p); P2.render(); P2.toast({ title: 'Photo added', sub: p, icon: 'camera-outline' }); };
  P2.A['pg-pose-view'] = function (el) { P2.sheet.open('pgPhotoView', { i: +el.getAttribute('data-i'), p: el.getAttribute('data-p') }); };
  P2.sheetDefs.pgPhotoView = function (p) {
    var e = pg.PHOTOS[p.i]; return { title: pg.dateLong(e.date), sub: p.p + ' · ' + F.num(e.kg) + ' kg', body: '<div class="pg-viewph">' + P2.pgPhoto(e.tone, p.p, 150) + '</div>', foot: '<button class="btn btn-ghost btn-block" data-a="pg-pose-del" data-i="' + p.i + '" data-p="' + p.p + '">Delete this photo</button>' };
  };
  P2.A['pg-pose-del'] = function (el) { var e = pg.PHOTOS[+el.getAttribute('data-i')]; e.poses = e.poses.filter(function (x) { return x !== el.getAttribute('data-p'); }); if (!e.poses.length) pg.PHOTOS.splice(+el.getAttribute('data-i'), 1); P2.sheet.closeAll(); P2.render(); };
  P2.A['pg-photo-del'] = function (el) { P2.sheet.open('pgConfirm', { title: 'Delete this day', text: 'Its photos go with it, for good.', act: 'pg-photo-del-ok', i: el.getAttribute('data-i') }); };
  P2.sheetDefs.pgConfirm = function (p) {
    return { title: p.title, sub: p.text, body: '', foot: '<div class="fin-actions"><button class="btn btn-ghost" data-a="sheet-close">Cancel</button><button class="btn btn-primary" style="background:var(--error-dark)" data-a="' + p.act + '" data-i="' + p.i + '">Delete</button></div>' };
  };
  P2.A['pg-photo-del-ok'] = function (el) { pg.PHOTOS.splice(+el.getAttribute('data-i'), 1); P2.sheet.closeAll(); P2.render(); P2.toast({ title: 'Day deleted', icon: 'trash-outline' }); };

  /* ================= Compare ================= */
  P2.routes.compare = {
    chrome: 'full',
    render: function () {
      var ph = photosList(), c = st.cmp; if (ph.length < 2) return P2.pgHead('Compare') + '<div class="soon"><div class="ico">' + ic('images-outline', 30) + '</div><h2>Needs two days of photos</h2><p>Take photos on two different days to compare them side by side.</p></div>';
      c.from = Math.min(c.from, ph.length - 1); c.to = Math.min(c.to, ph.length - 1);
      var A = ph[c.from], B = ph[c.to], poses = ['front', 'side', 'back'].filter(function (p) { return A.poses.indexOf(p) >= 0 && B.poses.indexOf(p) >= 0; });
      if (poses.indexOf(c.pose) < 0) c.pose = poses[0] || 'front';
      var gap = Math.abs(D.diff(B.date, A.date)), dk = B.kg - A.kg;
      return '<div class="hdr"><button class="round-btn" data-a="pg-back" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="ttl">Compare</div><button class="round-btn" data-a="pg-share-open" data-kind="ba" aria-label="Share comparison">' + ic('share-outline', 20) + '</button></div><div class="scroll pg">' +
        (poses.length > 1 ? '<div class="pg-segrow">' + poses.map(function (p) { return '<button class="pg-seg' + (c.pose === p ? ' on' : '') + '" data-a="pg-cmp-pose" data-p="' + p + '">' + p.charAt(0).toUpperCase() + p.slice(1) + '</button>'; }).join('') + '</div>' : '') +
        '<div class="pg-cmp"><div>' + P2.pgPhoto(A.tone, c.pose, 120) + '<div class="hint">' + dt(A.date) + '</div></div><div>' + P2.pgPhoto(B.tone, c.pose, 120) + '<div class="hint pg-acc">' + dt(B.date) + '</div></div></div>' +
        '<div class="pg-cmpfoot"><b>' + (gap ? gap + ' days apart' : 'Same day') + '</b><span class="' + (dk ? 'pg-acc' : '') + '">' + (dk > 0 ? '+' : '') + F.num(pg.round(dk, 1)) + ' kg</span></div>' +
        '<div class="sec-lbl">From</div><div class="hscroll">' + ph.map(function (e, i) { return '<button class="chip btnlike ' + (c.from === i ? 'on' : 'outline') + '" data-a="pg-cmp-from" data-i="' + i + '">' + dt(e.date) + '</button>'; }).join('') + '</div>' +
        '<div class="sec-lbl">To</div><div class="hscroll">' + ph.map(function (e, i) { return '<button class="chip btnlike ' + (c.to === i ? 'on' : 'outline') + '" data-a="pg-cmp-to" data-i="' + i + '">' + dt(e.date) + '</button>'; }).join('') + '</div></div>';
    },
  };
  P2.A['pg-cmp-open'] = function () { var n = photosList().length; st.cmp = { from: 0, to: n - 1, pose: 'front' }; P2.pgGo('compare'); };
  P2.A['pg-cmp-pose'] = function (el) { st.cmp.pose = el.getAttribute('data-p'); P2.render(); };
  P2.A['pg-cmp-from'] = function (el) { st.cmp.from = +el.getAttribute('data-i'); P2.render(); };
  P2.A['pg-cmp-to'] = function (el) { st.cmp.to = +el.getAttribute('data-i'); P2.render(); };

  /* ================= registry ================= */
  function boot(mode) { pg.reset(); pg.PHOTOS = JSON.parse(JSON.stringify(PH0)); st.custom = []; st.remind = 30; st.cmp = { from: 0, to: 3, pose: 'front' }; P2.pgEnter(); if (mode === 'empty') pg.empty = true; }
  P2.registerScreen({
    id: 'bodyweight', group: 'library', label: 'Bodyweight sheet', states: [{ id: 'populated', label: 'Populated' }, { id: 'empty', label: 'No weigh-ins' }],
    enter: function (s) { boot(s === 'empty' ? 'x' : ''); if (s === 'empty') { pg.empty = false; pg.bw = []; } P2.go('progress', {}); P2.sheet.open('pgBw', {}); },
    ref: { imgs: [{ src: 'reference/02-progress.png', cap: 'Progress (Weight tile opens the sheet)' }], spec: { title: 'Bodyweight sheet', layout: ['Title Bodyweight + latest date', 'Big rolling number, change in this period', 'Range 30D / 90D / 1Y / All', 'Sparkline (tap: Trend)', 'Goal weight row', 'Pace card (21-day slope, aim sheet)', 'Weekly average chart, last 8 weeks', 'History (30 newest, delete)', 'Primary LOG BODYWEIGHT'], states: ['Populated', 'No weigh-ins (pace card asks for more entries)'] } },
    notes: { copied: ['Sheet order, range switch, pace rules (needs 3 entries over 7 days), aim ranges, ruler log sheet'], changed: ['Ruler is a range slider with step buttons', 'kg only'] },
  });
  P2.registerScreen({
    id: 'timeline', group: 'library', label: 'Timeline (photos / muscle map)', states: [{ id: 'muscle', label: 'Muscle map' }, { id: 'photos', label: 'Photos' }, { id: 'photos-empty', label: 'Photos (none yet)' }],
    enter: function (s) { boot(); st.tl = s === 'muscle' ? 'muscle' : 'photos'; if (s === 'photos-empty') pg.noPhotos = true; P2.go('progress', {}); P2.pgGo('timeline'); },
    ref: { imgs: [{ src: 'reference/11-body.png', cap: 'Timeline, muscle map mode' }], spec: { title: 'Timeline photos mode', layout: ['Header TIMELINE + count', 'Segmented Photos / Muscle map', 'Hero before/after + Compare', 'Remind me interval chips', 'Rail of days with front / side / back tiles', 'Sticky ADD TODAY\'S PHOTOS'], states: ['Empty (ghost pose tiles)', 'Populated'] } },
    notes: { copied: ['Two modes, group-every chips, dashed rail with gap labels, legend, one figure pair per window', 'Photos: hero, reminder chips, pose tiles, add / delete'], changed: ['Photos are tinted placeholder tiles (no camera)'] },
  });
  P2.registerScreen({
    id: 'compare', group: 'library', label: 'Compare (before / after)', states: [],
    enter: function () { boot(); st.cmp = { from: 0, to: 3, pose: 'front' }; P2.go('progress', {}); P2.pgGo('timeline'); st.tl = 'photos'; P2.render(); P2.pgGo('compare'); },
    ref: { imgs: [], spec: { title: 'Compare', layout: ['Header COMPARE + share', 'Pose segmented (only shared poses)', 'Two photos with dates', 'N days apart + weight delta', 'From / To date chips'], states: ['Needs 2 entries'] } },
    notes: { copied: ['Defaults oldest vs newest, shared poses only, days apart and weight delta'], changed: ['No pinch zoom (placeholder tiles)'] },
  });
})();
