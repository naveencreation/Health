/* Inline SVG charts for the Progress screens: sparkline, line + trend, bars, radar. Own drawing code, indigo palette. */
(function () {
  'use strict';
  var P2 = window.P2, C = (P2.pgc = {});
  function f(n) { return (Math.round(n * 10) / 10).toString(); }
  function esc(s) { return P2.esc(s); }

  C.COLOR = 'var(--training)';

  /** Smooth path through points (horizontal-tangent beziers). */
  C.path = function (pts) {
    if (!pts.length) return '';
    var d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], mx = (a[0] + b[0]) / 2;
      d += ' C' + f(mx) + ' ' + f(a[1]) + ' ' + f(mx) + ' ' + f(b[1]) + ' ' + f(b[0]) + ' ' + f(b[1]);
    }
    return d;
  };

  /** Sparkline. vals: numbers. opt: {w,h,color,labels:[top,bottom],pad} */
  C.spark = function (vals, opt) {
    opt = opt || {};
    var w = opt.w || 140, h = opt.h || 56, pad = 6, right = opt.labels ? 26 : pad, color = opt.color || C.COLOR;
    if (!vals || vals.length < 2) return '<svg class="pg-spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><line x1="' + pad + '" y1="' + (h / 2) + '" x2="' + (w - right) + '" y2="' + (h / 2) + '" stroke="var(--surface-highest)" stroke-width="2" stroke-dasharray="3 4" stroke-linecap="round"/></svg>';
    var min = opt.min !== undefined ? opt.min : Math.min.apply(null, vals), max = opt.max !== undefined ? opt.max : Math.max.apply(null, vals);
    if (max === min) { max += 1; min -= 1; }
    var pts = vals.map(function (v, i) { return [pad + (w - pad - right) * i / (vals.length - 1), h - pad - (h - 2 * pad) * (v - min) / (max - min)]; });
    var last = pts[pts.length - 1], line = C.path(pts);
    var area = line + ' L' + f(last[0]) + ' ' + (h - pad) + ' L' + f(pts[0][0]) + ' ' + (h - pad) + ' Z';
    var lab = opt.labels ? '<text x="' + (w - 2) + '" y="' + (pad + 8) + '" text-anchor="end" class="pg-tick">' + esc(opt.labels[0]) + '</text><text x="' + (w - 2) + '" y="' + (h - pad) + '" text-anchor="end" class="pg-tick">' + esc(opt.labels[1]) + '</text>' : '';
    return '<svg class="pg-spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<path d="' + area + '" fill="' + color + '" opacity=".1"/><path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + f(last[0]) + '" cy="' + f(last[1]) + '" r="4" fill="var(--card)" stroke="' + color + '" stroke-width="2.4"/>' + lab + '</svg>';
  };

  /**
   * Line chart with grid, dashed least-squares trend, tappable points.
   * pts: [{t: dayNumber, v, label}] ascending. opt: {w,h,focus,action,unit,trend,decimals}
   */
  C.line = function (pts, opt) {
    opt = opt || {};
    var w = 340, h = opt.h || 190, L = 8, R = 44, T = 10, B = 24, color = opt.color || C.COLOR;
    if (pts.length < 2) return '<div class="pg-empty-chart">Log it a couple more times in this period to see a trend.</div>';
    var vs = pts.map(function (p) { return p.v; }), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
    var span = hi - lo || 1; lo -= span * 0.15; hi += span * 0.15;
    var t0 = pts[0].t, t1 = pts[pts.length - 1].t, tw = t1 - t0 || 1;
    function X(t) { return L + (w - L - R) * (t - t0) / tw; }
    function Y(v) { return T + (h - T - B) * (1 - (v - lo) / (hi - lo)); }
    var xy = pts.map(function (p) { return [X(p.t), Y(p.v)]; }), g = '';
    for (var i = 0; i < 4; i++) {
      var v = lo + (hi - lo) * i / 3, y = Y(v);
      g += '<line x1="' + L + '" x2="' + (w - R) + '" y1="' + f(y) + '" y2="' + f(y) + '" stroke="var(--border-strong)" stroke-width="1"/><text x="' + (w - 2) + '" y="' + f(y + 3.5) + '" text-anchor="end" class="pg-tick">' + (opt.decimals === 0 ? Math.round(v) : f(v)) + '</text>';
    }
    var ticks = '';
    [0, 1 / 3, 2 / 3, 1].forEach(function (k, idx) {
      var tt = t0 + tw * k, p = nearest(pts, tt);
      ticks += '<text x="' + f(X(tt)) + '" y="' + (h - 6) + '" text-anchor="' + (idx === 0 ? 'start' : idx === 3 ? 'end' : 'middle') + '" class="pg-tick">' + esc(p.short || '') + '</text>';
    });
    var tr = '';
    if (opt.trend !== false) {
      var fit = P2.pg.lsq(pts.map(function (p) { return { x: p.t, y: p.v }; }));
      tr = '<line x1="' + f(X(t0)) + '" y1="' + f(Y(fit.m * t0 + fit.b)) + '" x2="' + f(X(t1)) + '" y2="' + f(Y(fit.m * t1 + fit.b)) + '" stroke="var(--text-muted)" stroke-width="1.6" stroke-dasharray="5 5"/>';
    }
    var fi = opt.focus === undefined || opt.focus === null ? pts.length - 1 : Math.min(opt.focus, pts.length - 1);
    var line = C.path(xy), area = line + ' L' + f(xy[xy.length - 1][0]) + ' ' + (h - B) + ' L' + f(xy[0][0]) + ' ' + (h - B) + ' Z';
    var dots = xy.map(function (p, k) { return pts.length <= 40 ? '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + (k === fi ? 5 : 2.4) + '" fill="' + (k === fi ? 'var(--card)' : color) + '" stroke="' + color + '" stroke-width="' + (k === fi ? 2.6 : 0) + '"/>' : ''; }).join('');
    var cross = '<line x1="' + f(xy[fi][0]) + '" x2="' + f(xy[fi][0]) + '" y1="' + T + '" y2="' + (h - B) + '" stroke="' + color + '" stroke-width="1" opacity=".45"/>';
    var hit = '';
    if (opt.action) {
      var step = (w - L - R) / Math.max(1, pts.length - 1);
      hit = xy.map(function (p, k) { return '<rect x="' + f(p[0] - Math.max(step / 2, 6)) + '" y="0" width="' + f(Math.max(step, 12)) + '" height="' + h + '" fill="transparent" data-a="' + opt.action + '" data-k="' + k + '" role="button" aria-label="' + esc(pts[k].label || '') + '" tabindex="0"/>'; }).join('');
    }
    return '<svg class="pg-line" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(opt.aria || 'Chart') + '">' + g + ticks + '<path d="' + area + '" fill="' + color + '" opacity=".09"/>' + tr +
      '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"' + '' + '/>' + cross + dots + hit + '</svg>';
  };
  function nearest(pts, t) { var b = pts[0]; pts.forEach(function (p) { if (Math.abs(p.t - t) < Math.abs(b.t - t)) b = p; }); return b; }

  /** Vertical bars. items: [{label, v, hi?}] */
  C.bars = function (items, opt) {
    opt = opt || {};
    var w = 340, h = opt.h || 120, T = 18, B = 20, n = items.length, gap = 10, bw = (w - gap * (n + 1)) / n, max = Math.max.apply(null, items.map(function (i) { return i.v; }).concat([1]));
    var out = '';
    items.forEach(function (it, k) {
      var bh = it.v ? Math.max(4, (h - T - B) * it.v / max) : 3, x = gap + k * (bw + gap), y = h - B - bh;
      out += '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(bw) + '" height="' + f(bh) + '" rx="4" fill="' + (it.hi ? 'var(--training)' : it.v ? 'var(--training-border)' : 'var(--surface-high)') + '"/>' +
        (it.v ? '<text x="' + f(x + bw / 2) + '" y="' + f(y - 5) + '" text-anchor="middle" class="pg-val">' + (it.text !== undefined ? it.text : opt.fmt ? opt.fmt(it.v) : it.v) + '</text>' : '') +
        '<text x="' + f(x + bw / 2) + '" y="' + (h - 5) + '" text-anchor="middle" class="pg-tick' + (it.hi ? ' on' : '') + '">' + esc(it.label) + '</text>';
    });
    return '<svg class="pg-bars" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(opt.aria || 'Bar chart') + '">' + out + '</svg>';
  };

  /** Radar. axes: [{label, v (0..1), sel?}] */
  C.radar = function (axes, opt) {
    opt = opt || {};
    var s = 300, c = s / 2, r = 92, n = axes.length, rings = '', spokes = '', pts = [], lab = '';
    function pos(i, k) { var a = -Math.PI / 2 + 2 * Math.PI * i / n; return [c + Math.cos(a) * r * k, c + Math.sin(a) * r * k]; }
    [0.33, 0.66, 1].forEach(function (k) { rings += '<polygon points="' + axes.map(function (_, i) { return pos(i, k).map(f).join(','); }).join(' ') + '" fill="none" stroke="var(--border-strong)" stroke-width="1"/>'; });
    axes.forEach(function (a, i) {
      var p = pos(i, 1), q = pos(i, Math.max(0.04, a.v)), lp = pos(i, 1.22);
      spokes += '<line x1="' + c + '" y1="' + c + '" x2="' + f(p[0]) + '" y2="' + f(p[1]) + '" stroke="var(--border-strong)"/>';
      pts.push(q);
      lab += '<g data-a="' + (opt.action || 'noop') + '" data-k="' + i + '" role="button" tabindex="0" aria-label="' + esc(a.label) + '" style="cursor:pointer"><circle cx="' + f(lp[0]) + '" cy="' + f(lp[1]) + '" r="17" fill="' + (a.sel ? 'var(--training)' : 'var(--card)') + '" stroke="' + (a.sel ? 'var(--training)' : 'var(--border-medium)') + '"/>' +
        '<text x="' + f(lp[0]) + '" y="' + f(lp[1] + 3.5) + '" text-anchor="middle" class="pg-rad' + (a.sel ? ' on' : '') + '">' + esc(a.label.slice(0, 3)) + '</text></g>';
    });
    return '<svg class="pg-radar" viewBox="0 0 ' + s + ' ' + s + '" role="img" aria-label="' + esc(opt.aria || 'Muscle balance radar') + '">' + rings + spokes +
      '<polygon points="' + pts.map(function (p) { return p.map(f).join(','); }).join(' ') + '" fill="var(--training)" fill-opacity=".18" stroke="var(--training)" stroke-width="2.4" stroke-linejoin="round"/>' +
      pts.map(function (p) { return '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="3" fill="var(--training)"/>'; }).join('') + lab + '</svg>';
  };
})();
