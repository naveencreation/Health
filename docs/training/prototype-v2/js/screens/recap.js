/* Monthly recap "story": paged full-bleed cards. Tap right / left half or swipe to move. Route name: 'recap' (params: { month: 'YYYY-MM' }). B section 10. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, pg = P2.pg, W = P2.W, F = P2.fmt, esc = P2.esc, ic = P2.icon;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var st = { page: 0, month: null, share: 0, swiped: false };

  function monthOf(k) { return k.slice(0, 7); }
  function prevMonth(mk) { var y = +mk.slice(0, 4), m = +mk.slice(5, 7) - 1; if (m === 0) { y--; m = 12; } return y + '-' + (m < 10 ? '0' + m : m); }
  function mName(mk) { return MONTHS[+mk.slice(5, 7) - 1]; }
  function daysIn(mk) { return new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate(); }
  pg.recapDefaultMonth = function () {
    var t = pg.today(), mk = monthOf(t);
    if (+t.slice(8, 10) <= 7 && pg.sessions().some(function (s) { return monthOf(s.date) === prevMonth(mk); })) return prevMonth(mk);
    return mk;
  };
  function versus(n, prev, prevName, unit) {
    if (prev === null || prev === undefined || prev <= 0) return '';
    var d = n - prev;
    if (d === 0) return '<div class="rc-vs">' + ic('remove', 16) + 'Same as in ' + prevName + '</div>';
    return '<div class="rc-vs">' + ic(d > 0 ? 'arrow-up' : 'arrow-down', 16) + (unit ? unit(Math.abs(d)) : Math.abs(d)) + (d > 0 ? ' more' : ' less') + ' than in ' + prevName + '</div>';
  }

  function build(mk) {
    var all = pg.sessions(), ss = all.filter(function (s) { return monthOf(s.date) === mk; }), pk = prevMonth(mk), prev = all.filter(function (s) { return monthOf(s.date) === pk; });
    var o = { mk: mk, name: mName(mk), prevName: mName(pk), n: ss.length, prevN: prev.length, ss: ss, pages: [] };
    var days = {}; ss.forEach(function (s) { days[s.date] = 1; });
    var longest = 0, run = 0; for (var d = 1; d <= daysIn(mk); d++) { var k = mk + '-' + (d < 10 ? '0' + d : d); if (days[k]) { run++; longest = Math.max(longest, run); } else run = 0; }
    var sec = ss.reduce(function (n, s) { return n + s.durationSec; }, 0), vol = ss.reduce(function (n, s) { return n + s.volume; }, 0);
    var prevSec = prev.reduce(function (n, s) { return n + s.durationSec; }, 0), prevVol = prev.reduce(function (n, s) { return n + s.volume; }, 0);
    var byEx = {}; ss.forEach(function (s) { s.exercises.forEach(function (e) { var w = pg.working(e), r = byEx[e.exId] || (byEx[e.exId] = { id: e.exId, sets: 0, vol: 0, best: 0, days: {} }); r.sets += w.length; r.days[s.date] = 1; w.forEach(function (x) { r.vol += (x.weight || 0) * (x.reps || 0); r.best = Math.max(r.best, x.weight || 0); }); }); });
    var exList = Object.keys(byEx).map(function (k) { return byEx[k]; });
    var firstIn = ss.length ? ss[0].date : null, earlier = all.filter(function (s) { return firstIn && s.date < mk + '-01'; });
    var seen = {}; earlier.forEach(function (s) { s.exercises.forEach(function (e) { seen[e.exId] = 1; }); });
    var fresh = exList.filter(function (e) { return !seen[e.id]; }), musc = pg.setsByMuscle(mk + '-01', mk + '-31'), pm = pg.setsByMuscle(pk + '-01', pk + '-31');
    var mk2 = Object.keys(musc).sort(function (a, b) { return musc[b] - musc[a]; })[0];
    var left = Object.keys(pm).filter(function (k) { return pm[k] >= 4 && !musc[k]; })[0];
    var wd = [0, 0, 0, 0, 0, 0, 0]; ss.forEach(function (s) { wd[D.dow(s.date)]++; });
    var best = {}, prs = [], bestIn = {}; all.forEach(function (s) { s.exercises.forEach(function (e) { if (s.light) return; var cur = 0, bw = 0, br = 0; pg.working(e).forEach(function (x) { var v = x.weight > 0 ? pg.e1rm(x.weight, x.reps) : x.reps; if (v > cur) { cur = v; bw = x.weight; br = x.reps; } }); if (best[e.exId] !== undefined && cur > best[e.exId] && monthOf(s.date) === mk) bestIn[e.exId] = { exId: e.exId, w: bw, r: br, v: cur }; best[e.exId] = Math.max(best[e.exId] || 0, cur); }); });
    prs = Object.keys(bestIn).map(function (k) { return bestIn[k]; }).sort(function (a, b) { return b.v - a.v; });
    var peak = ss.slice().sort(function (a, b) { return b.volume - a.volume; })[0], longestS = ss.slice().sort(function (a, b) { return b.durationSec - a.durationSec; })[0];
    var medals = pg.awards().filter(function (m) { return m.won && monthOf(m.won) === mk; });
    var hours = ss.map(function (s) { return pg.startHour(s); }), avgH = hours.length ? hours.reduce(function (n, x) { return n + x; }, 0) / hours.length : 0;
    var P_ = o.pages;
    if (!ss.length) { P_.push({ t: 'empty' }); return o; }
    P_.push({ t: 'hello' });
    P_.push({ t: 'count', days: days, longest: longest });
    P_.push({ t: 'time', sec: sec, prevSec: prevSec });
    if (vol > 0) P_.push({ t: 'vol', vol: vol, prevVol: prevVol, top: exList.slice().sort(function (a, b) { return b.vol - a.vol; })[0] });
    if (ss.length >= 3) P_.push({ t: 'peak', s: peak });
    if (earlier.length && fresh.length) P_.push({ t: 'fresh', list: fresh });
    P_.push({ t: 'lift', list: exList.slice().sort(function (a, b) { return b.sets - a.sets; }) });
    if (mk2) P_.push({ t: 'muscle', k: mk2, n: Math.round(musc[mk2]), left: left });
    P_.push({ t: 'records', list: prs, sets: ss.reduce(function (n, s) { return n + s.setCount; }, 0) });
    if (medals.length) P_.push({ t: 'medals', list: medals });
    P_.push({ t: 'habit', wd: wd, avgH: avgH });
    P_.push({ t: 'share' });
    o.longestS = longestS; o.vol = vol; o.sec = sec;
    return o;
  }
  function hm(sec) { var h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return [h, m]; }
  function clock(h) { var H = Math.floor(h), M = Math.round((h - H) * 60); return ((H + 11) % 12 + 1) + ':' + (M < 10 ? '0' + M : M) + ' ' + (H >= 12 ? 'pm' : 'am'); }
  var GHOST = { hello: 'Month', count: 'Workouts', time: 'Time', vol: 'Load', peak: 'Peak', fresh: 'Fresh', lift: 'Lift', muscle: 'Muscle', records: 'Records', medals: 'Medals', habit: 'Habit', share: 'Share', empty: 'Month' };

  function pageHtml(r, pg_) {
    var t = pg_.t, h = '';
    function big(n, word) { return '<div class="rc-huge"><span class="rc-count" data-to="' + n + '">' + n + '</span>' + (word ? '<small>' + word + '</small>' : '') + '</div>'; }
    function chips(a) { return '<div class="rc-chips">' + a.map(function (c) { return '<div><small>' + c[0] + '</small><b>' + c[1] + '</b></div>'; }).join('') + '</div>'; }
    if (t === 'empty') return '<div class="rc-in"><div class="rc-k">' + r.name + '</div><h2 class="rc-t">No workouts in ' + r.name + ' yet.</h2><p class="rc-p">Your first one opens this up.</p><button class="rc-btn" data-a="pg-back">Close</button></div>';
    if (t === 'hello') return '<div class="rc-in"><div class="rc-avatar"><i></i><i></i><span>' + ic('person', 44) + '</span></div><h2 class="rc-t">Hi, Alex</h2><p class="rc-p">Shall we see what you did in ' + r.name + '?</p><button class="rc-btn" data-a="rc-next">Let\'s go</button></div>';
    if (t === 'count') {
      var first = new Date(+r.mk.slice(0, 4), +r.mk.slice(5, 7) - 1, 1).getDay(), lead = (first + 6) % 7, cells = '';
      for (var i = 0; i < lead; i++) cells += '<i></i>';
      for (var d = 1; d <= daysIn(r.mk); d++) { var k = r.mk + '-' + (d < 10 ? '0' + d : d); cells += '<i class="' + (pg_.days[k] ? 'on' : '') + '">' + d + '</i>'; }
      return '<div class="rc-in"><div class="rc-k">This month you trained</div>' + big(r.n, r.n === 1 ? 'workout' : 'workouts') + versus(r.n, r.prevN, r.prevName) + '<div class="rc-cal" aria-label="Calendar of trained days">' + cells + '</div>' +
        (pg_.longest >= 2 ? '<p class="rc-line">' + pg_.longest + ' days in a row, your longest streak</p>' : '') + '</div>';
    }
    if (t === 'time') {
      var x = hm(pg_.sec), max = Math.max.apply(null, r.ss.map(function (s) { return s.durationSec; })), L = r.longestS;
      return '<div class="rc-in"><div class="rc-k">Time under the bar</div><div class="rc-huge"><span class="rc-count" data-to="' + x[0] + '">' + x[0] + '</span><small>h</small> <span class="rc-count" data-to="' + x[1] + '">' + x[1] + '</span><small>min</small></div>' + versus(pg_.sec, pg_.prevSec, r.prevName, function (s) { var z = hm(s); return z[0] ? z[0] + ' h ' + z[1] + ' min' : z[1] + ' min'; }) +
        '<div class="rc-mini">' + r.ss.map(function (s) { return '<i style="height:' + Math.max(8, s.durationSec / max * 64) + 'px"></i>'; }).join('') + '</div><p class="rc-line">' + Math.round(pg_.sec / r.n / 60) + ' min per workout on average</p>' + (L ? '<p class="rc-line">Longest session: ' + Math.round(L.durationSec / 60) + ' min, on ' + D.md(L.date) + '</p>' : '') + '</div>';
    }
    if (t === 'vol') {
      var v = pg.fmtVol(pg_.vol), cars = Math.min(14, Math.floor(pg_.vol / 1500));
      return '<div class="rc-in"><div class="rc-k">You moved</div><div class="rc-huge"><span class="rc-count" data-to="' + v[0] + '">' + v[0] + '</span><small>' + v[1] + '</small></div>' + versus(pg_.vol, pg_.prevVol, r.prevName, function (z) { var q = pg.fmtVol(z); return q[0] + ' ' + q[1]; }) +
        (cars ? '<div class="rc-cars" aria-hidden="true">' + new Array(cars + 1).join(ic('car-sport-outline', 22)) + '</div><p class="rc-line">' + (cars === 1 ? 'Like lifting a car' : 'Like lifting ' + cars + ' cars') + '</p>' : '') +
        (pg_.top ? '<p class="rc-line">Most of it: ' + esc(Dt.ex[pg_.top.id].name) + ', ' + pg.fmtVol(pg_.top.vol).join(' ') + '</p>' : '') + '</div>';
    }
    if (t === 'peak') {
      var s = pg_.s, v2 = pg.fmtVol(s.volume);
      return '<div class="rc-in"><div class="rc-k">Your toughest session</div><h2 class="rc-t">' + D.long(s.date) + '</h2><p class="rc-p">' + esc(s.name) + '</p>' + chips([['Lifted', v2[0] + ' ' + v2[1]], ['Duration', Math.round(s.durationSec / 60) + ' min'], ['Sets', s.setCount]]) +
        '<div class="rc-tiles">' + s.exercises.slice(0, 6).map(function (e) { return '<div>' + (Dt.ex[e.exId].art ? W.art(e.exId, 62) : '<span class="ex-art-box fallback" style="width:62px;height:62px">' + ic('barbell-outline', 22) + '</span>') + '<small>' + esc(Dt.ex[e.exId].name) + '</small></div>'; }).join('') + '</div></div>';
    }
    if (t === 'fresh') {
      return '<div class="rc-in"><div class="rc-k">First time this month</div>' + big(pg_.list.length, pg_.list.length === 1 ? 'new exercise' : 'new exercises') + '<div class="rc-tiles">' + pg_.list.slice(0, 6).map(function (e) { return '<div>' + (Dt.ex[e.id].art ? W.art(e.id, 62) : '<span class="ex-art-box fallback" style="width:62px;height:62px">' + ic('barbell-outline', 22) + '</span>') + '<small>' + esc(Dt.ex[e.id].name) + '</small></div>'; }).join('') + '</div>' + (pg_.list.length > 6 ? '<p class="rc-line">And ' + (pg_.list.length - 6) + ' more</p>' : '') + '</div>';
    }
    if (t === 'lift') {
      var top = pg_.list[0], ex = Dt.ex[top.id];
      return '<div class="rc-in"><div class="rc-k">Exercise of the month</div><h2 class="rc-t">' + esc(ex.name) + '</h2>' + chips([['Sets', top.sets], ['Best', top.best ? F.num(top.best) + ' kg' : '—'], ['Days', Object.keys(top.days).length]]) +
        '<div class="rc-k" style="margin-top:22px">Right behind it</div><div class="rc-list">' + pg_.list.slice(1, 5).map(function (e) { return '<div><span>' + esc(Dt.ex[e.id].name) + '</span><b>' + e.sets + ' sets</b></div>'; }).join('') + '</div></div>';
    }
    if (t === 'muscle') {
      return '<div class="rc-in"><div class="rc-k">Muscle of the month</div><h2 class="rc-t">' + Dt.muscleLabel(pg_.k) + '</h2>' + big(pg_.n, 'sets') + '<div class="rc-fig">' + P2.pgFigure(function (s) { return s === pg_.k ? '#FFFFFF' : 'rgba(255,255,255,.22)'; }, 190, null) + '</div>' + (pg_.left ? '<p class="rc-line">Left out this month: ' + Dt.muscleLabel(pg_.left) + '</p>' : '') + '</div>';
    }
    if (t === 'records') {
      return '<div class="rc-in"><div class="rc-k">New records</div>' + (pg_.list.length ? '<div class="rc-list big">' + pg_.list.slice(0, 4).map(function (p) { return '<div><span>' + esc(Dt.ex[p.exId].name) + '</span><b>' + (p.w ? F.num(p.w) + ' kg × ' : '') + p.r + '</b></div>'; }).join('') + '</div>' : '<h2 class="rc-t">No records this time</h2><p class="rc-p">But ' + pg_.sets + ' sets went in the bank.</p>') + '</div>';
    }
    if (t === 'medals') {
      return '<div class="rc-in"><div class="rc-k">Medals you won</div><div class="rc-medals">' + pg_.list.slice(0, 9).map(function (m) { return '<div><span>' + ic(m.icon, 26) + '</span><small>' + esc(m.name) + '</small></div>'; }).join('') + '</div>' + (pg_.list.length > 9 ? '<p class="rc-line">And ' + (pg_.list.length - 9) + ' more</p>' : '') + '</div>';
    }
    if (t === 'habit') {
      var mx = Math.max.apply(null, pg_.wd), fav = pg_.wd.indexOf(mx);
      return '<div class="rc-in"><div class="rc-k">Your moment</div><h2 class="rc-t">' + D.DAYL[fav] + 's</h2><div class="rc-wd">' + pg_.wd.map(function (n, i) { return '<div><i class="' + (i === fav ? 'on' : '') + '" style="height:' + (n ? Math.max(10, n / mx * 90) : 4) + 'px"></i><small>' + D.DAYS[i].charAt(0) + '</small></div>'; }).join('') + '</div><p class="rc-line">You usually start at ' + clock(pg_.avgH) + '</p></div>';
    }
    if (t === 'share') {
      var cards = ['Summary', 'Calendar', 'Exercise'], c = st.share, v3 = pg.fmtVol(r.vol), top2 = r.ss.length ? Object.keys({}) : [];
      var inner = c === 0 ? '<b>' + r.n + '</b><small>workouts</small><b>' + Math.round(r.sec / 3600) + ' h</b><small>time</small><b>' + v3[0] + ' ' + v3[1] + '</b><small>lifted</small>' : c === 1 ? '<div class="rc-cal sm">' + (function () { var days2 = {}; r.ss.forEach(function (s) { days2[s.date] = 1; }); var o2 = ''; for (var d = 1; d <= daysIn(r.mk); d++) { var k = r.mk + '-' + (d < 10 ? '0' + d : d); o2 += '<i class="' + (days2[k] ? 'on' : '') + '">' + d + '</i>'; } return o2; })() + '</div>' : '<b>' + esc(Dt.ex[pgTop(r)].name) + '</b><small>exercise of the month</small>';
      return '<div class="rc-in"><div class="rc-k">Your month, ready to share</div><div class="rc-cardpg"><div class="rc-sc"><em>' + r.name.toUpperCase() + '</em>' + inner + '</div></div><div class="rc-dots">' + cards.map(function (x, i) { return '<button class="' + (i === c ? 'on' : '') + '" data-a="rc-card" data-i="' + i + '" aria-label="' + x + ' card"></button>'; }).join('') + '</div><p class="rc-line" style="text-align:center">' + cards[c] + '</p><button class="rc-btn" data-a="pg-share-open" data-kind="recap">Share</button></div>';
    }
    return h;
  }
  function pgTop(r) { var c = {}; r.ss.forEach(function (s) { s.exercises.forEach(function (e) { c[e.exId] = (c[e.exId] || 0) + pg.working(e).length; }); }); return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0]; }

  var cache = null;
  function data() { var mk = st.month || pg.recapDefaultMonth(); if (!cache || cache.mk !== mk || cache.n !== pg.sessions().length) cache = build(mk); return cache; }

  P2.routes.recap = {
    chrome: 'full',
    render: function (p) {
      if (p && p.month) st.month = p.month; var r = data(), n = r.pages.length; st.page = Math.max(0, Math.min(st.page, n - 1));
      var page = r.pages[st.page], bg = (st.page % 5);
      return '<div class="rc rc-bg' + bg + '" data-page="' + st.page + '"><div class="rc-ghost" aria-hidden="true">' + GHOST[page.t] + '</div>' +
        '<button class="rc-zone l" data-a="rc-prev" aria-label="Previous page"></button><button class="rc-zone r" data-a="rc-next" aria-label="Next page"></button>' +
        '<div class="rc-top"><span class="rc-month">' + r.name + ' ' + r.mk.slice(0, 4) + '</span><button class="rc-x" data-a="pg-back" aria-label="Close recap">' + ic('close', 22) + '</button></div>' +
        '<div class="rc-rail" aria-label="Page ' + (st.page + 1) + ' of ' + n + '">' + r.pages.map(function (x, i) { return '<i class="' + (i < st.page ? 'done' : i === st.page ? 'cur' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="rc-body">' + pageHtml(r, page) + '</div></div>';
    },
    after: function (el) {
      var root = el.querySelector('.rc'); if (!root) return;
      Array.prototype.forEach.call(root.querySelectorAll('.rc-count'), function (n) {
        var to = parseFloat(n.getAttribute('data-to')); if (P2.reducedMotion || isNaN(to)) return;
        var t0 = null, txt = n.getAttribute('data-to'), dec = (txt.split('.')[1] || '').length;
        (function step(t) { if (!document.body.contains(n)) return; t0 = t0 || t; var k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3); n.textContent = (to * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); else n.textContent = txt; })(performance.now());
      });
      var x0 = null, y0 = null;
      root.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; st.swiped = false; });
      root.addEventListener('pointerup', function (e) {
        if (x0 === null) return; var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
        if (Math.abs(dx) > 50 || Math.abs(dy) > 50) { st.swiped = true; var fwd = Math.abs(dx) > Math.abs(dy) ? dx < 0 : dy < 0; if (fwd) go(1); else go(-1); }
      });
    },
  };
  function go(d) {
    var r = data(), n = st.page + d;
    if (n < 0) { if (d < 0 && st.page === 0) return P2.A['pg-back'](); return; }
    if (n >= r.pages.length) return;
    st.page = n; P2.render({ anim: 'fade' });
  }
  P2.A['rc-next'] = function () { if (st.swiped) { st.swiped = false; return; } go(1); };
  P2.A['rc-prev'] = function () { if (st.swiped) { st.swiped = false; return; } go(-1); };
  P2.A['rc-card'] = function (el) { st.share = +el.getAttribute('data-i'); P2.render(); };

  P2.registerScreen({
    id: 'recap', group: 'library', label: 'Monthly recap (story)', states: [{ id: 'cur', label: 'This month' }, { id: 'prev', label: 'Last month (richer)' }, { id: 'empty', label: 'Empty month' }],
    enter: function (s) {
      pg.reset(); st.page = 0; st.share = 0; cache = null; st.month = s === 'prev' ? '2026-10' : null; P2.pgEnter(); if (s === 'empty') pg.empty = true;
      P2.go('progress', {}); P2.pgGo('recap');
    },
    ref: { imgs: [], spec: { title: 'Monthly recap story', layout: ['1 Hello, 2 Workouts + calendar, 3 Time, 4 Volume (cars), 5 Toughest session', '6 Fresh exercises, 7 Exercise of the month, 8 Muscle of the month, 9 Records', '10 Medals, 11 Your moment (weekday bars), 12 Share (3 cards)', 'Tap right / left half or swipe to move; side segment rail; month label; close X', 'Cardio, steps, sleep and food pages appear only with that data (none in this sample)'], states: ['Month with data', 'Empty month: "No workouts in {month} yet" + Close'] } },
    notes: { copied: ['Page order and conditional pages, versus lines, car metaphor (one per 1500 kg), tap / swipe navigation, rail, ghost ticker word'], changed: ['Our own indigo gradients and CSS visuals (no screenshot exists)', 'Entry from Progress banner, and exposed as route "recap" for Profile'] },
  });
})();
