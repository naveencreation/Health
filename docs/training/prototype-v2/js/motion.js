/*
 * P2.motion: the motion + interaction layer (spec: ../MOTION.md). Dependency-free classic script, works over file:// and http.
 *
 * Two ways to use it:
 *   1. Declarative. Screens put data-* attributes in their templates and core.js calls M.scan(root, scope) after every
 *      render (and after every sheet render). Attributes: data-stagger, data-reveal, data-count, data-roll, data-fill,
 *      data-fill-ring, data-draw, data-morph, data-streak, data-chips/data-ck, data-tg, data-ruler, data-wheel, data-hold,
 *      data-swipe. Memory (previous value per key) lets a re-rendered element animate from the old value.
 *   2. Imperative. M.numberRoll, M.countUp, M.fill, M.celebrate, M.staggerIn, M.labelMorph, M.headlineReveal, M.chartDraw,
 *      M.haptic and the components M.RulerPicker, M.WheelPicker, M.Stepper, M.TickRing, M.RestDrainBar, M.HoldToConfirm, M.SwipeRow.
 *
 * Constraints: transform / opacity / stroke only, WAAPI with a timer fallback, nothing is read from layout inside rAF loops.
 */
(function () {
  'use strict';
  var P2 = (window.P2 = window.P2 || {});
  var M = (P2.motion = {});
  var doc = document;

  /* ------------------------------------------------------------------ tokens */
  var T = (M.T = {
    dur: { instant: 100, micro: 140, standard: 180, emphasized: 200, screen: 250, sheet: 280, roll: 360, count: 700, fill: 600, draw: 500, celebrate: 900, hold: 650 },
    ease: {
      easeOut: 'cubic-bezier(0.33,1,0.68,1)', easeInOut: 'cubic-bezier(0.65,0,0.35,1)', easeIn: 'cubic-bezier(0.32,0,0.67,0)',
      accordion: 'cubic-bezier(0.25,0.1,0.25,1)', decelerate: 'cubic-bezier(0.16,1,0.3,1)', linear: 'linear',
    },
    press: { small: 0.97, large: 0.985 },
  });
  function bezier(x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    function sx(t) { return ((ax * t + bx) * t + cx) * t; }
    function sy(t) { return ((ay * t + by) * t + cy) * t; }
    function dx(t) { return (3 * ax * t + 2 * bx) * t + cx; }
    return function (x) {
      if (x <= 0) return 0; if (x >= 1) return 1;
      var t = x, i, d, s;
      for (i = 0; i < 8; i++) { d = sx(t) - x; if (Math.abs(d) < 1e-5) break; s = dx(t); if (Math.abs(s) < 1e-6) break; t -= d / s; }
      return sy(Math.max(0, Math.min(1, t)));
    };
  }
  var fDecel = bezier(0.16, 1, 0.3, 1), fOut = bezier(0.33, 1, 0.68, 1);
  M.fn = { decelerate: fDecel, easeOut: fOut, bezier: bezier };

  /* ------------------------------------------------------------------ helpers */
  M.reduced = function () {
    if (doc.body && doc.body.classList.contains('reduced')) return true;
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  };
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function raf(fn) { return (window.requestAnimationFrame || function (f) { return setTimeout(function () { f(now()); }, 16); })(fn); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function isDigit(c) { return c >= '0' && c <= '9'; }
  function numOf(s) { var n = parseFloat(String(s).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? 0 : n; }
  function q(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function mk(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
  M.can = function () { return !!(doc.documentElement && doc.documentElement.animate); };

  /** WAAPI wrapper. Returns the Animation or null (reduced motion, unsupported, or error). */
  function anim(el, kf, o) {
    o = o || {};
    if (!el || typeof el.animate !== 'function') return null;
    if (M.reduced() && !o.always) return null;
    try {
      return el.animate(kf, { duration: o.dur, delay: o.delay || 0, easing: o.ease || T.ease.decelerate, fill: o.fill || 'both' });
    } catch (e) { return null; }
  }
  function onDone(a, fn) { if (a) { a.onfinish = fn; a.oncancel = function () { /* keep quiet */ }; } else fn(); }

  /** rAF tween: fn(k eased 0..1). Returns a cancel function. */
  function tween(dur, ease, fn, done, alive) {
    var t0 = now(), dead = false;
    function step() {
      if (dead || (alive && !alive())) return;
      var k = clamp((now() - t0) / dur, 0, 1);
      fn(ease ? ease(k) : k);
      if (k < 1) raf(step); else if (done) done();
    }
    raf(step);
    return function () { dead = true; };
  }

  /* ------------------------------------------------------------------ haptics */
  var PAT = { selection: 6, light: 10, medium: 20, heavy: 38, success: [12, 40, 18], warning: [28, 45, 28] };
  M.state = { showHaptics: true, lastHaptic: null, bigUsed: false };
  M.hapticLog = [];
  var hapticTimer = null;
  /** haptic(kind): selection | light | medium | heavy | success | warning. navigator.vibrate where available + the viewer chip. */
  M.haptic = function (kind) {
    if (!PAT[kind]) kind = 'selection';
    M.state.lastHaptic = kind;
    M.hapticLog.push({ kind: kind, t: now() }); if (M.hapticLog.length > 80) M.hapticLog.shift();
    try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(PAT[kind]); } catch (e) { /* ignore */ }
    var chip = doc.getElementById('haptic-chip');
    if (chip && M.state.showHaptics) {
      chip.textContent = 'haptic · ' + kind;
      chip.classList.add('on');
      clearTimeout(hapticTimer);
      hapticTimer = setTimeout(function () { chip.classList.remove('on'); }, 900);
    }
  };
  M.setShowHaptics = function (on) {
    M.state.showHaptics = !!on;
    var chip = doc.getElementById('haptic-chip'); if (chip && !on) chip.classList.remove('on');
  };

  /* ------------------------------------------------------------------ memory / visits */
  var mem = { roll: {}, fill: {}, morph: {}, chips: {}, tg: {}, streak: {}, played: {} };
  /** A new route visit (core.js P2.go) or a newly opened sheet: first-view animations may play again. */
  M.newVisit = function (scope) {
    var pre = scope ? scope + ':' : '';
    ['fill', 'played', 'chips', 'tg'].forEach(function (b) {
      Object.keys(mem[b]).forEach(function (k) { if (!pre ? k.indexOf('sheet:') !== 0 : k.indexOf(pre) === 0) delete mem[b][k]; });
    });
  };
  M.resetSession = function () { M.state.bigUsed = false; };

  /* ------------------------------------------------------------------ M1 Press */
  function pressTarget(t) {
    if (!t || !t.closest) return null;
    var el = t.closest('.phone button, .phone [data-a], .phone [role="button"]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return null;
    if (el.closest('[data-nopress]') || el.classList.contains('scrim') || el.classList.contains('cd-overlay')) return null;
    return el;
  }
  var pressed = null;
  function releasePress(el) {
    if (!el) return;
    if (el._mp) {
      var s = el._ms || T.press.small, a = el._mp; el._mp = null;
      var back = anim(el, [{ scale: String(s) }, { scale: '1' }], { dur: T.dur.micro, ease: T.ease.easeOut, fill: 'none' });
      try { a.cancel(); } catch (e) { /* ignore */ }
      void back;
    }
    el.classList.remove('m-pressed', 'm-large');
    if (el._mop !== undefined) { el.style.opacity = el._mop; el._mop = undefined; }
  }
  doc.addEventListener('pointerdown', function (e) {
    var el = pressTarget(e.target); if (!el) return;
    if (pressed && pressed !== el) releasePress(pressed);
    pressed = el;
    var big = el.classList.contains('btn') || el.classList.contains('card') || el.offsetWidth >= 170;
    var s = big ? T.press.large : T.press.small;
    el._ms = s;
    if (M.reduced()) { el._mop = el.style.opacity; el.style.opacity = '0.7'; }
    else if (typeof el.animate === 'function') el._mp = anim(el, [{ scale: '1' }, { scale: String(s) }], { dur: T.dur.instant, ease: T.ease.easeOut, fill: 'forwards' });
    else { el.classList.add('m-pressed'); if (big) el.classList.add('m-large'); }
    var cl = el.classList;
    if (!el.closest('.sheet-foot') && (cl.contains('btn-primary') || cl.contains('nav-play') || cl.contains('switch') || cl.contains('chip') || cl.contains('pf-pill') || el.closest('.pf-seg') || cl.contains('nav-btn'))) M.haptic('selection');
    el.addEventListener('pointerleave', function () { if (pressed === el) { releasePress(el); pressed = null; } }, { once: true });
  }, true);
  function endPress() { if (pressed) { releasePress(pressed); pressed = null; } }
  doc.addEventListener('pointerup', endPress, true);
  doc.addEventListener('pointercancel', endPress, true);
  doc.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('.sheet-foot .btn-primary')) M.haptic('medium');
  }, true);

  /* ------------------------------------------------------------------ M2 NumberRoll */
  function renderRoll(el, next, prev, animate) {
    var up = numOf(next) >= numOf(prev == null ? '' : prev), n = next.length, p = prev == null ? '' : String(prev), i;
    el.classList.add('m-roll');
    el.textContent = '';
    for (i = 0; i < n; i++) {
      var ch = next.charAt(i), pj = i - (n - p.length), pc = pj >= 0 && pj < p.length ? p.charAt(pj) : '';
      if (isDigit(ch)) {
        var d = mk('span', 'm-digit'), nw = mk('span', 'm-new'); nw.textContent = ch; d.appendChild(nw);
        if (animate && pc !== ch) {
          var dy = up ? '100%' : '-100%', oy = up ? '-100%' : '100%';
          anim(nw, [{ transform: 'translateY(' + dy + ')', opacity: 0 }, { transform: 'none', opacity: 1 }], { dur: T.dur.roll, ease: T.ease.decelerate, fill: 'backwards' });
          if (isDigit(pc)) {
            var old = mk('span', 'm-old'); old.setAttribute('aria-hidden', 'true'); old.textContent = pc; d.appendChild(old);
            var oa = anim(old, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(' + oy + ')', opacity: 0 }], { dur: T.dur.roll, ease: T.ease.decelerate, fill: 'forwards' });
            (function (o) { onDone(oa, function () { if (o.parentNode) o.parentNode.removeChild(o); }); })(old);
          }
        }
        el.appendChild(d);
      } else { var c = mk('span', 'm-ch'); c.textContent = ch; el.appendChild(c); }
    }
  }
  /** numberRoll(el, value, fmt): each changed digit rolls up (increase) or down. Tabular digits, so the width never jumps. */
  M.numberRoll = function (el, value, fmt) {
    var str = fmt ? fmt(value) : String(value);
    var prev = el._roll !== undefined ? el._roll : (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (prev === str && el._roll !== undefined) return;
    el._roll = str;
    renderRoll(el, str, prev === '' ? null : prev, prev !== '' && prev !== str && !M.reduced());
  };

  /* ------------------------------------------------------------------ M3 CountUp */
  M.countUp = function (el, to, fmt, o) {
    o = o || {};
    var dp = o.dp || 0, f = fmt || function (v) { return dp ? v.toFixed(dp) : String(Math.round(v)); };
    el.classList.add('m-num');
    if (el._cu) el._cu();
    if (M.reduced() || !to || !M.can()) { el.textContent = f(to); return; }   // no WAAPI (jsdom): skip the rAF chain too
    el.textContent = f(0);
    el._cu = tween(o.dur || T.dur.count, fDecel, function (k) { el.textContent = f(to * k); }, function () { el.textContent = f(to); }, function () { return el.isConnected !== false; });
  };

  /* ------------------------------------------------------------------ M9 ProgressFill */
  M.glow = function (el) {
    anim(el, [{ filter: 'drop-shadow(0 0 0 rgba(79,70,229,0))' }, { filter: 'drop-shadow(0 0 7px rgba(79,70,229,.6))', offset: 0.4 }, { filter: 'drop-shadow(0 0 0 rgba(79,70,229,0))' }], { dur: 700, ease: T.ease.easeInOut, fill: 'none' });
  };
  /** fill(el, pct, o): ring circle (stroke-dasharray) or bar (width %). Animates from o.from / the last value to pct. */
  M.fill = function (el, pct, o) {
    o = o || {};
    pct = clamp(pct, 0, 100);
    var prev = o.from !== undefined && o.from !== null ? o.from : (el._pct !== undefined ? el._pct : 0);
    el._pct = pct;
    var ring = el.tagName && el.tagName.toLowerCase() === 'circle';
    var reached = pct >= 100 && prev < 100;
    if (ring) {
      var c = parseFloat(el.getAttribute('stroke-dasharray')) || 0, off0 = c * (1 - prev / 100), off1 = c * (1 - pct / 100);
      el.setAttribute('stroke-dashoffset', off1.toFixed(1));
      if (prev !== pct) anim(el, [{ strokeDashoffset: off0.toFixed(1) + 'px' }, { strokeDashoffset: off1.toFixed(1) + 'px' }], { dur: T.dur.fill, ease: T.ease.decelerate, fill: 'none' });
    } else {
      var base = Math.max(prev, pct, 0.01);
      if (prev === pct || M.reduced() || typeof el.animate !== 'function') el.style.width = pct + '%';
      else {
        el.style.width = base + '%'; el.style.transformOrigin = '0 50%';
        var a = anim(el, [{ transform: 'scaleX(' + prev / base + ')' }, { transform: 'scaleX(' + pct / base + ')' }], { dur: T.dur.fill, ease: T.ease.decelerate, fill: 'forwards' });
        onDone(a, function () { el.style.width = pct + '%'; if (a) { try { a.cancel(); } catch (e) { /* ignore */ } } });
      }
    }
    if (reached && !M.reduced()) { M.glow(ring ? el.parentNode || el : el.parentNode || el); if (!o.silent) M.haptic('success'); }
  };

  /* ------------------------------------------------------------------ M19 StaggerIn / M18 HeadlineReveal */
  M.staggerIn = function (container, o) {
    o = o || {};
    if (!container || M.reduced()) return;
    var kids = (o.items || Array.prototype.slice.call(container.children)).slice(0, o.max || 6);
    kids.forEach(function (k, i) {
      anim(k, [{ opacity: 0, transform: 'translateY(' + (o.dy === undefined ? 8 : o.dy) + 'px)' }, { opacity: 1, transform: 'none' }], { dur: o.dur || T.dur.emphasized, delay: i * (o.gap || 40), ease: T.ease.decelerate, fill: 'backwards' });
    });
  };
  M.headlineReveal = function (el) { M.staggerIn(el, { dur: 240, gap: 60, max: 12 }); };

  /* ------------------------------------------------------------------ M16 LabelMorph */
  function wrapText(btn) {
    var lab = btn.querySelector(':scope > .m-label');
    if (lab) return lab;
    lab = mk('span', 'm-label');
    var nodes = Array.prototype.slice.call(btn.childNodes), last = null, i;
    for (i = nodes.length - 1; i >= 0; i--) if (nodes[i].nodeType === 3 && nodes[i].nodeValue.trim()) { last = nodes[i]; break; }
    if (!last) { btn.appendChild(lab); return lab; }
    btn.insertBefore(lab, last); lab.appendChild(last);
    return lab;
  }
  function morphFrom(btn, oldText, oldW) {
    if (M.reduced()) return;
    var lab = wrapText(btn);
    var ghost = mk('span', 'm-ghost'); ghost.textContent = oldText; ghost.setAttribute('aria-hidden', 'true');
    ghost.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);white-space:nowrap;pointer-events:none';
    var cs = window.getComputedStyle ? getComputedStyle(btn) : null;
    if (cs && cs.position === 'static') btn.style.position = 'relative';
    btn.appendChild(ghost);
    var ga = anim(ghost, [{ opacity: 1 }, { opacity: 0 }], { dur: T.dur.standard, ease: T.ease.easeIn, fill: 'forwards' });
    onDone(ga, function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); });
    anim(lab, [{ opacity: 0 }, { opacity: 1 }], { dur: T.dur.standard, delay: 40, ease: T.ease.easeOut, fill: 'backwards' });
    var nw = btn.offsetWidth;
    if (oldW && nw && Math.abs(nw - oldW) > 2 && !/block/.test(btn.className)) anim(btn, [{ width: oldW + 'px' }, { width: nw + 'px' }], { dur: T.dur.standard, ease: T.ease.easeInOut, fill: 'none' });
  }
  /** labelMorph(btn, text): old label fades out, new fades in, the width animates. */
  M.labelMorph = function (btn, text) {
    var lab = wrapText(btn), old = lab.textContent, w = btn.offsetWidth;
    if (old === text) return;
    lab.textContent = text;
    var mk2 = btn.getAttribute && btn.getAttribute('data-morph'); if (mk2) mem.morph['m:' + mk2] = { t: text, w: btn.offsetWidth };
    morphFrom(btn, old, w);
  };

  /* ------------------------------------------------------------------ M21 ChartDraw */
  M.chartDraw = function (el) {
    if (!el || M.reduced()) return;
    if (el.classList && el.classList.contains('heat-grid')) {
      Array.prototype.forEach.call(el.children, function (col, i) { anim(col, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { dur: 260, delay: i * 24, ease: T.ease.decelerate, fill: 'backwards' }); });
      return;
    }
    var bars = 0;
    q(el, 'path,polyline,line,rect,circle').forEach(function (n) {
      var tag = n.tagName.toLowerCase(), stroke = n.getAttribute('stroke'), fill = n.getAttribute('fill');
      if (n.getAttribute('data-a') || fill === 'transparent' || n.closest('[data-nodraw]')) return;
      if ((tag === 'path' || tag === 'polyline') && stroke && stroke !== 'none' && (!fill || fill === 'none')) {
        var len = 0; try { len = n.getTotalLength ? n.getTotalLength() : 0; } catch (e) { len = 0; }
        if (!len) { anim(n, [{ opacity: 0 }, { opacity: n.getAttribute('opacity') || 1 }], { dur: T.dur.draw, ease: T.ease.decelerate, fill: 'backwards' }); return; }
        n.style.strokeDasharray = len;
        var a = anim(n, [{ strokeDashoffset: len + 'px' }, { strokeDashoffset: '0px' }], { dur: T.dur.draw, ease: T.ease.decelerate, fill: 'backwards' });
        onDone(a, function () { n.style.strokeDasharray = ''; });
        if (!a) n.style.strokeDasharray = '';
      } else if (tag === 'rect' && fill !== 'none') {
        n.style.transformBox = 'fill-box'; n.style.transformOrigin = '50% 100%';
        anim(n, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { dur: 400, delay: bars++ * 20, ease: T.ease.decelerate, fill: 'backwards' });
      } else {
        anim(n, [{ opacity: 0 }, { opacity: n.getAttribute('opacity') || 1 }], { dur: T.dur.standard, delay: T.dur.draw * 0.6, ease: T.ease.easeOut, fill: 'backwards' });
      }
    });
  };

  /* ------------------------------------------------------------------ small feedback helpers */
  function resolve(el) {
    if (el && el._sel) return doc.querySelector(el._sel);
    return el;
  }
  M.shake = function (el) {
    el = resolve(el);
    M.haptic('warning');
    if (!el || M.reduced()) return;
    anim(el, [{ translate: '0 0' }, { translate: '-4px 0' }, { translate: '4px 0' }, { translate: '-2px 0' }, { translate: '0 0' }], { dur: T.dur.micro, ease: T.ease.easeOut, fill: 'none' });
  };
  M.limit = M.shake;
  M.pulse = function (el, s) { anim(resolve(el), [{ scale: '1' }, { scale: String(s || 1.04) }, { scale: '1' }], { dur: 220, ease: T.ease.easeInOut, fill: 'none' }); };

  /* ------------------------------------------------------------------ M17 Celebrate */
  var COLORS = ['#4F46E5', '#818CF8', '#F47551', '#F8D558', '#67BD6E', '#C7D2FE'];
  function confetti(origin) {
    var host = P2.phoneEl || doc.querySelector('.phone'); if (!host) return;
    var layer = mk('div', 'm-confetti'); layer.setAttribute('aria-hidden', 'true'); host.appendChild(layer);
    var ox = 195, oy = 220;
    try {
      var pr = host.getBoundingClientRect(), r = origin && origin.getBoundingClientRect ? origin.getBoundingClientRect() : null;
      if (r && pr.width) { var k = pr.width / 390; ox = (r.left + r.width / 2 - pr.left) / k; oy = (r.top + r.height / 2 - pr.top) / k; }
    } catch (e) { /* ignore */ }
    var n = 56, i;
    for (i = 0; i < n; i++) {
      var p = mk('i'); p.style.background = COLORS[i % COLORS.length]; p.style.left = ox + 'px'; p.style.top = oy + 'px';
      layer.appendChild(p);
      var ang = (-90 + (Math.random() - 0.5) * 150) * Math.PI / 180, sp = 150 + Math.random() * 230, vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp, rot = (Math.random() - 0.5) * 900, g = 520;
      var kf = [], steps = 6, s;
      for (s = 0; s <= steps; s++) { var t = (s / steps) * 0.9; kf.push({ transform: 'translate(' + (vx * t).toFixed(1) + 'px,' + (vy * t + 0.5 * g * t * t).toFixed(1) + 'px) rotate(' + (rot * t).toFixed(0) + 'deg)', opacity: s > steps - 2 ? 0 : 1, offset: s / steps }); }
      anim(p, kf, { dur: T.dur.celebrate, delay: Math.random() * 60, ease: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' });
    }
    setTimeout(function () { if (layer.parentNode) layer.parentNode.removeChild(layer); }, T.dur.celebrate + 200);
  }
  /** celebrate(level, originEl): 'small' pop, 'medium' glow, 'large' one confetti burst (max one per workout). */
  M.celebrate = function (level, origin) {
    if (level === 'large' && M.state.bigUsed) level = 'medium';
    if (level === 'small') {
      M.haptic('success');
      anim(origin, [{ scale: '0.9' }, { scale: '1.12', offset: 0.6 }, { scale: '1' }], { dur: T.dur.standard + 40, ease: T.ease.decelerate, fill: 'none' });
    } else if (level === 'medium') {
      M.haptic('success');
      if (origin) { M.glow(origin); anim(origin, [{ scale: '1' }, { scale: '1.06' }, { scale: '1' }], { dur: 360, ease: T.ease.easeInOut, fill: 'none' }); }
    } else {
      M.state.bigUsed = true;
      M.haptic('success'); setTimeout(function () { M.haptic('heavy'); }, 140);
      if (!M.reduced()) { confetti(origin); if (origin) anim(origin, [{ scale: '0.9' }, { scale: '1' }], { dur: 240, ease: T.ease.decelerate, fill: 'none' }); }
    }
  };

  /* ------------------------------------------------------------------ hold-to-repeat (shared by Stepper and [data-hold]) */
  function repeater(fire) {
    var t = null, n = 0, held = false;
    function loop() {
      var ok = fire();
      held = true; n++;
      if (ok === false) { t = null; return; }
      t = setTimeout(loop, Math.max(60, 120 - n * 6));          // 120 ms accelerating towards 60 ms
    }
    return {
      start: function () { n = 0; held = false; clearTimeout(t); t = setTimeout(loop, 400); },
      stop: function () { clearTimeout(t); t = null; },
      held: function () { return held; },
      clear: function () { held = false; },
    };
  }
  M.repeater = repeater;

  /* delegated [data-hold] buttons (session steppers, tool steppers): the DOM is usually replaced by a render, so the loop keeps a proxy */
  var holdR = null, swallowUntil = 0;
  doc.addEventListener('pointerdown', function (e) {
    var el = e.target && e.target.closest && e.target.closest('.phone [data-hold]'); if (!el || (e.button && e.button !== 0)) return;
    var attrs = {}, sel = '';
    Array.prototype.forEach.call(el.attributes, function (a) { attrs[a.name] = a.value; if (a.name.indexOf('data-') === 0 && a.name !== 'data-roll') sel += '[' + a.name + '="' + a.value.replace(/"/g, '\\"') + '"]'; });
    var proxy = { _sel: sel, getAttribute: function (k) { return attrs[k] === undefined ? null : attrs[k]; }, hasAttribute: function (k) { return attrs[k] !== undefined; }, classList: el.classList, dataset: el.dataset };
    var name = attrs['data-a'];
    if (holdR) holdR.stop();
    holdR = repeater(function () { var fn = P2.A[name]; if (!fn) return false; return fn(proxy, e); });
    holdR.start();
  }, true);
  function endHold() {
    if (!holdR) return;
    holdR.stop();
    if (holdR.held()) swallowUntil = now() + 350;
    holdR = null;
  }
  doc.addEventListener('pointerup', endHold, true);
  doc.addEventListener('pointercancel', endHold, true);
  doc.addEventListener('click', function (e) {
    if (now() < swallowUntil && e.target && e.target.closest && e.target.closest('[data-hold]')) { e.stopPropagation(); e.preventDefault(); swallowUntil = 0; }
  }, true);

  /* ------------------------------------------------------------------ 1D scroller shared by RulerPicker / WheelPicker */
  function Scroller(o) {
    var s = { pos: o.index || 0, count: o.count, itemPx: o.itemPx, vel: 0, dragging: false, cancelMom: null, cancelSnap: null, lastDet: Math.round(o.index || 0), edgeHit: false, acc: 0 };
    var axis = o.axis === 'y' ? 'clientY' : 'clientX', el = o.el;
    function det() { var i = clamp(Math.round(s.pos), 0, s.count - 1); if (i !== s.lastDet) { s.lastDet = i; o.onDetent && o.onDetent(i); } }
    function set(p) { s.pos = p; o.onFrame && o.onFrame(p); det(); }
    function limit() { if (!s.edgeHit) { s.edgeHit = true; o.onLimit && o.onLimit(); } }
    function stopAll() { if (s.cancelMom) { s.cancelMom(); s.cancelMom = null; } if (s.cancelSnap) { s.cancelSnap(); s.cancelSnap = null; } }
    function snapTo(i, animate) {
      stopAll();
      i = clamp(Math.round(i), 0, s.count - 1);
      var from = s.pos;
      if (!animate || M.reduced() || from === i) { set(i); o.onSettle && o.onSettle(i); return; }
      s.cancelSnap = tween(T.dur.standard, fOut, function (k) { set(from + (i - from) * k); }, function () { s.cancelSnap = null; set(i); o.onSettle && o.onSettle(i); });
    }
    var sx = 0, sp = 0, lx = 0, lt = 0;
    el.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      stopAll(); s.dragging = true; s.edgeHit = false; s.vel = 0;
      sx = e[axis]; sp = s.pos; lx = sx; lt = now();
      try { el.setPointerCapture && e.pointerId !== undefined && el.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    });
    el.addEventListener('pointermove', function (e) {
      if (!s.dragging) return;
      var x = e[axis], t = now(), dt = Math.max(1, t - lt);
      s.vel = 0.75 * s.vel + 0.25 * ((x - lx) / dt); lx = x; lt = t;
      var raw = sp - (x - sx) / s.itemPx;
      if (raw < 0 || raw > s.count - 1) limit(); else s.edgeHit = false;
      set(clamp(raw, 0, s.count - 1));
    });
    function up() {
      if (!s.dragging) return;
      s.dragging = false;
      var v = -s.vel / s.itemPx;                                     // index units per ms
      if (M.reduced() || Math.abs(v) < 0.004) return snapTo(s.pos, true);
      var last = now(), dead = false;
      s.cancelMom = function () { dead = true; };
      (function frame() {
        if (dead) return;
        var t = now(), dt = Math.min(48, t - last); last = t;
        s.pos = clamp(s.pos + v * dt, 0, s.count - 1);
        if (s.pos <= 0 || s.pos >= s.count - 1) { limit(); v = 0; }
        v *= Math.pow(0.94, dt / 16);
        set(s.pos);
        if (Math.abs(v) * 16 < 0.012) { s.cancelMom = null; return snapTo(s.pos, true); }
        raf(frame);
      })();
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      s.acc += d;
      if (Math.abs(s.acc) < 24) return;
      var dir = s.acc > 0 ? 1 : -1; s.acc = 0;
      var tgt = Math.round(s.pos) + dir;
      if (tgt < 0 || tgt > s.count - 1) { limit(); s.edgeHit = false; return; }
      snapTo(tgt, true);
    }, { passive: false });
    (o.keyEl || el).addEventListener('keydown', function (e) {
      var k = e.key, d = 0, cur = Math.round(s.pos);
      if (k === 'ArrowRight' || k === 'ArrowUp') d = 1; else if (k === 'ArrowLeft' || k === 'ArrowDown') d = -1;
      else if (k === 'PageUp') d = 10; else if (k === 'PageDown') d = -10;
      else if (k === 'Home') { e.preventDefault(); return snapTo(0, true); } else if (k === 'End') { e.preventDefault(); return snapTo(s.count - 1, true); }
      else return;
      e.preventDefault();
      var tgt = cur + d;
      if (tgt < 0 || tgt > s.count - 1) { limit(); s.edgeHit = false; tgt = clamp(tgt, 0, s.count - 1); }
      snapTo(tgt, true);
    });
    return { s: s, snapTo: snapTo, set: function (i) { stopAll(); s.lastDet = clamp(Math.round(i), 0, s.count - 1); set(clamp(i, 0, s.count - 1)); }, stop: stopAll };
  }

  function dpOf(step) { var t = String(step), i = t.indexOf('.'); return i < 0 ? 0 : t.length - i - 1; }
  function trimNum(v, dp) { var s = (+v).toFixed(dp); return dp ? s.replace(/\.?0+$/, '') : s; }

  /* ------------------------------------------------------------------ M4 RulerPicker */
  /** RulerPicker(host, {min,max,step,value,unit,fmt,tickPx,label,onChange}) -> {getValue,setValue,step,destroy}. Detent haptic per step, warning at the ends. */
  M.RulerPicker = function (host, o) {
    var min = +o.min, max = +o.max, step = +o.step || 1, dp = Math.max(dpOf(step), dpOf(min)), count = Math.round((max - min) / step) + 1;
    var tickPx = o.tickPx || 12, fmt = o.fmt || function (v) { return trimNum(v, dp); }, value = clamp(+o.value, min, max);
    var major = [1, 2, 4, 5, 10, 20, 50].filter(function (m) { return m * tickPx >= 52; })[0] || 100;
    var i0 = Math.round((value - min) / step);
    host.innerHTML = '';
    var root = mk('div', 'm-ruler'); root.tabIndex = 0; root.setAttribute('role', 'slider');
    root.setAttribute('aria-label', o.label || 'Value'); root.setAttribute('aria-valuemin', min); root.setAttribute('aria-valuemax', max);
    var valEl = mk('div', 'm-ruler-val'), num = mk('span', 'm-rv-num'); valEl.appendChild(num);
    if (o.unit) valEl.appendChild(mk('small', '', esc(o.unit)));
    var view = mk('div', 'm-ruler-view'), track = mk('div', 'm-ruler-track'), ind = mk('i', 'm-ruler-ind'), warn = mk('div', 'm-ruler-warn');
    warn.setAttribute('aria-live', 'polite');
    var w = (count - 1) * tickPx + 2;
    track.style.width = w + 'px'; track.style.marginLeft = '-1px';
    var c1 = 'var(--border-medium)', c2 = 'var(--text-muted)';
    track.style.backgroundImage = 'repeating-linear-gradient(90deg,' + c1 + ' 0 1.5px,transparent 1.5px ' + tickPx + 'px),repeating-linear-gradient(90deg,' + c2 + ' 0 2px,transparent 2px ' + (tickPx * major) + 'px)';
    track.style.backgroundSize = '100% 16px,100% 28px'; track.style.backgroundRepeat = 'repeat-x,repeat-x'; track.style.backgroundPosition = '0 0,0 0';
    var lbls = '', i;
    for (i = 0; i < count; i += major) lbls += '<span class="lbl" style="left:' + (i * tickPx + 1) + 'px">' + esc(fmt(+(min + i * step).toFixed(dp))) + '</span>';
    track.innerHTML = lbls;
    view.appendChild(track); view.appendChild(ind);
    root.appendChild(valEl); root.appendChild(view); root.appendChild(warn);
    host.appendChild(root);
    var cur = value, warnT = null;
    function valAt(i) { return +(min + i * step).toFixed(dp); }
    function show(v) { M.numberRoll(num, v, fmt); root.setAttribute('aria-valuenow', v); root.setAttribute('aria-valuetext', fmt(v) + (o.unit ? ' ' + o.unit : '')); }
    show(value);
    var sc = Scroller({
      el: view, keyEl: root, axis: 'x', count: count, itemPx: tickPx, index: i0,
      onFrame: function (p) { track.style.transform = 'translate3d(' + (-p * tickPx).toFixed(2) + 'px,0,0)'; },
      onDetent: function (i) { cur = valAt(i); M.haptic('selection'); show(cur); o.onChange && o.onChange(cur); },
      onLimit: function () {
        M.haptic('warning');
        warn.textContent = (cur <= min ? 'Minimum ' : 'Maximum ') + fmt(cur) + (o.unit ? ' ' + o.unit : '');
        anim(warn, [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { dur: 1400, ease: 'linear', fill: 'forwards' });
        root.classList.remove('lim'); void root.offsetWidth; root.classList.add('lim');
      },
    });
    sc.set(i0);
    var api = {
      el: root,
      getValue: function () { return cur; },
      setValue: function (v, animate) { cur = clamp(+v, min, max); var i = Math.round((cur - min) / step); cur = valAt(i); show(cur); if (animate) sc.snapTo(i, true); else sc.set(i); },
      step: function (n) { var i = clamp(Math.round(sc.s.pos) + n, 0, count - 1); sc.snapTo(i, true); },
      destroy: function () { sc.stop(); clearTimeout(warnT); host.innerHTML = ''; },
      _scroller: sc,
    };
    host._picker = api;
    return api;
  };

  /* ------------------------------------------------------------------ M5 WheelPicker */
  /** WheelPicker(host, {items:[{v,l}] | min,max,step, value, unit, onChange}) vertical, same feel as the ruler. */
  M.WheelPicker = function (host, o) {
    var items = o.items, dp = 0;
    if (!items) {
      items = []; var st = +o.step || 1; dp = dpOf(st);
      for (var v = +o.min; v <= +o.max + 1e-9; v += st) { var vv = +v.toFixed(dp); items.push({ v: vv, l: o.fmt ? o.fmt(vv) : trimNum(vv, dp) }); }
    }
    var idx = 0; items.forEach(function (it, i) { if (it.v === o.value) idx = i; });
    host.innerHTML = '';
    var root = mk('div', 'm-wheel'); root.tabIndex = 0; root.setAttribute('role', 'slider'); root.setAttribute('aria-label', o.label || 'Value');
    root.setAttribute('aria-valuemin', items[0].v); root.setAttribute('aria-valuemax', items[items.length - 1].v);
    var track = mk('div', 'm-wheel-track'), band = mk('div', 'm-wheel-band');
    track.innerHTML = items.map(function (it) { return '<div class="m-wheel-row">' + esc(it.l) + '</div>'; }).join('');
    root.appendChild(band); root.appendChild(track);
    if (o.unit) root.appendChild(mk('div', 'm-wheel-unit', esc(o.unit)));
    host.appendChild(root);
    var rows = track.children, cur = items[idx].v, selRow = null;
    function mark(i) { if (selRow) selRow.classList.remove('sel'); selRow = rows[i]; if (selRow) selRow.classList.add('sel'); root.setAttribute('aria-valuenow', items[i].v); root.setAttribute('aria-valuetext', items[i].l + (o.unit ? ' ' + o.unit : '')); }
    mark(idx);
    var sc = Scroller({
      el: root, axis: 'y', count: items.length, itemPx: 40, index: idx,
      onFrame: function (p) { track.style.transform = 'translate3d(0,' + (-p * 40).toFixed(2) + 'px,0)'; },
      onDetent: function (i) { cur = items[i].v; mark(i); M.haptic('selection'); o.onChange && o.onChange(cur, items[i]); },
      onLimit: function () { M.haptic('warning'); },
    });
    sc.set(idx);
    var api = {
      el: root, getValue: function () { return cur; },
      setValue: function (v, animate) { var i = 0; items.forEach(function (it, k) { if (it.v === v) i = k; }); cur = items[i].v; mark(i); sc.snapTo(i, !!animate); },
      destroy: function () { sc.stop(); host.innerHTML = ''; }, _scroller: sc,
    };
    host._picker = api;
    return api;
  };

  /* ------------------------------------------------------------------ M6 Stepper */
  /** Stepper(host, {min,max,step,value,fmt,unit,onChange}). Hold repeats after 400 ms (120 -> 60 ms); a limit shakes + warns. */
  M.Stepper = function (host, o) {
    var min = +o.min, max = +o.max, step = +o.step || 1, dp = dpOf(step), cur = clamp(+o.value, min, max), fmt = o.fmt || function (v) { return trimNum(v, dp); };
    host.innerHTML = '';
    var root = mk('div', 'm-stepper'), minus = mk('button', '', '&minus;'), val = mk('span', 'val'), plus = mk('button', '', '+');
    minus.type = plus.type = 'button'; minus.setAttribute('aria-label', 'Decrease'); plus.setAttribute('aria-label', 'Increase');
    root.appendChild(minus); root.appendChild(val); root.appendChild(plus); host.appendChild(root);
    M.numberRoll(val, cur, fmt);
    function bump(d, btn) {
      var nv = +(cur + d * step).toFixed(dp);
      if (nv < min || nv > max) { M.shake(btn); return false; }
      cur = nv; M.haptic('light'); M.numberRoll(val, cur, fmt); o.onChange && o.onChange(cur); return true;
    }
    [[minus, -1], [plus, 1]].forEach(function (pr) {
      var b = pr[0], d = pr[1], r = repeater(function () { return bump(d, b); });
      b.addEventListener('pointerdown', function (e) { if (e.button && e.button !== 0) return; r.start(); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, function () { r.stop(); }); });
      b.addEventListener('click', function (e) { if (r.held()) { r.clear(); e.preventDefault(); return; } bump(d, b); });
    });
    var api = { el: root, getValue: function () { return cur; }, setValue: function (v) { cur = clamp(+v, min, max); M.numberRoll(val, cur, fmt); }, destroy: function () { host.innerHTML = ''; } };
    host._picker = api;
    return api;
  };

  /* ------------------------------------------------------------------ M7 TickRing */
  function tickSvg() {
    return '<svg class="m-tick-svg" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="14.5" stroke-dasharray="91.1" stroke-dashoffset="91.1"/><path d="M10.5 17.5l4.6 4.6 8.6-9.4" stroke-dasharray="26" stroke-dashoffset="26"/></svg>';
  }
  M.TickRing = {
    /** play(ringEl, rowEl): stroke fills 220 ms, the check draws 180 ms, the row tint cross-fades 180 ms. Haptic medium. */
    play: function (ring, row) {
      M.haptic('medium');
      if (!ring || M.reduced()) return;
      var holder = ring.querySelector('i.c') || ring, old = ring.querySelector('.m-tick-svg'); if (old) old.parentNode.removeChild(old);
      var svg = mk('span'); svg.innerHTML = tickSvg(); svg = svg.firstChild; ring.appendChild(svg);
      var circ = svg.querySelector('circle'), chk = svg.querySelector('path');
      anim(holder, [{ opacity: 0 }, { opacity: 0, offset: 0.99 }, { opacity: 1 }], { dur: 400, ease: 'linear', fill: 'both' });
      var a = anim(circ, [{ strokeDashoffset: '91.1px' }, { strokeDashoffset: '0px' }], { dur: 220, ease: T.ease.easeOut, fill: 'forwards' });
      anim(chk, [{ strokeDashoffset: '26px' }, { strokeDashoffset: '0px' }], { dur: 180, delay: 200, ease: T.ease.easeOut, fill: 'forwards' });
      setTimeout(function () { if (svg.parentNode) svg.parentNode.removeChild(svg); }, 460);
      void a;
      if (row) {
        var cover = mk('span', 'm-row-cover'); row.appendChild(cover);
        var ca = anim(cover, [{ opacity: 1 }, { opacity: 0 }], { dur: T.dur.standard, ease: T.ease.easeInOut, fill: 'forwards' });
        onDone(ca, function () { if (cover.parentNode) cover.parentNode.removeChild(cover); });
      }
    },
    /** mount(host, {done, onChange}): a self-contained tick button for the gallery / tools. */
    mount: function (host, o) {
      o = o || {};
      host.innerHTML = '<button class="tick-ring' + (o.done ? ' done' : '') + '" type="button" aria-pressed="' + !!o.done + '" aria-label="Mark done"><i class="c">' + (o.done ? P2.icon('checkmark', 18) : '') + '</i></button>';
      var b = host.firstChild;
      b.addEventListener('click', function () {
        var on = !b.classList.contains('done');
        b.classList.toggle('done', on); b.setAttribute('aria-pressed', String(on));
        b.querySelector('i.c').innerHTML = on ? P2.icon('checkmark', 18) : '';
        if (on) M.TickRing.play(b, null); else M.haptic('light');
        o.onChange && o.onChange(on);
      });
    },
  };

  /* ------------------------------------------------------------------ M8 RestDrainBar */
  function rdbSvg() {
    var r = '', i;
    for (i = 0; i < 30; i++) r += '<rect x="' + (i * 10) + '" y="0" width="7" height="32" rx="2"/>';
    return '<svg viewBox="0 0 300 32" preserveAspectRatio="none" aria-hidden="true">' + r + '</svg>';
  }
  M.RestDrainBar = {
    /** html(total, remaining): markup for session.js; update with .set(el, remaining, total, ms). One clip-path layer, one tick per second. */
    html: function (total, remaining) {
      var right = (100 - clamp(remaining / Math.max(1, total), 0, 1) * 100).toFixed(2);
      return '<div class="m-rdb" data-ticks><div class="layer off">' + rdbSvg() + '</div><div class="layer on" style="transition:none;clip-path:inset(0 ' + right + '% 0 0)">' + rdbSvg() + '</div><i class="flash"></i></div>';
    },
    set: function (host, remaining, total, ms) {
      var on = host && host.querySelector('.on'); if (!on) return;
      var right = (100 - clamp(remaining / Math.max(1, total), 0, 1) * 100).toFixed(2);
      on.style.transition = M.reduced() ? 'none' : 'clip-path ' + (ms || 1000) + 'ms ' + (ms && ms !== 1000 ? T.ease.easeInOut : 'linear');
      on.style.clipPath = 'inset(0 ' + right + '% 0 0)';
    },
    flash: function (host, done) {
      var f = host && host.querySelector('.flash');
      if (!f || M.reduced()) return done && done();
      var a = anim(f, [{ opacity: 0 }, { opacity: 0.7 }, { opacity: 0 }], { dur: T.dur.emphasized, ease: T.ease.easeInOut, fill: 'none' });
      onDone(a, function () { done && done(); });
    },
    mount: function (host, o) {
      var st = { total: o.total, remaining: o.remaining };
      host.innerHTML = M.RestDrainBar.html(st.total, st.remaining);
      var bar = host.firstChild, timer = null;
      var api = {
        el: bar,
        update: function (rem, ms) { st.remaining = rem; M.RestDrainBar.set(bar, rem, st.total, ms); o.onTick && o.onTick(rem); },
        nudge: function (d) { st.remaining = clamp(st.remaining + d, 0, 600); st.total = Math.max(st.total, st.remaining); M.RestDrainBar.set(bar, st.remaining, st.total, T.dur.standard); o.onTick && o.onTick(st.remaining); },
        start: function () {
          clearInterval(timer);
          timer = setInterval(function () {
            st.remaining--; api.update(st.remaining);
            if (st.remaining <= 3 && st.remaining > 0) M.haptic('light');
            if (st.remaining <= 0) { clearInterval(timer); M.haptic('heavy'); M.RestDrainBar.flash(bar, function () { o.onDone && o.onDone(); }); }
          }, 1000);
        },
        stop: function () { clearInterval(timer); }, state: st,
      };
      host._picker = api;
      return api;
    },
  };

  /* ------------------------------------------------------------------ M10 HoldToConfirm */
  /** HoldToConfirm(el, {duration:650, fill: element, kind:'dashoffset'|'scale', from, to, onComplete, onProgress}). Linear fill; early release drains over 180 ms. */
  M.HoldToConfirm = function (el, o) {
    o = o || {};
    var dur = o.duration || T.dur.hold, fillEl = o.fill || el.querySelector('.m-hold-fill'), kind = o.kind || 'scale', from = o.from === undefined ? 94 : o.from;
    var t0 = 0, timer = null, done = false, holding = false, curA = null;
    el.classList.add('m-hold');
    function frame(p) { // p: 0..1
      if (!fillEl) return;
      if (kind === 'dashoffset') fillEl.setAttribute('stroke-dashoffset', (from * (1 - p)).toFixed(1));
      else fillEl.style.transform = 'scaleX(' + p.toFixed(3) + ')';
    }
    function begin() {
      if (done || holding) return;
      holding = true; t0 = now();
      if (curA) { try { curA.cancel(); } catch (e) { /* ignore */ } curA = null; }
      if (fillEl && typeof fillEl.animate === 'function' && !M.reduced()) {
        var kf = kind === 'dashoffset' ? [{ strokeDashoffset: from + 'px' }, { strokeDashoffset: '0px' }] : [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }];
        curA = anim(fillEl, kf, { dur: dur, ease: 'linear', fill: 'forwards' });
      }
      timer = setTimeout(function () { holding = false; done = true; frame(1); M.haptic('heavy'); o.onComplete && o.onComplete(el); setTimeout(function () { done = false; }, 50); }, dur);
    }
    function end() {
      if (!holding) return;
      holding = false; clearTimeout(timer);
      var p = clamp((now() - t0) / dur, 0, 1);
      if (curA) { try { curA.cancel(); } catch (e) { /* ignore */ } curA = null; }
      if (M.reduced() || typeof (fillEl || {}).animate !== 'function') return frame(0);
      var kf = kind === 'dashoffset' ? [{ strokeDashoffset: (from * (1 - p)) + 'px' }, { strokeDashoffset: from + 'px' }] : [{ transform: 'scaleX(' + p + ')' }, { transform: 'scaleX(0)' }];
      var a = anim(fillEl, kf, { dur: T.dur.standard, ease: T.ease.easeOut, fill: 'forwards' });
      onDone(a, function () { frame(0); if (a) { try { a.cancel(); } catch (e) { /* ignore */ } } });
      o.onCancel && o.onCancel(p);
    }
    el.addEventListener('pointerdown', function (e) { if (e.button && e.button !== 0) return; begin(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, end); });
    el.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); begin(); } });
    el.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') end(); });
    return { destroy: function () { clearTimeout(timer); } };
  };

  /* ------------------------------------------------------------------ M11 SwipeRow */
  var swipeSuppress = 0, swipeRow = null;
  doc.addEventListener('click', function (e) { if (now() < swipeSuppress && swipeRow && e.target && swipeRow.contains(e.target)) { e.stopPropagation(); e.preventDefault(); swipeSuppress = 0; } }, true);
  /** SwipeRow(row, {label, onCommit, threshold:.4}): follows the finger, locks past 40%, slides out 200 ms, collapses 180 ms, then onCommit. */
  M.SwipeRow = function (row, o) {
    o = o || {};
    var thr = o.threshold || 0.4, sx = 0, sy = 0, dx = 0, drag = false, started = false, armed = false, w = 0, bg = null, host = row.parentNode, id = null;
    function down(e) {
      if ((e.button && e.button !== 0) || (o.disabled && o.disabled())) return;
      sx = e.clientX; sy = e.clientY; dx = 0; drag = true; started = false; armed = false; w = row.offsetWidth || 300; id = e.pointerId;
    }
    function move(e) {
      if (!drag) return;
      var mx = e.clientX - sx, my = e.clientY - sy;
      if (!started) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { drag = false; return; }
        if (Math.abs(mx) < 8) return;
        started = true;
        row.classList.add('m-swiping'); if (host) host.classList.add('m-swipe-host');
        bg = mk('div', 'm-swipe-bg', P2.icon('trash-outline', 18) + '<span>' + esc(o.label || 'Delete') + '</span>'); row.appendChild(bg);
        try { row.setPointerCapture && id !== undefined && id !== null && row.setPointerCapture(id); } catch (er) { /* ignore */ }
      }
      dx = clamp(mx, -w, 0);
      row.style.transform = 'translate3d(' + dx + 'px,0,0)';
      var now40 = -dx >= w * thr;
      if (now40 !== armed) { armed = now40; bg.classList.toggle('armed', armed); M.haptic('selection'); }
    }
    function up() {
      if (!drag) return; drag = false;
      if (!started) return;
      swipeSuppress = now() + 300; swipeRow = row;
      if (armed) commit(); else back();
    }
    function cleanup() { row.classList.remove('m-swiping'); row.style.transform = ''; if (bg && bg.parentNode) bg.parentNode.removeChild(bg); bg = null; if (host) host.classList.remove('m-swipe-host'); }
    function back() {
      var a = anim(row, [{ transform: 'translate3d(' + dx + 'px,0,0)' }, { transform: 'translate3d(0,0,0)' }], { dur: T.dur.standard, ease: T.ease.easeOut, fill: 'forwards' });
      onDone(a, function () { if (a) { try { a.cancel(); } catch (e) { /* ignore */ } } cleanup(); });
    }
    function commit() {
      M.haptic('heavy');
      var out = anim(row, [{ transform: 'translate3d(' + dx + 'px,0,0)', opacity: 1 }, { transform: 'translate3d(' + (-w) + 'px,0,0)', opacity: 0 }], { dur: T.dur.emphasized, ease: T.ease.easeIn, fill: 'forwards' });
      onDone(out, function () {
        var h = row.offsetHeight, mb = parseFloat((window.getComputedStyle ? getComputedStyle(row).marginBottom : 0)) || 0;
        row.style.overflow = 'hidden';
        var col = anim(row, [{ height: h + 'px', marginBottom: mb + 'px', paddingTop: '4px', paddingBottom: '4px' }, { height: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px' }], { dur: T.dur.standard, ease: T.ease.easeInOut, fill: 'forwards' });
        onDone(col, function () { o.onCommit && o.onCommit(row); });
      });
    }
    row.addEventListener('pointerdown', down); row.addEventListener('pointermove', move);
    row.addEventListener('pointerup', up); row.addEventListener('pointercancel', function () { if (started) { drag = false; back(); } else drag = false; });
    return { destroy: function () { cleanup(); } };
  };
  /* delegated [data-swipe="actionName"] rows: the action runs after the animation with a proxy element */
  function bindSwipes(root) {
    q(root, '[data-swipe]').forEach(function (row) {
      if (row._swipeBound) return; row._swipeBound = true;
      var name = row.getAttribute('data-swipe'), attrs = {};
      Array.prototype.forEach.call(row.attributes, function (a) { attrs[a.name] = a.value; });
      var proxy = { getAttribute: function (k) { return attrs[k] === undefined ? null : attrs[k]; } };
      M.SwipeRow(row, { label: row.getAttribute('data-swipe-label') || 'Delete', onCommit: function () { var fn = P2.A[name]; if (fn) fn(proxy); } });
    });
  }

  /* ------------------------------------------------------------------ M12 sheet drag-to-dismiss */
  M.afterSheet = function (layer) {
    var sheet = layer && layer.querySelector('.sheet'); if (!sheet || sheet._drag) return;
    sheet._drag = true;
    var y0 = 0, dy = 0, on = false, t0 = 0, id = null;
    function handleTarget(t) { return t.closest && t.closest('.sheet-handle, .sheet-head'); }
    sheet.addEventListener('pointerdown', function (e) {
      if (!handleTarget(e.target) || (e.button && e.button !== 0)) return;
      on = true; y0 = e.clientY; dy = 0; t0 = now(); id = e.pointerId;
      sheet.style.transition = 'none';
      try { sheet.setPointerCapture && id !== undefined && sheet.setPointerCapture(id); } catch (er) { /* ignore */ }
    });
    sheet.addEventListener('pointermove', function (e) {
      if (!on) return;
      dy = Math.max(0, e.clientY - y0);
      sheet.style.transform = 'translate3d(0,' + dy + 'px,0)';
    });
    function up() {
      if (!on) return; on = false;
      var v = dy / Math.max(1, now() - t0), h = sheet.offsetHeight || 400;
      if (dy > 80 || (v > 0.5 && dy > 24)) {
        M.haptic('selection');
        var a = anim(sheet, [{ transform: 'translate3d(0,' + dy + 'px,0)' }, { transform: 'translate3d(0,' + (h + 20) + 'px,0)' }], { dur: T.dur.emphasized, ease: T.ease.easeIn, fill: 'forwards' });
        onDone(a, function () { sheet.style.transform = 'translate3d(0,102%,0)'; if (P2.sheet) P2.sheet.close(); });
      } else {
        sheet.style.transition = ''; sheet.style.transform = '';
        if (dy) anim(sheet, [{ transform: 'translate3d(0,' + dy + 'px,0)' }, { transform: 'none' }], { dur: T.dur.standard, ease: T.ease.easeOut, fill: 'none' });
      }
    }
    sheet.addEventListener('pointerup', up); sheet.addEventListener('pointercancel', up);
  };

  /* ------------------------------------------------------------------ declarative scan */
  M.pickers = {};   // name -> function(value, hostEl) used by data-pick on [data-ruler] / [data-wheel]
  function k(scope, el, kind, i) { return scope + ':' + (el.getAttribute('data-fk') || kind + i); }
  var AUTO = [
    ['.pg-big', 'count'], ['.pf-result b', 'roll'], ['.pr-cell .v', 'roll'], ['.pf-step .v', 'roll'], ['.hist-big', 'count'],
  ];
  function ensureNumSpan(el, requireNumeric) {
    if (el.getAttribute('data-count') !== null || el.getAttribute('data-roll') !== null) return null;
    var kid = el.firstChild, t;
    if (!el.children.length) { t = el.textContent.trim(); if (requireNumeric && !/^-?[\d,]*\.?\d+$/.test(t)) return null; return el; }
    if (kid && kid.nodeType === 3) {
      t = kid.nodeValue.trim();
      if (requireNumeric && !/^-?[\d,]*\.?\d+$/.test(t)) return null;
      var sp = mk('span'); sp.textContent = kid.nodeValue; el.replaceChild(sp, kid); return sp;
    }
    return null;
  }
  function autoNumbers(root, scope) {
    var vw = P2.view || {}, base = scope === 'v' ? 'v-' + (vw.name || '') + (vw.params && vw.params.id ? '/' + vw.params.id : '') : scope;
    scope = base;
    AUTO.forEach(function (r) {
      q(root, r[0]).forEach(function (el, i) {
        var t = ensureNumSpan(el, r[1] === 'count'); if (!t || t.getAttribute('data-auto')) return;
        t.setAttribute('data-auto', '1');
        var txt = t.textContent.trim();
        if (r[1] === 'count') { t.setAttribute('data-count', numOf(txt)); t.setAttribute('data-dp', dpOf(txt.replace(/,/g, ''))); t.setAttribute('data-fk', scope + '-' + r[0] + i); }
        else t.setAttribute('data-roll', scope + '-' + r[0] + '-' + (el.closest('[data-b]') ? el.closest('[data-b]').getAttribute('data-b') : i));
      });
    });
  }
  function doNumbers(root, scope) {
    q(root, '[data-count]').forEach(function (el, i) {
      var key = k(scope, el, 'count', i), txt = el.textContent.trim(), to = parseFloat(el.getAttribute('data-count')), dp = +el.getAttribute('data-dp') || (el.getAttribute('data-fmt') === 'dec' ? 1 : 0);
      el.classList.add('m-num');
      if (!mem.played[key]) { mem.played[key] = 1; mem.roll[key] = txt; if (!isNaN(to)) M.countUp(el, to, null, { dp: dp }); }
      else { var prev = mem.roll[key]; mem.roll[key] = txt; if (prev !== undefined && prev !== txt) renderRoll(el, txt, prev, !M.reduced()); }
    });
    q(root, '[data-roll]').forEach(function (el, i) {
      var key = scope + ':r:' + (el.getAttribute('data-roll') || i), txt = el.textContent.trim(), prev = mem.roll[key];
      el.classList.add('m-num'); mem.roll[key] = txt;
      if (prev !== undefined && prev !== txt) { el._roll = txt; renderRoll(el, txt, prev, !M.reduced()); }
    });
  }
  var BARS = '.pg-bar > i, .gbar > i, .pg-srow i';
  function doFills(root, scope) {
    q(root, '[data-fillmem]').forEach(function (el, i) { mem.fill[k(scope, el, 'bar', i)] = parseFloat(el.getAttribute('data-fillmem')) || 0; });
    q(root, BARS).forEach(function (el, i) {
      if (el.getAttribute('data-fill') !== null || el.getAttribute('data-nofill') !== null) return;
      var w = parseFloat(el.style.width);
      if (isNaN(w)) { if (el.classList.contains('on')) w = 100; else return; }
      el.setAttribute('data-fill', w); el.setAttribute('data-fk', 'bar-' + (el.parentNode.className || '') + '-' + i);
    });
    q(root, '[data-fill]').forEach(function (el, i) {
      var key = k(scope, el, 'bar', i), pct = parseFloat(el.getAttribute('data-fill')) || 0, prev = mem.fill[key];
      mem.fill[key] = pct; el._pct = prev === undefined ? 0 : prev;
      if (prev === pct) { return; }
      M.fill(el, pct, { silent: prev === undefined });
    });
    q(root, 'circle[data-fill-ring]').forEach(function (el, i) {
      var key = k(scope, el, 'ring', i), pct = parseFloat(el.getAttribute('data-fill-ring')) || 0, prev = mem.fill[key];
      mem.fill[key] = pct; el._pct = prev === undefined ? 0 : prev;
      if (prev === pct) return;
      M.fill(el, pct, { silent: prev === undefined });
    });
  }
  function doMorph(root, scope) {
    q(root, '[data-morph]').forEach(function (el, i) {
      var key = 'm:' + (el.getAttribute('data-morph') || i), lab = wrapText(el), txt = lab.textContent, prev = mem.morph[key];
      mem.morph[key] = { t: txt, w: el.offsetWidth };
      if (prev && prev.t !== txt) morphFrom(el, prev.t, prev.w);
    });
  }
  function doChips(root, scope) {
    q(root, '[data-chips]').forEach(function (box, bi) {
      var key = k(scope, box, 'chips', bi), kids = q(box, '[data-ck]'), prev = mem.chips[key], cur = {};
      kids.forEach(function (c) { cur[c.getAttribute('data-ck')] = c.outerHTML; });
      if (prev) {
        kids.forEach(function (c) {
          if (prev.map[c.getAttribute('data-ck')] === undefined) { anim(c, [{ opacity: 0, transform: 'translateY(10px) scale(.88)' }, { opacity: 1, transform: 'none' }], { dur: T.dur.emphasized, ease: T.ease.decelerate, fill: 'backwards' }); M.haptic('selection'); }
        });
        prev.order.forEach(function (id, idx) {
          if (cur[id] === undefined && !M.reduced()) {
            var tmp = mk('div', '', prev.map[id]), g = tmp.firstChild; if (!g) return;
            g.classList.add('m-ghost'); g.setAttribute('aria-hidden', 'true');
            var ref = box.children[idx] || null; box.insertBefore(g, ref);
            var a = anim(g, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8px) scale(.88)' }], { dur: T.dur.emphasized, ease: T.ease.easeIn, fill: 'forwards' });
            onDone(a, function () { if (g.parentNode) g.parentNode.removeChild(g); });
          }
        });
      }
      mem.chips[key] = { map: cur, order: kids.map(function (c) { return c.getAttribute('data-ck'); }) };
    });
  }
  function doToggles(root, scope) {
    q(root, '[data-tg]').forEach(function (el, i) {
      var key = scope + ':tg:' + el.getAttribute('data-tg'), on = el.getAttribute('data-on') === '1', prev = mem.tg[key];
      mem.tg[key] = on;
      if (prev !== undefined && prev !== on) {
        var c = el.querySelector('.pick-circ') || el;
        M.haptic('selection');
        anim(c, [{ scale: on ? '0.6' : '1.12' }, { scale: '1' }], { dur: T.dur.emphasized, ease: T.ease.decelerate, fill: 'none' });
        var ic = c.querySelector('.ion');
        if (ic && on) anim(ic, [{ opacity: 0, scale: '0.4' }, { opacity: 1, scale: '1' }], { dur: T.dur.emphasized, ease: T.ease.decelerate, fill: 'backwards' });
      }
    });
  }
  function doStreak(root, scope) {
    q(root, '[data-streak]').forEach(function (el, i) {
      var key = k(scope, el, 'streak', i), n = parseFloat(el.getAttribute('data-streak')) || 0, prev = mem.streak[key];
      mem.streak[key] = n;
      if (prev !== undefined && n > prev) {
        var fl = el.querySelector('.ion');
        if (fl) anim(fl, [{ scale: '1' }, { scale: '1.15' }, { scale: '1' }], { dur: 300, ease: T.ease.easeInOut, fill: 'none' });
        M.haptic('success');
      }
    });
  }
  function doPickers(root) {
    q(root, '[data-ruler]').forEach(function (h) {
      if (h._picker && h._picker.el && h.contains(h._picker.el)) return;
      var name = h.getAttribute('data-pick'), api = M.RulerPicker(h, {
        min: +h.getAttribute('data-min'), max: +h.getAttribute('data-max'), step: +h.getAttribute('data-step') || 1, value: +h.getAttribute('data-value'), unit: h.getAttribute('data-unit') || '',
        label: h.getAttribute('data-label') || 'Value', tickPx: +h.getAttribute('data-tick') || 12,
        onChange: function (v) { var f = M.pickers[name]; if (f) f(v, h); },
      });
      void api;
    });
    q(root, '[data-wheel]').forEach(function (h) {
      if (h._picker && h._picker.el && h.contains(h._picker.el)) return;
      var name = h.getAttribute('data-pick');
      M.WheelPicker(h, { min: +h.getAttribute('data-min'), max: +h.getAttribute('data-max'), step: +h.getAttribute('data-step') || 1, value: +h.getAttribute('data-value'), unit: h.getAttribute('data-unit') || '', label: h.getAttribute('data-label') || 'Value',
        onChange: function (v) { var f = M.pickers[name]; if (f) f(v, h); } });
    });
  }
  var DRAW = 'svg.pg-line,svg.pg-bars,svg.pg-spark,svg.pg-radar,svg[data-draw],.heat-grid[data-draw],.m-draw';
  function doDraw(root, scope) {
    q(root, DRAW).forEach(function (el, i) {
      var key = k(scope, el, 'draw', i); if (mem.played[key]) return; mem.played[key] = 1;
      M.chartDraw(el);
    });
  }
  function doReveal(root, scope) {
    q(root, '[data-reveal]').forEach(function (el, i) { var key = k(scope, el, 'rev', i); if (mem.played[key]) return; mem.played[key] = 1; M.headlineReveal(el); });
    q(root, '[data-stagger]').forEach(function (el, i) { var key = k(scope, el, 'stg', i); if (mem.played[key]) return; mem.played[key] = 1; M.staggerIn(el, { max: +el.getAttribute('data-stagger') || 6 }); });
  }
  /** scan(root, scope): process every data-* motion hook under root. Called by core.js after each render. */
  M.scan = function (root, scope) {
    if (!root) return;
    scope = scope || 'v';
    try {
      autoNumbers(root, scope);
      doReveal(root, scope);
      doNumbers(root, scope);
      doFills(root, scope);
      doMorph(root, scope);
      doChips(root, scope);
      doToggles(root, scope);
      doStreak(root, scope);
      doDraw(root, scope);
      bindSwipes(root);
      doPickers(root);
    } catch (e) { if (window.console) console.error('motion.scan', e); }
  };
  M.afterRender = function (view) { M.scan(view, 'v'); };
  M.afterSheetRender = function (layer, name) { M.scan(layer, 'sheet:' + (name || '')); M.afterSheet(layer); };
  M.scanFragment = function (root) { M.scan(root, 'f'); };
})();
