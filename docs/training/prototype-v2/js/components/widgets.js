/* Shared small widgets: exercise art, body figures, rings, nav. Uses the v1 bodyMap / exerciseArt components as-is. */
(function () {
  'use strict';
  var P = window.P, P2 = window.P2, Dt = P2.data;
  var W = (P2.W = {});

  W.art = function (exId, size, opts) {
    var ex = Dt.ex[exId];
    if (!ex) return '';
    return P.components.exerciseArt({ slug: ex.id, id: ex.id, equipment: ex.art ? ex.equipment : ex.equipment }, size, opts || {});
  };

  /** Mini figure(s) with the given muscles filled. sides: ['front'] or ['front','back'] */
  W.fig = function (slugs, heightPx, sides) {
    sides = sides || ['front', 'back'];
    var html = '<span class="mini-fig" style="height:' + heightPx + 'px">';
    sides.forEach(function (side) {
      html += P.components.bodyMap({ sex: 'male', side: side, mode: 'select', selected: slugs, heightPx: heightPx });
    });
    return html + '</span>';
  };

  W.ring = function (pct, size, stroke, color, track) {
    var r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (track || 'var(--surface-high)') + '" stroke-width="' + stroke + '"/>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (color || 'var(--training)') + '" stroke-width="' + stroke + '" stroke-linecap="round" ' +
      'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" data-fill-ring="' + Math.max(0, Math.min(100, pct)) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/></svg>';
  };

  W.header = function (title, leftIcon, leftAct, right) {
    return '<div class="hdr"><button class="round-btn" data-a="' + leftAct + '" aria-label="' + (leftIcon === 'close' ? 'Close' : 'Back') + '">' + P2.icon(leftIcon, 22) + '</button>' +
      '<div class="ttl">' + P2.esc(title) + '</div>' + (right || '<span class="sp"></span>') + '</div>';
  };

  W.sheetRow = function (icon, title, sub, act, attrs, selected) {
    return '<button class="opt' + (selected ? ' sel' : '') + '" data-a="' + act + '" ' + (attrs || '') + '>' +
      '<span class="row-ico">' + P2.icon(icon, 20) + '</span><span class="grow"><div class="ot">' + title + '</div>' + (sub ? '<div class="os">' + sub + '</div>' : '') + '</span>' +
      (selected ? '<span class="tick">' + P2.icon('checkmark', 20) + '</span>' : '') + '</button>';
  };

  /* ---- Bottom nav (5 slots) + parked pill ---- */
  P2.components2.nav = function (route) {
    var S = Dt.S, html = '';
    if (S.session && S.parked) {
      var s = S.session, ex = s.exercises[s.exIdx];
      html += '<button class="parked" data-a="resume-session" aria-label="Resume workout"><span class="grow"><div class="pz">PAUSED</div><div class="pn">' +
        P2.esc(ex ? Dt.ex[ex.exId].name : s.name) + '</div></span><span class="pt" data-clock>' + P2.fmt.mmss(s.elapsed) + '</span><span class="pp">' + P2.icon('play', 20) + '</span></button>';
    }
    function tab(id, ic, icOn, label) {
      var on = route === id;
      return '<button class="nav-btn' + (on ? ' on' : '') + '" data-a="tab" data-id="' + id + '" aria-label="' + label + '"' + (on ? ' aria-current="page"' : '') + '>' + P2.icon(on ? icOn : ic, 24) + '</button>';
    }
    html += '<nav class="nav">' + tab('home', 'home-outline', 'home', 'Today') + tab('progress', 'trending-up-outline', 'trending-up', 'Progress') +
      '<button class="nav-play" data-a="play-tap" data-lp="play-long" aria-label="Start workout (hold for more options)">' + P2.icon('play', 26) + '</button>' +
      tab('library', 'barbell-outline', 'barbell', 'Library') + tab('profile', 'person-circle-outline', 'person-circle', 'Profile') + '</nav>';
    return html;
  };

  P2.A.tab = function (el) { P2.go(el.getAttribute('data-id'), {}); };
  P2.A['play-tap'] = function () {
    var S = Dt.S;
    if (S.session && S.parked) return P2.session.resume();
    if (S.session) return P2.go('session');
    var t = Dt.todaysRoutines();
    if (t.pending.length) return P2.session.start({ routineId: t.pending[0] });
    P2.sheet.open('start', {});
  };
  P2.A['play-long'] = function () {
    if (Dt.S.session) return;
    P2.sheet.open('start', {});
  };
  P2.A['resume-session'] = function () { P2.session.resume(); };
  P2.A.noop = function () {};
  P2.A.soon = function (el) { P2.toast({ title: el.getAttribute('data-t') || 'Coming next', sub: 'This screen is in the next build pass', icon: 'time-outline' }); };

  /* ---- Placeholder tabs (later screens) ---- */
  function soonRoute(id, icon, title, text) {
    P2.routes[id] = {
      chrome: 'tab',
      render: function () {
        return '<div class="soon"><div class="ico">' + P2.icon(icon, 30) + '</div><h2>' + title + '</h2><p>' + text + '</p></div>';
      },
    };
  }
  soonRoute('progress', 'trending-up-outline', 'Progress', 'Charts, muscle balance, records and the activity calendar arrive in the next build pass.');
  soonRoute('library', 'barbell-outline', 'Library', 'The exercise library with filters, detail and favourites arrives in the next build pass.');
  soonRoute('profile', 'person-circle-outline', 'Profile', 'Settings, units, rest defaults, notes, places and body measurements arrive in the next build pass.');
})();
