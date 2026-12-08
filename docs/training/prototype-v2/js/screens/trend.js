/* Bodyweight trend (route 'bwtrend'). Per-exercise trends live in exerciseDetail.js (route 'trend'); this file keeps the same chrome for the weight series, linked from the bodyweight sheet. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, pg = P2.pg, C = P2.pgc, F = P2.fmt, esc = P2.esc, ic = P2.icon;
  var st = { key: null, series: null, range: '90D', focus: null };

  function defs(p) {
    if (p.kind === 'bw') return [{ id: 'weight', label: 'Weight', unit: 'kg', get: function (x) { return x.kg; }, better: 0, lowHigh: true }];
    var ex = Dt.ex[p.ex], se = pg.exSeries(p.ex), o = [];
    if (ex.type === 'weight') o.push({ id: 'e1rm', label: 'Est. 1RM', unit: 'kg', get: function (x) { return x.e1rm; }, better: 1 }, { id: 'top', label: 'Heaviest set', unit: 'kg', get: function (x) { return x.top; }, better: 1 });
    o.push({ id: 'reps', label: 'Most reps', unit: 'reps', get: function (x) { return x.reps; }, better: 1 });
    o.push({ id: 'vol', label: ex.type === 'weight' ? 'Volume' : 'Total reps', unit: ex.type === 'weight' ? 'kg' : 'reps', get: function (x) { return ex.type === 'weight' ? x.vol : x.totalReps; }, better: 1 });
    o.push({ id: 'sets', label: 'Sets', unit: 'sets', get: function (x) { return x.sets; }, better: 1 });
    return o.filter(function (d) { return se.filter(function (x) { return d.get(x) > 0; }).length >= 2; });
  }
  function rows(p) { return p.kind === 'bw' ? pg.bwList() : pg.exSeries(p.ex); }
  function view(p) {
    var ds = defs(p), d = ds.filter(function (x) { return x.id === st.series; })[0] || ds[0];
    if (!d) return null;
    var all = rows(p).map(function (x) { return { date: x.date, v: d.get(x), raw: x }; }).filter(function (x) { return x.v > 0; });
    var order = ['30D', '90D', '1Y', 'All'], ri = Math.max(0, order.indexOf(st.range)), list = pg.inRange(all, order[ri]);
    while (list.length < 3 && ri < 3) { ri++; list = pg.inRange(all, order[ri]); }
    return { defs: ds, d: d, list: list, range: order[ri], req: st.range };
  }
  function fmtV(v, d) { return d.unit === 'kg' ? F.num(pg.round(v, 1)) : String(Math.round(v)); }
  function whenLabel(date) { var n = D.diff(pg.today(), date); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : D.md(date); }

  P2.routes.bwtrend = {
    chrome: 'full',
    render: function (p) {
      var key = p.kind + (p.ex || ''); if (st.key !== key) { st.key = key; st.series = null; st.focus = null; st.range = p.kind === 'bw' ? '90D' : '90D'; }
      var title = p.kind === 'bw' ? 'Bodyweight' : Dt.ex[p.ex].name, v = view(p);
      var h = '<div class="hdr"><button class="round-btn" data-a="pg-back" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="pg-ttl2"><b>Trend</b><small>' + esc(title) + '</small></div><span class="sp"></span></div><div class="scroll pg">';
      if (!v) return h + '<div class="pg-emptycard">' + ic('trending-up', 30) + '<p>Log it a couple more times in this period to see a trend.</p></div></div>';
      var d = v.d, L = v.list, fi = st.focus === null || st.focus >= L.length ? L.length - 1 : st.focus, cur = L[fi];
      if (v.defs.length > 1) h += '<div class="hscroll">' + v.defs.map(function (x) { return '<button class="chip btnlike ' + (x.id === d.id ? 'on' : 'outline') + '" data-a="pg-tr-series" data-s="' + x.id + '">' + x.label + '</button>'; }).join('') + '</div>';
      var delta = L[L.length - 1].v - L[0].v, good = d.better ? delta > 0 : false;
      h += '<div class="pg-bigrow"><div class="pg-big">' + fmtV(cur.v, d) + '<small>' + d.unit + '</small></div><span class="pg-badge ' + (good ? 'up' : 'flat') + '">' + (delta >= 0 ? '+' : '') + fmtV(delta, d) + ' ' + d.unit + '</span><span class="hint">' + (fi === L.length - 1 && st.focus === null ? v.range : whenLabel(cur.date)) + '</span></div>';
      var pts = L.map(function (x) { return { t: Math.round(D.parse(x.date).getTime() / 86400000), v: x.v, short: D.md(x.date), label: D.md(x.date) + ' ' + fmtV(x.v, d) }; });
      h += '<div class="card pg-card" style="padding:10px 8px">' + C.line(pts, { h: 200, focus: fi, action: 'pg-tr-pt', aria: d.label + ' over time', decimals: d.unit === 'kg' ? 1 : 0 }) + '</div>';
      h += '<div class="pg-segrow">' + ['30D', '90D', '1Y', 'All'].map(function (r) { return '<button class="pg-seg' + (v.range === r ? ' on' : '') + '" data-a="pg-tr-range" data-r="' + r + '">' + r + '</button>'; }).join('') + '</div>';
      /* sentence */
      var sentence = 'Log it a couple more times in this period to see a trend.';
      if (L.length >= 3) {
        var fit = pg.lsq(pts.map(function (q) { return { x: q.t, y: q.v }; })), span = pts[pts.length - 1].t - pts[0].t, mean = L.reduce(function (n, x) { return n + x.v; }, 0) / L.length, change = fit.m * span;
        if (Math.abs(change) < 0.02 * mean) sentence = 'Steady over this period';
        else { var monthly = v.range === '90D' || v.range === '1Y' || v.range === 'All' || span > 45; sentence = (change > 0 ? 'Up' : 'Down') + ' about ' + fmtV(Math.abs(fit.m * (monthly ? 30 : 7)), d) + ' ' + d.unit + ' a ' + (monthly ? 'month' : 'week'); }
      }
      h += '<div class="pg-headline">' + sentence + '</div>';
      var vals = L.map(function (x) { return x.v; }), best = d.better ? Math.max.apply(null, vals) : null, avg = vals.reduce(function (n, x) { return n + x; }, 0) / vals.length;
      var tr = L.length >= 3 ? (function () { var f = pg.lsq(pts.map(function (q) { return { x: q.t, y: q.v }; })), w = f.m * 7; return Math.abs(w * (pts[pts.length - 1].t - pts[0].t) / 7) < 0.02 * avg ? 'Steady' : (w > 0 ? '+' : '') + fmtV(w, d) + '/wk'; })() : '—';
      h += '<div class="card pg-sum">' + [['Trend', tr], ['Change in this period', (delta >= 0 ? '+' : '') + fmtV(delta, d) + ' ' + d.unit], [best === null ? 'Highest' : 'Best', fmtV(Math.max.apply(null, vals), d) + ' ' + d.unit]].concat(best === null ? [['Lowest', fmtV(Math.min.apply(null, vals), d) + ' ' + d.unit]] : []).concat([['Average', fmtV(avg, d) + ' ' + d.unit], ['Entries', String(L.length)]]).map(function (r) { return '<div class="pg-lr"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div>';
      h += '<div class="hint" style="margin:8px 2px 0">The dashed line is your trend. Tap a point on the chart to see each day.</div>';
      h += '<div class="sec-lbl">History</div><div class="card pg-sum">' + L.slice().reverse().slice(0, 120).map(function (x, k, arr) {
        var i = L.length - 1 - k, prev = i > 0 ? L[i - 1] : null, dd = prev ? x.v - prev.v : null;
        return '<button class="pg-lr pg-hrow' + (i === fi ? ' on' : '') + '" data-a="pg-tr-pt" data-k="' + i + '"><span>' + pg.dateLong(x.date) + '</span><b>' + fmtV(x.v, d) + ' ' + d.unit + '</b><em class="' + (dd === null ? '' : (d.better ? dd > 0 : false) ? 'good' : '') + '">' + (dd === null ? '' : (dd > 0 ? '+' : '') + fmtV(dd, d)) + '</em></button>';
      }).join('') + '</div></div>';
      return h;
    },
  };
  P2.A['pg-tr-series'] = function (el) { st.series = el.getAttribute('data-s'); st.focus = null; P2.render(); };
  P2.A['pg-tr-range'] = function (el) { st.range = el.getAttribute('data-r'); st.focus = null; P2.render(); };
  P2.A['pg-tr-pt'] = function (el) { st.focus = +el.getAttribute('data-k'); P2.render(); };

  P2.registerScreen({
    id: 'bwtrend', group: 'library', label: 'Bodyweight trend', states: [],
    enter: function () { pg.reset(); st.key = null; P2.pgEnter(); P2.go('progress', {}); P2.pgGo('bwtrend', { kind: 'bw' }); },
    ref: { imgs: [], spec: { title: 'Trend screen, bodyweight series', layout: ['Readout + delta + range label', 'Smooth line, area, dashed least-squares trend, grid labels, date ticks', 'Range 30D / 90D / 1Y / All (auto widens when sparse)', 'Sentence: Steady / Up about X a week|month', 'Summary rows: Trend, Change, Highest, Lowest, Average, Entries', 'History list (tap highlights on chart)'], states: ['Weight is unjudged: no good / bad colour'] } },
    notes: { copied: ['Range widening to at least 3 points, flat rule 2% of mean, weekly vs monthly wording, summary rows'], changed: ['Exercise trends are the Library builder screen (route trend); this is the bodyweight twin', 'Tap (not drag) to focus a point'] },
  });
})();
