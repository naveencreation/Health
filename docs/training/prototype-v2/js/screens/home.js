/* Home / "Today" (study A section 1), Start sheet (section 2) and the sheets hanging off Home. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, esc = P2.esc, ic = P2.icon, W = P2.W, F = P2.fmt;

  function routineMuscles(r) {
    var seen = {}, out = [];
    r.items.forEach(function (i) { var p = Dt.ex[i.ex].p; if (!seen[p]) { seen[p] = 1; out.push(p); } });
    return out;
  }

  /* ---- Hero state table (1.2) ---- */
  function heroState() {
    var S = Dt.S, t = Dt.todaysRoutines();
    if (t.ids.length) {
      if (!t.pending.length) {
        var rd = Dt.routine(t.ids[t.ids.length - 1]);
        return { key: 'done', routine: rd, check: true, eyebrow: "TODAY'S ROUTINE", title: rd.name, sub: 'Done for today · nice work', btn: 'Train again', btnCls: 'btn-muted', act: 'hero-start', menu: false, muscles: routineMuscles(rd) };
      }
      var r = Dt.routine(t.pending[0]);
      var extra = t.ids.length > 1 ? ' · ' + (t.ids.indexOf(r.id) + 1) + ' of ' + t.ids.length + ' today' : '';
      return { key: 'planned', routine: r, eyebrow: "TODAY'S ROUTINE", title: r.name, sub: r.items.length + ' exercises' + extra, btn: 'Start workout', btnCls: 'btn-primary', act: 'hero-start', menu: true, muscles: routineMuscles(r) };
    }
    var nextDay = null;
    if (Dt.hasPlan() && !Dt.sessionsOn(S.today).length) {
      for (var i = 1; i <= 7; i++) { var d = D.add(S.today, i); if (Dt.planFor(d).length) { nextDay = d; break; } }
    }
    if (nextDay) {
      var nr = Dt.routine(Dt.planFor(nextDay)[0]);
      return { key: 'rest', rest: true, eyebrow: 'WEEKLY PLAN', title: 'Rest day', sub: 'Next: ' + nr.name + ' · ' + D.DAYL[D.dow(nextDay)], btn: 'Train anyway', btnCls: 'btn-muted', act: 'hero-anyway', menu: false, muscles: [] };
    }
    var f = Dt.suggestedFocus();
    var n = Math.min(6, Dt.exercises.filter(function (e) { return f.muscles.indexOf(e.p) >= 0 && e.type !== 'time'; }).length);
    return {
      key: f.has ? 'focus' : 'first', eyebrow: "TODAY'S FOCUS", title: f.label, focus: f,
      sub: f.has ? Dt.muscleList(f.muscles.slice(0, 3)) + ' · ' + n + ' exercises' : 'Pick your muscles and log your first session',
      btn: 'Start workout', btnCls: 'btn-primary', act: 'hero-focus', menu: false, muscles: f.muscles,
    };
  }

  function weekStrip() {
    var S = Dt.S, ws = D.weekStart(S.today), html = '';
    for (var i = 0; i < 7; i++) {
      var d = D.add(ws, i), sess = Dt.sessionsOn(d), off = S.daysOff[d], chk = S.checkins[d];
      var isToday = d === S.today, fut = d > S.today, cls = [], inner = '';
      if (isToday) cls.push('today');
      if (fut) cls.push('future');
      if (sess.length) { cls.push('done'); inner = ic('checkmark', 18); }
      else if (chk) { cls.push('checked'); inner = ic('checkmark', 18); }
      else if (off) { cls.push('off'); inner = ic({ Illness: 'thermometer-outline', Travel: 'airplane-outline', Injury: 'bandage-outline', Rest: 'bed-outline' }[off] || 'bed-outline', 16); }
      else if (Dt.hasPlan() && !Dt.planFor(d).length) { cls.push('rest'); inner = ic('bed-outline', 16); }
      html += '<button class="wk-col ' + cls.join(' ') + '" data-a="week-day" data-lp="week-lp" data-date="' + d + '" aria-label="' + D.long(d) + (sess.length ? ', trained' : '') + '">' +
        '<span class="wk-lbl">' + D.DAYS[i].charAt(0) + '</span><span class="wk-dot">' + inner + '</span></button>';
    }
    return '<div class="card week-card">' + html + '</div>';
  }

  function routinesStrip() {
    var list = Dt.routines.slice().sort(function (a, b) { return (Dt.routineLast(b.id) || '').localeCompare(Dt.routineLast(a.id) || ''); });
    if (!list.length) return '';
    return '<div class="sec-head"><span class="h-section">Routines</span><button class="link-pill" data-a="open-routines">See all ' + ic('chevron-forward', 12) + '</button></div>' +
      '<div class="routine-strip">' + list.map(function (r) { return P2.L.folder(r, false); }).join('') + '</div>';
  }

  function heatmap() {
    var S = Dt.S, ws = D.weekStart(S.today), cols = '';
    for (var w = 11; w >= 0; w--) {
      var start = D.add(ws, -7 * w), cells = '';
      for (var i = 0; i < 7; i++) {
        var d = D.add(start, i), sess = Dt.sessionsOn(d), vol = sess.reduce(function (n, s) { return n + s.volume; }, 0);
        var lv = !sess.length && !S.checkins[d] ? 0 : vol < 1 ? 1 : vol < 4000 ? 1 : vol < 5000 ? 2 : vol < 7000 ? 3 : 4;
        cells += '<button class="heat-cell' + (lv ? ' l' + lv : '') + (d > S.today ? ' future' : '') + '" data-a="heat-day" data-date="' + d + '" aria-label="' + D.long(d) + '"></button>';
      }
      cols += '<div class="heat-col">' + cells + '</div>';
    }
    var total = S.history.filter(function (h) { return h.date >= D.add(ws, -77); }).length;
    return '<div class="sec-head"><span class="eyebrow">Activity</span><button class="link-pill" data-a="tab" data-id="progress">See all ' + ic('chevron-forward', 12) + '</button></div>' +
      '<div class="card heat"><div class="heat-grid" data-draw>' + cols + '</div><div class="heat-foot"><span>Last 12 weeks</span><span>' + total + ' sessions</span></div></div>';
  }

  function recommended() {
    var f = Dt.suggestedFocus();
    var pool = Dt.exercises.filter(function (e) { return f.muscles.indexOf(e.p) >= 0 && e.type !== 'time'; });
    pool.sort(function (a, b) { return rank(b) - rank(a); });
    function rank(e) { return (Dt.S.favs[e.id] ? 2 : 0) + (Dt.histFor(e.id).length ? 1 : 0); }
    pool = pool.slice(0, 8);
    if (!pool.length) return '';
    return '<div class="sec-head"><span class="eyebrow">Recommended</span><button class="link-pill" data-a="tab" data-id="library">See all ' + ic('chevron-forward', 12) + '</button></div>' +
      '<div class="rec-strip">' + pool.map(function (e) {
        return '<button class="card rec-tile" data-a="open-exercise" data-id="' + e.id + '">' + W.art(e.id, 114, { static: true }).replace('width:114px;height:114px', 'width:100%;height:88px') + '<div class="nm">' + esc(e.name) + '</div></button>';
      }).join('') + '</div>';
  }

  function folders() {
    function f(icon, t, s, tt, act) { return '<button class="card folder" data-a="' + (act || 'soon') + '" data-t="' + tt + '"><span class="ico">' + ic(icon, 20) + '</span><b>' + t + '</b><span>' + s + '</span></button>'; }
    return '<div class="folder-row">' + f('albums-outline', 'Routines', Dt.routines.length + (Dt.routines.length === 1 ? ' routine' : ' routines'), 'Routines', 'open-routines') + f('calculator-outline', 'Tools', '10 calculators', 'Tools') + f('journal-outline', 'Journal', 'No notes', 'Journal') + '</div>';
  }

  function heroHtml(h) {
    var ey = (h.check ? '<span class="badge-check">' + ic('checkmark', 13) + '</span>' : h.rest ? '<span style="color:var(--protein-dark)">' + ic('bed-outline', 18) + '</span>' : '') +
      '<span class="eyebrow">' + h.eyebrow + '</span>';
    var fig = h.muscles.length ? '<span class="fig">' + W.fig(h.muscles, 124, ['front']) + '</span>' : '';
    var miniFig = h.muscles.length && !h.rest ? W.fig(h.muscles, 38, ['front', 'back']) : '';
    return '<section class="card hero ' + h.key + '" data-hero="' + h.key + '"><span class="deco1"></span><span class="deco2"></span>' + fig +
      '<div class="hero-eyebrow">' + ey + '</div><h2 class="hero-title">' + esc(h.title) + '</h2>' +
      '<div class="hero-sub">' + miniFig + '<span>' + esc(h.sub) + '</span></div>' +
      '<div class="hero-btns"><button class="btn ' + h.btnCls + '" data-a="' + h.act + '" data-morph="hero">' + ic('play', 18) + h.btn + '</button>' +
      (h.menu ? '<button class="round-btn" data-a="plan-menu" aria-label="Today\'s plan menu">' + ic('ellipsis-horizontal', 22) + '</button>' : '') + '</div></section>';
  }

  P2.routes.home = {
    chrome: 'tab',
    render: function () {
      var S = Dt.S, h = heroState(), ws = Dt.weekStats(), vp = F.volParts(ws.volume);
      return '<div class="scroll" data-stagger="6">' +
        '<div class="topbar"><div><div class="eyebrow">Today</div><div class="date">' + D.long(S.today) + '</div></div>' +
        '<button class="streak-pill" data-a="tab" data-id="progress" data-streak="' + Dt.streak() + '" aria-label="Streak ' + Dt.streak() + ' days">' + ic('flame', 18) + '<span data-roll="home-streak">' + Dt.streak() + '</span></button></div>' +
        heroHtml(h) + weekStrip() +
        '<div class="sec-head"><span class="h-section" style="color:var(--text-secondary);font-weight:700">This week</span></div>' +
        '<div class="card week-stats">' +
        '<div class="stat"><div class="k">Volume</div><div class="v"><span data-count="' + vp[0] + '" data-dp="' + (vp[1] === 't' ? 1 : 0) + '" data-fk="hw-vol">' + vp[0] + '</span><small>' + vp[1] + '</small></div></div>' +
        '<div class="stat"><div class="k">Sets</div><div class="v" data-count="' + ws.sets + '" data-fk="hw-sets">' + ws.sets + '</div></div>' +
        '<div class="stat"><div class="k">PRs</div><div class="v" data-count="' + ws.prs + '" data-fk="hw-prs">' + ws.prs + '</div></div>' +
        '<button class="ring-wrap" data-a="goal-sheet" aria-label="Weekly goal: ' + ws.days + ' of ' + S.weeklyGoal + ' days">' + W.ring(ws.pct, 48, 5) + '<span class="lbl">' + ws.days + '/' + S.weeklyGoal + ' days</span></button></div>' +
        routinesStrip() + heatmap() + recommended() + folders() + '</div>';
    },
  };

  /* ---- Actions ---- */
  P2.A['hero-start'] = function () {
    var t = Dt.todaysRoutines(), id = t.pending[0] || t.ids[t.ids.length - 1];
    P2.session.start({ routineId: id });
  };
  P2.A['hero-anyway'] = function () { P2.sheet.open('start', {}); };
  P2.A['hero-focus'] = function () { P2.train.open({ step: 1, selected: Dt.suggestedFocus().muscles }); };
  P2.A['plan-menu'] = function () { P2.sheet.open('planMenu', {}); };
  P2.A['goal-sheet'] = function () { P2.sheet.open('weeklyGoal', {}); };
  P2.A['open-routines'] = function () { P2.L.open('routines', {}); };
  P2.A['open-exercise'] = function (el) { P2.L.open('exdetail', { id: el.getAttribute('data-id') }); };
  P2.A['heat-day'] = function (el) { var d = el.getAttribute('data-date'); if (Dt.sessionsOn(d).length) P2.sheet.open('day', { date: d }); };
  P2.A['week-lp'] = function (el) {
    var d = el.getAttribute('data-date');
    if (!Dt.sessionsOn(d).length) P2.sheet.open('dayOff', { date: d });
  };
  P2.A['week-day'] = function (el) {
    var S = Dt.S, d = el.getAttribute('data-date');
    if (Dt.sessionsOn(d).length) return P2.sheet.open('day', { date: d });
    if (S.checkins[d]) { delete S.checkins[d]; P2.render(); return P2.toast({ title: 'Check-in removed', icon: 'close-circle-outline' }); }
    if (d === S.today && !S.daysOff[d]) {
      S.checkins[d] = true; P2.render();
      return P2.toast({ title: 'Marked as trained', sub: 'Counts toward your streak and goal', icon: 'checkmark-circle', undo: function () { delete S.checkins[d]; P2.render(); } });
    }
    P2.sheet.open('dayOff', { date: d });
  };

  function moveRoutine(from, to, rid) {
    var S = Dt.S, pf = S.overrides[from], pt = S.overrides[to];
    var left = Dt.planFor(from).filter(function (x) { return x !== rid; }), arrive = Dt.planFor(to).concat([rid]);
    S.overrides[from] = left; S.overrides[to] = arrive;
    P2.sheet.closeAll(); P2.render();
    P2.toast({
      title: 'Workout moved', sub: Dt.routine(rid).name + ' → ' + (D.diff(to, S.today) === 1 ? 'Tomorrow' : D.short(to)), icon: 'swap-horizontal',
      undo: function () { pf === undefined ? delete S.overrides[from] : S.overrides[from] = pf; pt === undefined ? delete S.overrides[to] : S.overrides[to] = pt; P2.render(); },
    });
  }
  P2.A['move-to'] = function (el) { moveRoutine(Dt.S.today, el.getAttribute('data-date'), el.getAttribute('data-id')); };
  P2.A['open-move'] = function () { P2.sheet.open('moveDay', { id: Dt.todaysRoutines().pending[0] }); };
  P2.A['open-weekplan'] = function () { P2.L.open('routines', {}); };
  P2.A['set-dayoff'] = function (el) {
    var S = Dt.S, d = el.getAttribute('data-date'), kind = el.getAttribute('data-kind');
    if (kind === 'trained') { S.checkins[d] = !S.checkins[d]; if (S.checkins[d]) delete S.daysOff[d]; }
    else if (S.daysOff[d] === kind) delete S.daysOff[d];
    else { S.daysOff[d] = kind; delete S.checkins[d]; }
    P2.sheet.closeAll(); P2.render();
  };
  P2.A['goal-step'] = function (el) {
    var S = Dt.S, before = S.weeklyGoal; S.weeklyGoal = Math.max(1, Math.min(7, S.weeklyGoal + (+el.getAttribute('data-d'))));
    if (S.weeklyGoal === before) { P2.motion.limit(el); return false; }
    P2.motion.haptic('light'); P2.render();
  };
  P2.A['log-workout'] = function (el) { P2.sheet.replace('start', { date: el.getAttribute('data-date'), log: true }); };

  /* ---- Sheets ---- */
  P2.sheetDefs.planMenu = function () {
    var r = Dt.routine(Dt.todaysRoutines().pending[0]);
    if (!r) return { title: 'Plan', body: '' };
    return {
      title: esc(r.name), sub: r.items.length + ' exercises',
      body: W.sheetRow('swap-horizontal', 'Move to another day', 'Just this once; your weekly plan stays the same.', 'open-move') +
        W.sheetRow('create-outline', 'Edit', 'Change exercises, sets and notes', 'routine-edit', 'data-id="' + r.id + '"') +
        W.sheetRow('calendar-outline', 'Weekly plan', 'See which routine lands on which day', 'open-routines'),
    };
  };
  P2.sheetDefs.moveDay = function (p) {
    var S = Dt.S, rows = '';
    for (var i = 1; i <= 7; i++) {
      var d = D.add(S.today, i), ids = Dt.planFor(d);
      var det = ids.length ? ids.map(function (x) { return Dt.routine(x).name; }).join(' + ') : 'Rest day';
      rows += W.sheetRow('calendar-outline', i === 1 ? 'Tomorrow' : D.short(d), esc(det), 'move-to', 'data-date="' + d + '" data-id="' + p.id + '"');
    }
    return { title: 'Move to another day', sub: 'Just this once; your weekly plan stays the same.', body: rows };
  };
  P2.sheetDefs.weeklyGoal = function () {
    var S = Dt.S, ws = Dt.weekStats();
    return {
      title: 'WEEKLY GOAL', sub: ws.days + ' sessions logged',
      body: '<div class="stepper-big"><button class="round-btn" data-a="goal-step" data-hold data-d="-1" aria-label="Fewer">' + ic('remove', 22) + '</button><div class="val"><span data-roll="goal-val">' + S.weeklyGoal + '</span><small>sessions a week</small></div>' +
        '<button class="round-btn" data-a="goal-step" data-hold data-d="1" aria-label="More">' + ic('add', 22) + '</button></div><p class="hint" style="text-align:center">Sets your weekly goal ring. Be honest, not ambitious.</p>',
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>',
    };
  };
  P2.sheetDefs.dayOff = function (p) {
    var S = Dt.S, d = p.date, past = d <= S.today;
    function o(kind, icon, t, s) { return W.sheetRow(icon, t, s || '', 'set-dayoff', 'data-date="' + d + '" data-kind="' + kind + '"', (kind === 'trained' ? S.checkins[d] : S.daysOff[d] === kind)); }
    return {
      title: D.long(d), sub: 'Your streak and the reminder leave this day alone',
      body: (past ? o('trained', 'barbell-outline', "I trained, just didn't log it") : '') + o('Illness', 'thermometer-outline', 'Illness') + o('Travel', 'airplane-outline', 'Travel') +
        o('Injury', 'bandage-outline', 'Injury') + o('Rest', 'bed-outline', 'Rest'),
    };
  };
  /* ---- Start sheet (section 2) ---- */
  P2.A['start-routine'] = function (el) {
    var log = el.getAttribute('data-log') === '1', date = el.getAttribute('data-date');
    P2.sheet.closeAll();
    P2.session.start({ routineId: el.getAttribute('data-id'), manual: log, date: log ? date : null });
  };
  P2.A['start-pick'] = function (el) {
    var log = el.getAttribute('data-log') === '1', date = el.getAttribute('data-date');
    P2.sheet.closeAll();
    P2.train.open({ step: el.getAttribute('data-step') === '2' ? 2 : 1, selected: [], manual: log, date: log ? date : null });
  };
  P2.sheetDefs.start = function (p) {
    var S = Dt.S, log = !!p.log, date = p.date || S.today, planned = Dt.planFor(date);
    var attrs = function (id) { return 'data-id="' + id + '" data-log="' + (log ? 1 : 0) + '" data-date="' + date + '"'; };
    var html = log ? '<p class="hint" style="margin:-2px 0 10px">No timer, just fill in what you did.</p>' : '';
    planned.forEach(function (id) {
      var r = Dt.routine(id), last = Dt.routineLast(id);
      html += '<button class="opt accent" data-a="start-routine" ' + attrs(id) + '><span class="grow"><div class="eyebrow" style="color:var(--training)">' + (log ? 'PLANNED' : "TODAY'S ROUTINE") +
        '</div><div class="ot" style="font-size:18px;font-weight:800;margin-top:2px">' + esc(r.name) + '</div><div class="os">' + r.items.length + ' exercises' + (last ? ' · Done ' + Dt.relDay(last) : '') +
        '</div></span><span class="play">' + ic('play', 18) + '</span></button>';
    });
    var others = Dt.routines.filter(function (r) { return planned.indexOf(r.id) < 0; });
    if (others.length) {
      html += '<div class="sec-lbl">Your routines</div>' + others.map(function (r) {
        var last = Dt.routineLast(r.id);
        return '<button class="opt" data-a="start-routine" ' + attrs(r.id) + '><span class="grow"><div class="ot">' + esc(r.name) + '</div><div class="os">' + r.items.length + ' exercises' + (last ? ' · ' + Dt.relDay(last) : '') +
          '</div></span><span style="color:var(--text-muted)">' + ic('play-outline', 20) + '</span></button>';
      }).join('');
    }
    var sa = 'data-log="' + (log ? 1 : 0) + '" data-date="' + date + '"';
    html += '<div class="sec-lbl">Or start from</div>' + W.sheetRow('add-circle-outline', 'Pick exercises', 'Build the session one exercise at a time', 'start-pick', sa + ' data-step="2"') +
      W.sheetRow('body-outline', 'Choose a focus', 'Tap the muscles you want to train', 'start-pick', sa + ' data-step="1"');
    return { title: log ? 'Log a workout' : 'Start workout', sub: D.long(date), body: html };
  };

  /* ---- Registry entries ---- */
  var IMG = '../prototype-v2/reference/';
  P2.registerScreen({
    id: 'home', group: 'core', label: 'Home / Today',
    states: [
      { id: 'planned', label: 'Routine planned' }, { id: 'done', label: 'Routine done' }, { id: 'rest', label: 'Rest day' },
      { id: 'noplan', label: 'No plan, has history' }, { id: 'first', label: 'First run' },
    ],
    enter: function (st) { P2.enterScenario(st || 'planned', 'home'); },
    ref: { imgs: [{ src: 'reference/01-home.png', cap: 'Home, "done today" hero' }, { src: 'reference/store-01-hero.jpg', cap: 'Store hero shot' }] },
    notes: {
      copied: ['Block order: date + streak pill, hero, week strip, This week stats + goal ring, Routines, Activity, Recommended, folder trio.', 'All five hero states and their eyebrow / title / subtitle / button copy.',
        'Hero "..." menu: Move to another day (7-day list, Undo toast), Edit, Weekly plan.', 'Week strip tap / long-press rules and the Day sheet, Day-off sheet and Weekly goal sheet.', 'Centre play button: tap starts today\'s routine, long-press opens the Start sheet.'],
      changed: ['Light cream surfaces, indigo training accent and 10px hairline cards instead of the dark sand theme.', 'No dotted page pattern, no glass blur nav: a flat hairline pill keeps to our no-shadow rule.',
        'Hero art is our own body map highlighting the routine muscles rather than a runner illustration.', 'Steps, nutrition, recovery and routes blocks are left out: they belong to other Calorify modules.'],
    },
  });
  P2.registerScreen({
    id: 'start-sheet', group: 'core', label: 'Start sheet',
    states: [{ id: 'start', label: 'Start workout' }, { id: 'log', label: 'Log a workout (past day)' }],
    enter: function (st) {
      P2.enterScenario('planned', 'home');
      P2.sheet.open('start', st === 'log' ? { date: D.add(Dt.S.today, -2), log: true } : {});
    },
    ref: { spec: {
      title: 'Start sheet (no screenshot in the study)',
      layout: ['Drag handle, title "Start workout" (or "Log a workout") and the long date', 'Log mode hint: "No timer, just fill in what you did."', 'Highlighted card per routine planned that day with a round play button', 'YOUR ROUTINES: other routines, group · name and "6 exercises · 3 days ago"', 'OR START FROM: Pick exercises, Choose a focus'],
      states: ['Start mode (countdown, live timer)', 'Log mode for a past date (manual session, no timers)'],
    } },
    notes: { copied: ['Section order and copy from the study; planned routines are promoted to accent cards.', 'Pick exercises jumps straight to Train step 2; Choose a focus opens the body map.'], changed: ['Sheet is a flat white panel with hairline top border and a 40px drag handle.'] },
  });
})();
