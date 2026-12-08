/* History (study B section 6), Day sheet (A section 1.3), logged Workout view, and the fix-a-logged-set sheets. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, L = P2.L, F = P2.fmt, esc = P2.esc, ic = P2.icon, W = P2.W;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function sessionById(id) { return Dt.S.history.filter(function (s) { return s.id === id; })[0]; }
  function inMonth(m) { return Dt.S.history.filter(function (s) { return s.date.slice(0, 7) === m; }).sort(function (a, b) { return b.ts - a.ts; }); }
  function addMonth(m, n) { var y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + n; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return y + '-' + (mo < 9 ? '0' : '') + (mo + 1); }
  function timeStr(sec) { var m = Math.round(sec / 60), h = Math.floor(m / 60); return h ? h + 'h ' + (m % 60 < 10 ? '0' : '') + (m % 60) : m + 'm'; }
  function tot(list) { var o = { n: list.length, sec: 0, sets: 0, vol: 0 }; list.forEach(function (s) { o.sec += s.durationSec; o.sets += s.setCount; o.vol += s.volume; }); return o; }
  function topSet(e) {
    var best = null; e.sets.forEach(function (s) { if ((!s.kind || s.kind === 'working') && (!best || (s.weight || 0) > (best.weight || 0) || ((s.weight || 0) === (best.weight || 0) && s.reps > best.reps))) best = s; });
    return best ? (best.weight ? F.num(best.weight) + ' kg × ' + best.reps : best.reps + (Dt.ex[e.exId].type === 'time' ? ' s' : ' reps')) : '';
  }
  function isPr(s, exId) { return (s.prList || []).some(function (p) { return p.exId === exId; }); }
  function wsets(e) { return e.sets.filter(function (x) { return !x.kind || x.kind === 'working'; }).length; }

  /* ---------------- History ---------------- */
  function calendar(m, list) {
    var y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1, first = y + '-' + m.slice(5, 7) + '-01', off = D.dow(first), days = new Date(y, mo + 1, 0).getDate(), cells = '', i;
    var trained = {}; list.forEach(function (s) { trained[s.date] = 1; }); Object.keys(Dt.S.checkins).forEach(function (k) { if (k.slice(0, 7) === m && Dt.S.checkins[k]) trained[k] = 1; });
    for (i = 0; i < off; i++) cells += '<span class="cal-c empty"></span>';
    for (i = 1; i <= days; i++) {
      var d = m + '-' + (i < 10 ? '0' : '') + i, fut = d > Dt.S.today, tod = d === Dt.S.today;
      cells += fut ? '<span class="cal-c fut" aria-hidden="true">' + i + '</span>' : '<button class="cal-c' + (trained[d] ? ' on' : '') + (tod ? ' today' : '') + '" data-a="cal-day" data-date="' + d + '" aria-label="' + D.long(d) + (trained[d] ? ', trained' : '') + '">' + i + '</button>';
    }
    return '<div class="cal"><div class="cal-w">' + D.DAYS.map(function (x) { return '<span>' + x.charAt(0) + '</span>'; }).join('') + '</div><div class="cal-g">' + cells + '</div></div>';
  }
  function wcard(s) {
    var show = s.exercises.slice(0, 4), more = s.exercises.length - show.length, dd = D.parse(s.date);
    return '<button class="card wcard" data-a="open-workout" data-sid="' + s.id + '"><div class="wdate"><span>' + D.DAYS[D.dow(s.date)].toUpperCase() + '</span><b>' + dd.getDate() + '</b></div><div class="grow"><div class="wt"><b>' + esc(s.name) + '</b>' +
      (s.prs ? '<span class="pr-chip">' + ic('trophy', 12) + s.prs + '</span>' : '') + '</div><div class="wm">' + s.exercises.length + ' exercises · ' + s.setCount + ' sets · ' + F.vol(s.volume) + '</div><div class="wm2">' + ic('time-outline', 13) + ' ' + Math.round(s.durationSec / 60) + ' min</div>' +
      '<div class="wlines">' + show.map(function (e) { return '<div class="wl"><span class="c">' + wsets(e) + '×</span><span class="n">' + esc(Dt.ex[e.exId].name) + '</span>' + (isPr(s, e.exId) ? '<span class="pr-badge">PR</span>' : '') + '<span class="t">' + esc(topSet(e)) + '</span></div>'; }).join('') + (more > 0 ? '<div class="wl more">+' + more + ' more</div>' : '') + '</div></div></button>';
  }
  P2.routes.history = {
    chrome: 'full',
    render: function () {
      var m = L.st.histMonth, list = inMonth(m), t = tot(list), prevT = tot(inMonth(addMonth(m, -1))), cur = Dt.S.today.slice(0, 7), mo = +m.slice(5, 7) - 1;
      var dn = t.n - prevT.n, delta = prevT.n || t.n ? '<span class="dlt ' + (dn >= 0 ? 'up' : 'dn') + '">' + ic(dn >= 0 ? 'arrow-up' : 'arrow-down', 11) + Math.abs(dn) + '</span>' : '';
      var vp = F.volParts(t.vol);
      return L.hdr('History', { sub: 'Profile' }) + '<div class="scroll" id="hist-swipe">' +
        '<div class="card month-card"><div class="m-nav"><button class="round-btn sm" data-a="hist-month" data-d="-1" aria-label="Previous month">' + ic('chevron-back', 18) + '</button><b>' + MONTHS[mo] + ' ' + m.slice(0, 4) + '</b>' +
        '<button class="round-btn sm" data-a="hist-month" data-d="1" aria-label="Next month"' + (m >= cur ? ' disabled' : '') + '>' + ic('chevron-forward', 18) + '</button></div>' +
        '<div class="m-stats"><div><div class="k">WORKOUTS</div><div class="v">' + t.n + delta + '</div></div><div><div class="k">TIME</div><div class="v">' + (t.sec ? timeStr(t.sec) : '0m') + '</div></div><div><div class="k">SETS</div><div class="v">' + t.sets + '</div></div><div><div class="k">VOLUME</div><div class="v">' + vp[0] + '<small> ' + vp[1] + '</small></div></div></div>' +
        calendar(m, list) + '</div>' +
        (list.length ? '<div class="sec-lbl" style="margin-top:20px">' + list.length + (list.length === 1 ? ' WORKOUT' : ' WORKOUTS') + '</div>' + list.map(wcard).join('') :
          L.empty('calendar-outline', 'No workouts this month', 'Swipe sideways or use the arrows to see other months.')) + '</div>';
    },
    after: function (el) {
      var sc = el.querySelector('#hist-swipe'), x0 = null, y0 = 0, t0 = 0;
      if (!sc) return;
      sc.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); });
      sc.addEventListener('pointerup', function (e) {
        if (x0 === null) return; var dx = e.clientX - x0, dy = e.clientY - y0, v = Math.abs(dx) / Math.max(1, Date.now() - t0) * 1000; x0 = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && v > 300) step(dx < 0 ? 1 : -1);
      });
    },
  };
  P2.routeScreen.history = function () { return { id: 'history' }; };
  function step(d) { var m = addMonth(L.st.histMonth, d); if (m > Dt.S.today.slice(0, 7)) return; L.st.histMonth = m; P2.render(); }
  P2.A['hist-month'] = function (el) { step(+el.getAttribute('data-d')); };
  P2.A['open-history'] = function () { L.open('history', {}); };
  P2.A['open-workout'] = function (el) { L.open('workout', { sid: el.getAttribute('data-sid') }); };

  /* ---------------- Workout view ---------------- */
  P2.routes.workout = {
    chrome: 'full',
    render: function (p) {
      var s = sessionById(p.sid);
      if (!s) return L.hdr('Workout') + '<div class="scroll">' + L.empty('help-circle-outline', 'Workout not found', 'It may have been deleted.') + '</div>';
      var right = '<div class="hdr-actions">' + L.rbtn('ellipsis-horizontal', 'sess-menu', 'More options', 'data-sid="' + s.id + '"', 'sm') + '</div>';
      var cards = s.exercises.map(function (e, k) {
        var n = 0, rows = e.sets.map(function (x) {
          var w = !x.kind || x.kind === 'working', lab = w ? ++n : (x.kind === 'warmup' ? 'W' : x.kind.charAt(0).toUpperCase());
          return '<div class="wv-set"><span class="b' + (w ? '' : ' k') + '">' + lab + '</span><span class="grow">' + (x.weight ? F.num(x.weight) + ' kg × ' : '') + x.reps + (Dt.ex[e.exId].type === 'time' ? ' s' : '') + '</span>' + (w && s.prList && s.prList.some(function (q) { return q.exId === e.exId && q.weight === x.weight && q.reps === x.reps; }) ? '<span class="pr-badge">PR</span>' : '') + '</div>';
        }).join('');
        return '<div class="card dcard wv-ex"><button class="wv-h" data-a="edit-logged" data-sid="' + s.id + '" data-ei="' + k + '" aria-label="Edit ' + esc(Dt.ex[e.exId].name) + '">' + W.art(e.exId, 40, { static: true }) + '<span class="grow"><b>' + esc(Dt.ex[e.exId].name) + '</b><span class="s">' + wsets(e) + ' sets · ' + F.vol(e.sets.reduce(function (a, x) { return a + (!x.kind || x.kind === 'working' ? (x.weight || 0) * x.reps : 0); }, 0)) + '</span></span>' + (isPr(s, e.exId) ? '<span class="pr-chip">' + ic('trophy', 12) + 'PR</span>' : '') + ic('create-outline', 18) + '</button>' + rows + '</div>';
      }).join('');
      return L.hdr(s.name, { sub: D.long(s.date), right: right }) + '<div class="scroll"><div class="tile4"><div class="tile"><div class="k">EXERCISES</div><div class="v">' + s.exercises.length + '</div></div><div class="tile"><div class="k">SETS</div><div class="v">' + s.setCount + '</div></div>' +
        '<div class="tile"><div class="k">VOLUME</div><div class="v">' + F.vol(s.volume) + '</div></div><div class="tile"><div class="k">TIME</div><div class="v">' + Math.round(s.durationSec / 60) + 'm</div></div></div>' +
        (s.prs ? '<div class="card dcard banner pr"><span class="grow">' + ic('trophy', 16) + ' ' + F.plural(s.prs, 'personal record') + ' in this workout</span></div>' : '') +
        '<p class="hint" style="margin:10px 2px">Tap an exercise to fix its sets.</p>' + cards + '</div>';
    },
  };
  P2.routeScreen.workout = function () { return { id: 'workout' }; };

  /* ---------------- session menu / rename / length / delete ---------------- */
  P2.A['sess-menu'] = function (el) { P2.sheet.open('sessMenu', { sid: el.getAttribute('data-sid') }); };
  P2.sheetDefs.sessMenu = function (p) {
    var s = sessionById(p.sid), a = 'data-sid="' + p.sid + '"';
    return { title: esc(s.name), sub: D.long(s.date),
      body: W.sheetRow('play-forward-outline', 'Continue', 'Reopen it as in progress', 'sess-continue', a) + W.sheetRow('create-outline', 'Rename', '', 'sess-rename', a) + W.sheetRow('image-outline', 'Share on a photo', '', 'rt-shared') + W.sheetRow('copy-outline', 'Copy as text', '', 'sess-copy', a) +
        W.sheetRow('time-outline', 'Workout length', Math.round(s.durationSec / 60) + ' min', 'sess-len', a) + '<button class="opt danger" data-a="sess-delete" ' + a + '><span class="row-ico">' + ic('trash-outline', 20) + '</span><span class="grow"><div class="ot">Delete workout</div></span></button>' };
  };
  P2.A['sess-continue'] = function () { P2.sheet.closeAll(true); P2.toast({ title: 'Continue', sub: 'Reopens the session with its sets (after you confirm)', icon: 'play-forward' }); };
  P2.A['sess-copy'] = function (el) {
    var s = sessionById(el.getAttribute('data-sid')); P2.sheet.close();
    P2.toast({ title: 'Copied as text', sub: s.name + ' · ' + s.exercises.length + ' exercises', icon: 'copy-outline' });
  };
  P2.A['sess-rename'] = function (el) {
    var s = sessionById(el.getAttribute('data-sid')); P2.sheet.close();
    L.prompt({ title: 'Workout name', hint: 'e.g. Legs, Push, Full body', value: s.name, fn: function (v) { s.name = v; P2.render(); } });
  };
  var lenDraft = null;
  P2.A['sess-len'] = function (el) { var s = sessionById(el.getAttribute('data-sid')); lenDraft = { sid: s.id, min: Math.round(s.durationSec / 60) }; P2.sheet.replace('sessLen', {}); };
  P2.A['len-step'] = function (el) { lenDraft.min = Math.max(1, Math.min(600, lenDraft.min + (+el.getAttribute('data-d')))); P2.sheet.render(); };
  P2.A['len-save'] = function () { sessionById(lenDraft.sid).durationSec = lenDraft.min * 60; P2.sheet.close(); P2.render(); };
  P2.sheetDefs.sessLen = function () {
    return { title: 'Workout length', sub: 'Fix it if you forgot to stop the timer.', body: '<div class="stepper-big"><button class="round-btn" data-a="len-step" data-d="-5" aria-label="Five minutes less">' + ic('remove', 22) + '</button><div class="val">' + lenDraft.min + '<small>minutes</small></div><button class="round-btn" data-a="len-step" data-d="5" aria-label="Five minutes more">' + ic('add', 22) + '</button></div>' +
      '<div class="preset-row">' + [-1, 1].map(function (d) { return L.chip((d > 0 ? '+' : '') + d + ' min', false, 'len-step', 'data-d="' + d + '"'); }).join('') + '</div>', foot: '<button class="btn btn-primary btn-block" data-a="len-save">Save</button>' };
  };
  P2.A['sess-delete'] = function (el) {
    var id = el.getAttribute('data-sid'); P2.sheet.close();
    L.confirm({ title: 'Delete workout?', body: 'This workout and all its sets will be removed from your history.', label: 'Delete workout', danger: true, fn: function () {
      var s = sessionById(id), i = Dt.S.history.indexOf(s); Dt.S.history.splice(i, 1); P2.sheet.closeAll(true);
      if (P2.view.name === 'workout') L.back(); else P2.render();
      P2.toast({ title: 'Workout deleted', sub: s.name, icon: 'trash', undo: function () { Dt.S.history.splice(i, 0, s); P2.render(); } });
    } });
  };

  /* ---------------- fix a logged exercise ---------------- */
  P2.A['edit-logged'] = function (el) { P2.sheet.open('editLogged', { sid: el.getAttribute('data-sid'), ei: +el.getAttribute('data-ei') }); };
  function lg(fn) { return function (el) { var p = P2.sheet.top().props, s = sessionById(p.sid), e = s.exercises[p.ei]; fn(e, el, s, p); Dt.tally(s); P2.sheet.render(); P2.render(); }; }
  P2.A['lg-reps'] = lg(function (e, el) { var x = e.sets[+el.getAttribute('data-k')], st = Dt.ex[e.exId].type === 'time' ? 5 : 1; x.reps = Math.max(1, Math.min(300, x.reps + (+el.getAttribute('data-d')) * st)); });
  P2.A['lg-weight'] = lg(function (e, el) { var x = e.sets[+el.getAttribute('data-k')]; x.weight = Math.max(0, Math.round(((x.weight || 0) + (+el.getAttribute('data-d')) * (Dt.ex[e.exId].jump || 2.5)) * 100) / 100); });
  P2.A['lg-del'] = lg(function (e, el) { if (e.sets.length > 1) e.sets.splice(+el.getAttribute('data-k'), 1); });
  P2.A['lg-add'] = lg(function (e) { var l = e.sets[e.sets.length - 1]; e.sets.push({ reps: l.reps, weight: l.weight, kind: 'working', done: true }); });
  P2.A['lg-drop'] = function () {
    var p = P2.sheet.top().props; P2.sheet.close();
    L.confirm({ title: 'Delete this entry?', body: Dt.ex[sessionById(p.sid).exercises[p.ei].exId].name + ' leaves this workout.', label: 'Delete entry', danger: true, fn: function () {
      var s = sessionById(p.sid); s.exercises.splice(p.ei, 1); Dt.tally(s);
      if (!s.exercises.length) { Dt.S.history.splice(Dt.S.history.indexOf(s), 1); P2.sheet.closeAll(true); if (P2.view.name === 'workout') return L.back(); }
      P2.sheet.closeAll(true); P2.render();
    } });
  };
  P2.sheetDefs.editLogged = function (p) {
    var s = sessionById(p.sid), e = s.exercises[p.ei], ex = Dt.ex[e.exId]; if (!e) return { title: 'Edit', body: '' };
    var n = 0, rows = e.sets.map(function (x, k) {
      var w = !x.kind || x.kind === 'working', lab = w ? ++n : (x.kind === 'warmup' ? 'W' : x.kind.charAt(0).toUpperCase());
      return '<div class="sp-row"><span class="sp-bub k-' + (x.kind || 'working') + '">' + lab + '</span>' + L.stepper(x.reps + (ex.type === 'time' ? 's' : ''), 'lg-reps', 'data-k="' + k + '"', 'reps') +
        (ex.type === 'weight' ? L.stepper(x.weight ? F.num(x.weight) : '0', 'lg-weight', 'data-k="' + k + '"', 'weight') : '<span></span>') + '<button class="x-btn" data-a="lg-del" data-k="' + k + '" aria-label="Remove set ' + (k + 1) + '">' + ic('close', 18) + '</button></div>';
    }).join('');
    return { title: esc(ex.name), sub: D.long(s.date) + ' · ' + esc(s.name), cls: 'tall',
      body: '<div class="sp-hdr"><span>SET</span><span>' + (ex.type === 'time' ? 'TIME' : 'REPS') + '</span><span>' + (ex.type === 'weight' ? 'WEIGHT (KG)' : '') + '</span><span></span></div>' + rows + '<div class="set-foot"><button class="dash-btn" data-a="lg-add">' + ic('add', 16) + ' Add set</button></div>',
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button><button class="btn-danger-link" style="align-self:center" data-a="lg-drop">Drop exercise</button>' };
  };

  /* ---------------- Day sheet ---------------- */
  P2.sheetDefs.day = function (p) {
    var d = p.date, ss = Dt.sessionsOn(d), ex = 0, sets = 0, vol = 0, sec = 0;
    ss.forEach(function (s) { ex += s.exercises.length; sets += s.setCount; vol += s.volume; sec += s.durationSec; });
    var list = ss.map(function (s) {
      return '<div class="card day-sess"><div class="ds-h"><b>' + esc(s.name) + '</b><button class="round-btn sm" data-a="sess-rename" data-sid="' + s.id + '" aria-label="Rename workout">' + ic('create-outline', 16) + '</button>' +
        '<button class="round-btn sm" data-a="sess-menu" data-sid="' + s.id + '" aria-label="More options">' + ic('ellipsis-horizontal', 16) + '</button><button class="round-btn sm" data-a="day-open" data-sid="' + s.id + '" aria-label="Open full workout">' + ic('expand-outline', 16) + '</button></div>' +
        s.exercises.map(function (e, k) {
          return '<button class="ov-row" style="min-height:44px;padding:6px 0" data-a="edit-logged" data-sid="' + s.id + '" data-ei="' + k + '">' + W.art(e.exId, 36, { static: true }) + '<span class="grow"><div style="font-size:13.5px;font-weight:700">' + esc(Dt.ex[e.exId].name) + (isPr(s, e.exId) ? ' <span class="pr-badge">PR</span>' : '') + '</div><div class="hint">' + esc(L.setLine(e.sets)) + '</div></span></button>';
        }).join('') + '</div>';
    }).join('');
    return {
      title: D.long(d), cls: 'tall',
      body: '<div class="tile4"><div class="tile"><div class="k">EXERCISES</div><div class="v">' + ex + '</div></div><div class="tile"><div class="k">SETS</div><div class="v">' + sets + '</div></div>' +
        '<div class="tile"><div class="k">VOLUME</div><div class="v">' + F.vol(vol) + '</div></div><button class="tile" data-a="day-len" data-sid="' + (ss[0] ? ss[0].id : '') + '"' + (ss.length ? '' : ' disabled') + '><div class="k">TIME</div><div class="v">' + Math.round(sec / 60) + 'm</div></button></div>' +
        (ss.length ? '<p class="hint" style="margin-top:10px">Tap an exercise or the time to fix it.</p>' + list : '<div class="empty">Rest day, nothing logged.</div>'),
      foot: d > Dt.S.today ? '' : '<button class="btn btn-ghost btn-block" data-a="log-workout" data-date="' + d + '">Log a workout</button>',
    };
  };
  P2.A['day-open'] = function (el) { var sid = el.getAttribute('data-sid'); P2.sheet.closeAll(true); L.open('workout', { sid: sid }); };
  P2.A['day-len'] = function (el) { var sid = el.getAttribute('data-sid'); if (sid) P2.A['sess-len']({ getAttribute: function () { return sid; } }); };

  /* ---------------- Registry ---------------- */
  P2.registerScreen({
    id: 'history', group: 'library', label: 'History (month log)',
    states: [{ id: 'nov', label: 'This month (with workouts)' }, { id: 'oct', label: 'Previous month' }, { id: 'empty', label: 'Empty month' }, { id: 'first', label: 'No history at all' }],
    enter: function (st) {
      L.land('history', {}, st === 'first' ? 'first' : 'planned');
      L.st.histMonth = st === 'oct' ? '2026-10' : st === 'empty' ? '2026-09' : '2026-11'; P2.render();
    },
    ref: { spec: {
      title: 'History (the file named 05-history is the exercise detail screen)',
      layout: ['Header "History" with eyebrow "Profile"', 'Month card: previous / next arrows (next disabled on the current month), month and year, WORKOUTS (with delta vs last month), TIME, SETS, VOLUME', 'Month calendar: weekday initials, trained days filled, today ringed, future days inert, tap a past day for the Day sheet',
        'Label "N WORKOUTS", then workout cards newest first: date block, name, "N exercises · N sets · volume", PR chip, minutes, up to 4 "3× name [PR] top set" lines and "+N more"', 'Tap a card for the full Workout view'],
      states: ['Month with workouts', 'Empty month: calendar icon, "No workouts this month", "Swipe sideways or use the arrows to see other months."', 'Horizontal swipe changes month'],
    } },
    notes: {
      copied: ['Month card stats, delta arrows, calendar rules, workout card anatomy (date block, PR chip, 4 lines + "+N more") and the empty copy.', 'Horizontal swipe (velocity above 300 px/s) changes month and cannot pass the current one.'],
      changed: ['No heart-rate or GPS thumbnails; none of those are logged here.', 'Our light cards and indigo fills; one column only.'],
    },
  });
  P2.registerScreen({
    id: 'workout', group: 'library', label: 'Logged workout view',
    states: [{ id: 'view', label: 'Push, with PRs' }, { id: 'menu', label: 'Options menu' }, { id: 'edit', label: 'Fix an exercise sheet' }, { id: 'length', label: 'Workout length sheet' }],
    enter: function (st) {
      L.land('history', {}); L.st.histMonth = '2026-11';
      var s = Dt.S.history.slice().sort(function (a, b) { return b.ts - a.ts; })[0];
      P2.go('workout', { sid: s.id }, { anim: 'fade' });
      if (st === 'menu') P2.sheet.open('sessMenu', { sid: s.id });
      if (st === 'edit') P2.sheet.open('editLogged', { sid: s.id, ei: 0 });
      if (st === 'length') P2.A['sess-len']({ getAttribute: function () { return s.id; } });
    },
    ref: { spec: {
      title: 'Logged workout view (reconstructed from the study)',
      layout: ['Back, workout name, long date, "..." menu', 'Tiles: EXERCISES, SETS, VOLUME, TIME', 'Per exercise: art, name, set count and volume, PR chip; one row per set (number or W, weight × reps, PR badge)', 'Menu: Continue, Rename, Share on a photo, Copy as text, Workout length, Delete workout (confirm)'],
      states: ['Tap an exercise to fix reps and weight, add or remove sets, or drop the exercise (confirm)'],
    } },
    notes: { copied: ['Menu items, delete confirm copy and the fix-a-set sheet (steppers, Add set, Drop exercise).'], changed: ['Share on a photo and Continue are toasts; no session-photo sticker editor.'] },
  });
  P2.registerScreen({
    id: 'day-sheet', group: 'library', label: 'Day sheet (calendar / heatmap tap)',
    states: [{ id: 'workout', label: 'Day with a workout' }, { id: 'rest', label: 'Rest day, nothing logged' }],
    enter: function (st) {
      P2.enterScenario('planned', 'home');
      P2.sheet.open('day', { date: st === 'rest' ? '2026-11-15' : '2026-11-16' });
    },
    ref: { spec: {
      title: 'Day sheet (no screenshot)', layout: ['Long date title', 'Tiles EXERCISES, SETS, VOLUME, TIME (time is tappable)', 'Hint "Tap an exercise or the time to fix it."', 'Per session: name with pencil, "..." menu, full-view arrows, exercise rows', 'Ghost "LOG A WORKOUT" (not for future days)'],
      states: ['With workouts', 'Rest day, nothing logged'],
    } },
    notes: { copied: ['Everything above, including empty copy "Rest day, nothing logged."'], changed: ['Check-in pill (sleep / energy stars) is not built.'] },
  });
})();
(function () {
  'use strict';
  var P2 = window.P2;
  P2.A['cal-day'] = function (el) { P2.sheet.open('day', { date: el.getAttribute('data-date') }); };
})();
