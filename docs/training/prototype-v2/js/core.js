/*
 * P2 core: namespace, shims for the v1 prototype components we reuse, tiny helpers, event bus,
 * action delegation, route + sheet + toast runtime. Classic script (file:// safe), no modules.
 *
 * Load order: core.js -> ../prototype data/components -> data.js -> progression.js -> components -> screens -> viewer.js
 */
(function () {
  'use strict';
  var P = (window.P = window.P || {});
  var P2 = (window.P2 = window.P2 || {});

  /* ---- Shims so ../prototype/js/components/bodyMap.js + exerciseArt.js run unchanged ---- */
  P.components = P.components || {};
  P.domain = P.domain || {};
  P.domain.slugToLabel = function (slug) {
    return (P2.data && P2.data.MUSCLES[slug]) || slug;
  };
  function isReduced() {
    if (document.body && document.body.classList.contains('reduced')) return true;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  var reduce = isReduced();
  P.store = { get: function () { return { debug: { art: 'wg', reducedMotion: isReduced() } }; } };

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  P.esc = esc;
  P.icon = function (name, size, cls) {
    var code = (P.ICON && P.ICON[name]) || (P.ICON && P.ICON['help-circle-outline']) || 62354;
    return '<i class="ion' + (cls ? ' ' + cls : '') + '" style="font-size:' + (size || 20) + 'px" aria-hidden="true">' + String.fromCodePoint(code) + '</i>';
  };

  P2.esc = esc;
  P2.icon = P.icon;
  Object.defineProperty(P2, 'reducedMotion', { get: isReduced, configurable: true });   // live: follows body.reduced and the OS setting
  P2.screens = {};      // id -> screen definition (viewer registry)
  P2.screenOrder = [];
  P2.routes = {};       // route name -> { render(params), after(el, params), chrome: 'tab'|'full' }
  P2.sheetDefs = {};    // sheet name -> function(props) => { title, sub, body, foot, cls }
  P2.A = {};            // click actions   (data-a="name")
  P2.I = {};            // input actions   (data-i="name")
  P2.components2 = {};

  /* ---- Event bus ---- */
  var bus = {};
  P2.on = function (ev, fn) { (bus[ev] = bus[ev] || []).push(fn); };
  P2.emit = function (ev, a, b) { (bus[ev] || []).forEach(function (fn) { try { fn(a, b); } catch (e) { console.error(e); } }); };

  /* ---- Screen registry (hook for later builders) ----
   * P2.registerScreen({ id, group: 'core'|'library'|'profile', label, soon?, states: [{id,label}],
   *   enter(stateId), ref: { imgs: [{src, cap}], spec: { title, layout: [], states: [] } },
   *   notes: { copied: [], changed: [] } })
   */
  P2.registerScreen = function (def) {
    P2.screens[def.id] = def;
    P2.screenOrder.push(def.id);
  };

  /* ---- Dates (local YYYY-MM-DD strings; weeks start Monday) ---- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  var D = (P2.d = {
    MON: MON, DAYL: DAYL, DAYS: DAYS,
    parse: function (k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0); },
    key: function (dt) { return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()); },
    add: function (k, n) { var dt = D.parse(k); dt.setDate(dt.getDate() + n); return D.key(dt); },
    dow: function (k) { return (D.parse(k).getDay() + 6) % 7; },            // Mon = 0
    weekStart: function (k) { return D.add(k, -D.dow(k)); },
    diff: function (a, b) { return Math.round((D.parse(a) - D.parse(b)) / 86400000); },
    long: function (k) { var dt = D.parse(k); return DAYL[D.dow(k)] + ', ' + MON[dt.getMonth()] + ' ' + dt.getDate(); },
    short: function (k) { return DAYS[D.dow(k)] + ' ' + D.parse(k).getDate(); },
    md: function (k) { var dt = D.parse(k); return MON[dt.getMonth()] + ' ' + dt.getDate(); },
  });

  /* ---- Formatting ---- */
  P2.fmt = {
    num: function (n) { n = Math.round(n * 100) / 100; return Number.isInteger(n) ? String(n) : String(n).replace(/(\.\d*?)0+$/, '$1'); },
    mmss: function (sec) {
      var s = Math.max(0, Math.floor(sec || 0)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
      if (h) return h + ':' + pad(m) + ':' + pad(r);
      return pad(m) + ':' + pad(r);
    },
    ms: function (sec) { var s = Math.max(0, Math.floor(sec || 0)); return Math.floor(s / 60) + ':' + pad(s % 60); },
    vol: function (kg) { return kg >= 1000 ? (Math.round(kg / 100) / 10) + ' t' : Math.round(kg) + ' kg'; },
    volParts: function (kg) { return kg >= 1000 ? [(Math.round(kg / 100) / 10).toFixed(1), 't'] : [String(Math.round(kg)), 'kg']; },
    plural: function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); },
  };

  /* ---- Mounting the phone ---- */
  var host, view, navEl, sheetEl, toastEl, overlayEl;
  P2.mount = function (hostEl) {
    host = hostEl;
    host.innerHTML =
      '<div class="phone" id="phone" data-reduced-motion="' + reduce + '">' +
      '<div class="statusbar"><span class="sb-time">9:41</span><span class="sb-icons">' + P.icon('cellular', 15) + P.icon('wifi', 15) + P.icon('battery-full', 17) + '</span></div>' +
      '<div class="view" id="view"></div>' +
      '<div class="overlay-layer" id="overlays"></div>' +
      '<div class="nav-layer" id="navlayer"></div>' +
      '<div class="sheet-layer" id="sheets"></div>' +
      '<div class="toast-layer" id="toasts"></div>' +
      '</div>';
    view = host.querySelector('#view');
    navEl = host.querySelector('#navlayer');
    sheetEl = host.querySelector('#sheets');
    toastEl = host.querySelector('#toasts');
    overlayEl = host.querySelector('#overlays');
    P2.phoneEl = host.querySelector('#phone');
    wireEvents(P2.phoneEl);
  };

  /* ---- Event delegation ---- */
  function wireEvents(root) {
    var suppress = null;
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-a],[data-action]');
      if (!el || !root.contains(el)) return;
      if (suppress && suppress === el) { suppress = null; return; }
      var fn = P2.A[el.getAttribute('data-a') || el.getAttribute('data-action')];
      if (fn) fn(el, e);
    });
    root.addEventListener('input', function (e) {
      var el = e.target.closest('[data-i]');
      if (el && P2.I[el.getAttribute('data-i')]) P2.I[el.getAttribute('data-i')](el, e);
    });
    var lpTimer = null;
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var el = e.target.closest('[role="button"][data-a]');
      if (el && el === e.target) { e.preventDefault(); el.click(); }
    });
    root.addEventListener('pointerdown', function (e) {
      suppress = null;
      var el = e.target.closest('[data-lp]');
      if (!el) return;
      clearTimeout(lpTimer);
      lpTimer = setTimeout(function () {
        suppress = el;
        var fn = P2.A[el.getAttribute('data-lp')];
        if (P2.motion) P2.motion.haptic('medium');
        if (fn) fn(el, e);
      }, 480);
    });
    ['pointerup', 'pointerleave', 'pointercancel', 'pointermove'].forEach(function (t) {
      root.addEventListener(t, function (e) {
        if (t === 'pointermove' && Math.abs(e.movementX) + Math.abs(e.movementY) < 3) return;
        clearTimeout(lpTimer);
      });
    });
  }

  /* ---- Routes ---- */
  P2.view = { name: null, params: {}, key: '' };
  P2.go = function (name, params, opts) {
    opts = opts || {};
    var prev = P2.view.name;
    P2.view = { name: name, params: params || {}, key: name };
    if (opts.keepSheets !== true) P2.sheet.closeAll(true);
    if (P2.motion) P2.motion.newVisit();
    P2.render({ anim: prev !== name ? (opts.anim || 'fade') : null });
    P2.emit('route', name, params);
  };

  P2.render = function (opts) {
    if (!view) return;
    opts = opts || {};
    var r = P2.routes[P2.view.name];
    if (!r) return;
    var sc = view.querySelector('.scroll');
    var st = sc && view.getAttribute('data-route') === P2.view.name ? sc.scrollTop : 0;
    view.setAttribute('data-route', P2.view.name);
    view.className = 'view' + (opts.anim ? ' enter-' + opts.anim : '');
    view.innerHTML = r.render(P2.view.params);
    sc = view.querySelector('.scroll');
    if (sc) sc.scrollTop = st;
    if (r.after) r.after(view, P2.view.params);
    if (P2.motion) P2.motion.afterRender(view);
    P2.renderNav();
    P2.renderOverlay();
    P2.sheet.render();
  };

  P2.renderOverlay = function () {
    var r = P2.routes[P2.view.name];
    overlayEl.innerHTML = r && r.overlay ? r.overlay(P2.view.params) || '' : '';
    if (r && r.overlayAfter) r.overlayAfter(overlayEl);
  };

  P2.renderNav = function () {
    var r = P2.routes[P2.view.name];
    navEl.innerHTML = r && r.chrome === 'tab' && P2.components2.nav ? P2.components2.nav(P2.view.name) : '';
    navEl.style.display = navEl.innerHTML ? '' : 'none';
  };

  P2.viewEl = function () { return view; };
  P2.overlayEl = function () { return overlayEl; };

  /* ---- Sheets (one visible at a time, a stack underneath) ---- */
  var stack = [];
  var shown = false;
  P2.sheet = {
    stack: stack,
    top: function () { return stack[stack.length - 1] || null; },
    open: function (name, props) {
      if (P2.motion) P2.motion.newVisit('sheet');
      stack.push({ name: name, props: props || {} });
      P2.sheet.render();
      P2.emit('sheet', name);
    },
    replace: function (name, props) { stack.pop(); P2.sheet.open(name, props); },
    close: function () {
      stack.pop();
      P2.sheet.render();
      P2.emit('sheet', P2.sheet.top() && P2.sheet.top().name);
    },
    closeAll: function (silent) {
      stack.length = 0;
      if (!silent) P2.sheet.render();
      else { sheetEl && (sheetEl.className = 'sheet-layer', sheetEl.innerHTML = '', shown = false); }
    },
    render: function () {
      if (!sheetEl) return;
      var t = P2.sheet.top();
      if (!t) {
        if (shown) {
          sheetEl.classList.remove('show');
          shown = false;
          var el = sheetEl;
          setTimeout(function () { if (!shown) el.innerHTML = ''; }, P2.reducedMotion ? 0 : 280);
        }
        return;
      }
      var def = P2.sheetDefs[t.name];
      if (!def) return;
      var o = def(t.props) || {};
      var body = o.body || '';
      var prevScroll = 0;
      var oldBody = sheetEl.querySelector('.sheet-body');
      if (oldBody && sheetEl.getAttribute('data-sheet') === t.name) prevScroll = oldBody.scrollTop;
      var html =
        '<div class="scrim" data-a="sheet-close"></div>' +
        '<div class="sheet ' + (o.cls || '') + '" role="dialog" aria-modal="true">' +
        '<div class="sheet-handle"></div>' +
        (o.title ? '<div class="sheet-head"><div class="sheet-title">' + o.title + '</div>' + (o.sub ? '<div class="sheet-sub">' + o.sub + '</div>' : '') + '</div>' : '') +
        '<div class="sheet-body">' + body + '</div>' +
        (o.foot ? '<div class="sheet-foot">' + o.foot + '</div>' : '') +
        '</div>';
      var wasShown = shown;
      sheetEl.innerHTML = html;
      sheetEl.setAttribute('data-sheet', t.name);
      var nb = sheetEl.querySelector('.sheet-body');
      if (nb && prevScroll) nb.scrollTop = prevScroll;
      if (!wasShown) {
        shown = true;
        sheetEl.className = 'sheet-layer';
        void sheetEl.offsetWidth;
        requestAnimationFrame(function () { sheetEl.classList.add('show'); });
      } else {
        sheetEl.className = 'sheet-layer show';
      }
      if (o.after) o.after(sheetEl);
      if (P2.motion) P2.motion.afterSheetRender(sheetEl, t.name);
    },
  };
  P2.A['sheet-close'] = function () { P2.sheet.close(); };

  /* ---- Toast ---- */
  var toastTimer = null;
  P2.toast = function (o) {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    toastEl.innerHTML =
      '<div class="toast">' + (o.icon ? '<span class="toast-ico">' + P.icon(o.icon, 18) + '</span>' : '') +
      '<div class="toast-txt"><div class="toast-t">' + esc(o.title) + '</div>' + (o.sub ? '<div class="toast-s">' + esc(o.sub) + '</div>' : '') + '</div>' +
      (o.undo ? '<button class="toast-undo" data-a="toast-undo">Undo</button>' : '') + '</div>';
    var t = toastEl.firstChild;
    requestAnimationFrame(function () { t.classList.add('in'); });
    P2._undo = o.undo || null;
    toastTimer = setTimeout(function () { t.classList.remove('in'); }, o.ms || 4000);
  };
  P2.A['toast-undo'] = function () {
    var u = P2._undo; P2._undo = null;
    toastEl.innerHTML = '';
    if (u) u();
  };
})();
