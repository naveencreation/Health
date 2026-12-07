(function (P) {
  var NON_MUSCLE = { head: true, hair: true, hands: true, feet: true, knees: true, ankles: true };
  var SMALL_PARTS = { forearm: true, calves: true, neck: true, trapezius: true };

  function heatColor(sets, target) {
    if (!sets || sets <= 0) return 'rgba(var(--training-rgb), 0.14)';
    var ratio = sets / (target || 10);
    if (ratio < 0.35) return 'rgba(var(--training-rgb), 0.32)';
    if (ratio < 0.7) return 'rgba(var(--training-rgb), 0.55)';
    if (ratio < 1.0) return 'rgba(var(--training-rgb), 0.78)';
    return 'var(--training)';
  }

  /**
   * Renders an interactive or display body map SVG.
   * opts: { sex: 'male'|'female', side: 'front'|'back', mode: 'select'|'heat'|'highlight',
   *         selected: string[], primary: string, secondary: string[], heatStats: {}, heightPx: number, action: string }
   */
  P.components.bodyMap = function (opts) {
    var sex = opts.sex || 'male';
    var side = opts.side || 'front';
    var mode = opts.mode || 'select';
    var heightPx = opts.heightPx || 300;
    var view = P.BODY && P.BODY[sex] && P.BODY[sex][side];
    if (!view) return '';

    var selectedMap = {};
    (opts.selected || []).forEach(function (s) { selectedMap[s] = true; });
    var secMap = {};
    (opts.secondary || []).forEach(function (s) { secMap[s] = true; });
    var heatMap = opts.heatStats || {};

    var pathsHtml = '';
    if (view.outline) {
      pathsHtml += '<path d="' + view.outline + '" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="2" vector-effect="non-scaling-stroke"/>';
    }

    view.parts.forEach(function (part) {
      var slug = part.slug;
      var isNon = !!NON_MUSCLE[slug];
      var fill = '#E2E8F0';
      if (isNon) {
        fill = slug === 'hair' ? '#CBD5E1' : '#E2E8F0';
      } else if (mode === 'select') {
        fill = selectedMap[slug] ? 'var(--training)' : 'var(--training-track)';
      } else if (mode === 'highlight') {
        if (opts.primary === slug) fill = 'var(--training)';
        else if (secMap[slug]) fill = 'var(--training-border)';
        else fill = '#E2E8F0';
      } else if (mode === 'heat') {
        var st = heatMap[slug];
        fill = heatColor(st ? st.sets : 0, st ? st.target : 10);
      }

      var allD = [].concat(part.common || [], part.left || [], part.right || []);
      var interactive = !isNon && opts.action;
      var padStroke = interactive && SMALL_PARTS[slug] ? ' stroke="transparent" stroke-width="14"' : ' stroke="#FFFFFF" stroke-width="1"';

      allD.forEach(function (d) {
        pathsHtml +=
          '<path d="' + d + '" fill="' + fill + '"' + padStroke +
          (interactive
            ? ' class="bm-part" role="button" tabindex="0" aria-label="' + P.esc(P.domain.slugToLabel(slug)) + '" data-action="' + P.esc(opts.action) + '" data-muscle="' + P.esc(slug) + '"'
            : '') +
          '/>';
      });
    });

    return (
      '<svg class="bodymap-svg" viewBox="' + view.viewBox + '" style="max-height:' + heightPx + 'px;margin:0 auto;" aria-label="' + sex + ' body ' + side + '">' +
      pathsHtml +
      '</svg>'
    );
  };
})(window.P = window.P || {});
