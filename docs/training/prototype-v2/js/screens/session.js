/* Live Session (study A section 4): countdown, header, progress, LAST/NEXT, art, rest panel, set table, sheets, auto-advance. */
(function () {
  'use strict';
  var P = window.P, P2 = window.P2, Dt = P2.data, D = P2.d, esc = P2.esc, ic = P2.icon, W = P2.W, F = P2.fmt, PG = P2.progression;
  var Ses = (P2.session = {});
  var uidN = 0, swiped = false;

  function S() { return Dt.S; }
  var Mo = function () { return P2.motion; };
  /* display units: weights are stored in kg; the profile settings may show lb. The step comes from Settings (Dt.S.weightStep, display units) */
  function wd(kg) { return P2.u ? Math.round(P2.u.toW(kg) * 10) / 10 : kg; }
  function wk(v) { return P2.u ? P2.u.fromW(v) : v; }
  function wUnit() { return P2.u ? P2.u.units() : 'kg'; }
  function wStep(def) { var st = S().weightStep; return st > 0 ? st : def.jump; }
  function cur() { var s = S().session; return s ? s.exercises[s.exIdx] : null; }
  function isW(set) { return !set.kind || set.kind === 'working'; }
  function doneCount(ex) { return ex.sets.filter(function (x) { return x.done; }).length; }
  function volume(s) {
    var v = 0;
    s.exercises.forEach(function (e) { e.sets.forEach(function (x) { if (x.done && isW(x)) v += (x.weight || 0) * (x.reps || 0); }); });
    return v;
  }
  function workingTotals(s) {
    var d = 0, t = 0;
    s.exercises.forEach(function (e) { e.sets.forEach(function (x) { if (isW(x)) { t++; if (x.done) d++; } }); });
    return { done: d, total: t };
  }

  /* ---- Building a session ---- */
  function mkExercise(exId, item, routineId) {
    var d = Dt.ex[exId], hist = Dt.histFor(exId), rule = Dt.ruleFor(exId, routineId), sets;
    var has = hist.filter(function (h) { return !h.light; }).length;
    if (!has && item) {
      sets = []; for (var i = 0; i < item.sets; i++) sets.push({ reps: item.reps, weight: d.type === 'weight' ? 20 : 0, kind: 'working' });
    } else {
      var count = item && !(rule.kind === 'volume' && S().autoProgress) ? item.sets : undefined;
      sets = PG.openingSets(d.type, hist, rule, { autoProgress: S().autoProgress, count: count });
    }
    return { uid: 'e' + (++uidN), exId: exId, rule: rule, note: '', routineId: routineId || null,
      sets: sets.map(function (x) { return { reps: x.reps, weight: x.weight || 0, kind: x.kind || 'working', done: false, note: '', rest: null, pr: false }; }) };
  }

  Ses.start = function (o) {
    var st = S();
    if (st.session) return Ses.resume();
    var r = o.routineId ? Dt.routine(o.routineId) : null, exs;
    if (r) exs = r.items.map(function (it) { return mkExercise(it.ex, it, r.id); });
    else exs = (o.exIds || []).map(function (id) { return mkExercise(id, null, null); });
    if (!exs.length) return;
    st.session = {
      id: 'live', routineId: r ? r.id : null, name: r ? r.name : (o.name || 'Workout'), family: r ? r.family : null, manual: !!o.manual,
      date: o.date || st.today, exercises: exs, exIdx: 0, elapsed: 0, paused: false, locked: false, countdown: o.manual || o.noCountdown || st.countdownOn === false ? 0 : 5,
      rest: null, light: false, dir: 'r', anim: false, manualDur: 45, changed: false,
    };
    st.parked = false; st.train = null; st.lastFinish = null;
    Mo().resetSession();
    P2.go('session', {}, { anim: 'up' });
  };
  Ses.resume = function () {
    var st = S(); if (!st.session) return;
    st.parked = false; st.session.paused = false;
    P2.go('session', {}, { anim: 'up' });
  };
  Ses.minimise = function () {
    var st = S(), s = st.session; if (!s) return;
    s.paused = true; st.parked = true; cancelAuto();
    P2.go('home', {}, { anim: 'fade' });
  };

  /* ---- Ticker ---- */
  var autoTimer = null;
  function cancelAuto() { clearTimeout(autoTimer); autoTimer = null; }
  setInterval(function () { Ses.tick(); }, 1000);
  Ses.tick = function () {
    var s = S() && S().session; if (!s) return;
    if (s.countdown > 0) {
      s.countdown--;
      Mo().haptic(s.countdown === 0 ? 'medium' : 'light');
      if (s.countdown === 0) { s.go = true; setTimeout(function () { s.go = false; if (P2.view.name === 'session') P2.renderOverlay(); }, 650); }
      if (P2.view.name === 'session') P2.renderOverlay();
      return;
    }
    if (s.paused) return;
    s.elapsed++;
    var els = document.querySelectorAll('[data-clock]');
    for (var i = 0; i < els.length; i++) els[i].textContent = F.mmss(s.elapsed);
    if (s.rest && !s.rest.ending) {
      s.rest.remaining--;
      var rr = s.rest;
      if (rr.remaining <= 0) {
        rr.ending = true; rr.remaining = 0;
        Mo().haptic('heavy'); paintRest();
        var wrap = document.querySelector('[data-restwrap]'), bar = document.querySelector('[data-ticks]');
        var finish = function () {
          if (S().session !== s || s.rest !== rr) return;
          var ex = cur(), n = ex ? doneCount(ex) : 0;
          s.rest = null;
          P2.toast({ title: 'Rest over', sub: ex ? Dt.ex[ex.exId].name + ' · ' + (n < ex.sets.length ? 'Set ' + (n + 1) + ' of ' + ex.sets.length : 'All sets done') : '', icon: 'alarm-outline' });
          if (P2.view.name === 'session') P2.render();
        };
        if (wrap && P2.view.name === 'session') Mo().RestDrainBar.flash(bar, function () { wrap.classList.add('m-ending'); setTimeout(finish, Mo().reduced() ? 0 : 200); });
        else finish();
      } else {
        if (rr.remaining <= 3) { Mo().haptic('light'); var cd0 = document.querySelector('[data-rest-cd]'); if (cd0) Mo().pulse(cd0, 1.04); }
        paintRest();
      }
    }
  };
  function paintRest(ms) {
    var s = S().session; if (!s || !s.rest) return;
    var cd = document.querySelector('[data-rest-cd]'), tk = document.querySelector('[data-ticks]');
    if (cd) Mo().numberRoll(cd, F.ms(s.rest.remaining));
    if (tk) Mo().RestDrainBar.set(tk, s.rest.remaining, s.rest.total, ms || 1000);
  }
  function ticks(r) { return Mo().RestDrainBar.html(r.total, r.remaining); }

  /* ---- Rendering ---- */
  function fmtTarget(sug, def, lastN) {
    var t = def.type === 'weight' && sug.weight > 0 ? F.num(sug.weight) + ' kg × ' + sug.reps : sug.reps + (def.type === 'time' ? ' s' : ' reps');
    if (sug.n !== lastN) t += ' · ' + sug.n + ' sets';
    return t;
  }
  function lastNext(ex, def) {
    var hist = Dt.histFor(ex.exId), usable = hist.filter(function (h) { return !h.light; });
    if (!usable.length) return '';
    var line = Dt.lastLine(ex.exId), sug = PG.suggest(hist, ex.rule);
    var tail = '';
    if (def.type === 'time') line = line.replace(/×/g, ' ');
    var html = '<button class="ln tap dim" data-a="hist-sheet" data-id="' + ex.exId + '"><span class="lb">LAST</span><span><b>' + esc(line) + '</b> ' + ic('chevron-forward', 11) + '</span></button>';
    if (sug) {
      html += '<div class="ln"><span class="lb nx">NEXT</span><span><span class="' + (sug.dir === 'up' ? 'up' : sug.dir === 'down' ? '' : '') + '"><b class="' + (sug.dir === 'up' ? 'up' : '') + '">' + esc(fmtTarget(sug, def, usable[0].sets.filter(isW).length)) + '</b></span>' +
        (sug.reason ? ' <span class="why">· ' + esc(sug.reason) + '</span>' : '') + '</span></div>';
    }
    return html + tail;
  }

  function stepper(field, i, val, label, disabled) {
    return '<div class="stp"><button class="m dim" data-a="step" data-hold data-f="' + field + '" data-i="' + i + '" data-d="-1" aria-label="Decrease ' + label + '">' + ic('remove', 16) + '</button>' +
      '<button class="v dim" data-a="val-edit" data-roll="sv-' + (cur() ? cur().uid : '') + '-' + field + '-' + i + '" data-f="' + field + '" data-i="' + i + '" aria-label="' + label + ' ' + esc(val) + '">' + esc(val) + '</button>' +
      '<button class="m dim" data-a="step" data-hold data-f="' + field + '" data-i="' + i + '" data-d="1" aria-label="Increase ' + label + '">' + ic('add', 16) + '</button></div>';
  }
  var BADGE = { warmup: 'W', drop: 'D', failure: 'F', restpause: 'RP', cluster: 'C' };
  function setTable(ex, def) {
    var cols = def.type === 'weight' ? '44px 1fr 1fr 46px' : '44px 1fr 46px';
    var hdr = '<div class="set-hdr" style="grid-template-columns:' + cols + '"><span>#</span>' + (def.type === 'time' ? '<span>TIME</span>' : '<span>REPS</span>') + (def.type === 'weight' ? '<span>WEIGHT (' + wUnit().toUpperCase() + ')</span>' : '') + '<span></span></div>';
    var n = 0;
    var rows = ex.sets.map(function (x, i) {
      var k = x.kind || 'working', label = k === 'working' ? String(++n) : (k === 'warmup' ? 'W' : n + 1 + '·' + BADGE[k]);
      if (k === 'warmup') { /* does not consume a working number */ }
      var rv = def.type === 'time' ? F.ms(x.reps) : x.reps;
      return '<div class="set-row' + (x.done ? ' done' : '') + '"' + (ex.sets.length > 1 ? ' data-swipe="set-swipe-del" data-swipe-label="Delete" data-i="' + i + '"' : '') + ' style="grid-template-columns:' + cols + '">' +
        '<button class="set-badge k-' + k + ' dim" data-a="set-sheet" data-lp="set-sheet" data-i="' + i + '" aria-label="Set ' + (i + 1) + ' type">' + label + (x.note ? '<i class="note-dot"></i>' : '') + '</button>' +
        stepper('reps', i, rv, 'reps') + (def.type === 'weight' ? stepper('weight', i, F.num(wd(x.weight)), 'weight') : '') +
        '<button class="tick-ring' + (x.done ? ' done' : '') + '" data-a="set-tick" data-i="' + i + '" aria-label="Set ' + (i + 1) + (x.done ? ' done, undo' : ' mark done') + '" aria-pressed="' + !!x.done + '"><i class="c">' + (x.done ? ic('checkmark', 18) : '') + '</i>' +
        (x.pr ? '<span class="pr" title="Personal record">' + ic('trophy', 11) + '</span>' : '') + '</button></div>';
    }).join('');
    var hasWarm = ex.sets.some(function (x) { return x.kind === 'warmup'; });
    var second = def.type === 'weight' ? '<button class="dash-btn dim" data-a="warmup-toggle">' + (hasWarm ? 'Remove warm-up' : 'Warm-up') + '</button>' : '';
    return '<div class="card set-card">' + hdr + rows + '<div class="set-foot"><button class="dash-btn dim" data-a="add-set">' + ic('add', 16) + ' Add set</button>' + second + '</div></div>';
  }

  function restPanel(s, ex) {
    if (!s.rest || s.manual) return '';
    var w = workingTotals(s);
    return '<div class="rest-wrap dim" data-restwrap><div class="rest-top"><button class="rest-nudge" data-a="rest-nudge" data-d="-15" aria-label="15 seconds less">−15</button><div class="rest-tab">' + s.rest.label + '</div>' +
      '<button class="rest-nudge" data-a="rest-nudge" data-d="15" aria-label="15 seconds more">+15</button></div>' +
      '<div class="rest-card" role="button" tabindex="0" data-a="rest-edit">' + ticks(s.rest) +
      '<div class="rest-row"><div class="l"><div class="big" data-clock>' + F.mmss(s.elapsed) + '</div><div class="sm">ELAPSED</div></div>' +
      '<div class="c"><div class="cd" data-rest-cd>' + F.ms(s.rest.remaining) + '</div><div class="tap">TAP TO CHANGE</div></div>' +
      '<div class="r"><div class="big">' + w.done + '/' + w.total + '</div><div class="sm">SETS</div></div></div></div>' +
      '<div class="rest-hint">Swipe the timer sideways to skip the rest.</div></div>';
  }

  function header(s) {
    if (s.manual) {
      return '<div class="s-head"><button class="round-btn" data-a="sess-min" aria-label="Step out">' + ic('chevron-down', 22) + '</button>' +
        '<div class="grow"><div class="eyebrow" style="color:var(--training);display:flex;gap:6px;align-items:center">' + ic('calendar-outline', 14) + 'Logging · ' + D.long(s.date) + '</div>' +
        '<div style="display:flex;gap:8px;margin-top:6px"><button class="chip outline" data-a="soon" data-t="Start time ruler">' + ic('time-outline', 14) + 'Start time</button>' +
        '<button class="chip outline" data-a="manual-dur">' + ic('timer-outline', 14) + (s.manualDur ? s.manualDur + ' min' : 'Add duration') + '</button></div></div></div>';
    }
    if (s.locked) {
      return '<div class="s-head"><button class="unlock-chip" data-unlock aria-label="Hold to unlock"><svg class="ring" viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="none" stroke="var(--surface-high)" stroke-width="3"/>' +
        '<circle class="fg" cx="17" cy="17" r="15" fill="none" stroke="var(--training)" stroke-width="3" stroke-linecap="round" stroke-dasharray="94" stroke-dashoffset="94" transform="rotate(-90 17 17)"/></svg>Hold to unlock</button></div>';
    }
    return '<div class="s-head"><button class="round-btn" data-a="sess-min" aria-label="Pause and leave">' + ic('chevron-down', 22) + '</button>' +
      '<div class="s-status' + (s.paused ? ' paused' : '') + '"><i class="dot"></i>' + (s.paused ? 'PAUSED' : 'IN PROGRESS') + '</div>' +
      '<span class="s-clock' + (s.paused ? ' dim-c dim' : '') + '" data-clock>' + F.mmss(s.elapsed) + '</span>' +
      '<button class="round-btn" data-a="sess-lock" aria-label="Lock the screen">' + ic('finger-print', 22) + '</button>' +
      '<button class="round-btn' + (s.paused ? ' accent' : '') + '" data-a="sess-pause" aria-label="' + (s.paused ? 'Resume' : 'Pause') + '">' + ic(s.paused ? 'play' : 'pause', 20) + '</button></div>';
  }

  function primaryLabel(s, ex) {
    var undone = ex.sets.some(function (x) { return !x.done; });
    if (undone) return { t: 'Set done', act: 'primary-set' };
    var other = s.exercises.some(function (e) { return e.sets.some(function (x) { return !x.done; }); });
    if (other || s.exIdx < s.exercises.length - 1) return { t: 'Next exercise', act: 'primary-next' };
    return { t: 'Finish session', act: 'sess-finish' };
  }

  P2.routes.session = {
    chrome: 'full',
    render: function () {
      var s = S().session; if (!s) return '<div class="soon"><h2>No session</h2></div>';
      var ex = s.exercises[s.exIdx], def = Dt.ex[ex.exId], w = workingTotals(s), vol = volume(s), pl = primaryLabel(s, ex);
      var segs = s.exercises.map(function (e, i) { var f = e.sets.length ? doneCount(e) / e.sets.length : 0; return '<span class="seg' + (i === s.exIdx ? ' cur' : '') + '"><i data-fill="' + Math.round(f * 100) + '" data-fk="seg-' + i + '" style="width:' + Math.round(f * 100) + '%"></i></span>'; }).join('');
      var muscles = [def.p].concat(def.s);
      var anim = s.anim ? ' ' + (s.dir === 'r' ? 'from-r' : 'from-l') : ''; s.anim = false;
      var note = ex.note ? '<button class="s-note-strip has dim" data-a="note-sheet">' + esc(ex.note) + '</button>' : (Dt.histFor(ex.exId).length < 3 ? '<button class="s-note-strip dim" data-a="note-sheet">Pinned note: seat, grip, machine…</button>' : '');
      return '<div class="' + (s.locked ? 'locked' : '') + '" style="display:flex;flex-direction:column;flex:1;min-height:0;position:relative">' + header(s) +
        '<div class="scroll" style="padding-top:2px;padding-bottom:40px">' +
        '<div class="s-prog dim" role="group"><button class="grow" style="text-align:left;min-height:36px" data-a="overview-sheet"><span class="ex-of">Exercise ' + (s.exIdx + 1) + ' of ' + s.exercises.length + (vol ? ' · <b><span data-roll="ses-vol">' + F.num(Math.round(vol)) + '</span> kg</b>' : '') + '</span></button>' +
        '<button data-a="muscles-sheet" aria-label="Muscles in this workout" style="min-height:36px;display:inline-flex;align-items:center">' + W.fig([def.p].concat(def.s), 28, ['front', 'back']) + '</button>' +
        '<button class="all" data-a="overview-sheet" style="min-height:36px">' + ic('list', 18) + ' All</button></div>' +
        '<div class="segs">' + segs + '</div>' +
        '<div class="pager' + anim + '"><h1 class="ex-name">' + esc(def.name) + '</h1>' +
        '<div class="ex-chips"><span class="chip">' + esc(Dt.muscleLabel(def.p)) + '</span>' + (s.paused || s.manual ? '' : '<button class="chip outline dim" data-a="swap-sheet">' + ic('swap-horizontal', 14) + 'Swap</button>') + '</div>' +
        note + lastNext(ex, def) +
        '<button class="art-card dim" data-a="ex-preview" data-id="' + ex.exId + '" aria-label="Exercise preview">' + W.art(ex.exId, 160) + '</button>' +
        restPanel(s, ex) + setTable(ex, def) + '</div>' +
        '<div class="s-controls dim"><div class="r1"><button class="btn btn-ghost" data-a="add-ex-sheet">' + ic('add', 18) + ' Add exercise</button><button class="round-btn" style="height:46px;width:46px;border-radius:12px" data-a="note-sheet" aria-label="Exercise note">' + ic('create-outline', 20) + '</button></div>' +
        '<div class="r2"><button class="round-btn" data-a="ex-prev" aria-label="Previous exercise"' + (s.exIdx === 0 ? ' disabled' : '') + '>' + ic('chevron-back', 22) + '</button>' +
        '<button class="btn btn-primary" data-a="' + pl.act + '" style="height:52px">' + pl.t + '</button>' +
        '<button class="round-btn" data-a="ex-next" aria-label="Next exercise"' + (s.exIdx === s.exercises.length - 1 ? ' disabled' : '') + '>' + ic('chevron-forward', 22) + '</button></div>' +
        '<div class="s-links">' + (s.exercises.length > 1 ? '<button data-a="drop-sheet">Drop exercise</button>' : '') + '<button data-a="sess-finish">Finish Session</button></div></div>' +
        '</div></div>';
    },
    after: function (el) {
      var s = S().session; if (!s) return;
      var wrap = el.querySelector('[data-restwrap]');
      if (wrap) {
        var x0 = null;
        wrap.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
        wrap.addEventListener('pointerup', function (e) {
          if (x0 !== null && Math.abs(e.clientX - x0) > 60) { swiped = true; setTimeout(function () { swiped = false; }, 60); skipRest(); }
          x0 = null;
        });
      }
      var uc = el.querySelector('[data-unlock]');
      if (uc) {
        var last = 0;
        uc.addEventListener('pointerdown', function () {
          var now = Date.now(); if (now - last < 450) P2.toast({ title: 'Screen locked', sub: 'Press and hold the fingerprint at the top to unlock', icon: 'lock-closed' }); last = now;
        });
        Mo().HoldToConfirm(uc, { fill: uc.querySelector('.fg'), kind: 'dashoffset', from: 94, duration: 650, onComplete: function () { s.locked = false; P2.render(); } });
      }
    },
    overlay: function () {
      var s = S().session; if (!s || (s.countdown <= 0 && !s.go)) return '';
      return '<div class="cd-overlay" data-a="cd-skip" role="button" aria-label="Tap to start now"><div class="eyebrow" style="letter-spacing:.2em">' + (s.go ? 'Let\'s go' : 'Get ready') + '</div><div class="num' + (s.go ? ' go' : '') + '">' + (s.go ? 'Go' : s.countdown) + '</div>' +
        '<div class="nm">' + esc(Dt.ex[s.exercises[0].exId].name) + '</div><div class="skip">Tap to start now</div></div>';
    },
  };

  /* ---- Actions ---- */
  function go(idx, dir) {
    var s = S().session; cancelAuto();
    s.exIdx = Math.max(0, Math.min(s.exercises.length - 1, idx)); s.dir = dir || 'r'; s.anim = true; P2.render();
  }
  function nextWithWork(s) {
    for (var k = 1; k <= s.exercises.length; k++) {
      var i = (s.exIdx + k) % s.exercises.length;
      if (s.exercises[i].sets.some(function (x) { return !x.done; })) return i;
    }
    return -1;
  }
  function restFor(s, ex, set) {
    if (set.rest !== null && set.rest !== undefined) return set.rest;
    var d = Dt.ex[ex.exId].rest || 90;
    var rd = S().restDefault;                                         // Settings > Rest timer: 0 turns the timer off; otherwise it replaces the stock 90 s
    if (rd === 0) d = 0; else if (d === 90 && rd > 0) d = rd;
    return d;
  }
  function tick(i) {
    var s = S().session, ex = cur(), set = ex.sets[i];
    cancelAuto();
    if (set.done) { set.done = false; set.pr = false; P2.render(); Mo().haptic('light'); return; }
    set.done = true;
    set.pr = isW(set) && Dt.prCheck(ex.exId, set, S().history, ex.sets);
    var wt = workingTotals(s), allDone = wt.done === wt.total && s.exercises.every(function (e) { return e.sets.every(function (x) { return x.done; }); });
    if (!s.manual && !s.paused && !allDone) {
      var d = restFor(s, ex, set);
      s.rest = d > 0 ? { total: d, remaining: d, label: 'RESTING' } : null;
    } else if (allDone) s.rest = null;
    P2.render();
    var ringEl = document.querySelector('#view .tick-ring[data-i="' + i + '"]');
    Mo().TickRing.play(ringEl, ringEl ? ringEl.closest('.set-row') : null);
    if (set.pr && ringEl) setTimeout(function () { Mo().celebrate('small', ringEl.querySelector('.pr') || ringEl); }, 260);
    if (set.pr) P2.toast({ title: 'Personal record', sub: Dt.ex[ex.exId].name + ' · ' + F.num(set.weight) + ' × ' + set.reps, icon: 'trophy' });
    if (ex.sets.every(function (x) { return x.done; })) {
      if (allDone) { if (!s.manual) autoTimer = setTimeout(function () { if (S().session === s && P2.view.name === 'session') Ses.finish(); }, 1500); }
      else autoTimer = setTimeout(function () { var n = nextWithWork(s); if (S().session === s && P2.view.name === 'session' && n >= 0) { Mo().haptic('medium'); go(n, 'r'); } }, 900);
    }
  }
  P2.A['set-tick'] = function (el) { tick(+el.getAttribute('data-i')); };
  P2.A['primary-set'] = function () {
    var ex = cur(), i = ex.sets.findIndex(function (x) { return !x.done; }); if (i >= 0) tick(i);
  };
  P2.A['primary-next'] = function () {
    var s = S().session, n = nextWithWork(s); go(n >= 0 ? n : Math.min(s.exIdx + 1, s.exercises.length - 1), 'r');
  };
  P2.A['ex-prev'] = function () { go(S().session.exIdx - 1, 'l'); };
  P2.A['ex-next'] = function () { go(S().session.exIdx + 1, 'r'); };
  P2.A['sess-min'] = function () { Ses.minimise(); };
  P2.A['sess-pause'] = function () { var s = S().session; s.paused = !s.paused; P2.render(); };
  P2.A['sess-lock'] = function () { var s = S().session; s.locked = true; P2.render(); P2.toast({ title: 'Screen locked', sub: 'Press and hold the fingerprint at the top to unlock', icon: 'lock-closed' }); };
  P2.A['cd-skip'] = function () { var s = S().session; if (s) { s.countdown = 0; s.go = false; Mo().haptic('medium'); P2.renderOverlay(); } };
  P2.A['sess-finish'] = function () { Ses.finish(); };
  P2.A['add-set'] = function () {
    var ex = cur(), last = ex.sets[ex.sets.length - 1] || { reps: 10, weight: 0 };
    ex.sets.push({ reps: last.reps, weight: last.weight, kind: last.kind || 'working', done: false, note: '', rest: null, pr: false }); P2.render();
  };
  P2.A['warmup-toggle'] = function () {
    var ex = cur(), has = ex.sets.some(function (x) { return x.kind === 'warmup'; });
    if (has) ex.sets = ex.sets.filter(function (x) { return x.kind !== 'warmup'; });
    else {
      var top = ex.sets.reduce(function (m, x) { return Math.max(m, x.weight || 0); }, 0);
      ex.sets = PG.warmupSets(top || 20, Dt.ex[ex.exId].jump).map(function (x) { x.done = false; x.note = ''; x.rest = null; x.pr = false; return x; }).concat(ex.sets);
    }
    P2.render();
  };
  function skipRest() { var s = S().session; if (s) { s.rest = null; P2.render(); } }
  P2.A['rest-nudge'] = function (el) {
    var s = S().session, d = +el.getAttribute('data-d'); if (!s.rest) return;
    s.rest.remaining = Math.max(5, Math.min(600, s.rest.remaining + d)); if (d > 0) s.rest.total = Math.max(s.rest.total, s.rest.remaining); Mo().haptic('light'); paintRest(180);
  };
  P2.A['rest-edit'] = function () { if (swiped) return; P2.session._rv = { mode: 'live', v: S().session.rest.remaining }; P2.sheet.open('restPicker', {}); };

  /* stepper / value editing, with carry-over to later undone sets that still had the old value */
  function applyValue(field, i, v) {
    var ex = cur(), def = Dt.ex[ex.exId], set = ex.sets[i], old = set[field];
    v = Math.max(field === 'reps' && def.type === 'time' ? 5 : 0, Math.round(v * 100) / 100);
    if (v === old) return;
    set[field] = v;
    for (var k = i + 1; k < ex.sets.length; k++) { var o = ex.sets[k]; if (!o.done && o[field] === old && (o.kind || 'working') === (set.kind || 'working')) o[field] = v; }
    S().session.changed = true;
  }
  P2.A.step = function (el) {
    var ex = cur(), def = Dt.ex[ex.exId], f = el.getAttribute('data-f'), i = +el.getAttribute('data-i'), d = +el.getAttribute('data-d');
    var set = ex.sets[i], before = set[f], v;
    if (f === 'weight') v = wk(Math.round((wd(set.weight) + d * wStep(def)) * 100) / 100);
    else v = set.reps + d * (def.type === 'time' ? 15 : 1);
    applyValue(f, i, v);
    if (set[f] === before) { Mo().limit(el); return false; }       // at a limit: shake + warning haptic, the hold-repeat stops
    Mo().haptic('light');
    P2.render();
  };
  P2.A['val-edit'] = function (el) { P2.session._val = { f: el.getAttribute('data-f'), i: +el.getAttribute('data-i'), v: null }; P2.sheet.open('valueSheet', {}); };
  P2.I['val-in'] = function (el) { P2.session._val.v = el.value === '' ? null : parseFloat(el.value); };
  P2.A['val-save'] = function () {
    var v = P2.session._val; if (v.v !== null && !isNaN(v.v)) applyValue(v.f, v.i, v.f === 'weight' ? wk(v.v) : v.v);
    P2.sheet.closeAll(); P2.render();
  };
  Mo().pickers['sess-val'] = function (v) {
    var vv = P2.session._val; if (!vv) return;
    vv.v = v;
    var inp = document.getElementById('val-input'); if (inp) inp.value = v;
  };
  P2.A['val-plates'] = function () {
    var vv = P2.session._val, ex = cur(), w = vv.v !== null && vv.v !== undefined ? vv.v : wd(ex.sets[vv.i].weight);
    if (P2.openPlates) P2.openPlates(w);
  };
  P2.sheetDefs.valueSheet = function () {
    var v = P2.session._val, ex = cur(), def = Dt.ex[ex.exId], isW = v.f === 'weight', raw = ex.sets[v.i][v.f], disp = isW ? wd(raw) : raw;
    var lbl = isW ? 'Weight (' + wUnit() + ')' : def.type === 'time' ? 'Time (seconds)' : 'Reps';
    var step = isW ? wStep(def) : def.type === 'time' ? 5 : 1, min = def.type === 'time' && !isW ? 5 : 0;
    var max = isW ? Math.max(Math.round(wd(300) / step) * step, Math.ceil(disp * 1.5 / step) * step) : def.type === 'time' ? 600 : Math.max(100, Math.ceil(disp * 1.5));
    var snap = Math.min(max, Math.max(min, Math.round((disp - min) / step) * step + min));
    return {
      title: lbl, sub: 'Set ' + (v.i + 1) + ' · ' + esc(def.name),
      body: '<div data-ruler data-min="' + min + '" data-max="' + max + '" data-step="' + step + '" data-value="' + snap + '" data-unit="' + (isW ? wUnit() : def.type === 'time' ? 's' : 'reps') + '" data-label="' + esc(lbl) + '" data-pick="sess-val"></div>' +
        '<div style="display:flex;gap:8px;align-items:center;margin-top:10px"><input class="num-input" style="height:48px;font-size:20px" type="number" inputmode="decimal" step="' + step + '" data-i="val-in" value="' + disp + '" aria-label="Type ' + lbl + '" id="val-input"/>' +
        (isW && P2.openPlates ? '<button class="chip btnlike outline" style="flex-shrink:0" data-a="val-plates">' + ic('barbell-outline', 14) + 'Plates</button>' : '') + '</div>',
      foot: '<button class="btn btn-primary btn-block" data-a="val-save">Done</button>',
    };
  };
  P2.A['set-swipe-del'] = function (el) {
    var ex = cur(), i = +el.getAttribute('data-i');
    if (!ex || ex.sets.length < 2 || !ex.sets[i]) return;
    var gone = ex.sets.splice(i, 1)[0];
    S().session.changed = true; P2.render();
    P2.toast({ title: 'Set deleted', icon: 'trash-outline', undo: function () { ex.sets.splice(i, 0, gone); P2.render(); } });
  };

  /* ---- Set sheet ---- */
  var KINDS = [
    ['working', 'Working', 'A regular set. It counts toward your volume and records.', 'var(--training)'],
    ['warmup', 'Warm-up', "Light sets to get ready. They don't count toward volume or records.", 'var(--warning)'],
    ['drop', 'Drop set', 'Straight after a set, lower the weight and keep going without resting.', 'var(--water)'],
    ['failure', 'To failure', "Keep going until you can't do another clean rep. Log the reps you actually did.", 'var(--error)'],
    ['restpause', 'Rest-pause', 'Rest 10 to 20 seconds after the set, then squeeze out a few more reps.', 'var(--steps)'],
    ['cluster', 'Cluster', 'One set split into small blocks with 15-30 seconds between them. Log the total reps.', 'var(--protein)'],
  ];
  P2.A['set-sheet'] = function (el) { P2.session._set = +el.getAttribute('data-i'); P2.sheet.open('setSheet', {}); };
  P2.A['set-kind'] = function (el) { var ex = cur(); ex.sets[P2.session._set].kind = el.getAttribute('data-k'); P2.render(); };
  P2.I['set-note'] = function (el) { cur().sets[P2.session._set].note = el.value.slice(0, 280); };
  P2.A['set-del'] = function () {
    var ex = cur(), i = P2.session._set, gone = ex.sets.splice(i, 1)[0];
    P2.sheet.closeAll(); if (!ex.sets.length) { ex.sets.push({ reps: gone.reps, weight: gone.weight, kind: 'working', done: false, note: '', rest: null, pr: false }); } P2.render();
    P2.toast({ title: 'Set deleted', icon: 'trash-outline', undo: function () { ex.sets.splice(i, 0, gone); P2.render(); } });
  };
  P2.A['set-rest-change'] = function () {
    var ex = cur(), set = ex.sets[P2.session._set];
    P2.session._rv = { mode: 'set', v: restFor(S().session, ex, set) }; P2.sheet.open('restPicker', {});
  };
  P2.A['set-rest-reset'] = function () { cur().sets[P2.session._set].rest = null; P2.sheet.render(); };
  P2.sheetDefs.setSheet = function () {
    var ex = cur(), set = ex.sets[P2.session._set], def = Dt.ex[ex.exId], usual = def.rest || 90, ov = set.rest !== null && set.rest !== undefined;
    var radios = KINDS.map(function (k) {
      var on = (set.kind || 'working') === k[0];
      return '<button class="opt' + (on ? ' sel' : '') + '" data-a="set-kind" data-k="' + k[0] + '" role="radio" aria-checked="' + on + '"><i style="width:12px;height:12px;border-radius:6px;background:' + k[3] + ';flex-shrink:0"></i><span class="grow"><div class="ot">' + k[1] + '</div><div class="os">' + k[2] + '</div></span>' + (on ? '<span class="tick">' + ic('checkmark', 20) + '</span>' : '') + '</button>';
    }).join('');
    return {
      title: 'SET TYPE', sub: 'Set ' + (P2.session._set + 1) + ' · ' + esc(def.name), cls: 'tall',
      body: radios + '<div class="sec-lbl">Rest after this set</div><div class="opt" style="margin-bottom:0"><span class="grow"><div class="ot">' + (ov ? (set.rest ? F.ms(set.rest) : 'No timer') : 'Usual: ' + F.ms(usual)) + '</div><div class="os">' + (ov ? 'Only for this set, today' : 'Your default for this exercise') + '</div></span>' +
        (ov ? '<button class="round-btn sm" data-a="set-rest-reset" aria-label="Back to usual">' + ic('arrow-undo-outline', 16) + '</button>' : '') + '<button class="chip btnlike" data-a="set-rest-change">Change</button></div>' +
        '<div class="sec-lbl">Note for this set</div><input class="txt-input" data-i="set-note" maxlength="280" placeholder="Grip, pain, a cue that worked…" value="' + esc(set.note || '') + '" aria-label="Set note"/>',
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button><button class="btn-danger-link" data-a="set-del">Delete set</button>',
    };
  };

  /* ---- Rest picker (live or per-set) ---- */
  P2.A['rv-step'] = function (el) {
    var r = P2.session._rv, before = r.v; r.v = Math.max(5, Math.min(600, r.v + (+el.getAttribute('data-d'))));
    if (r.v === before) { Mo().limit(el); return false; }
    Mo().haptic('light'); P2.sheet.render();
  };
  P2.A['rv-set'] = function (el) { P2.session._rv.v = +el.getAttribute('data-v'); P2.sheet.render(); };
  P2.A['rv-save'] = function () {
    var r = P2.session._rv, s = S().session;
    if (r.mode === 'live') { if (s.rest) { s.rest.remaining = r.v; s.rest.total = Math.max(s.rest.total, r.v); } }
    else cur().sets[P2.session._set].rest = r.v;
    P2.sheet.close(); P2.render();
  };
  P2.A['rv-skip'] = function () {
    var r = P2.session._rv, s = S().session;
    if (r.mode === 'live') s.rest = null; else cur().sets[P2.session._set].rest = 0;
    P2.sheet.close(); P2.render();
  };
  P2.sheetDefs.restPicker = function () {
    var r = P2.session._rv;
    return {
      title: 'Rest timer', sub: r.mode === 'live' ? 'Changes the countdown running now' : 'Only for this set, today',
      body: '<div class="stepper-big"><button class="round-btn" data-a="rv-step" data-hold data-d="-5" aria-label="5 seconds less">' + ic('remove', 22) + '</button><div class="val"><span data-roll="rv-val">' + F.ms(r.v) + '</span><small>5 to 600 seconds</small></div><button class="round-btn" data-a="rv-step" data-hold data-d="5" aria-label="5 seconds more">' + ic('add', 22) + '</button></div>' +
        '<div class="preset-row">' + [30, 60, 90, 120, 180, 240].map(function (v) { return '<button class="chip btnlike ' + (r.v === v ? 'on' : 'outline') + '" data-a="rv-set" data-v="' + v + '">' + F.ms(v) + '</button>'; }).join('') + '</div>' +
        (r.mode === 'live' ? '<p class="hint" style="text-align:center;margin-top:14px">Swipe the timer sideways to skip the rest.</p>' : ''),
      foot: '<button class="btn btn-primary btn-block" data-a="rv-save">Done</button><button class="btn btn-muted btn-block" data-a="rv-skip">' + (r.mode === 'live' ? 'Skip rest' : 'No timer') + '</button>',
    };
  };

  /* ---- Add / Swap / Overview / Muscles / History / Note / Drop ---- */
  var q = { add: '', swap: '' };
  function exRow(e, act, sub, disabled) {
    return '<button class="pick-row" style="' + (disabled ? 'opacity:.5' : '') + '" data-a="' + act + '" data-id="' + e.id + '"' + (disabled ? ' disabled' : '') + '><span data-lp="ex-preview" data-id="' + e.id + '">' + W.art(e.id, 44, { static: true }) + '</span><span class="grow"><div class="nm">' + esc(e.name) + '</div><div class="ls">' + esc(sub) + '</div></span>' + ic(disabled ? 'checkmark' : 'add', 20) + '</button>';
  }
  function addList() {
    var s = S().session, inS = s.exercises.map(function (e) { return e.exId; }), qq = q.add.trim().toLowerCase(), list, head;
    if (qq) { list = Dt.exercises.filter(function (e) { return e.name.toLowerCase().indexOf(qq) >= 0 || Dt.muscleLabel(e.p).toLowerCase().indexOf(qq) >= 0; }); head = 'Results'; }
    else {
      var recent = [];
      S().history.slice().sort(function (a, b) { return b.ts - a.ts; }).forEach(function (h) { h.exercises.forEach(function (x) { if (recent.indexOf(x.exId) < 0) recent.push(x.exId); }); });
      var fav = Object.keys(S().favs);
      list = fav.concat(recent).filter(function (id, i, a) { return a.indexOf(id) === i && inS.indexOf(id) < 0 && Dt.ex[id]; }).slice(0, 12).map(function (id) { return Dt.ex[id]; }); head = 'Suggested';
    }
    return '<div class="eyebrow" style="margin:6px 0 8px">' + head + '</div>' + (list.length ? list.map(function (e) { return exRow(e, 'add-ex', Dt.muscleLabel(e.p) + ' · ' + e.equipment, inS.indexOf(e.id) >= 0); }).join('') : '<div class="empty">No exercises match</div>');
  }
  P2.A['add-ex-sheet'] = function () { q.add = ''; P2.sheet.open('addEx', {}); };
  P2.I['ae-search'] = function (el) { q.add = el.value; var l = document.querySelector('#ae-list'); if (l) l.innerHTML = addList(); };
  P2.A['add-ex'] = function (el) {
    var s = S().session, id = el.getAttribute('data-id'), ne = mkExercise(id, null, null);
    s.exercises.splice(s.exIdx + 1, 0, ne); s.changed = true; P2.sheet.closeAll(); go(s.exIdx + 1, 'r');
  };
  P2.sheetDefs.addEx = function () {
    return { title: 'Add exercise', cls: 'tall', body: '<label class="search-box" style="margin-bottom:8px">' + ic('search', 20) + '<input type="text" placeholder="Search exercises" data-i="ae-search" value="' + esc(q.add) + '" aria-label="Search exercises"/></label><div id="ae-list">' + addList() + '</div>',
      foot: '<button class="btn btn-ghost btn-block" data-a="soon" data-t="New exercise">New exercise</button>' };
  };
  function swapList() {
    var s = S().session, ex = cur(), def = Dt.ex[ex.exId], qq = q.swap.trim().toLowerCase();
    var list = Dt.exercises.filter(function (e) { return e.id !== def.id && (qq ? e.name.toLowerCase().indexOf(qq) >= 0 : (e.p === def.p || e.s.indexOf(def.p) >= 0)); });
    list.sort(function (a, b) { return (S().favs[b.id] ? 2 : 0) + (Dt.histFor(b.id).length ? 1 : 0) - (S().favs[a.id] ? 2 : 0) - (Dt.histFor(a.id).length ? 1 : 0); });
    list = list.slice(0, 15);
    return '<div class="eyebrow" style="margin:10px 0 8px">' + (qq ? 'Results' : 'Same muscle · ' + esc(Dt.muscleLabel(def.p))) + '</div>' +
      (list.length ? list.map(function (e) { return exRow(e, 'swap-ex', e.equipment + (Dt.histFor(e.id).length ? ' · Done before' : ''), false); }).join('') : '<div class="empty">No exercises match</div>');
  }
  P2.A['swap-sheet'] = function () { q.swap = ''; P2.sheet.open('swapEx', {}); };
  P2.I['sw-search'] = function (el) { q.swap = el.value; var l = document.querySelector('#sw-list'); if (l) l.innerHTML = swapList(); };
  P2.A['swap-ex'] = function (el) {
    var s = S().session, ex = cur(), id = el.getAttribute('data-id'), done = doneCount(ex), undone = ex.sets.length - done;
    var ne = mkExercise(id, { sets: Math.max(1, undone || ex.sets.length), reps: ex.sets[0].reps }, null);
    if (!done) s.exercises[s.exIdx] = ne;
    else { ex.sets = ex.sets.filter(function (x) { return x.done; }); s.exercises.splice(s.exIdx + 1, 0, ne); s.exIdx++; }
    s.changed = true; s.dir = 'r'; s.anim = true; P2.sheet.closeAll(); P2.render();
    P2.toast({ title: 'Swapped', sub: 'Only for today. Keep it in the routine when you finish.', icon: 'swap-horizontal' });
  };
  P2.sheetDefs.swapEx = function () {
    var ex = cur(), def = Dt.ex[ex.exId], done = doneCount(ex);
    return { title: 'Swap Exercise', sub: done ? 'The sets you already did stay logged; the new one picks up the rest.' : 'Instead of ' + esc(def.name) + ', only for today. When you finish, you can keep it in the routine.', cls: 'tall',
      body: '<label class="search-box">' + ic('search', 20) + '<input type="text" placeholder="Search exercises" data-i="sw-search" value="' + esc(q.swap) + '" aria-label="Search exercises"/></label><div id="sw-list">' + swapList() + '</div>' };
  };

  P2.A['overview-sheet'] = function () { P2.sheet.open('overview', {}); };
  P2.A['ov-go'] = function (el) { P2.sheet.closeAll(); go(+el.getAttribute('data-i'), +el.getAttribute('data-i') > S().session.exIdx ? 'r' : 'l'); };
  P2.A['ov-move'] = function (el) {
    var s = S().session, i = +el.getAttribute('data-i'), d = +el.getAttribute('data-d'), j = i + d;
    if (j < 0 || j >= s.exercises.length) return;
    var curEx = s.exercises[s.exIdx], t = s.exercises[i]; s.exercises[i] = s.exercises[j]; s.exercises[j] = t;
    s.exIdx = s.exercises.indexOf(curEx); s.changed = true; P2.sheet.render(); P2.render();
  };
  P2.A['light-toggle'] = function () { var s = S().session; s.light = !s.light; P2.sheet.render(); };
  P2.A['discard-ask'] = function () { P2.sheet.open('discard', {}); };
  P2.A['discard-go'] = function () { var st = S(); st.session = null; st.parked = false; cancelAuto(); P2.sheet.closeAll(); P2.go('home', {}); P2.toast({ title: 'Workout discarded', icon: 'trash-outline' }); };
  P2.sheetDefs.overview = function () {
    var s = S().session;
    var rows = s.exercises.map(function (e, i) {
      var d = Dt.ex[e.exId], n = doneCount(e), fin = n === e.sets.length;
      return '<div style="display:flex;align-items:center;gap:4px"><button class="ov-row' + (i === s.exIdx ? ' cur' : '') + '" data-a="ov-go" data-i="' + i + '"><span class="ov-num' + (fin ? ' fin' : '') + '">' + (fin ? ic('checkmark', 15) : i + 1) + '</span>' + W.art(e.exId, 40, { static: true }) +
        '<span class="grow"><div style="font-size:14.5px;font-weight:700">' + esc(d.name) + '</div><div class="hint">' + n + '/' + e.sets.length + ' sets' + (i === s.exIdx ? ' · Now' : '') + '</div></span></button>' +
        '<span class="mv"><button data-a="ov-move" data-i="' + i + '" data-d="-1" aria-label="Move up">' + ic('chevron-up', 16) + '</button><button data-a="ov-move" data-i="' + i + '" data-d="1" aria-label="Move down">' + ic('chevron-down', 16) + '</button></span></div>';
    }).join('');
    return { title: 'THIS WORKOUT', sub: s.exercises.length + ' exercises · ' + F.mmss(s.elapsed), cls: 'tall',
      body: rows + '<div class="opt" style="margin-top:12px"><span class="grow"><div class="ot">Light session</div><div class="os">Saved in your history and stats, but it won\'t change your next targets.</div></div><button class="switch' + (s.light ? ' on' : '') + '" data-a="light-toggle" role="switch" aria-checked="' + s.light + '" aria-label="Light session"></button></div>' +
        '<p class="hint">Use the arrows to reorder; this is the order you train in.</p>',
      foot: '<button class="btn-danger-link" data-a="discard-ask">Discard workout</button>' };
  };
  P2.sheetDefs.discard = function () {
    return { title: 'Discard workout?', sub: 'Your sets from this session will be lost.', body: '', foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Keep training</button><button class="btn btn-muted btn-block" style="color:var(--error-dark)" data-a="discard-go">Discard</button>' };
  };
  P2.A['muscles-sheet'] = function () { P2.sheet.open('muscles', {}); };
  P2.sheetDefs.muscles = function () {
    var s = S().session, plan = {}, did = {};
    s.exercises.forEach(function (e) {
      var d = Dt.ex[e.exId], n = e.sets.filter(isW).length, k = e.sets.filter(function (x) { return isW(x) && x.done; }).length;
      plan[d.p] = (plan[d.p] || 0) + n; did[d.p] = (did[d.p] || 0) + k;
      d.s.forEach(function (m) { plan[m] = (plan[m] || 0) + n / 2; did[m] = (did[m] || 0) + k / 2; });
    });
    var keys = Object.keys(plan).sort(function (a, b) { return plan[b] - plan[a]; }), mx = Math.max.apply(null, keys.map(function (k) { return plan[k]; }).concat([1]));
    return { title: 'Muscles in this workout',
      body: '<div style="display:flex;justify-content:center;margin:6px 0 14px">' + W.fig(keys, 150, ['front', 'back']) + '</div>' + keys.map(function (k) {
        return '<div class="mrow"><span class="l">' + esc(Dt.muscleLabel(k)) + '</span><span class="bar"><i class="plan" style="width:' + plan[k] / mx * 100 + '%"></i><i style="width:' + did[k] / mx * 100 + '%"></i></span><span class="n">' + F.num(did[k]) + '/' + F.num(plan[k]) + '</span></div>';
      }).join('') + '<p class="hint">Faint is still to come, bright is done. Sets per muscle, secondary ones count half.</p>' };
  };
  P2.A['hist-sheet'] = function (el) { P2.sheet.open('hist', { id: el.getAttribute('data-id') }); };
  P2.sheetDefs.hist = function (p) {
    var h = Dt.histFor(p.id).filter(function (x) { return !x.light; }), d = Dt.ex[p.id];
    return { title: esc(d.name), sub: 'HISTORY · ' + F.plural(h.length, 'session'), cls: 'tall',
      body: h.length ? h.slice(0, 12).map(function (x) {
        return '<div class="rec-row"><span>' + D.md(x.date) + '</span><span style="font-variant-numeric:tabular-nums;text-align:right">' + x.sets.filter(isW).map(function (s) { return (s.weight ? F.num(s.weight) + '×' : '') + s.reps; }).join(' · ') + '</span></div>';
      }).join('') : '<div class="empty">No sessions logged yet. Train this exercise to build history.</div>' };
  };
  P2.A['note-sheet'] = function () { P2.sheet.open('note', {}); };
  P2.I['ex-note'] = function (el) { cur().note = el.value.slice(0, 280); };
  P2.sheetDefs.note = function () {
    var ex = cur();
    return { title: 'Pinned note', sub: esc(Dt.ex[ex.exId].name), body: '<input class="txt-input" data-i="ex-note" placeholder="Seat 4, wide grip, slow negative…" maxlength="280" value="' + esc(ex.note) + '" aria-label="Exercise note"/>',
      foot: '<button class="btn btn-primary btn-block" data-a="note-done">Done</button>' };
  };
  P2.A['note-done'] = function () { P2.sheet.closeAll(); P2.render(); };
  P2.A['drop-sheet'] = function () { P2.sheet.open('drop', {}); };
  P2.A['drop-go'] = function () {
    var s = S().session, ex = cur(); s.exercises.splice(s.exIdx, 1); s.exIdx = Math.min(s.exIdx, s.exercises.length - 1); s.changed = true;
    P2.sheet.closeAll(); s.anim = true; P2.render(); P2.toast({ title: 'Exercise dropped', sub: Dt.ex[ex.exId].name, icon: 'trash-outline' });
  };
  P2.sheetDefs.drop = function () {
    var ex = cur();
    return { title: 'Drop this exercise?', sub: '"' + esc(Dt.ex[ex.exId].name) + '" leaves this workout. Nothing logged is lost.', body: '', foot: '<button class="btn btn-primary btn-block" data-a="drop-go">Drop</button><button class="btn btn-muted btn-block" data-a="sheet-close">Cancel</button>' };
  };
  P2.A['manual-dur'] = function () {
    var s = S().session; s.manualDur = s.manualDur >= 240 ? 15 : s.manualDur + 15; P2.render();
  };

  /* ---- Finish: save immediately, then show the summary (study 5) ---- */
  Ses.finish = function () {
    var st = S(), s = st.session; if (!s) return;
    cancelAuto();
    var exs = [], prs = 0, prList = [];
    s.exercises.forEach(function (e) {
      var done = e.sets.filter(function (x) { return x.done; });
      if (!done.length) return;
      var best = null;
      done.forEach(function (x) { if (isW(x) && Dt.prCheck(e.exId, x, st.history, done.slice(0, done.indexOf(x)))) { if (!best || x.weight * x.reps > best.weight * best.reps || (!x.weight && x.reps > best.reps)) best = x; } });
      if (best) { prs++; prList.push({ exId: e.exId, reps: best.reps, weight: best.weight }); }
      exs.push({ exId: e.exId, sets: done.map(function (x) { return { reps: x.reps, weight: x.weight, kind: x.kind || 'working', done: true, note: x.note || '' }; }) });
    });
    if (!exs.length) { st.session = null; st.parked = false; P2.go('home', {}); return P2.toast({ title: 'Nothing logged', sub: 'Tick at least one set to save a workout', icon: 'information-circle-outline' }); }
    var date = s.date, dur = s.manual ? s.manualDur * 60 : Math.max(s.elapsed, 60);
    var rec = { id: 'u_' + Date.now(), date: date, ts: D.parse(date).getTime() + 19 * 3600000 + st.history.length, routineId: s.routineId, name: s.name, family: s.family || guessFamily(exs), durationSec: dur, light: s.light, exercises: exs, prs: prs, prList: prList };
    Dt.tally(rec);
    // vs last time: average per-exercise change against the latest earlier session sharing an exercise
    var changes = [];
    exs.forEach(function (e) {
      var prev = Dt.histFor(e.exId).filter(function (h) { return !h.light; })[0]; if (!prev) return;
      var f = function (sets) { return sets.filter(isW).reduce(function (n, x) { return n + (x.weight ? x.weight * x.reps : x.reps); }, 0); };
      var a = f(e.sets), b = f(prev.sets); if (b > 0) changes.push((a - b) / b * 100);
    });
    var vs = changes.length ? Math.round(changes.reduce(function (n, x) { return n + x; }, 0) / changes.length) : null;
    st.history.push(rec);
    st.lastFinish = { rec: rec, session: s, vs: vs, firstTime: vs === null, named: null, saved: false };
    st.session = null; st.parked = false;
    P2.go('finish', {}, { anim: 'up' });
  };
  function guessFamily(exs) {
    var c = {}; exs.forEach(function (e) { Dt.FAMILY_ORDER.forEach(function (f) { if (Dt.FAMILIES[f].muscles.indexOf(Dt.ex[e.exId].p) >= 0) c[f] = (c[f] || 0) + 1; }); });
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0] || 'push';
  }

  /* ---- Registry ---- */
  function setup(state) {
    P2.enterScenario('planned', 'home');
    Ses.start({ routineId: 'pull', noCountdown: state !== 'countdown' });
    var s = S().session;
    if (state === 'countdown') { s.countdown = 5; return; }
    s.elapsed = 3;
    if (state === 'resting' || state === 'paused' || state === 'locked') {
      var ex = s.exercises[0]; ex.sets[0].done = true; ex.sets[1].done = true;
      s.rest = { total: 150, remaining: 147, label: 'RESTING' };
    }
    if (state === 'paused') s.paused = true;
    if (state === 'locked') s.locked = true;
    P2.render();
  }
  P2.registerScreen({
    id: 'session', group: 'core', label: 'Live session',
    states: [{ id: 'active', label: 'Active (no rest)' }, { id: 'countdown', label: 'Start countdown' }, { id: 'paused', label: 'Paused' }, { id: 'locked', label: 'Screen locked' }],
    enter: setup,
    ref: { imgs: [{ src: 'reference/04-session.png', cap: 'Session, resting after set 2' }] },
    notes: {
      copied: ['Header: minimise chevron, IN PROGRESS dot, clock, lock, pause; locked state becomes a "Hold to unlock" chip (650 ms hold).', 'Exercise N of M with live volume, segmented progress, muscle mini-figure and "All" overview.',
        'LAST / NEXT lines with the plain-language reason, art panel, rest panel, set table with steppers and tick rings, Add exercise / note, prev / primary / next, Drop exercise and Finish Session links.', 'Primary button label rules (SET DONE, NEXT EXERCISE, FINISH SESSION); auto-advance 0.9 s after the last set, auto-finish 1.5 s after the final one.',
        'Set sheet (6 set types, per-set rest, note, delete), Add / Swap / Overview / Muscles sheets, carry-over of edited values to later undone sets, warm-up ramp.'],
      changed: ['Done rows and rings use the indigo tint instead of sage green; rest card uses an indigo accent.', 'Overview reordering uses up / down arrows instead of a drag handle (works on mouse and keyboard).',
        'Tapping a value opens a RulerPicker sheet (step from Settings > Weight step, plate hint, type-it fallback); steppers repeat on hold; the rest bar is one clipped SVG that drains once a second.', 'Left out for now: race chip, superset / jump set chaining, stopwatch card, plate calculator, RPE / RIR column, manual start-time ruler.'],
    },
  });
  P2.registerScreen({
    id: 'rest', group: 'core', label: 'Rest panel',
    states: [{ id: 'resting', label: 'Resting, 2 of 4 sets' }],
    enter: function () { setup('resting'); },
    ref: { imgs: [{ src: 'reference/store-03-rest.jpg', cap: 'Store shot: resting' }] },
    notes: {
      copied: ['Appears automatically when a set is ticked: −15 / +15 pills, RESTING tab, draining tick bars, elapsed clock, huge countdown with TAP TO CHANGE, sets done / total.', 'Tap the panel to change the time; swipe sideways to skip; Rest over toast at zero.', 'Pause freezes the countdown.'],
      changed: ['Draining bars and the countdown use indigo; no beep or voice coach in the prototype.', 'The "change" control is a stepper sheet with presets and hold-to-repeat.'],
    },
  });
})();
