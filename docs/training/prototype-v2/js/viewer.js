/* Viewer: screen / state pickers, left reference pane, notes strip, phone scaling, route sync. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, esc = P2.esc;

  /* ---- Coming-next registry entries (images exist, screens do not) ---- */
  [
    ['progress', 'library', 'Progress', [['reference/02-progress.png', 'Progress'], ['reference/store-04-progress.jpg', 'Store shot']], 'progress', 'trending-up-outline'],
    ['history', 'library', 'History', [['reference/05-history.png', 'History']], 'soonpage', 'time-outline'],
    ['library', 'library', 'Library', [['reference/06-library.png', 'Library'], ['reference/store-05-library.jpg', 'Store shot']], 'library', 'barbell-outline'],
    ['routines', 'library', 'Routines', [['reference/07-routines.png', 'Routines']], 'soonpage', 'albums-outline'],
    ['settings', 'profile', 'Settings', [['reference/08-settings.png', 'Settings']], 'soonpage', 'settings-outline'],
    ['notes', 'profile', 'Notes / Journal', [['reference/09-notes.png', 'Notes']], 'soonpage', 'journal-outline'],
    ['places', 'profile', 'Places', [['reference/10-places.png', 'Places']], 'soonpage', 'location-outline'],
    ['profile', 'profile', 'Profile', [['reference/12-profile.png', 'Profile']], 'profile', 'person-circle-outline'],
  ].forEach(function (r) {
    if (P2.screens[r[0]]) return; /* builder:progress: skip placeholders that a real screen already registered */
    P2.registerScreen({
      id: r[0], group: r[1], label: r[2], soon: true, states: [],
      enter: function () { P2.enterScenario('planned', 'home'); P2.go(r[4], { title: r[2], icon: r[5] }); },
      ref: { imgs: r[3].map(function (i) { return { src: i[0], cap: i[1] }; }) },
      notes: { copied: [], changed: [], soon: 'Coming next: specified in B-library-progress.md and C-onboarding-profile-tools.md. The reference screenshot is shown for comparison.' },
    });
  });

  var GROUPS = [['core', 'Core flow'], ['library', 'Library & progress'], ['profile', 'Profile & tools'], ['design', 'Design system']];
  var els = {}, cur = { id: null, state: null }, syncing = false;

  function $(s) { return document.querySelector(s); }

  function buildPicker() {
    var sel = els.screen, html = '';
    GROUPS.forEach(function (g) {
      html += '<optgroup label="' + g[1] + (g[0] !== 'core' && P2.screenOrder.some(function (i) { return P2.screens[i].group === g[0] && P2.screens[i].soon; }) ? ' (some coming next)' : '') + '">';
      P2.screenOrder.forEach(function (id) {
        var d = P2.screens[id];
        if (d.group === g[0]) html += '<option value="' + id + '">' + esc(d.label) + (d.soon ? '  ·  coming next' : '') + '</option>';
      });
      html += '</optgroup>';
    });
    sel.innerHTML = html;
  }
  function fillStates(def, value) {
    var st = els.state, wrap = els.stateWrap;
    if (!def.states || !def.states.length) { wrap.style.visibility = 'hidden'; st.innerHTML = ''; return; }
    wrap.style.visibility = 'visible';
    st.innerHTML = def.states.map(function (s) { return '<option value="' + s.id + '">' + esc(s.label) + '</option>'; }).join('');
    st.value = value && def.states.some(function (s) { return s.id === value; }) ? value : def.states[0].id;
  }

  function renderLeft(def) {
    var h = '', ref = def.ref || {};
    if (ref.imgs && ref.imgs.length) {
      h += '<div class="vleft-body">' + ref.imgs.map(function (i) {
        return '<figure><img src="' + esc(i.src) + '" alt="GymMane reference: ' + esc(i.cap) + '" onerror="this.parentNode.innerHTML=\'<div class=vmissing>Reference screenshot not found (' + esc(i.src) + '). The reference folder is git-ignored; add the screenshots locally.</div>\'"/><figcaption>' + esc(i.cap) + '</figcaption></figure>';
      }).join('') + '</div>';
    }
    if (ref.spec) {
      var sp = ref.spec;
      h += '<div class="vspec"><span class="tag">Spec card · no screenshot' + (ref.imgs && ref.imgs.length ? ' of this exact screen' : '') + '</span><h3>' + esc(sp.title) + '</h3><h4>Layout order</h4><ol>' +
        sp.layout.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ol><h4>States</h4><ul>' + sp.states.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></div>';
    }
    els.leftBody.innerHTML = h;
    applyScale();
  }
  function renderNotes(def) {
    var n = def.notes || {};
    if (n.soon) { els.notes.innerHTML = '<div class="vsoon">' + esc(n.soon) + '</div>'; return; }
    function list(a) { return '<ul>' + (a || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
    els.notes.innerHTML = '<div class="vnote copied"><h4>What we copied</h4>' + list(n.copied) + '</div><div class="vnote changed"><h4>What we changed, and why</h4>' + list(n.changed) + '</div>';
  }

  function show(id, state, noEnter) {
    var def = P2.screens[id]; if (!def) return;
    cur.id = id;
    syncing = true; els.screen.value = id; fillStates(def, state); syncing = false;
    cur.state = def.states && def.states.length ? els.state.value : null;
    if (!noEnter && def.enter) def.enter(cur.state);
    renderLeft(def); renderNotes(def);
  }

  /* ---- Which registry entry does the phone currently show? ---- */
  function screenForView() {
    var top = P2.sheet.top(), v = P2.view.name, t = Dt.S.train;
    var ext = P2.pgMatch && P2.pgMatch(top, v); if (ext) return ext; /* builder:progress */
    var ext2 = P2.routeScreen && P2.routeScreen[v] && P2.routeScreen[v](top); if (ext2) return ext2; /* builder:library */
    if (v === 'motion') return { id: 'motion' };
    if (top && top.name === 'start') return { id: 'start-sheet' };
    if (v === 'home') {
      var h = document.querySelector('[data-hero]'), k = h ? h.getAttribute('data-hero') : null;
      return { id: 'home', state: k === 'focus' ? 'noplan' : k };
    }
    if (v === 'train') return { id: t && t.step === 2 ? 'train-build' : 'train-focus' };
    if (v === 'session') return { id: Dt.S.session && Dt.S.session.rest ? 'rest' : 'session' };
    if (v === 'finish') return { id: 'finish', state: Dt.S.lastFinish ? P2.finishHeadline(Dt.S.lastFinish.rec).key : null };
    if (v === 'progress' || v === 'library' || v === 'profile') return { id: v };
    return null;
  }
  function sync() {
    if (syncing) return;
    var m = screenForView(); if (!m) return;
    var def = P2.screens[m.id];
    if (m.id === cur.id && !m.state) return;
    if (m.id === cur.id && m.state === cur.state) return;
    syncing = true;
    if (m.id !== cur.id) { cur.id = m.id; els.screen.value = m.id; fillStates(def, m.state); renderLeft(def); renderNotes(def); }
    else if (m.state && def.states.some(function (s) { return s.id === m.state; })) els.state.value = m.state;
    cur.state = def.states && def.states.length ? els.state.value : null;
    syncing = false;
  }

  /* ---- Scaling the phone to the viewport ---- */
  function applyScale() {
    var avail = window.innerHeight - 60 - 70, k = Math.max(0.55, Math.min(1, avail / (844 + 18)));
    if (window.innerWidth < 1000) k = Math.min(k, (window.innerWidth - 60) / (390 + 18));
    els.scale.style.transform = 'scale(' + k + ')';
    els.scaleBox.style.width = 390 * k + 'px'; els.scaleBox.style.height = 844 * k + 'px';
    document.documentElement.style.setProperty('--ph', Math.round(844 * k + 18) + 'px');
  }

  function init() {
    els.screen = $('#pick-screen'); els.state = $('#pick-state'); els.stateWrap = $('#pick-state-wrap');
    els.leftBody = $('#left-body'); els.notes = $('#notes'); els.scale = $('#vscale'); els.scaleBox = $('#vscalebox');
    P2.mount($('#phone-host'));
    buildPicker();
    els.screen.addEventListener('change', function () { if (!syncing) show(els.screen.value, null); });
    els.state.addEventListener('change', function () { if (!syncing) show(cur.id, els.state.value); });
    $('#btn-reset').addEventListener('click', function () { show(cur.id, els.state.value || null); });
    var tg = $('#btn-left');
    tg.addEventListener('click', function () {
      var off = document.body.classList.toggle('no-left'); tg.setAttribute('aria-pressed', String(!off));
      tg.lastChild.textContent = off ? 'Show GymMane' : 'Hide GymMane';
    });
    var rb = $('#btn-reduced'), hb = $('#btn-haptics');
    rb.addEventListener('click', function () {
      var on = document.body.classList.toggle('reduced'); rb.setAttribute('aria-pressed', String(on));
      if (P2.phoneEl) P2.phoneEl.setAttribute('data-reduced-motion', String(on || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)));
    });
    hb.addEventListener('click', function () {
      var on = hb.getAttribute('aria-pressed') !== 'true'; hb.setAttribute('aria-pressed', String(on)); P2.motion.setShowHaptics(on);
    });
    P2.on('route', sync); P2.on('sheet', sync);
    window.addEventListener('resize', applyScale);
    // first paint
    show('home', 'planned');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
