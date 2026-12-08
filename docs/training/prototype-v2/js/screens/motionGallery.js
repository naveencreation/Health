/* Motion gallery (viewer group "Design system"): every primitive M1-M22 on its own, with a replay button. */
(function () {
  'use strict';
  var P2 = window.P2, M = P2.motion, esc = P2.esc, ic = P2.icon;

  var DEMOS = [];
  function demo(id, title, desc, build) { DEMOS.push({ id: id, title: title, desc: desc, build: build }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
  function btn(label, cls, fn) { var b = el('button', 'mg-btn' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function row() { return el('div', 'mg-row'); }

  demo('M1', 'Press', 'Scale 0.97 on small controls, 0.985 on cards and large buttons, 100 ms down and 140 ms back. Reduced motion: opacity 0.7.', function (st) {
    var r = row();
    r.appendChild(btn(ic('add', 18), '', function () {}));
    var chip = el('button', 'chip btnlike on', 'Chip'); chip.type = 'button'; r.appendChild(chip);
    r.appendChild(btn('Primary action', 'pri', function () {}));
    st.appendChild(r);
    var card = el('button', 'card', '<div style="padding:14px;font-weight:800;color:var(--text)">Card (0.985)</div>'); card.style.width = '100%'; card.type = 'button'; st.appendChild(card);
  });
  demo('M2', 'NumberRoll', 'Changed digits roll up when the value rises and down when it falls. Tabular numerals, so nothing shifts.', function (st) {
    var v = 118, big = el('div', 'mg-big'); st.appendChild(big); M.numberRoll(big, v);
    var r = row();
    [['-7', -7], ['+7', 7], ['+120', 120], ['Random', null]].forEach(function (b) {
      r.appendChild(btn(b[0], '', function () { v = b[1] === null ? Math.round(Math.random() * 999) : Math.max(0, v + b[1]); M.numberRoll(big, v); }));
    });
    st.appendChild(r);
  });
  demo('M3', 'CountUp', '0 to value over 700 ms, once per first appearance.', function (st) {
    var big = el('div', 'mg-big'); st.appendChild(big); M.countUp(big, 12480, function (v) { return Math.round(v).toLocaleString('en'); });
  });
  demo('M4', 'RulerPicker', 'Drag, flick, scroll the wheel or use the arrow keys. A detent haptic fires per step; the ends warn.', function (st) {
    var h = el('div'); h.style.width = '100%'; st.appendChild(h);
    M.RulerPicker(h, { min: 0, max: 200, step: 2.5, value: 62.5, unit: 'kg', label: 'Weight', tickPx: 12 });
  });
  demo('M5', 'WheelPicker', 'The vertical version: age, height, time.', function (st) {
    var h = el('div'); h.style.width = '160px'; st.appendChild(h);
    M.WheelPicker(h, { min: 10, max: 90, step: 1, value: 28, unit: 'yrs', label: 'Age' });
  });
  demo('M6', 'Stepper', 'Hold the button: it repeats after 400 ms, from 120 ms speeding up to 60 ms. Reaching 0 or 20 shakes and warns.', function (st) {
    var h = el('div'); st.appendChild(h); M.Stepper(h, { min: 0, max: 20, step: 1, value: 8 });
  });
  demo('M7', 'TickRing', 'Stroke fills in 220 ms, the check draws in 180 ms, the row tint cross-fades. Medium haptic.', function (st) {
    var wrap = el('div', 'set-row'); wrap.style.cssText = 'width:100%;display:flex;align-items:center;justify-content:space-between;padding:6px 14px;border-radius:10px';
    wrap.innerHTML = '<b style="color:var(--text)">Set 1 · 8 × 60 kg</b>';
    var h = el('span'); wrap.appendChild(h); st.appendChild(wrap);
    M.TickRing.mount(h, { onChange: function (on) { wrap.classList.toggle('done', on); if (on) M.TickRing.play(h.firstChild, wrap); } });
  });
  demo('M8', 'RestPanel / drain bar', 'One tick per second, last 3 seconds pulse the time, flash at 0 and collapse. ±15 resizes over 180 ms.', function (st) {
    var cd = el('div', 'mg-big'), host = el('div'); host.style.width = '100%'; st.appendChild(host); st.appendChild(cd);
    var rem = 20; cd.textContent = '0:20';
    var bar = M.RestDrainBar.mount(host, { total: 20, remaining: 20, onTick: function (r) { cd.textContent = Math.floor(r / 60) + ':' + ('0' + (r % 60)).slice(-2); if (r <= 3 && r > 0) M.pulse(cd, 1.04); }, onDone: function () { cd.textContent = 'Done'; } });
    var r = row();
    r.appendChild(btn('-15', '', function () { bar.nudge(-15); }));
    r.appendChild(btn('Start', 'pri', function () { bar.start(); }));
    r.appendChild(btn('+15', '', function () { bar.nudge(15); }));
    st.appendChild(r); void rem;
    st._stop = function () { bar.stop(); };
  });
  demo('M9', 'ProgressFill', 'Rings and bars animate from the old to the new value over 600 ms. Reaching 100% gives one glow and a success haptic.', function (st) {
    var ring = el('div'); ring.innerHTML = P2.W.ring(0, 84, 8).replace('<circle cx', '<circle data-demo cx');
    var circles = ring.querySelectorAll('circle'), fg = circles[1]; ring.firstChild.style.display = 'block';
    var bar = el('div', 'mg-bar', '<i style="width:0%"></i>'), b = bar.firstChild;
    st.appendChild(ring); st.appendChild(bar);
    var r = row();
    [25, 60, 100, 0].forEach(function (p) { r.appendChild(btn(p + '%', '', function () { M.fill(fg, p); M.fill(b, p); })); });
    st.appendChild(r);
    setTimeout(function () { M.fill(fg, 60, { silent: true }); M.fill(b, 60, { silent: true }); }, 60);
  });
  demo('M10', 'HoldToConfirm', 'Press and hold for 650 ms, linear. Letting go early drains it back over 180 ms. Heavy haptic on complete.', function (st) {
    var b = el('button', 'mg-btn', '<span>Hold to confirm</span><i class="m-hold-fill"></i>'); b.type = 'button'; b.style.width = '100%';
    var out = el('div', 'mg-d', ''); out.style.margin = '0';
    st.appendChild(b); st.appendChild(out);
    M.HoldToConfirm(b, { onComplete: function () { out.textContent = 'Confirmed.'; }, onCancel: function () { out.textContent = 'Released early.'; } });
  });
  demo('M11', 'SwipeRow', 'Drag left. Past 40% it locks, slides out, collapses, then offers Undo.', function (st) {
    var host = el('div'); host.style.cssText = 'width:100%;position:relative';
    function add() { var r = el('div', 'mg-swrow', 'Set 2 · 8 × 60 kg'); host.appendChild(r); M.SwipeRow(r, { onCommit: function (rw) { if (rw.parentNode) rw.parentNode.removeChild(rw); M.haptic('heavy'); P2.toast({ title: 'Set deleted', icon: 'trash-outline', undo: add }); } }); }
    add(); st.appendChild(host);
  });
  demo('M12', 'Sheet', 'Slides in over 280 ms (decelerate), scrim fades; drag the handle down to dismiss; 200 ms easeIn out.', function (st) {
    st.appendChild(btn('Open a sheet', 'pri', function () { P2.sheet.open('mgSheet', {}); }));
  });
  demo('M13', 'Toast', 'Slides up 12 px and fades over 180 ms, hides after 4 s, Undo restores.', function (st) {
    st.appendChild(btn('Show toast', 'pri', function () { P2.toast({ title: 'Set deleted', sub: 'Tap Undo to bring it back', icon: 'trash-outline', undo: function () { P2.toast({ title: 'Restored', icon: 'arrow-undo-outline' }); } }); }));
  });
  demo('M14', 'Pager / push', 'The exercise pager slides 320 ms with a cross-fade while the strip segment fills.', function (st) {
    var names = ['Bench press', 'Row', 'Squat'], i = 0, box = el('div', 'mg-pager'), strip = el('div'); strip.style.cssText = 'display:flex;gap:4px;width:100%';
    var segs = names.map(function () { var s = el('span'); s.style.cssText = 'flex:1;height:5px;border-radius:3px;background:var(--surface-high);overflow:hidden'; var f = el('i'); f.style.cssText = 'display:block;height:100%;width:0%;background:var(--training)'; s.appendChild(f); strip.appendChild(s); return f; });
    function show(dir) {
      var p = el('div', 'mg-pane', esc(names[i])); box.innerHTML = ''; box.appendChild(p);
      if (dir) { var a = p.animate && !M.reduced() ? p.animate([{ opacity: 0, transform: 'translateX(' + 28 * dir + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: M.T.ease.decelerate }) : null; void a; }
      segs.forEach(function (f, k) { M.fill(f, k <= i ? 100 : 0, { silent: true }); });
      if (dir) M.haptic('medium');
    }
    show(0);
    var r = row();
    r.appendChild(btn('Previous', '', function () { i = Math.max(0, i - 1); show(-1); }));
    r.appendChild(btn('Next', 'pri', function () { i = Math.min(names.length - 1, i + 1); show(1); }));
    st.appendChild(box); st.appendChild(strip); st.appendChild(r);
  });
  demo('M15', 'ChipMove', 'A picked chip moves into the selected row with a check; removing reverses it.', function (st) {
    var all = ['Chest', 'Back', 'Legs', 'Arms'], sel = {};
    var avail = el('div', 'mg-chipbox'), picked = el('div', 'mg-chipbox'); picked.setAttribute('data-chips', ''); picked.style.borderTop = '1px dashed var(--border-medium)'; picked.style.paddingTop = '8px';
    var lab = el('div', 'mg-d', 'Selected'); lab.style.margin = '0';
    function draw() {
      avail.innerHTML = ''; picked.innerHTML = '';
      all.forEach(function (n) {
        var c = el('button', 'chip btnlike ' + (sel[n] ? 'on' : 'outline'), esc(n)); c.type = 'button'; if (sel[n]) { c.innerHTML = esc(n) + ' ' + ic('checkmark', 14); c.setAttribute('data-ck', n); }
        c.addEventListener('click', function () { sel[n] = !sel[n]; M.haptic('selection'); draw(); });
        (sel[n] ? picked : avail).appendChild(c);
      });
      M.scan(picked, 'mg');
    }
    draw(); st.appendChild(avail); st.appendChild(lab); st.appendChild(picked);
  });
  demo('M16', 'LabelMorph', 'The old label fades out, the new one fades in, the width animates.', function (st) {
    var n = 3, b = el('button', 'btn btn-primary', ic('play', 18) + 'Start · 3 exercises'); b.type = 'button'; st.appendChild(b);
    var r = row();
    r.appendChild(btn('-', '', function () { n = Math.max(1, n - 1); M.labelMorph(b, 'Start · ' + n + (n === 1 ? ' exercise' : ' exercises')); }));
    r.appendChild(btn('+', '', function () { n = Math.min(12, n + 1); M.labelMorph(b, 'Start · ' + n + ' exercises'); }));
    st.appendChild(r);
  });
  demo('M17', 'Celebrate', 'Small: a pop. Medium: a glow pulse. Large: one confetti burst (once per workout; the gallery resets it).', function (st) {
    var pr = el('span', 'pr-pill', ic('trophy', 13) + 'PR'); pr.style.cssText = 'display:inline-flex;gap:4px;align-items:center;padding:6px 12px;border-radius:14px;background:var(--warning-light);color:var(--warning-dark);font-weight:800';
    var r = row();
    r.appendChild(btn('Small', '', function () { M.celebrate('small', pr); }));
    r.appendChild(btn('Medium', '', function () { M.celebrate('medium', pr); }));
    r.appendChild(btn('Large', 'pri', function () { M.resetSession(); M.celebrate('large', pr); }));
    st.appendChild(pr); st.appendChild(r);
  });
  demo('M18', 'HeadlineReveal', 'Each line fades up 8 px over 240 ms, staggered 60 ms.', function (st) {
    var h = el('div'); h.style.cssText = 'text-align:center'; h.innerHTML = '<div class="eyebrow">Workout logged</div><div style="font-size:26px;font-weight:800;color:var(--text);margin:6px 0">New personal record</div><div style="font-size:13px;color:var(--text-secondary)">You lifted more than ever.</div>';
    st.appendChild(h); M.headlineReveal(h);
  });
  demo('M19', 'StaggerIn', 'On first mount, cards rise 8 px and fade over 200 ms, staggered 40 ms, max 6.', function (st) {
    var l = el('div', 'mg-list'); for (var i = 1; i <= 6; i++) l.appendChild(el('div', 'mg-item', 'Card ' + i)); st.appendChild(l); M.staggerIn(l);
  });
  demo('M20', 'Countdown', '5-4-3-2-1: each number scales 1.2 to 1 and fades over 300 ms, then Go. Light haptic each number, medium on Go.', function (st) {
    var d = el('div', 'mg-cd'); st.appendChild(d);
    var n = 5, t;
    function step() {
      var go = n === 0; d.textContent = go ? 'Go' : String(n);
      if (d.animate && !M.reduced()) d.animate([{ transform: 'scale(1.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: M.T.ease.decelerate });
      M.haptic(go ? 'medium' : 'light');
      if (go) return; n--; t = setTimeout(step, 700);
    }
    st._stop = function () { clearTimeout(t); };
    step();
  });
  demo('M21', 'ChartDraw', 'Bars grow over 400 ms (20 ms stagger); lines draw their stroke over 500 ms.', function (st) {
    var vals = [30, 52, 41, 66, 58, 80, 72], w = 300, h = 110, i, pts = '', bars = '';
    vals.forEach(function (v, k) { var x = 20 + k * 40, y = h - 10 - v; pts += (k ? 'L' : 'M') + x + ' ' + y + ' '; bars += '<rect x="' + (x - 12) + '" y="' + (h - 10 - v / 2) + '" width="24" height="' + v / 2 + '" rx="4" fill="var(--training-border)"/>'; });
    var svg = el('div', '', '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" aria-hidden="true">' + bars + '<path d="' + pts + '" fill="none" stroke="var(--training)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    st.appendChild(svg); M.chartDraw(svg.firstChild); void i;
  });
  demo('M22', 'StreakFlame', 'When the streak goes up the flame scales 1 to 1.15 to 1 over 300 ms and the number rolls.', function (st) {
    var n = 4, pill = el('div', 'streak-pill', ic('flame', 18) + '<span></span>'); pill.style.cssText = 'display:inline-flex;gap:6px;align-items:center;height:44px;padding:0 16px;border-radius:22px;background:var(--steps-light);color:var(--steps-dark);font-weight:800;font-size:18px';
    var num = pill.lastChild; M.numberRoll(num, n); st.appendChild(pill);
    st.appendChild(btn('+1 day', 'pri', function () { n++; M.numberRoll(num, n); M.pulse(pill.firstChild, 1.15); M.haptic('success'); }));
  });

  P2.sheetDefs.mgSheet = function () {
    return { title: 'A sheet', sub: 'Drag the handle down to dismiss', body: '<p class="mg-d">Slides in 280 ms, decelerate. The scrim fades over 180 ms. Dismiss is 200 ms easeIn.</p>', foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  };

  function card(d) {
    return '<section class="card mg-card" data-mg="' + d.id + '"><div class="mg-h"><span class="id">' + d.id + '</span><b>' + esc(d.title) + '</b>' +
      '<button class="mg-replay" data-a="mg-replay" data-id="' + d.id + '" aria-label="Replay ' + esc(d.title) + '">' + ic('refresh', 14) + 'Replay</button></div>' +
      '<div class="mg-d">' + esc(d.desc) + '</div><div class="mg-stage" data-stage="' + d.id + '"></div></section>';
  }
  function mountOne(id) {
    var d = DEMOS.filter(function (x) { return x.id === id; })[0], st = document.querySelector('[data-stage="' + id + '"]'); if (!d || !st) return;
    if (st._stop) st._stop(); st._stop = null;
    st.innerHTML = '';
    try { d.build(st); } catch (e) { if (window.console) console.error('gallery ' + id, e); }
  }
  P2.routes.motion = {
    chrome: 'full',
    render: function () {
      return '<div class="hdr"><div class="ttl" style="text-align:left;padding-left:8px">Motion gallery</div></div><div class="scroll mg">' +
        '<p class="mg-intro">Every primitive from MOTION.md on its own. Toggle "Reduced motion" and "Show haptics" in the viewer bar to see the fallbacks and the haptic chip.</p>' +
        DEMOS.map(card).join('') + '</div>';
    },
    after: function () { DEMOS.forEach(function (d) { mountOne(d.id); }); },
  };
  P2.A['mg-replay'] = function (el0) { mountOne(el0.getAttribute('data-id')); };
  P2.motionDemos = DEMOS;

  P2.registerScreen({
    id: 'motion', group: 'design', label: 'Motion gallery', states: [],
    enter: function () { P2.enterScenario('planned', 'home'); M.resetSession(); P2.go('motion', {}, { anim: 'fade' }); },
    ref: { spec: { title: 'Motion and interaction layer (MOTION.md)', layout: ['Tokens: durations, curves, press scales', 'Haptic map: selection, light, medium, heavy, success, warning', 'Primitives M1 to M22, each demoed with a replay button below the phone header'], states: ['Reduced motion toggle in the viewer bar swaps every primitive for its fade-only fallback', 'Show haptics toggle shows a chip in the viewer whenever the phone would vibrate'] } },
    notes: {
      copied: ['Nothing is copied from the reference apps: the feel comes from the MOTION.md spec (Arc UI counters, Fisher UI ruler and wheel, Gauge UI drain bar, Effort Dial and Confetti are inspiration only).', 'All durations and curves reuse the names and values of src/theme/motion.ts.'],
      changed: ['New tokens: roll 360, count 700, fill 600, draw 500, celebrate 900, hold 650 ms.', 'Press uses timing curves (no springs); animation is transform, opacity and SVG stroke only.', 'Port target: src/components/motion/* with Reanimated withTiming and src/utils/haptics.ts.'],
    },
  });
})();
