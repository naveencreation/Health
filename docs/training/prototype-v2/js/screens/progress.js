/* Progress tab: hero tiles, consistency, totals, muscle map (week / 30D / recovery / untrained), radar, this week, strength, balance,
 * sleep and energy, records, timeline, measurements, health card. Plus its sheets. See gymmane-study/B section 7. */
(function () {
  'use strict';
  var P = window.P, P2 = window.P2, Dt = P2.data, D = P2.d, pg = P2.pg, C = P2.pgc, W = P2.W, F = P2.fmt, esc = P2.esc, ic = P2.icon;
  var ui = (P2.pgUi = { map: 'week', sel: null, setsOpen: false, prAll: false, prQ: '', balInfo: false, radarSel: null, health: { 'Resting HR': 1, HRV: 1, 'Blood oxygen': 1, Sleep: 1, 'Active calories': 1, Distance: 0, Floors: 0, 'Average HR': 0, 'Breathing rate': 0, 'Blood pressure': 0, 'Body temperature': 0, Elevation: 0 } });

  /* ---------- navigation helpers shared by my screens ---------- */
  P2.pgGo = function (name, params) {
    params = params || {};
    params._back = { name: P2.view.name, params: P2.view.params };
    P2.go(name, params, { anim: 'up' });
  };
  P2.pgEnter = function () { P2.sheet.closeAll(true); Dt.scenario('planned'); };
  P2.A['pg-back'] = function () {
    var b = P2.view.params && P2.view.params._back;
    if (b) P2.go(b.name, b.params || {}, { anim: 'fade' }); else P2.go('progress', {}, { anim: 'fade' });
  };
  P2.A['pg-go'] = function (el) {
    var p = {}; (el.getAttribute('data-p') || '').split('&').forEach(function (kv) { if (kv) { var a = kv.split('='); p[a[0]] = decodeURIComponent(a[1] || ''); } });
    var to = el.getAttribute('data-to');
    if (to === 'measures' && P2.registerMeasures) P2.registerMeasures();
    if (!P2.routes[to]) return P2.toast({ title: 'Coming next', sub: 'This screen is built by another pass', icon: 'time-outline' });
    if (to === 'trend' && P2.L && P2.L.open) return P2.L.open('trend', p);   // exercise trend lives with the Library screens
    P2.pgGo(to, p);
  };
  P2.pgHead = function (title, right, back) {
    return '<div class="hdr"><button class="round-btn" data-a="' + (back || 'pg-back') + '" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="ttl">' + esc(title) + '</div>' + (right || '<span class="sp"></span>') + '</div>';
  };
  P2.pgHeat = function (ratio) { return ratio <= 0 ? 'var(--h0)' : ratio < 0.34 ? 'var(--h1)' : ratio < 0.67 ? 'var(--h2)' : ratio < 1 ? 'var(--h3)' : 'var(--h4)'; };

  /** Body figure(s). colorFn(slug) -> css colour. Muscles are tappable when action is given. */
  P2.pgFigure = function (colorFn, h, action, sides) {
    return (sides || ['front', 'back']).map(function (side) {
      var svg = P.components.bodyMap({ sex: 'male', side: side, mode: 'heat', heatStats: {}, heightPx: h, action: action || null });
      svg = svg.replace(/fill="[^"]*"([^>]*?data-muscle="([^"]+)")/g, function (m, rest, slug) { return 'fill="' + colorFn(slug) + '"' + rest; });
      if (!action) svg = svg.replace(/<path d="([^"]+)" fill="rgba\([^"]*"/g, '<path d="$1" fill="var(--h0)"');
      return '<div class="pg-fig">' + svg + '</div>';
    }).join('');
  };
  function fmtHours(h) { return h < 48 ? h + ' h' : Math.round(h / 24) + ' days'; }
  function mname(k) { return Dt.muscleLabel(k); }
  function dayLabel(n) { return n === 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago'; }

  /* ---------- sections ---------- */
  function head() {
    var has = pg.sessions().length > 0;
    return '<div class="pg-top"><h1 class="pg-h1">Progress</h1><div class="pg-pill" role="group" aria-label="Progress actions">' +
      (has ? '<button data-a="pg-history" aria-label="History">' + ic('time-outline', 20) + '</button><i></i>' : '') +
      '<button data-a="pg-report" aria-label="Report">' + ic('document-text-outline', 20) + '</button><i></i>' +
      '<button class="acc" data-a="pg-share-open" aria-label="Share">' + ic('share-outline', 19) + '<span>Share</span></button></div></div>';
  }
  function setupCard(top) {
    var rows = [
      ['Log your first workout', pg.sessions().length > 0, 'pg-setup-workout'], ['Write down your body weight', pg.bwList().length > 0, 'pg-bw-log'],
      ['Take your measurements', pg.measureRows().length > 0, 'pg-setup-body'], ['Take your first progress photo', pg.photoEntries().length > 0, 'pg-setup-photo'],
    ];
    if (rows.every(function (r) { return r[1]; })) return '';
    return '<div class="card pg-setup"><div class="pg-setup-t">Fill these in and the rest of the page fills itself</div><div class="hint">Every number here comes from what you log. Nothing is sent anywhere.</div>' +
      rows.map(function (r) {
        return '<button class="pg-check' + (r[1] ? ' done' : '') + '" data-a="' + (r[1] ? 'noop' : r[2]) + '"><span class="pg-ck">' + (r[1] ? ic('checkmark', 15) : '') + '</span><span class="grow">' + r[0] + '</span>' + (r[1] ? '' : ic('chevron-forward', 18)) + '</button>';
      }).join('') + '</div>';
  }
  function tiles() {
    var t = pg.today(), v30 = pg.volumeWindow(t, 30), vp = pg.volumeWindow(D.add(t, -30), 30), vv = pg.fmtVol(v30), badge = '';
    if (vp > 0 && v30 > 0) { var pct = Math.round((v30 / vp - 1) * 100); badge = '<span class="pg-badge ' + (pct >= 0 ? 'up' : 'down') + '">' + ic(pct >= 0 ? 'trending-up' : 'trending-down', 13) + Math.abs(pct) + '%</span>'; }
    var spark = pg.sessions().length ? C.spark(pg.volumeSpark(), { w: 150, h: 58, labels: [(Math.round(v30 / 100) / 10 >= 1 ? Math.round(v30 / 1000 + 0.5) : Math.round(v30)) + '', '0'] }) : C.spark([]);
    var l = pg.bwList(), last = l[l.length - 1], bwSpark = C.spark(l.slice(-12).map(function (x) { return x.kg; }), { w: 150, h: 58, labels: l.length ? [String(Math.ceil(Math.max.apply(null, l.slice(-12).map(function (x) { return x.kg; })))), String(Math.floor(Math.min.apply(null, l.slice(-12).map(function (x) { return x.kg; }))))] : null });
    return '<div class="pg-tiles"><div class="card pg-tile"><div class="eyebrow">Volume · 30D ' + badge + '</div><div class="pg-big">' + vv[0] + '<small>' + vv[1] + '</small></div>' + spark + '</div>' +
      '<button class="card pg-tile" data-a="pg-bw-open" aria-label="Bodyweight"><div class="eyebrow">Weight</div>' +
      (last ? '<div class="pg-big">' + F.num(last.kg) + '<small>kg</small></div><div class="pg-cap">' + D.md(last.date) + '</div>' + bwSpark : '<div class="pg-big">&mdash;</div><div class="pg-cap pg-acc">Add yours</div>' + C.spark([])) + '</button></div>';
  }
  var HEATS = { indigo: 'Indigo', ember: 'Ember', green: 'Green', grey: 'Grey' };
  function consistency() {
    var cols = pg.heatGrid(12), streak = pg.streak(), wd = pg.weekDays(), goal = Dt.S.weeklyGoal, lbl = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    var months = '<div class="pg-months" style="grid-template-columns:repeat(12,1fr)">' + cols.map(function (c) { return '<span>' + c.label + '</span>'; }).join('') + '</div>';
    var grid = '<div class="pg-heatwrap"><div class="pg-wdl">' + lbl.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="pg-heat">' + cols.map(function (c) {
      return '<div class="pg-hcol">' + c.cells.map(function (x) { return '<button class="pg-hc l' + x.level + (x.future ? ' future' : '') + '" data-a="pg-day" data-d="' + x.date + '" aria-label="' + D.long(x.date) + (x.level ? ', trained' : '') + '"></button>'; }).join('') + '</div>';
    }).join('') + '</div></div>';
    return '<div class="card pg-card"><div class="pg-row"><div class="eyebrow">Consistency</div><button class="pg-swatch" data-a="pg-heat-open" aria-label="Heat colour"><i class="s1"></i><i class="s2"></i><i class="s3"></i>' + ic('chevron-down', 14) + '</button></div>' + months + grid +
      '<div class="pg-foot"><span class="pg-streak">' + ic('flame', 16) + streak + '-day streak</span><span>' + wd + ' of ' + goal + ' this week</span></div></div>';
  }
  function totals() {
    var t = pg.totals(), v = pg.fmtVol(t.vol), tm = pg.fmtTime(t.sec);
    function cell(k, n, u) { return '<div class="card pg-total"><div class="eyebrow">' + k + '</div><div class="pg-big">' + n + (u ? '<small>' + u + '</small>' : '') + '</div></div>'; }
    return '<div class="pg-totals">' + cell('Sessions', t.sessions) + cell('Sets', t.sets) + cell('Time', tm[0], tm[1]) + cell('Lifted', v[0], v[1]) + '</div>';
  }
  function recapBanner() {
    var m = D.MON[D.parse(pg.today()).getMonth()], long = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][D.parse(pg.today()).getMonth()];
    return '<button class="card pg-recap-btn" data-a="pg-recap-open"><span class="row-ico">' + ic('sparkles', 20) + '</span><span class="grow"><div class="rb-t">Your ' + long + ' recap</div><div class="rb-s">A short story of your month</div></span>' + ic('chevron-forward', 18) + '</button>';
  }

  /* muscle map */
  function mapCard() {
    var t = pg.today(), m = ui.map, h = '<div class="card pg-card"><div class="pg-segrow">' +
      [['week', 'Week'], ['30d', '30D'], ['recovery', 'Recovery'], ['untrained', 'Untrained']].map(function (s) { return '<button class="pg-seg' + (m === s[0] ? ' on' : '') + '" data-a="pg-map" data-m="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pg-row"><div class="eyebrow">Muscle map</div>' + (m === 'week' || m === '30d' ? '<button class="link-pill" data-a="pg-target-open">Goals</button>' : m === 'recovery' ? '<button class="link-pill" data-a="pg-rec-open">Adjust</button>' : '<span></span>') + '</div>';
    var has = pg.sessions().length > 0, color, readout = '', cap = '', legend = '', extra = '';
    if (m === 'week' || m === '30d') {
      var from = m === 'week' ? D.weekStart(t) : D.add(t, -29), tg = m === 'week' ? pg.target : pg.target * 30 / 7, sets = pg.setsByMuscle(from, t);
      color = function (slug) { return P2.pgHeat((sets[slug] || 0) / tg); };
      legend = '<div class="pg-legend"><span>Untouched</span><i class="ramp"></i><span>Full volume</span></div>';
      var sel = ui.sel; readout = sel ? '<div class="pg-read"><b>' + mname(sel) + '</b> ' + Math.round(sets[sel] || 0) + ' sets · ' + Math.round((sets[sel] || 0) / tg * 100) + '% of target</div>' : '';
      var behind = pg.MUSCLES.filter(function (k) { return (sets[k] || 0) < tg / 3 && k !== 'adductors'; }).slice(0, 3);
      cap = !has ? 'Log a session and your body starts lighting up here.' : sel ? '' : behind.length && m === 'week' ? 'Falling behind: ' + behind.map(mname).join(', ') : 'Tap a muscle to see what it got.';
      if (has) {
        var on = pg.MUSCLES.filter(function (k) { return (sets[k] || 0) >= tg; }).length;
        extra = '<button class="pg-fold" data-a="pg-sets-toggle" aria-expanded="' + ui.setsOpen + '"><span class="grow">Sets per muscle<small>' + on + ' of ' + pg.MUSCLES.length + ' muscles on target</small></span>' + ic(ui.setsOpen ? 'chevron-up' : 'chevron-down', 18) + '</button>';
        if (ui.setsOpen) extra += '<div class="pg-sets">' + pg.MUSCLES.map(function (k) { var s = Math.round(sets[k] || 0); return '<div class="pg-srow"><span>' + mname(k) + '</span><div class="pg-bar"><i style="width:' + Math.min(100, s / tg * 100) + '%"></i></div><b>' + s + ' / ' + Math.round(tg) + '</b></div>'; }).join('') + '</div>';
      }
    } else if (m === 'recovery') {
      var rec = pg.recovery();
      color = function (slug) { var r = rec[slug]; if (!r || !has) return 'var(--h0)'; return r.zone === 'fatigued' ? 'var(--error)' : r.zone === 'recovering' ? 'var(--warning)' : 'var(--rec-ready)'; };
      var avg = Math.round(pg.MUSCLES.reduce(function (n, k) { return n + rec[k].pct; }, 0) / pg.MUSCLES.length * 100), still = pg.MUSCLES.filter(function (k) { return rec[k].pct < 0.8; }).sort(function (a, b) { return rec[a].pct - rec[b].pct; });
      legend = '<div class="pg-legend zones"><span><i class="z f"></i>Fatigued</span><span><i class="z r"></i>Recovering</span><span><i class="z g"></i>Ready</span></div>';
      if (ui.sel && rec[ui.sel]) {
        var r = rec[ui.sel], pc = Math.round(r.pct * 100);
        readout = '<div class="pg-read col"><div class="pg-rr"><b>' + mname(ui.sel) + '</b><span class="pg-pc">' + pc + '%</span></div><div class="pg-zbar"><i class="a"></i><i class="b"></i><i class="c"></i><u style="left:' + pc + '%"></u></div><div class="hint">' + (r.pct >= 0.8 ? 'Ready to train it again' : 'Recovering in ' + fmtHours(r.t50) + ' · Ready in ' + fmtHours(r.t80)) + '</div></div>';
      }
      cap = !has ? 'Log a session and your body starts lighting up here.' : '<b>Body ' + avg + '% recovered</b><br>' + (still.length ? 'Still recovering: ' + still.slice(0, 3).map(mname).join(', ') : 'Everything is recovered. Good day to train anything.');
      extra = '<div class="hint pg-expl">Tap a muscle to see how recovered it is. Recent sets weigh more, and harder ones (by RPE) more still.</div>';
    } else {
      var ds = pg.daysSince();
      color = function (slug) { var n = ds[slug]; if (n === undefined) return 'var(--h0)'; if (n === null) return 'var(--h0)'; return n <= 1 ? 'var(--h4)' : n <= 5 ? 'var(--h3)' : n <= 9 ? 'var(--h2)' : n <= 15 ? 'var(--h1)' : 'var(--h0)'; };
      legend = '<div class="pg-legend"><span>Recent</span><i class="ramp rev"></i><span>Long ago</span></div>';
      if (ui.sel) readout = '<div class="pg-read"><b>' + mname(ui.sel) + '</b> ' + (ds[ui.sel] === null || ds[ui.sel] === undefined ? 'Not trained yet' : 'Trained ' + dayLabel(ds[ui.sel])) + '</div>';
      var wait = pg.MUSCLES.filter(function (k) { return k !== 'adductors' && (ds[k] === null || ds[k] >= 7); }).sort(function (a, b) { return (ds[b] === null ? 999 : ds[b]) - (ds[a] === null ? 999 : ds[a]); }).slice(0, 3);
      cap = !has ? 'Log a session and your body starts lighting up here.' : wait.length ? 'Waiting the longest: ' + wait.map(mname).join(' · ') : 'Every muscle got work this week. Nice.';
    }
    return h + '<div class="pg-figs">' + P2.pgFigure(color, 250, 'pg-muscle') + '</div>' + readout + (cap ? '<div class="pg-cap2">' + cap + '</div>' : '') + legend + extra + '</div>';
  }
  P2.A['pg-map'] = function (el) { ui.map = el.getAttribute('data-m'); ui.sel = null; P2.render(); };
  P2.A['pg-muscle'] = function (el) { var k = el.getAttribute('data-muscle'); ui.sel = ui.sel === k ? null : k; P2.render(); };
  P2.A['pg-sets-toggle'] = function () { ui.setsOpen = !ui.setsOpen; P2.render(); };

  function radarCard() {
    var r = pg.radar(), max = Math.max.apply(null, r.map(function (a) { return a.sets; }).concat([1]));
    var axes = r.map(function (a, i) { return { label: a.label, v: a.sets / max, sel: ui.radarSel === i }; });
    var low = r.filter(function (a) { return a.sets < max / 2; }).map(function (a) { return a.label; }), tot = r.reduce(function (n, a) { return n + a.sets; }, 0);
    var foot = tot < 12 ? 'Train a few days to see your balance' : low.length ? 'Needs more: ' + low.slice(0, 3).join(', ') : 'Good balance so far';
    var sel = ui.radarSel !== null ? '<div class="pg-read"><b>' + r[ui.radarSel].label + '</b> · ' + r[ui.radarSel].sets + ' sets</div>' : '';
    return '<div class="card pg-card"><div class="eyebrow">Last 30 days</div><div class="pg-sub">See which areas need more work</div><div class="pg-radar-wrap">' + C.radar(axes, { action: 'pg-radar', aria: 'Sets per muscle group over 30 days' }) + '</div>' + sel + '<div class="pg-cap2">' + foot + '</div></div>';
  }
  P2.A['pg-radar'] = function (el) { var i = +el.getAttribute('data-k'); ui.radarSel = ui.radarSel === i ? null : i; P2.render(); };

  function weekCard() {
    var bars = pg.weekBars(), t = pg.today(), tot = bars.reduce(function (n, b) { return n + b.sets; }, 0), ins = pg.insights();
    var items = bars.map(function (b, i) { return { label: D.DAYS[i].charAt(0), v: b.sets, hi: b.date === t }; });
    return '<div class="card pg-card"><div class="pg-row"><div class="eyebrow">This week</div><b class="pg-n">' + tot + ' sets</b></div>' + C.bars(items, { h: 112, aria: 'Sets per day this week' }) +
      (ins.length ? '<div class="pg-ins">' + ins.map(function (x) { return '<' + (x.ex ? 'button data-a="pg-go" data-to="trend" data-p="id=' + x.ex + '"' : 'div') + ' class="pg-in"><span class="row-ico sm">' + ic(x.icon, 17) + '</span><span class="grow">' + esc(x.text) + '</span>' + (x.ex ? ic('chevron-forward', 16) : '') + '</' + (x.ex ? 'button' : 'div') + '>'; }).join('') + '</div>' : '') + '</div>';
  }

  var LEVELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'];
  function strengthCard() {
    var tr = pg.tracked();
    if (!tr.length) return '<div class="card pg-card"><div class="eyebrow">Strength · est. 1RM</div><div class="pg-emptycopy">Log an exercise twice and its strength curve shows up here.</div></div>';
    var id = tr.some(function (x) { return x.id === pg.strengthEx; }) ? pg.strengthEx : tr[0].id, ser = pg.exSeries(id).slice(-24), cur = ser[ser.length - 1].e1rm, first = ser[0].e1rm;
    var dl = cur - first, bw = pg.bwLatest(), rel = bw ? cur / bw.kg : 0, lvl = Math.max(0, Math.min(4, Math.floor(rel / 0.4)));
    var n = pg.exSeries(id).length;
    return '<div class="card pg-card"><div class="pg-row"><div class="eyebrow">Strength · est. 1RM</div><button class="link-pill" data-a="pg-str-pick" aria-label="Pick exercise">' + esc(Dt.ex[id].name) + ic('chevron-down', 14) + '</button></div>' +
      '<div class="pg-bigrow"><div class="pg-big">' + F.num(pg.round(cur, 1)) + '<small>kg</small></div><span class="pg-badge ' + (dl >= 0 ? 'up' : 'down') + '">' + ic(dl >= 0 ? 'trending-up' : 'trending-down', 13) + (dl >= 0 ? '+' : '') + F.num(pg.round(dl, 1)) + ' kg</span></div>' +
      (bw ? '<div class="pg-rel"><span>' + pg.round(rel, 2) + 'x your bodyweight</span><div class="pg-lvl">' + [0, 1, 2, 3, 4].map(function (i) { return '<i class="' + (i <= lvl ? 'on' : '') + '"></i>'; }).join('') + '</div><b>' + LEVELS[lvl] + '</b></div>' : '') +
      '<button class="pg-chartbtn" data-a="pg-go" data-to="trend" data-p="id=' + id + '" aria-label="Open trend for ' + esc(Dt.ex[id].name) + '">' + C.spark(ser.map(function (p) { return p.e1rm; }), { w: 330, h: 84 }) + '</button>' +
      '<div class="pg-foot"><span>' + D.md(ser[0].date) + '</span><span>' + n + ' sessions</span><span>' + D.md(ser[ser.length - 1].date) + '</span></div></div>';
  }
  P2.A['pg-str-pick'] = function () { P2.sheet.open('pgStrPick', {}); };
  P2.sheetDefs.pgStrPick = function () {
    return { title: 'Strength · est. 1RM', sub: 'Pick a lift', body: pg.tracked().map(function (x) {
      return '<button class="opt' + (pg.strengthEx === x.id ? ' sel' : '') + '" data-a="pg-str-set" data-id="' + x.id + '"><span class="grow"><div class="ot">' + esc(Dt.ex[x.id].name) + '</div><div class="os">' + x.n + ' sessions</div></span>' + (pg.strengthEx === x.id ? '<span class="tick">' + ic('checkmark', 20) + '</span>' : '') + '</button>';
    }).join('') };
  };
  P2.A['pg-str-set'] = function (el) { pg.strengthEx = el.getAttribute('data-id'); P2.sheet.closeAll(); P2.render(); };

  function balanceCard() {
    var b = pg.balance(); if (!b) return '';
    var head = b.lag ? esc(b.lag.name) + ' is lagging: about ' + F.num(pg.round(b.lag.diff, 1)) + ' kg to catch up' : 'Your main lifts are in balance';
    return '<div class="card pg-card"><div class="pg-row"><div class="eyebrow">Strength balance</div><button class="round-btn sm" data-a="pg-bal-info" aria-label="How this is computed" aria-expanded="' + ui.balInfo + '">' + ic('information-circle-outline', 18) + '</button></div>' +
      (ui.balInfo ? '<div class="hint pg-expl">Compares your estimated 1RMs from the last 4 months against classic proportions: squat 100%, deadlift 120%, bench 75%, row 52%, overhead press 45%. A lift far below the rest is usually a weak spot worth more work.</div>' : '') +
      '<div class="pg-headline">' + head + '</div><div class="pg-axis"><span>Behind</span><span>Ahead</span></div>' +
      b.rows.map(function (r) {
        var pc = Math.max(-0.3, Math.min(0.3, r.score - 1)), inb = r.score >= 0.95 && r.score <= 1.05, w = Math.abs(pc) / 0.3 * 50;
        return '<div class="pg-brow"><span class="nm">' + esc(r.name) + '</span><div class="pg-bal"><i class="mid"></i><b class="' + (pc < 0 ? 'neg' : 'pos') + '" style="' + (pc < 0 ? 'right:50%' : 'left:50%') + ';width:' + w + '%"></b></div><span class="vl ' + (inb ? 'ok' : '') + '">' + (inb ? 'In balance' : (r.diff > 0 ? '-' : '+') + F.num(pg.round(Math.abs(r.diff), 1)) + ' kg') + '</span></div>';
      }).join('') + '</div>';
  }
  P2.A['pg-bal-info'] = function () { ui.balInfo = !ui.balInfo; P2.render(); };

  function sleepCard() {
    var s = pg.sleepEnergy(); if (!s.n) return '';
    var W5 = ['Poor', 'Fair', 'Okay', 'Good', 'Great'];
    function stars(v) { var r = Math.round(v); return '<span class="pg-stars" aria-label="' + W5[Math.max(0, r - 1)] + '">' + [1, 2, 3, 4, 5].map(function (i) { return ic(i <= r ? 'star' : 'star-outline', 15); }).join('') + '</span><em>' + W5[Math.max(0, r - 1)] + '</em>'; }
    return '<div class="card pg-card"><div class="eyebrow">Sleep and energy</div><div class="pg-headline">' + esc(s.head) + '</div><div class="hint">Compares each estimated 1RM with your best of the previous 90 days.</div>' +
      '<div class="pg-sub2">Average of the last 30 days</div><div class="pg-avgrow"><span>Sleep</span>' + stars(s.sleep) + '</div><div class="pg-avgrow"><span>Energy</span>' + stars(s.energy) + '</div></div>';
  }

  var MEDAL = ['#C9962B', '#94A3B8', '#D9532F'];
  function prList() {
    var all = pg.records(), q = ui.prQ.trim().toLowerCase(), list = ui.prAll ? all.filter(function (r) { return !q || Dt.ex[r.exId].name.toLowerCase().indexOf(q) >= 0; }) : all.slice(0, 5);
    return list.map(function (r) {
      var idx = all.indexOf(r), ex = Dt.ex[r.exId];
      return '<button class="pg-pr" data-a="pg-go" data-to="trend" data-p="id=' + r.exId + '"><span class="pg-rank" style="' + (idx < 3 ? 'background:' + MEDAL[idx] + ';color:#fff' : '') + '">' + (idx + 1) + '</span>' + (ex.art ? W.art(r.exId, 40) : '<span class="ex-art-box fallback" style="width:40px;height:40px">' + ic('barbell-outline', 18) + '</span>') +
        '<span class="grow"><div class="nm">' + esc(ex.name) + '</div><div class="hint">' + (r.kind === 'weight' ? '1RM est. ' + F.num(pg.round(r.e1rm, 1)) + ' kg' : 'Best set') + '</div></span><b class="pg-n">' + (r.kind === 'weight' ? F.num(r.weight) + ' kg' : r.reps + ' reps') + '</b></button>';
    }).join('') || '<div class="hint" style="padding:12px 0">No exercises match.</div>';
  }
  function prCard() {
    var all = pg.records(); if (!all.length) return '';
    return '<div class="card pg-card"><div class="pg-row"><div class="eyebrow">' + ic('trophy', 14) + ' Personal records</div><b class="pg-n">' + all.length + '</b></div>' +
      (ui.prAll ? '<input class="txt-input pg-search" data-i="pg-pr-q" placeholder="Search exercises" value="' + esc(ui.prQ) + '" aria-label="Search exercises"/>' : '') +
      '<div id="pg-prlist">' + prList() + '</div>' + (all.length > 5 ? '<button class="pg-more" data-a="pg-pr-toggle">' + (ui.prAll ? 'Show less' : '+' + (all.length - 5) + ' more') + '</button>' : '') + '</div>';
  }
  P2.A['pg-pr-toggle'] = function () { ui.prAll = !ui.prAll; ui.prQ = ''; P2.render(); };
  P2.I['pg-pr-q'] = function (el) { ui.prQ = el.value; var l = document.getElementById('pg-prlist'); if (l) l.innerHTML = prList(); };

  P2.pgPhoto = function (tone, pose, size) {
    return '<span class="pg-photo' + (pg.hidePhotos ? ' blur' : '') + '" style="background:linear-gradient(160deg,' + tone + ',#fff 130%);' + (size ? 'width:' + size + 'px;height:' + size * 1.3 + 'px' : '') + '" aria-label="' + pose + ' photo placeholder">' + ic('person', size ? size * 0.55 : 34) + '<em>' + pose + '</em></span>';
  };
  function timelineCard() {
    var en = pg.photoEntries(), h = '<button class="card pg-card pg-tl" data-a="pg-go" data-to="timeline"><div class="pg-row"><div class="eyebrow">' + ic('time-outline', 14) + ' Timeline</div>';
    if (!en.length) return h + '<span></span></div><div class="pg-emptycopy">Same pose, same spot, same light. In a year you will not believe it.</div></button>';
    var a = en[0], b = en[en.length - 1], days = D.diff(b.date, a.date), due = 30 - D.diff(pg.today(), b.date);
    return h + '<span class="hint">' + (due <= 0 ? 'Photo due: grab it today' : 'Next photo in ' + due + ' days') + '</span></div><div class="pg-ba">' + P2.pgPhoto(a.tone, 'front', 74) + '<div class="pg-track"><i></i><i></i><i></i><i></i><u>' + days + ' days apart</u></div>' + P2.pgPhoto(b.tone, 'front', 74) + '</div></button>';
  }
  function measuresCard() {
    var rows = pg.measureRows();
    return '<button class="card pg-card pg-tl" data-a="pg-go" data-to="measures"><div class="pg-row"><div class="eyebrow">' + ic('body-outline', 14) + ' Measurements</div><span></span></div>' +
      (rows.length ? '<div class="pg-chips">' + rows.slice(0, 6).map(function (r) { return '<span class="chip outline">' + r.label + ' <b>' + F.num(r.latest) + '</b></span>'; }).join('') + '</div>' : '<div class="pg-emptycopy">Neck to calf: watch your body change, not just the bar.</div>') + '</button>';
  }
  var HEALTH = { 'Resting HR': ['58', 'bpm', 'Heart'], 'Average HR': ['71', 'bpm', 'Heart'], HRV: ['62', 'ms', 'Heart'], 'Blood oxygen': ['97', '%', 'Vitals'], 'Breathing rate': ['14', '/min', 'Vitals'], 'Blood pressure': ['118/76', '', 'Vitals'], 'Body temperature': ['36.6', '°C', 'Vitals'], Sleep: ['7 h 12', 'min', 'Sleep'], Distance: ['5.4', 'km', 'Activity'], Floors: ['9', '', 'Activity'], Elevation: ['42', 'm', 'Activity'], 'Active calories': ['486', 'kcal', 'Activity'] };
  function healthCard() {
    var on = Object.keys(HEALTH).filter(function (k) { return ui.health[k]; });
    return '<div class="card pg-card"><div class="pg-row"><div class="eyebrow">' + ic('heart-outline', 14) + ' Health</div><button class="link-pill" data-a="pg-health-open">On the card</button></div><div class="hint">From Health Connect · last 30 days</div>' +
      '<div class="pg-hgrid">' + on.slice(0, 6).map(function (k) { var v = HEALTH[k]; return '<div class="pg-hc2"><div class="hint">' + k + '</div><b>' + v[0] + '</b>' + (v[1] ? '<small>' + v[1] + '</small>' : '') + '</div>'; }).join('') + '</div>' +
      '<button class="pg-more" data-a="pg-health-open">See all · ' + Object.keys(HEALTH).length + '</button></div>';
  }
  P2.A['pg-health-open'] = function () { P2.sheet.open('pgHealth', {}); };
  P2.sheetDefs.pgHealth = function () {
    var groups = {}; Object.keys(HEALTH).forEach(function (k) { (groups[HEALTH[k][2]] = groups[HEALTH[k][2]] || []).push(k); });
    return { title: 'On the card', sub: 'Pick what shows on Progress', cls: 'tall', body: Object.keys(groups).map(function (g) {
      return '<div class="sec-lbl">' + g + '</div>' + groups[g].map(function (k) { return '<button class="opt" data-a="pg-health-set" data-k="' + k + '"><span class="grow"><div class="ot">' + k + '</div><div class="os">' + HEALTH[k][0] + ' ' + HEALTH[k][1] + '</div></span><span class="switch' + (ui.health[k] ? ' on' : '') + '" role="switch" aria-checked="' + !!ui.health[k] + '"></span></button>'; }).join('');
    }).join('') };
  };
  P2.A['pg-health-set'] = function (el) { var k = el.getAttribute('data-k'); ui.health[k] = ui.health[k] ? 0 : 1; P2.sheet.render(); P2.render({}); };

  /* ---------- route ---------- */
  P2.routes.progress = {
    chrome: 'tab',
    render: function () {
      var has = pg.sessions().length > 0, h = '<div class="scroll pg">' + head();
      if (!has) h += setupCard(true);
      h += tiles() + consistency() + totals() + recapBanner() + mapCard();
      if (has) h += radarCard() + weekCard();
      h += strengthCard();
      if (has) h += balanceCard() + sleepCard() + prCard();
      h += timelineCard() + measuresCard();
      if (has) h += healthCard() + setupCard(false);
      return h + '</div>';
    },
    after: function () { if (P2.phoneEl) P2.phoneEl.setAttribute('data-heat', pg.heat); },
  };

  /* ---------- actions ---------- */
  P2.A['pg-history'] = function () { if (P2.routes.history) P2.pgGo('history'); else P2.toast({ title: 'History', sub: 'The monthly log is built in the Library pass', icon: 'time-outline' }); };
  P2.A['pg-recap-open'] = function () { P2.pgGo('recap'); };
  P2.A['pg-setup-workout'] = function () { P2.sheet.open('start', {}); };
  P2.A['pg-setup-body'] = function () { P2.A['pg-go']({ getAttribute: function (k) { return k === 'data-to' ? 'measures' : ''; } }); };
  P2.A['pg-setup-photo'] = function () { P2.pgGo('timeline'); };
  P2.A['pg-report'] = function () { P2.sheet.open('pgReport', {}); };
  P2.sheetDefs.pgReport = function () {
    return { title: 'Report', sub: 'A summary of your training you can keep', body:
      W.sheetRow('calendar-outline', 'This month', 'Sessions, volume, records', 'pg-report-go') + W.sheetRow('calendar-outline', 'Last 3 months', 'Trends and balance', 'pg-report-go') + W.sheetRow('infinite-outline', 'All time', 'Everything you have logged', 'pg-report-go') +
      '<div class="hint" style="margin-top:6px">The report is built on your phone. Nothing leaves until you pick where it goes.</div>' };
  };
  P2.A['pg-report-go'] = function () { P2.sheet.closeAll(); P2.toast({ title: 'Report ready', sub: 'Prototype: no PDF is generated', icon: 'document-text-outline' }); };

  /* day sheet */
  P2.A['pg-day'] = function (el) { P2.sheet.open('pgDay', { date: el.getAttribute('data-d') }); };
  P2.sheetDefs.pgDay = function (p) {
    var ss = pg.sessions().filter(function (s) { return s.date === p.date; }), future = p.date > pg.today(), chk = Dt.S.checkins[p.date];
    var body = ss.map(function (s) { var v = pg.fmtVol(s.volume); return '<div class="opt"><span class="row-ico">' + ic('barbell-outline', 20) + '</span><span class="grow"><div class="ot">' + esc(s.name) + '</div><div class="os">' + s.setCount + ' sets · ' + v[0] + ' ' + v[1] + ' · ' + Math.round(s.durationSec / 60) + ' min</div></span></div>'; }).join('');
    if (!ss.length) body += '<div class="hint" style="padding:6px 0 12px">' + (future ? 'Nothing planned for this day yet.' : chk ? 'Checked in as a training day.' : 'No workout logged on this day.') + '</div>';
    if (!ss.length && !future) body += '<button class="btn btn-muted btn-block" data-a="pg-checkin" data-d="' + p.date + '">' + (chk ? 'Remove check-in' : 'Mark as trained') + '</button>';
    return { title: D.long(p.date), body: body };
  };
  P2.A['pg-checkin'] = function (el) { var d = el.getAttribute('data-d'); Dt.S.checkins[d] = !Dt.S.checkins[d]; P2.sheet.closeAll(); P2.render(); };

  /* heat colour, targets, recovery speed */
  P2.A['pg-heat-open'] = function () { P2.sheet.open('pgHeatSheet', {}); };
  P2.sheetDefs.pgHeatSheet = function () {
    return { title: 'Heat colour', sub: 'Only changes how the grid and the body are painted.', body: Object.keys(HEATS).map(function (k) {
      return '<button class="opt' + (pg.heat === k ? ' sel' : '') + '" data-a="pg-heat-set" data-h="' + k + '" data-heat="' + k + '"><span class="pg-ramp"><i style="background:var(--h1)"></i><i style="background:var(--h2)"></i><i style="background:var(--h3)"></i><i style="background:var(--h4)"></i></span><span class="grow"><div class="ot">' + HEATS[k] + '</div></span>' + (pg.heat === k ? '<span class="tick">' + ic('checkmark', 20) + '</span>' : '') + '</button>';
    }).join('') };
  };
  P2.A['pg-heat-set'] = function (el) { pg.heat = el.getAttribute('data-h'); P2.phoneEl.setAttribute('data-heat', pg.heat); P2.sheet.closeAll(); P2.render(); };
  P2.A['pg-target-open'] = function () { P2.sheet.open('pgTarget', {}); };
  P2.sheetDefs.pgTarget = function () {
    return { title: 'Weekly target', sub: 'Sets per muscle each week. The map and the list use it.', body: '<div class="preset-row">' + [6, 10, 12, 16, 20].map(function (n) { return '<button class="chip btnlike' + (pg.target === n ? ' on' : ' outline') + '" data-a="pg-target-set" data-n="' + n + '">' + n + ' sets</button>'; }).join('') + '</div><div class="hint" style="margin-top:14px">Primary muscles get full credit for each set, secondary muscles half. Cardio and stretches are left out. 12 is a solid default.</div>' };
  };
  P2.A['pg-target-set'] = function (el) { pg.target = +el.getAttribute('data-n'); P2.sheet.closeAll(); P2.render(); };
  P2.A['pg-rec-open'] = function () { P2.sheet.open('pgRecSpeed', {}); };
  P2.sheetDefs.pgRecSpeed = function () {
    var o = [['Slower', 1.35, 'Longer to bounce back (age, sleep debt, hard weeks)'], ['Normal', 1, 'Most people'], ['Faster', 0.75, 'Recover quickly between sessions']];
    return { title: 'Recovery speed', sub: 'Changes how quickly muscles count as ready', body: o.map(function (x) { return '<button class="opt' + (pg.recSpeed === x[1] ? ' sel' : '') + '" data-a="pg-rec-set" data-v="' + x[1] + '"><span class="grow"><div class="ot">' + x[0] + '</div><div class="os">' + x[2] + '</div></span>' + (pg.recSpeed === x[1] ? '<span class="tick">' + ic('checkmark', 20) + '</span>' : '') + '</button>'; }).join('') };
  };
  P2.A['pg-rec-set'] = function (el) { pg.recSpeed = +el.getAttribute('data-v'); P2.sheet.closeAll(); P2.render(); };

  /* viewer route sync for the screens in this pass */
  var ROUTE_IDS = { bwtrend: 'bwtrend', timeline: 'timeline', compare: 'compare', recap: 'recap', awards: 'awards', moments: 'moments' };
  P2.pgMatch = function (top, v) {
    if (top && top.name === 'pgBw') return { id: 'bodyweight' };
    if (top && top.name === 'pgShare') return { id: 'share' };
    return ROUTE_IDS[v] ? { id: ROUTE_IDS[v] } : null;
  };

  /* ---------- registry ---------- */
  var SPEC = { title: 'Progress (main analytics tab)', layout: ['Header: Progress + History / Report / Share pill', 'Hero tiles: Volume 30D and Weight', 'Consistency heat grid + streak', 'Totals 2x2', 'Muscle map: Week / 30D / Recovery / Untrained', 'Radar (last 30 days)', 'This week bars + insights', 'Strength est. 1RM', 'Strength balance, sleep and energy', 'Personal records', 'Timeline, measurements, health', 'Setup card (top when empty, bottom with gaps)'], states: ['Populated', 'Recovery view', 'Gaps (setup card at the bottom)', 'First run (empty)'] };
  P2.registerScreen({
    id: 'progress', group: 'library', label: 'Progress',
    states: [{ id: 'populated', label: 'Populated (12 weeks)' }, { id: 'recovery', label: 'Recovery view' }, { id: 'gaps', label: 'Gaps (no photos / measures)' }, { id: 'empty', label: 'First run (empty)' }],
    enter: function (st) {
      pg.reset(); ui.map = 'week'; ui.sel = null; ui.setsOpen = false; ui.prAll = false; ui.radarSel = null;
      P2.pgEnter();
      if (st === 'empty') pg.empty = true; else if (st === 'gaps') { pg.noMeasures = true; pg.noPhotos = true; } else if (st === 'recovery') ui.map = 'recovery';
      P2.phoneEl.setAttribute('data-heat', pg.heat);
      P2.go('progress', {});
    },
    ref: { imgs: [{ src: 'reference/02-progress.png', cap: 'Progress' }, { src: 'reference/store-04-progress.jpg', cap: 'Store shot' }], spec: SPEC },
    notes: {
      copied: ['Section order, hero tiles, 12-week weekday grid, totals 2x2, muscle map modes, radar, this-week insights, strength, balance, sleep, records, timeline, measures, health', 'Rules: heat level by volume rank, streak with rest days, recovery as decaying fatigue, balance vs classic proportions, Epley e1RM'],
      changed: ['Calorify light theme, indigo heat ramp (4 recolours via the swatch), 10 px cards with hairlines', 'All charts are our own inline SVG', 'Added a Monthly recap banner so the story is reachable from here'],
    },
  });
})();
