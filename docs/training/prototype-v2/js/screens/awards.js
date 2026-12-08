/* Medals (awards), Your photos (moments) and the progress share sheet. Routes: 'awards', 'moments'. Sheet: 'pgShare'. B sections 11, 12, 14. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, pg = P2.pg, C = P2.pgc, F = P2.fmt, esc = P2.esc, ic = P2.icon;
  var st = { pick: false, pinned: {}, grouped: false, sel: null, shots: null, share: 'streak', caption: '' };

  /* ================= Medals ================= */
  function medalArt(m, size) {
    return '<span class="pg-medal' + (m.won ? ' won' : '') + '" style="width:' + size + 'px;height:' + size + 'px">' + ic(m.won ? m.icon : 'lock-closed', size * 0.44) + '</span>';
  }
  function medalCard(m) {
    var pick = st.pick && m.won;
    return '<button class="pg-mc' + (m.won ? '' : ' locked') + (pick && st.pinned[m.id] ? ' pinned' : '') + '" data-a="aw-tap" data-id="' + m.id + '" aria-label="' + esc(m.name) + (m.won ? ', earned' : ', locked') + '">' + (pick ? '<span class="pg-pick">' + (st.pinned[m.id] ? ic('checkmark', 14) : '') + '</span>' : '') + medalArt(m, 64) + '<b>' + esc(m.name) + '</b><small>' + (m.won ? pg.dateLong(m.won) : medalProg(m)) + '</small></button>';
  }
  function medalProg(m) {
    if (m.metric === 'vol') return F.num(Math.round(m.value)) + ' / ' + F.num(m.goal) + ' kg';
    if (m.metric === 'hours') return Math.floor(m.value) + ' / ' + m.goal + ' h';
    return Math.floor(m.value) + ' / ' + m.goal;
  }
  P2.routes.awards = {
    chrome: 'full',
    render: function () {
      var a = pg.awards(), won = a.filter(function (m) { return m.won; }), lock = a.filter(function (m) { return !m.won; });
      return '<div class="hdr"><button class="round-btn" data-a="pg-back" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="pg-ttl2"><b>Medals</b><small>' + (st.pick ? 'Tap the ones you want on your profile' : 'Profile') + '</small></div>' +
        (won.length ? '<button class="round-btn" data-a="aw-pick" aria-label="' + (st.pick ? 'Done picking' : 'Pick medals for your profile') + '">' + ic(st.pick ? 'checkmark' : 'bookmark-outline', 20) + '</button>' : '<span class="sp"></span>') + '</div>' +
        '<div class="scroll pg"><div class="card pg-sumcard"><span class="pg-medal won" style="width:54px;height:54px">' + ic('medal', 24) + '</span><div class="grow"><div class="pg-big">' + won.length + ' / ' + a.length + '</div><div class="eyebrow">Earned</div></div><b class="pg-n">' + Math.round(won.length / a.length * 100) + '%</b></div>' +
        (won.length ? '<div class="sec-head"><div class="eyebrow">Earned</div><span class="hint">' + won.length + '</span></div><div class="pg-mgrid">' + won.map(medalCard).join('') + '</div>' : '') +
        '<div class="sec-head"><div class="eyebrow">Locked</div><span class="hint">' + lock.length + '</span></div><div class="pg-mgrid">' + lock.map(medalCard).join('') + '</div></div>';
    },
  };
  P2.A['aw-pick'] = function () { st.pick = !st.pick; P2.render(); };
  P2.A['aw-tap'] = function (el) {
    var id = el.getAttribute('data-id'), m = pg.awards().filter(function (x) { return x.id === id; })[0];
    if (st.pick) { if (!m.won) return; st.pinned[id] = !st.pinned[id]; P2.render(); return; }
    P2.sheet.open('pgMedal', { id: id });
  };
  P2.sheetDefs.pgMedal = function (p) {
    var m = pg.awards().filter(function (x) { return x.id === p.id; })[0], pc = Math.min(100, Math.round(m.raw / m.goal * 100));
    return { title: esc(m.name), body: '<div class="pg-medalbig">' + medalArt(m, 110) + '</div><div class="pg-headline" style="text-align:center">' + esc(m.line) + '</div>' +
      (m.won ? '<div class="hint" style="text-align:center">Earned ' + pg.dateLong(m.won) + '</div>' : '<div class="pg-bar big"><i style="width:' + pc + '%"></i></div><div class="hint" style="text-align:center">' + medalProg(m) + '</div>') };
  };

  /* ================= Moments ================= */
  function shots() { if (!st.shots) st.shots = pg.MOMENTS.map(function (m, i) { return { id: 'm' + i, date: m[0], note: m[1], tone: m[2] }; }); return st.shots; }
  function list() { return pg.empty ? [] : shots().slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }); }
  function bucket(date) {
    var t = pg.today(), n = D.diff(t, date); if (n === 0) return 'Today'; if (n < D.dow(t) + 1 && n > 0) return 'This week';
    var dt = D.parse(date), long = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][dt.getMonth()];
    return dt.getFullYear() === D.parse(t).getFullYear() ? long : long + ' ' + dt.getFullYear();
  }
  function tile(s) {
    var on = st.sel && st.sel[s.id];
    return '<button class="pg-mo' + (on ? ' on' : '') + '" data-a="mo-tap" data-lp="mo-long" data-id="' + s.id + '" aria-label="Photo from ' + D.md(s.date) + (s.note ? ', note: ' + esc(s.note) : '') + '" style="background:linear-gradient(150deg,' + s.tone + ',#fff 140%)">' + ic('image-outline', 28) + '<em>' + D.md(s.date) + '</em>' + (s.note ? '<span class="nt">' + ic('document-text-outline', 12) + '</span>' : '') + (st.sel ? '<span class="pg-pick' + (on ? ' on' : '') + '">' + (on ? ic('checkmark', 14) : '') + '</span>' : '') + '</button>';
  }
  P2.routes.moments = {
    chrome: 'full',
    render: function () {
      var l = list(), t = pg.today(), month = t.slice(0, 7), selN = st.sel ? Object.keys(st.sel).filter(function (k) { return st.sel[k]; }).length : 0;
      var right = st.sel ? '<button class="round-btn" style="color:var(--error-dark)" data-a="mo-del" aria-label="Delete selected photos">' + ic('trash-outline', 20) + '</button><button class="round-btn" data-a="mo-cancel" aria-label="Cancel selection">' + ic('close', 20) + '</button>' :
        '<button class="round-btn" data-a="mo-group" aria-label="' + (st.grouped ? 'Show as grid' : 'Group by date') + '">' + ic(st.grouped ? 'grid-outline' : 'list-outline', 20) + '</button><button class="round-btn" data-a="mo-new" aria-label="Take one">' + ic('camera-outline', 20) + '</button>';
      var h = '<div class="hdr"><button class="round-btn" data-a="pg-back" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="pg-ttl2"><b>Your photos</b><small>' + (st.sel ? selN + ' selected' : 'Profile') + '</small></div><div class="pg-hr">' + right + '</div></div><div class="scroll pg">';
      if (!l.length) return h + '<div class="pg-emptycard">' + ic('camera-outline', 34) + '<h3>Nothing here yet</h3><p>Snap the gym, the whiteboard, a plate setup. Anything you want to remember. They stay on the phone.</p><button class="btn btn-primary" data-a="mo-new">Take one</button></div></div>';
      h += '<div class="pg-stats3"><div><b>' + l.length + '</b><small>Your photos</small></div><div><b>' + l.filter(function (s) { return s.date.slice(0, 7) === month; }).length + '</b><small>This month</small></div><div><b>' + Object.keys(l.reduce(function (o, s) { o[s.date] = 1; return o; }, {})).length + '</b><small>Days with a photo</small></div></div>';
      if (!st.grouped) h += '<div class="pg-mogrid">' + l.map(tile).join('') + '</div>';
      else { var g = {}, order = []; l.forEach(function (s) { var b = bucket(s.date); if (!g[b]) { g[b] = []; order.push(b); } g[b].push(s); }); order.forEach(function (b) { h += '<div class="sec-lbl">' + b + '</div><div class="pg-mogrid">' + g[b].map(tile).join('') + '</div>'; }); }
      return h + '</div>';
    },
  };
  P2.A['mo-group'] = function () { st.grouped = !st.grouped; P2.render(); };
  P2.A['mo-long'] = function (el) { st.sel = st.sel || {}; st.sel[el.getAttribute('data-id')] = true; P2.render(); };
  P2.A['mo-cancel'] = function () { st.sel = null; P2.render(); };
  P2.A['mo-tap'] = function (el) {
    var id = el.getAttribute('data-id'); if (st.sel) { st.sel[id] = !st.sel[id]; P2.render(); return; }
    var s = shots().filter(function (x) { return x.id === id; })[0]; st.caption = s.note; P2.sheet.open('pgMoment', { id: id });
  };
  P2.sheetDefs.pgMoment = function (p) {
    var s = shots().filter(function (x) { return x.id === p.id; })[0];
    return { title: pg.dateLong(s.date), body: '<div class="pg-viewph"><span class="pg-mo big" style="background:linear-gradient(150deg,' + s.tone + ',#fff 140%)">' + ic('image-outline', 56) + '</span></div><input class="txt-input" data-i="mo-cap" placeholder="Add a note: pump, lighting, time of day..." value="' + esc(st.caption) + '" aria-label="Caption"/>', foot: '<button class="btn btn-primary btn-block" data-a="mo-cap-save" data-id="' + s.id + '">Save note</button>' };
  };
  P2.I['mo-cap'] = function (el) { st.caption = el.value; };
  P2.A['mo-cap-save'] = function (el) { var s = shots().filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; s.note = st.caption.trim(); P2.sheet.closeAll(); P2.render(); };
  P2.A['mo-new'] = function () { shots().push({ id: 'n' + Date.now().toString(36), date: pg.today(), note: '', tone: '#C7D2FE' }); pg.empty = false; P2.render(); P2.toast({ title: 'Photo added', sub: 'Saved to Your photos', icon: 'camera-outline' }); };
  P2.A['mo-del'] = function () {
    var n = Object.keys(st.sel || {}).filter(function (k) { return st.sel[k]; }).length; if (!n) return;
    P2.sheet.open('pgConfirm', { title: n === 1 ? 'Delete this photo?' : 'Delete ' + n + ' photos?', text: 'It goes for good.', act: 'mo-del-ok', i: '0' });
  };
  P2.A['mo-del-ok'] = function () { st.shots = shots().filter(function (s) { return !(st.sel && st.sel[s.id]); }); st.sel = null; P2.sheet.closeAll(); P2.render(); };

  /* ================= Share sheet ================= */
  var KINDS = [['streak', 'Streak and consistency'], ['muscles', 'Muscles worked'], ['ba', 'Before and after']];
  function preview(kind) {
    var t = pg.totals(), v = pg.fmtVol(t.vol);
    if (kind === 'streak') {
      var cols = pg.heatGrid(12);
      return '<div class="pg-sc"><div class="pg-sc-h"><b>CONSISTENCY</b><small>Nomzo</small></div><div class="pg-heat sm">' + cols.map(function (c) { return '<div class="pg-hcol">' + c.cells.map(function (x) { return '<i class="pg-hc l' + x.level + (x.future ? ' future' : '') + '"></i>'; }).join('') + '</div>'; }).join('') + '</div>' +
        '<div class="pg-sc-n"><div><b>' + pg.streak() + '</b><small>DAY STREAK</small></div><div><b>' + t.sessions + '</b><small>SESSIONS</small></div><div><b>' + v[0] + ' ' + v[1] + '</b><small>VOLUME</small></div></div></div>';
    }
    if (kind === 'muscles') {
      var tt = pg.today(), a = D.add(tt, -6), sets = pg.setsByMuscle(a, tt), week = pg.sessions().filter(function (s) { return s.date >= a; });
      return '<div class="pg-sc"><div class="pg-sc-h"><b>LAST 7 DAYS</b><small>Nomzo</small></div><div class="pg-figs sm">' + P2.pgFigure(function (s) { return P2.pgHeat((sets[s] || 0) / (pg.target)); }, 150, null) + '</div>' +
        '<div class="pg-sc-n"><div><b>' + week.length + '</b><small>SESSIONS</small></div><div><b>' + week.reduce(function (n, s) { return n + s.setCount; }, 0) + '</b><small>SETS</small></div><div><b>' + pg.streak() + '</b><small>DAY STREAK</small></div></div></div>';
    }
    var ph = pg.photoEntries();
    return '<div class="pg-sc"><div class="pg-sc-h"><b>BEFORE AND AFTER</b><small>Nomzo</small></div><div class="pg-ba">' + P2.pgPhoto(ph[0].tone, 'front', 70) + '<div class="pg-track"><i></i><i></i><i></i><i></i><u>' + D.diff(ph[ph.length - 1].date, ph[0].date) + ' days apart</u></div>' + P2.pgPhoto(ph[ph.length - 1].tone, 'front', 70) + '</div></div>';
  }
  P2.A['pg-share-open'] = function (el) { var k = el && el.getAttribute && el.getAttribute('data-kind'); if (k === 'recap') k = 'streak'; st.share = k && k !== 'null' ? k : 'streak'; if (st.share === 'ba' && pg.photoEntries().length < 2) st.share = 'streak'; P2.sheet.open('pgShare', {}); };
  P2.sheetDefs.pgShare = function () {
    var kinds = KINDS.filter(function (k) { return k[0] !== 'ba' || pg.photoEntries().length >= 2; });
    return { title: 'What do you want to show?', body: '<div class="pg-segrow stack">' + kinds.map(function (k) { return '<button class="pg-seg' + (st.share === k[0] ? ' on' : '') + '" data-a="pg-share-kind" data-k="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' + preview(st.share) + '<div class="hint" style="margin-top:10px">The card is built on your phone. Nothing leaves until you pick where it goes.</div>', foot: '<button class="btn btn-primary btn-block" data-a="pg-share-go">Share</button>' };
  };
  P2.A['pg-share-kind'] = function (el) { st.share = el.getAttribute('data-k'); P2.sheet.render(); };
  P2.A['pg-share-go'] = function () { P2.sheet.closeAll(); P2.toast({ title: 'Card ready', sub: 'Prototype: the system share sheet would open here', icon: 'share-outline' }); };

  /* ================= registry ================= */
  function boot() { pg.reset(); st.pick = false; st.sel = null; st.shots = null; st.grouped = false; st.pinned = {}; P2.pgEnter(); }
  P2.registerScreen({
    id: 'awards', group: 'library', label: 'Medals (awards)', states: [{ id: 'populated', label: 'Some earned' }, { id: 'pick', label: 'Pick for profile' }, { id: 'empty', label: 'None yet' }],
    enter: function (s) { boot(); if (s === 'empty') pg.empty = true; if (s === 'pick') st.pick = true; P2.go('progress', {}); P2.pgGo('awards'); },
    ref: { imgs: [], spec: { title: 'Medals', layout: ['Header Medals + eyebrow Profile + pin toggle', 'Summary card: count / 20, EARNED, percentage', 'Earned grid (name + win date)', 'Locked grid (name + value / goal)', 'Medal sheet: art, line, progress', 'Pick mode: check circles choose what shows on the profile'], states: ['Some earned', 'Pick mode', 'None yet'] } },
    notes: { copied: ['20 medals and goals, locked / earned split, win date vs progress caption, pick mode'], changed: ['Flat badge art on our tokens (no 3D), no unlock celebration overlay'] },
  });
  P2.registerScreen({
    id: 'moments', group: 'library', label: 'Your photos (moments)', states: [{ id: 'grid', label: 'Grid' }, { id: 'grouped', label: 'Grouped by date' }, { id: 'empty', label: 'Empty' }],
    enter: function (s) { boot(); if (s === 'empty') pg.empty = true; if (s === 'grouped') st.grouped = true; P2.go('progress', {}); P2.pgGo('moments'); },
    ref: { imgs: [], spec: { title: 'Your photos', layout: ['Header Your photos + grid / grouped toggle + camera', 'Stats strip: Your photos, This month, Days with a photo', 'Square tiles newest first, date label, note icon', 'Tap: viewer with caption; long press: multi-select + delete', 'Empty: Nothing here yet + Take one'], states: ['Grid', 'Grouped', 'Empty'] } },
    notes: { copied: ['Stats strip, grid / grouped buckets, caption, long-press multi-select, delete confirm wording'], changed: ['Tinted placeholder tiles instead of real photos'] },
  });
  P2.registerScreen({
    id: 'share', group: 'library', label: 'Share sheet (progress cards)', states: [{ id: 'streak', label: 'Streak and consistency' }, { id: 'muscles', label: 'Muscles worked' }, { id: 'ba', label: 'Before and after' }],
    enter: function (s) { boot(); P2.go('progress', {}); st.share = s; P2.sheet.open('pgShare', {}); },
    ref: { imgs: [], spec: { title: 'Share sheet', layout: ['What do you want to show?', 'Segmented kinds', 'Live card preview', 'Note: built on your phone', 'Primary Share'], states: ['Streak', 'Muscles', 'Before and after (needs 2 photo days)'] } },
    notes: { copied: ['Three card kinds, before/after only with a pair, privacy note'], changed: ['Card is an on-screen preview only; sharing is a toast'] },
  });
})();
