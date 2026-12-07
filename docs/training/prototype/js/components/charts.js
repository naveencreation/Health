(function (P) {
  P.components.plateStrip = function (targetKg, gym) {
    var solved = P.domain.plates(targetKg, gym);
    if (!targetKg || Number(targetKg) <= solved.barKg) {
      return '<div class="t-body-sm muted">Bar only (' + P.fmt.w(solved.barKg) + ')</div>';
    }
    var pills = solved.perSide.map(function (pl) {
      return '<span class="plate-pill tnum" style="background:' + pl.color + ';">' + pl.kg + '</span>';
    }).join(' ');
    var exactNote = solved.exact
      ? ''
      : ' <span class="t-body-sm" style="color:var(--warning-dark);">(loaded ' + P.fmt.w(solved.loadedKg) + ')</span>';
    return (
      '<div class="row gap-6" style="flex-wrap:wrap;">' +
      '<span class="t-body-sm muted">Per side:</span>' +
      (pills || '<span class="t-body-sm muted">—</span>') +
      exactNote +
      '</div>'
    );
  };

  P.components.ringChart = function (pct, size, strokeWidth, colorVar, centerHtml) {
    var sz = size || 72;
    var sw = strokeWidth || 7;
    var r = (sz - sw) / 2;
    var c = 2 * Math.PI * r;
    var clamped = Math.max(0, Math.min(100, pct || 0));
    var offset = c * (1 - clamped / 100);
    var col = colorVar || 'var(--training)';
    var track = col === 'var(--primary)' ? 'var(--primary-track)' : 'var(--training-track)';
    return (
      '<div style="position:relative;width:' + sz + 'px;height:' + sz + 'px;flex-shrink:0;">' +
      '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 ' + sz + ' ' + sz + '" style="transform:rotate(-90deg);">' +
      '<circle cx="' + (sz / 2) + '" cy="' + (sz / 2) + '" r="' + r + '" fill="none" stroke="' + track + '" stroke-width="' + sw + '"/>' +
      '<circle cx="' + (sz / 2) + '" cy="' + (sz / 2) + '" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '"/>' +
      '</svg>' +
      '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;">' +
      (centerHtml || '') +
      '</div></div>'
    );
  };

  P.components.barChart = function (items, opts) {
    var w = 310;
    var h = (opts && opts.height) || 140;
    var padB = 22;
    var padT = 14;
    var chartH = h - padB - padT;
    var maxVal = Math.max.apply(null, items.map(function (d) { return d.value; }).concat([(opts && opts.goal) || 0, 1]));
    var barW = Math.min(28, Math.max(14, Math.floor((w - 16) / Math.max(1, items.length) - 10)));
    var gap = (w - items.length * barW) / (items.length + 1);

    var grid = [0.25, 0.5, 0.75, 1].map(function (f) {
      var y = (padT + chartH * (1 - f)).toFixed(1);
      return '<line x1="0" y1="' + y + '" x2="' + w + '" y2="' + y + '" stroke="rgba(15,23,42,0.05)" stroke-dasharray="4,4"/>';
    }).join('');

    var goalLine = '';
    if (opts && opts.goal > 0) {
      var gy = (padT + chartH * (1 - opts.goal / maxVal)).toFixed(1);
      goalLine = '<line x1="0" y1="' + gy + '" x2="' + w + '" y2="' + gy + '" stroke="var(--training)" stroke-width="1.5" stroke-dasharray="6,5"/>';
    }

    var bars = items.map(function (d, i) {
      var bh = Math.max(d.value > 0 ? 6 : 2, (d.value / maxVal) * chartH);
      var x = gap + i * (barW + gap);
      var y = padT + chartH - bh;
      var active = d.active || d.value >= ((opts && opts.goal) || Infinity);
      var fill = active ? 'var(--training)' : 'var(--training-track)';
      return (
        '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW + '" height="' + bh.toFixed(1) + '" rx="5" fill="' + fill + '"/>' +
        '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (h - 5) + '" text-anchor="middle" fill="#94A3B8" font-size="11" font-weight="500">' + P.esc(d.label) + '</text>'
      );
    }).join('');

    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:' + h + 'px;display:block;">' + grid + goalLine + bars + '</svg>';
  };

  P.components.lineChart = function (points, opts) {
    var w = 310;
    var h = (opts && opts.height) || 150;
    var padX = 16;
    var padT = 26;
    var padB = 24;
    var innerW = w - padX * 2;
    var innerH = h - padT - padB;
    if (!points || points.length === 0) return '';

    var vals = points.map(function (p) { return p.value; });
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    var span = Math.max(1, maxV - minV);
    minV = minV - span * 0.15;
    maxV = maxV + span * 0.15;

    var coords = points.map(function (p, i) {
      var x = points.length === 1 ? w / 2 : padX + (i / (points.length - 1)) * innerW;
      var y = padT + (1 - (p.value - minV) / (maxV - minV)) * innerH;
      return { x: x, y: y, label: p.label, value: p.value, display: p.display || String(p.value) };
    });

    var poly = coords.map(function (c) { return c.x.toFixed(1) + ',' + c.y.toFixed(1); }).join(' ');
    var last = coords[coords.length - 1];

    var grid = [0.25, 0.5, 0.75].map(function (f) {
      var y = (padT + innerH * f).toFixed(1);
      return '<line x1="0" y1="' + y + '" x2="' + w + '" y2="' + y + '" stroke="rgba(15,23,42,0.05)" stroke-dasharray="4,4"/>';
    }).join('');

    var dots = coords.map(function (c, i) {
      var isLast = i === coords.length - 1;
      return (
        '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="' + (isLast ? 5 : 3.5) + '" fill="' + (isLast ? 'var(--training)' : '#FFFFFF') + '" stroke="var(--training)" stroke-width="2"/>' +
        '<text x="' + c.x.toFixed(1) + '" y="' + (h - 6) + '" text-anchor="middle" fill="#94A3B8" font-size="10">' + P.esc(c.label) + '</text>'
      );
    }).join('');

    var pinW = 64;
    var pinX = Math.max(4, Math.min(w - pinW - 4, last.x - pinW / 2));
    var pinY = Math.max(2, last.y - 26);
    var pin =
      '<g>' +
      '<rect x="' + pinX.toFixed(1) + '" y="' + pinY.toFixed(1) + '" width="' + pinW + '" height="20" rx="8" fill="#0F172A"/>' +
      '<text x="' + (pinX + pinW / 2).toFixed(1) + '" y="' + (pinY + 13.5).toFixed(1) + '" text-anchor="middle" fill="#FFFFFF" font-size="11" font-weight="700">' + P.esc(last.display) + '</text>' +
      '</g>';

    return (
      '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:' + h + 'px;display:block;">' +
      grid +
      (coords.length > 1 ? '<polyline fill="none" stroke="var(--training)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="' + poly + '"/>' : '') +
      dots + pin +
      '</svg>'
    );
  };
})(window.P = window.P || {});
