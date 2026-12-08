/* Exercise detail (study B section 4), history sheet and Trend screen (section 5). */
(function () {
  'use strict';
  var P = window.P, P2 = window.P2, Dt = P2.data, D = P2.d, L = P2.L, F = P2.fmt, PG = P2.progression, esc = P2.esc, ic = P2.icon, W = P2.W;

  var KINDS = [
    ['manual', 'Manual', 'No suggestions. You decide each session.'],
    ['linear', 'Linear', 'Add weight once every rep is hit.'],
    ['double', 'Double progression', 'Climb the rep range first, then add weight.'],
    ['volume', 'Add sets', 'Add a set when the rep range is topped.'],
    ['amrap', 'AMRAP', 'Last set as many as you can; the count sets the next load.'],
  ];
  function kindLabel(k) { return KINDS.filter(function (x) { return x[0] === k; })[0][1]; }
  function ex(id) { return Dt.ex[id]; }
  function unitOf(e) { return e.type === 'weight' ? 'kg' : e.type === 'time' ? 's' : 'reps'; }

  /* ---------------- records ---------------- */
  function record(id) {
    var e = ex(id), pts = L.points(id); if (!pts.length) return null;
    var best = null, bestVol = null;
    pts.forEach(function (p) {
      p.ws.forEach(function (s) {
        var score = e.type === 'weight' ? L.e1rm(s) : s.reps;
        if (!best || score > best.score) best = { score: score, w: s.weight || 0, reps: s.reps, date: p.date, e1rm: L.e1rm(s) };
      });
      if (!bestVol || p.vol > bestVol.vol) bestVol = { vol: p.vol, date: p.date, reps: p.totalReps };
    });
    return { best: best, vol: bestVol, pts: pts };
  }
  function current(id) {
    var e = ex(id), r = record(id); if (!r) return 0;
    return e.type === 'weight' ? r.best.w : r.best.reps;
  }

  /* ---------------- header + sections ---------------- */
  function nextCard(id) {
    var e = ex(id), hist = Dt.histFor(id).filter(function (h) { return !h.light; });
    if (!hist.length) return '';
    var rule = L.ruleFor(id);
    if (rule.kind === 'manual') return '<div class="card dcard"><div class="eyebrow">NEXT</div><div class="nx-line muted">Manual: you choose the target each session.</div></div>';
    var s = PG.suggest(Dt.histFor(id), rule); if (!s) return '';
    var t = e.type === 'weight' && s.weight > 0 ? F.num(s.weight) + ' kg × ' + s.reps : s.reps + (e.type === 'time' ? ' s' : ' reps');
    if (s.n !== hist[0].sets.filter(function (x) { return !x.kind || x.kind === 'working'; }).length) t += ' · ' + s.n + ' sets';
    return '<div class="card dcard"><div class="eyebrow">NEXT</div><div class="nx-line"><b class="' + (s.dir === 'up' ? 'up' : s.dir === 'down' ? 'dn' : '') + '">' + ic(s.dir === 'up' ? 'arrow-up' : s.dir === 'down' ? 'arrow-down' : 'remove', 14) + esc(t) + '</b>' + (s.reason ? '<span class="why"> · ' + esc(s.reason) + '</span>' : '<span class="why"> · ' + (s.dir === 'up' ? 'you hit every rep' : 'keep going') + '</span>') + '</div></div>';
  }
  function prCard(id) {
    var e = ex(id), r = record(id); if (!r) return '';
    var isW = e.type === 'weight', b = r.best;
    var big = isW ? L.kg(b.w) : b.reps + ' ' + (e.type === 'time' ? 's' : 'reps');
    var detail = isW ? '1RM est. ' + L.kg(Math.round(b.e1rm * 10) / 10) : 'Best set';
    var rel = isW ? '<div class="pr-rel">Your estimated 1RM is ' + (Math.round(b.e1rm / L.BODYKG * 100) / 100) + '× your body weight</div>' : '';
    var chartPts = r.pts.map(function (p) { return { date: p.date, v: isW ? p.e1rm : p.reps }; });
    var spark = r.pts.length > 2 ? '<div class="pr-spark">' + L.chart({ pts: chartPts, w: 90, h: 44, label: 'Trend' }) + '</div>' : '';
    return '<button class="card dcard pr-card" data-a="ex-hist" data-id="' + id + '" aria-label="Personal record, open history">' +
      '<div class="eyebrow">' + ic('trophy', 13) + ' PERSONAL RECORD</div><div class="pr-top"><div><div class="pr-big">' + esc(big) + '</div><div class="pr-det">' + esc(detail) + '</div></div>' + spark + '</div>' + rel +
      '<div class="pr-cells"><div class="pr-cell"><div class="k">BEST SET</div><div class="v">' + (isW ? F.num(b.w) + ' × ' + b.reps : b.reps + (e.type === 'time' ? ' s' : ' reps')) + '</div><div class="d">' + D.md(b.date) + '</div></div>' +
      '<div class="pr-cell"><div class="k">BEST WORKOUT</div><div class="v">' + (isW ? F.vol(r.vol.vol) : r.vol.reps + (e.type === 'time' ? ' s' : ' reps')) + '</div><div class="d">' + D.md(r.vol.date) + '</div></div></div></button>';
  }
  function goalCard(id) {
    var e = ex(id), g = L.st.goals[id], isW = e.type === 'weight';
    if (!g) return '<button class="card dcard row-card" data-a="xg-sheet" data-id="' + id + '"><span class="row-ico">' + ic('flag-outline', 20) + '</span><span class="grow"><b>Set a goal</b><span class="s">A target ' + (isW ? 'weight' : 'rep count') + ' to chase</span></span>' + ic('add-circle-outline', 22) + '</button>';
    var cur = current(id), left = Math.max(0, g.target - cur), pct = Math.max(0, Math.min(100, Math.round(cur / g.target * 100)));
    var dl = '';
    if (g.deadline) { var n = D.diff(g.deadline, Dt.S.today); dl = n >= 0 ? n + ' days left · ' + D.md(g.deadline) : 'Past the date · ' + D.md(g.deadline); }
    return '<button class="card dcard" data-a="xg-sheet" data-id="' + id + '" style="width:100%;text-align:left"><div class="eyebrow">' + ic('flag', 13) + ' GOAL</div><div class="goal-row"><span class="goal-t">' + (isW ? L.kg(g.target) : g.target + ' reps') + '</span><span class="goal-l ' + (left ? '' : 'ok') + '">' + (left ? F.num(left) + (isW ? ' kg' : ' reps') + ' to go' : 'Goal reached') + '</span></div>' +
      '<div class="gbar"><i style="width:' + pct + '%"></i></div>' + (dl ? '<div class="hint" style="margin-top:6px">' + esc(dl) + '</div>' : '') + '</button>';
  }
  function histRows(id, n) {
    var e = ex(id), rows = L.points(id).slice().reverse().slice(0, n);
    return rows.map(function (p) {
      var isW = e.type === 'weight';
      return '<button class="hrow" data-a="ex-day" data-date="' + p.date + '"><span class="d">' + D.md(p.date) + '</span><span class="grow"><b>' + p.sets + (p.sets === 1 ? ' set' : ' sets') + '</b><span class="s">' + esc(p.line) + '</span></span>' +
        '<span class="r"><b>' + (isW ? L.kg(p.heavy) : p.reps + (e.type === 'time' ? ' s' : ' reps')) + '</b>' + (isW ? '<span class="s">' + F.vol(p.vol) + ' volume</span>' : '<span class="s">' + p.totalReps + ' total</span>') + '</span></button>';
    }).join('');
  }
  function inRoutines(id) { return Dt.routines.filter(function (r) { return r.items.some(function (i) { return i.ex === id; }); }); }

  P2.routes.exdetail = {
    chrome: 'full',
    render: function (p) {
      var id = p.id, e = ex(id); if (!e) return L.hdr('Exercise') + '<div class="scroll">' + L.empty('help-circle-outline', 'Exercise not found', 'It may have been deleted.') + '</div>';
      var arch = !!L.st.archivedEx[id], fav = !!Dt.S.favs[id], hist = L.points(id), inR = inRoutines(id);
      var right = '<div class="hdr-actions">' +
        (e.custom ? L.rbtn('trash-outline', 'ex-delete', 'Delete exercise', 'data-id="' + id + '"', 'sm') + L.rbtn('create-outline', 'ex-edit', 'Edit exercise', 'data-id="' + id + '"', 'sm') : '') +
        L.rbtn('copy-outline', 'ex-dup', 'Duplicate exercise', 'data-id="' + id + '"', 'sm') +
        L.rbtn(arch ? 'arrow-undo-outline' : 'archive-outline', 'ex-archive', arch ? 'Restore exercise' : 'Archive exercise', 'data-id="' + id + '"', 'sm') +
        '<button class="round-btn sm' + (fav ? ' star-on' : '') + '" data-a="ex-fav" data-id="' + id + '" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Unfavourite' : 'Favourite') + '">' + ic(fav ? 'star' : 'star-outline', 20) + '</button></div>';
      var steps = (e.steps || []).map(function (s, i) { return '<div class="step"><span class="ov-num">' + (i + 1) + '</span><span>' + esc(s) + '</span></div>'; }).join('');
      var howBody = steps || '<p class="hint">No steps yet. Write your own so you remember how you do it.</p><button class="pill-link" data-a="ex-edit" data-id="' + id + '">Write the steps</button>';
      var similar = Dt.exercises.filter(function (x) { return x.id !== id && x.p === e.p && !L.st.archivedEx[x.id]; }).slice(0, 4);
      var setS = L.st.ex[id] || {}, rule = L.ruleFor(id);
      return L.hdr('', { right: right }).replace('<div class="grow"><div class="ttl"></div></div>', '<div class="grow"></div>') + '<div class="scroll dscroll">' +
        '<div class="card art-hero">' + W.art(id, 176) + '</div>' +
        '<div class="media-row">' + (e.custom ? '<button class="pill-link" data-a="xf-media">' + ic('image-outline', 15) + ' Add media</button>' : '<span class="hint">Built-in line art</span>') + '</div>' +
        '<h1 class="d-name">' + esc(e.name) + '</h1>' + (e.aliases.length ? '<div class="d-alias">Also: ' + esc(e.aliases.join(', ')) + '</div>' : '') +
        '<div class="meta-trio"><div><div class="k">PRIMARY</div><div class="v">' + esc(Dt.muscleLabel(e.p)) + '</div></div><div><div class="k">SECONDARY</div><div class="v">' + (e.s.length ? esc(e.s.map(Dt.muscleLabel).join(', ')) : 'None') + '</div></div><div><div class="k">EQUIPMENT</div><div class="v">' + esc(e.equipment) + '</div></div></div>' +
        (arch ? '<div class="card dcard banner"><span class="grow">Archived. It stays out of lists and suggestions; your history is kept.</span><button class="pill-link" data-a="ex-archive" data-id="' + id + '">Restore</button></div>' : '') +
        '<button class="card dcard row-card" data-a="add-to-routine" data-id="' + id + '"><span class="row-ico">' + ic('albums-outline', 20) + '</span><span class="grow"><b>Add to routine</b><span class="s">' + (inR.length ? 'In ' + inR.length + (inR.length === 1 ? ' routine' : ' routines') : 'Not in any routine yet') + '</span></span>' + ic('chevron-forward', 18) + '</button>' +
        prCard(id) + goalCard(id) + nextCard(id) +
        '<div class="card dcard fold"><button class="fold-h" data-a="ex-how" aria-expanded="' + !!L.st.howOpen + '"><b>How to</b>' + ic(L.st.howOpen ? 'chevron-up' : 'chevron-down', 18) + '</button>' + (L.st.howOpen ? '<div class="fold-b">' + howBody + '</div>' : '') + '</div>' +
        '<div class="sec-head" style="margin-top:22px"><span class="eyebrow">History</span>' + (hist.length ? '<button class="link-pill" data-a="ex-hist" data-id="' + id + '">See all ' + ic('chevron-forward', 12) + '</button>' : '') + '</div>' +
        (hist.length ? '<div class="card hist-card">' + histRows(id, 5) + '</div>' : '<div class="card dcard"><p class="hint" style="text-align:center">No sessions logged yet. Train this exercise to build history.</p></div>') +
        '<button class="card dcard row-card" data-a="soon" data-t="Notes"><span class="row-ico">' + ic('journal-outline', 20) + '</span><span class="grow"><b>Notes</b><span class="s">' + (L.st.notes[id] ? '1 note' : 'No notes on this exercise yet.') + '</span></span>' + ic('chevron-forward', 18) + '</button>' +
        '<button class="card dcard row-card" data-a="ex-settings" data-id="' + id + '"><span class="row-ico">' + ic('options-outline', 20) + '</span><span class="grow"><b>Settings for this exercise</b><span class="s">Rest ' + (L.restFor(id) ? F.ms(L.restFor(id)) : 'off') + ' · ' + kindLabel(rule.kind) + '</span></span>' + ic('chevron-forward', 18) + '</button>' +
        (similar.length ? '<div class="card dcard fold"><button class="fold-h" data-a="ex-sim" aria-expanded="' + !!L.st.simOpen + '"><b>Similar</b>' + ic(L.st.simOpen ? 'chevron-up' : 'chevron-down', 18) + '</button>' + (L.st.simOpen ? '<div class="fold-b nopad">' + similar.map(function (x) {
          return '<button class="sim-row" data-a="ex-open-sim" data-id="' + x.id + '">' + W.art(x.id, 44, { static: true }) + '<span class="grow"><b>' + esc(x.name) + '</b><span class="s">' + esc(x.equipment) + '</span></span>' + ic('chevron-forward', 16) + '</button>'; }).join('') + '</div>' : '') + '</div>' : '') +
        '</div>';
    },
  };
  P2.routeScreen.exdetail = function () { return { id: 'exdetail' }; };

  /* ---------------- actions ---------------- */
  var cur = function () { return P2.view.params.id; };
  P2.A['ex-fav'] = function (el) { var id = el.getAttribute('data-id'); if (Dt.S.favs[id]) delete Dt.S.favs[id]; else Dt.S.favs[id] = 1; P2.render(); };
  P2.A['ex-how'] = function () { L.st.howOpen = !L.st.howOpen; P2.render(); };
  P2.A['ex-sim'] = function () { L.st.simOpen = !L.st.simOpen; P2.render(); };
  P2.A['ex-open-sim'] = function (el) { L.open('exdetail', { id: el.getAttribute('data-id') }); };
  P2.A['ex-day'] = function (el) { P2.sheet.open('day', { date: el.getAttribute('data-date') }); };
  P2.A['ex-edit'] = function (el) { L.openForm({ id: el.getAttribute('data-id') }); if (L.st.draft && !(ex(L.st.draft.id).steps || []).length) L.st.draft.adv = true; P2.sheet.render(); };
  P2.A['ex-dup'] = function (el) { var e = ex(el.getAttribute('data-id')); L.openForm({ copyOf: e, then: function (n) { P2.go('exdetail', { id: n.id }, { anim: 'fade' }); } }); };
  P2.A['ex-archive'] = function (el) {
    var id = el.getAttribute('data-id'), was = !!L.st.archivedEx[id];
    L.st.archivedEx[id] = !was; P2.render();
    P2.toast({ title: was ? 'Restored' : 'Archived', sub: ex(id).name, icon: was ? 'arrow-undo' : 'archive', undo: function () { L.st.archivedEx[id] = was; P2.render(); } });
  };
  P2.A['ex-delete'] = function (el) {
    var id = el.getAttribute('data-id');
    L.confirm({ title: 'Delete this exercise?', body: ex(id).name + ' leaves your library and every routine. Logged workouts keep their numbers.', label: 'Delete', danger: true, fn: function () {
      Dt.routines.forEach(function (r) { r.items = r.items.filter(function (i) { return i.ex !== id; }); });
      var i = Dt.exercises.indexOf(ex(id)); Dt.exercises.splice(i, 1); delete Dt.ex[id]; delete Dt.S.favs[id];
      L.back(); P2.toast({ title: 'Exercise deleted', icon: 'trash' });
    } });
  };

  /* ---------------- add to routine ---------------- */
  function defaultItem(id) { var e = ex(id); return { ex: id, sets: 3, reps: e.type === 'time' ? 30 : 10, rule: { kind: 'linear' } }; }
  L.defaultItem = defaultItem;
  P2.A['add-to-routine'] = function (el) { P2.sheet.open('addToRoutine', { id: el.getAttribute('data-id') }); };
  P2.sheetDefs.addToRoutine = function (p) {
    var rows = Dt.routines.map(function (r) {
      var has = r.items.some(function (i) { return i.ex === p.id; });
      return '<button class="opt" data-a="atr-pick" data-id="' + p.id + '" data-r="' + r.id + '"' + (has ? ' disabled style="opacity:.55"' : '') + '><span class="row-ico">' + ic(has ? 'checkmark' : 'albums-outline', 20) + '</span><span class="grow"><div class="ot">' + esc(r.name) + '</div><div class="os">' + (has ? 'Already in it' : r.items.length + ' exercises') + '</div></span></button>';
    }).join('');
    return { title: 'Add to routine', sub: esc(ex(p.id).name), body: W.sheetRow('add-circle-outline', 'New routine', 'Start one with this exercise', 'atr-new', 'data-id="' + p.id + '"') + rows };
  };
  P2.A['atr-pick'] = function (el) {
    var r = Dt.routine(el.getAttribute('data-r')); r.items.push(defaultItem(el.getAttribute('data-id'))); L.touch(r);
    P2.sheet.close(); P2.render(); P2.toast({ title: 'Added to ' + r.name, sub: ex(el.getAttribute('data-id')).name, icon: 'checkmark-circle' });
  };
  P2.A['atr-new'] = function (el) {
    var r = L.newRoutine('New routine'); r.items.push(defaultItem(el.getAttribute('data-id'))); L.touch(r);
    P2.sheet.closeAll(true); L.st.focusId = r.id; L.open('routineEdit', { id: r.id, focus: true });
  };

  /* ---------------- goal sheet ---------------- */
  var gd = null;
  P2.A['xg-sheet'] = function (el) {
    var id = el.getAttribute('data-id'), e = ex(id), g = L.st.goals[id], c = current(id);
    gd = { id: id, target: g ? g.target : (e.type === 'weight' ? Math.ceil((c + 10) / 2.5) * 2.5 : (c || 8) + 4), days: g && g.deadline ? D.diff(g.deadline, Dt.S.today) : 0 };
    P2.sheet.open('goalSheet', {});
  };
  P2.A['xg-t'] = function (el) { var e = ex(gd.id), st = e.type === 'weight' ? L.ruleFor(gd.id).jump : 1; gd.target = Math.max(st, Math.round((gd.target + (+el.getAttribute('data-d')) * st) * 100) / 100); P2.sheet.render(); };
  P2.A['xg-dl'] = function (el) { gd.days = +el.getAttribute('data-n'); P2.sheet.render(); };
  P2.A['xg-save'] = function () { L.st.goals[gd.id] = { target: gd.target, deadline: gd.days ? D.add(Dt.S.today, gd.days) : null }; P2.sheet.close(); P2.render(); P2.toast({ title: 'Goal saved', icon: 'flag' }); };
  P2.A['xg-rm'] = function () { delete L.st.goals[gd.id]; P2.sheet.close(); P2.render(); P2.toast({ title: 'Goal removed', icon: 'close-circle-outline' }); };
  P2.sheetDefs.goalSheet = function () {
    var e = ex(gd.id), isW = e.type === 'weight';
    return {
      title: 'Goal', sub: esc(e.name),
      body: '<div class="sec-lbl" style="margin-top:2px">' + (isW ? 'TARGET WEIGHT' : 'TARGET REPS') + '</div><div class="stepper-big"><button class="round-btn" data-a="xg-t" data-d="-1" aria-label="Lower">' + ic('remove', 22) + '</button><div class="val">' + F.num(gd.target) + '<small>' + (isW ? 'kg' : 'reps') + '</small></div><button class="round-btn" data-a="xg-t" data-d="1" aria-label="Higher">' + ic('add', 22) + '</button></div>' +
        '<div class="sec-lbl">DEADLINE</div><div class="chips">' + [[0, 'No deadline'], [28, '4 weeks'], [56, '8 weeks'], [84, '12 weeks'], [180, '6 months']].map(function (o) { return L.chip(o[1], gd.days === o[0], 'xg-dl', 'data-n="' + o[0] + '"'); }).join('') + '</div>',
      foot: '<button class="btn btn-primary btn-block" data-a="xg-save">Save</button>' + (L.st.goals[gd.id] ? '<button class="btn-danger-link" style="align-self:center" data-a="xg-rm">Remove goal</button>' : ''),
    };
  };

  /* ---------------- settings ---------------- */
  P2.A['ex-settings'] = function (el) { P2.sheet.open('exSettings', { id: el.getAttribute('data-id') }); };
  P2.A['xs-toggle'] = function (el) {
    var id = el.getAttribute('data-id'), k = el.getAttribute('data-k'), s = L.exSet(id);
    if (k === 'suggest') Dt.S.dontSuggest[id] = !Dt.S.dontSuggest[id]; else s[k] = !s[k];
    P2.sheet.render(); P2.render();
  };
  P2.A['xs-jump'] = function (el) { var id = el.getAttribute('data-id'), s = L.exSet(id); s.jump = Math.max(0.5, Math.min(20, Math.round(((s.jump || L.ruleFor(id).jump) + (+el.getAttribute('data-d')) * 0.5) * 100) / 100)); ex(id).jump = s.jump; P2.sheet.render(); P2.render(); };
  P2.A['xs-rest'] = function (el) { var id = el.getAttribute('data-id'), s = L.exSet(id); s.rest = Math.max(0, Math.min(600, L.restFor(id) + (+el.getAttribute('data-d')) * 15)); ex(id).rest = s.rest; P2.sheet.render(); P2.render(); };
  P2.A['xs-prog'] = function (el) { P2.sheet.open('progRule', { id: el.getAttribute('data-id') }); };
  P2.A['xs-kind'] = function (el) { var id = el.getAttribute('data-id'), s = L.exSet(id); s.kind = el.getAttribute('data-k'); P2.sheet.render(); P2.render(); };
  P2.A['xs-range'] = function (el) {
    var id = el.getAttribute('data-id'), s = L.exSet(id), r = L.ruleFor(id), w = el.getAttribute('data-w'), d = +el.getAttribute('data-d');
    var lo = s.repMin || r.repMin, hi = s.repMax || r.repMax;
    if (w === 'lo') lo = Math.max(1, Math.min(hi - 1, lo + d)); else hi = Math.max(lo + 1, Math.min(40, hi + d));
    s.repMin = lo; s.repMax = hi; P2.sheet.render(); P2.render();
  };
  P2.sheetDefs.progRule = function (p) {
    var id = p.id, r = L.ruleFor(id), rows = KINDS.map(function (k) {
      return '<button class="opt' + (r.kind === k[0] ? ' sel' : '') + '" data-a="xs-kind" data-id="' + id + '" data-k="' + k[0] + '"><span class="grow"><div class="ot">' + k[1] + '</div><div class="os">' + k[2] + '</div></span>' + (r.kind === k[0] ? '<span class="tick">' + ic('checkmark', 20) + '</span>' : '') + '</button>';
    }).join('');
    var range = r.kind === 'double' || r.kind === 'volume' ? '<div class="sec-lbl">REP RANGE</div><div class="opt"><span class="grow"><div class="ot">Low</div></span>' + L.stepper(r.repMin, 'xs-range', 'data-id="' + id + '" data-w="lo"', 'low') + '</div><div class="opt"><span class="grow"><div class="ot">High</div></span>' + L.stepper(r.repMax, 'xs-range', 'data-id="' + id + '" data-w="hi"', 'high') + '</div>' : '';
    return { title: 'Weight progression', sub: 'How the NEXT target is worked out', body: rows + range, foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>', cls: 'tall' };
  };
  P2.sheetDefs.exSettings = function (p) {
    var id = p.id, e = ex(id), s = L.st.ex[id] || {}, r = L.ruleFor(id), rest = L.restFor(id);
    function row(t, sub, k, on) { return L.switchRow(t, sub, on, 'xs-toggle', 'data-id="' + id + '" data-k="' + k + '"'); }
    return {
      title: 'Settings', sub: esc(e.name), cls: 'tall',
      body: '<div class="opt"><span class="grow"><div class="ot">Log by</div><div class="os">' + (e.logBy === 'dist' ? 'Distance and time' : e.type === 'weight' ? 'Reps and weight' : e.type === 'time' ? 'Time' : 'Reps only') + '</div></span></div>' +
        '<button class="opt" data-a="xs-prog" data-id="' + id + '"><span class="grow"><div class="ot">Weight progression</div><div class="os">' + kindLabel(r.kind) + (r.kind === 'double' || r.kind === 'volume' ? ' · ' + r.repMin + '-' + r.repMax + ' reps' : '') + '</div></span>' + ic('chevron-forward', 18) + '</button>' +
        (e.type === 'weight' ? '<div class="opt"><span class="grow"><div class="ot">Jump step</div><div class="os">Added when you hit the target</div></span>' + L.stepper(F.num(r.jump) + ' kg', 'xs-jump', 'data-id="' + id + '"', 'jump') + '</div>' : '') +
        '<div class="opt"><span class="grow"><div class="ot">Rest timer</div><div class="os">Starts after each set</div></span>' + L.stepper(rest ? F.ms(rest) : 'Off', 'xs-rest', 'data-id="' + id + '"', 'rest') + '</div>' +
        row('Start with warm-up sets', 'Adds a ramp-up before the first working set', 'warmup', !!s.warmup) +
        row('Each side', 'Log left and right separately', 'each', !!s.each) +
        row('Suggest in quick workouts', 'Off keeps it out of auto-picked sessions', 'suggest', !Dt.S.dontSuggest[id]) +
        (e.equipment === 'Dumbbell' ? row('Pair of dumbbells', 'Log the weight of one. Volume counts both.', 'pair', !!s.pair) : '') +
        (e.type === 'weight' ? row('Assisted machine', 'The weight helps you, so less is better: records and suggestions go down.', 'assisted', !!s.assisted) : '') +
        (e.equipment === 'Bodyweight' ? row('Count your body weight', 'Adds a share of your weight to volume', 'bw', !!s.bw) : ''),
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>',
    };
  };

  /* ---------------- history sheet ---------------- */
  var hmore = false;
  P2.A['ex-hist'] = function (el) { hmore = false; P2.sheet.open('exHistory', { id: el.getAttribute('data-id') }); };
  P2.A['hs-range'] = function (el) { L.st.histRange = el.getAttribute('data-v'); P2.sheet.render(); };
  P2.A['hs-more'] = function () { hmore = true; P2.sheet.render(); };
  P2.A['hs-full'] = function (el) { var id = el.getAttribute('data-id'); P2.sheet.closeAll(true); L.open('trend', { id: id }); };
  function ladder(id) {
    var best = {};
    L.points(id).forEach(function (p) { p.ws.forEach(function (s) { if (s.weight > 0) best[s.reps] = Math.max(best[s.reps] || 0, s.weight); }); });
    var reps = Object.keys(best).map(Number).sort(function (a, b) { return b - a; }), out = [], mx = 0;
    reps.forEach(function (r) { if (best[r] > mx) { out.push([r, best[r]]); mx = best[r]; } });
    return out.reverse().slice(0, 5);
  }
  P2.sheetDefs.exHistory = function (p) {
    var id = p.id, e = ex(id), pts = L.points(id), isW = e.type === 'weight' && pts.some(function (x) { return x.e1rm > 0; }), rp = L.inRange(pts, L.st.histRange);
    if (!pts.length) return { title: 'History', sub: esc(e.name), body: '<div class="empty">No sessions logged yet. Train this exercise to build history.</div>' };
    var chart = rp.length ? L.chart({ pts: rp.map(function (x) { return { date: x.date, v: isW ? x.e1rm : x.reps }; }), w: 330, h: 120, big: true, label: 'Progress chart' }) : '';
    var rows = pts.slice().reverse(), shown = hmore ? rows : rows.slice(0, 6), lad = isW ? ladder(id) : [], rec = record(id);
    return {
      title: 'History', sub: esc(e.name), cls: 'tall',
      body: L.seg(L.RANGES.map(function (r) { return [r[0], r[0]]; }), L.st.histRange, 'hs-range', 'v') + '<div class="sec-lbl">' + (isW ? 'ESTIMATED 1RM' : 'BEST REPS') + '</div>' + chart +
        '<div class="sec-lbl">HISTORY · ' + rows.length + ' sessions</div><div class="card hist-card">' + shown.map(function (x) {
          return '<button class="hrow" data-a="ex-day" data-date="' + x.date + '"><span class="d">' + D.md(x.date) + '</span><span class="grow"><b>' + x.sets + ' sets</b><span class="s">' + esc(x.line) + '</span></span></button>'; }).join('') + '</div>' +
        (!hmore && rows.length > 6 ? '<button class="pill-link" data-a="hs-more">+' + (rows.length - 6) + ' more</button>' : '') +
        (lad.length ? '<div class="sec-lbl">BEST WEIGHT BY REPS</div><div class="card hist-card">' + lad.map(function (l) { return '<div class="hrow static"><span class="grow"><b>' + l[0] + (l[0] === 1 ? ' rep' : ' reps') + '</b></span><span class="r"><b>' + L.kg(l[1]) + '</b></span></div>'; }).join('') + '</div>' : '') +
        '<div class="sec-lbl">PERSONAL RECORD</div><div class="pr-cells"><div class="pr-cell"><div class="k">BEST SET</div><div class="v">' + (isW ? F.num(rec.best.w) + ' × ' + rec.best.reps : rec.best.reps + ' reps') + '</div><div class="d">' + D.md(rec.best.date) + '</div></div><div class="pr-cell"><div class="k">BEST WORKOUT</div><div class="v">' + (isW ? F.vol(rec.vol.vol) : rec.vol.reps + ' reps') + '</div><div class="d">' + D.md(rec.vol.date) + '</div></div></div>',
      foot: '<button class="btn btn-ghost btn-block" data-a="hs-full" data-id="' + id + '">Full view</button>',
    };
  };

  /* ---------------- Trend screen ---------------- */
  function trendData(id) {
    var series = L.SERIES(id), pts = L.points(id), key = L.st.trendSeries;
    var s = series.filter(function (x) { return x.k === key; })[0] || series[0];
    if (!s) return null;
    var all = pts.map(function (p) { return { date: p.date, v: s.f(p) }; }).filter(function (p) { return p.v > 0; });
    return { series: series, s: s, pts: L.inRange(all.map(function (p) { return { date: p.date, v: p.v }; }), L.st.trendRange) };
  }
  function fmtV(v, s) { var r = s.unit === 'kg' ? Math.round(v * 10) / 10 : Math.round(v); return F.num(r); }
  P2.routes.trend = {
    chrome: 'full',
    render: function (p) {
      var id = p.id, e = ex(id), t = trendData(id);
      if (!t) return L.hdr('Trend', { sub: e.name }) + '<div class="scroll">' + L.empty('analytics-outline', 'Not enough data yet', 'Log this exercise a couple more times to see a trend.') + '</div>';
      var pts = t.pts, s = t.s, f = L.st.trendFocus != null && pts[L.st.trendFocus] ? L.st.trendFocus : pts.length - 1, fp = pts[f], first = pts[0], last = pts[pts.length - 1];
      var delta = last.v - first.v, better = delta >= 0, days = Math.max(1, D.diff(last.date, first.date));
      var xs = pts.map(function (q) { return D.diff(q.date, first.date); }), ys = pts.map(function (q) { return q.v; }), sl = L.slope(xs, ys), mean = ys.reduce(function (a, b) { return a + b; }, 0) / ys.length;
      var monthly = L.st.trendRange === '90D' || L.st.trendRange === '1Y' || L.st.trendRange === 'All' || days > 45, per = monthly ? 30 : 7, chg = sl * per;
      var sentence = pts.length < 3 ? 'Log it a couple more times in this period to see a trend.' : Math.abs(sl * days) < 0.02 * mean ? 'Steady over this period' : (chg > 0 ? 'Up about ' : 'Down about ') + fmtV(Math.abs(chg), s) + ' ' + s.unit + ' a ' + (monthly ? 'month' : 'week');
      var bestV = Math.max.apply(null, ys), avg = mean;
      var when = L.st.trendFocus != null ? (D.diff(Dt.S.today, fp.date) === 0 ? 'Today' : D.diff(Dt.S.today, fp.date) === 1 ? 'Yesterday' : D.md(fp.date)) : L.st.trendRange;
      var list = pts.slice().reverse().map(function (q, i, arr) {
        var idx = pts.length - 1 - i, prev = pts[idx - 1], d = prev ? q.v - prev.v : null;
        return '<button class="hrow' + (idx === f ? ' hl' : '') + '" data-a="trend-pt" data-i="' + idx + '"><span class="d">' + D.md(q.date) + '</span><span class="grow"><b>' + fmtV(q.v, s) + ' ' + s.unit + '</b></span>' +
          '<span class="r"><span class="s ' + (d > 0 ? 'good' : '') + '">' + (d === null ? '' : (d > 0 ? '+' : '') + fmtV(d, s)) + '</span></span></button>';
      }).join('');
      return L.hdr('Trend', { sub: e.name }) + '<div class="scroll">' +
        (t.series.length > 1 ? '<div class="hscroll">' + t.series.map(function (x) { return L.chip(x.label, x.k === s.k, 'trend-series', 'data-k="' + x.k + '"'); }).join('') + '</div>' : '') +
        '<div class="t-read"><div class="big">' + fmtV(fp.v, s) + '<small> ' + s.unit + '</small></div><div class="dl"><span class="' + (better ? 'good' : '') + '">' + (delta > 0 ? '+' : '') + fmtV(delta, s) + ' ' + s.unit + '</span><span class="muted"> · ' + esc(when) + '</span></div></div>' +
        '<div class="card dcard">' + L.chart({ pts: pts, w: 330, h: 210, big: true, focus: f, act: 'trend-pt', label: s.label + ' over time' }) + '</div>' +
        '<div style="margin-top:12px">' + L.seg(L.RANGES.map(function (r) { return [r[0], r[0]]; }), L.st.trendRange, 'trend-range', 'v') + '</div>' +
        '<p class="t-sentence">' + esc(sentence) + '</p>' +
        '<div class="card dcard sum-rows"><div class="rec-row"><span>Trend</span><span class="a">' + (sentence === 'Steady over this period' || pts.length < 3 ? 'Steady' : (chg > 0 ? '+' : '-') + fmtV(Math.abs(chg), s) + '/' + (monthly ? 'mo' : 'wk')) + '</span></div>' +
        '<div class="rec-row"><span>Change in this period</span><span class="a">' + (delta > 0 ? '+' : '') + fmtV(delta, s) + ' ' + s.unit + '</span></div><div class="rec-row"><span>Best</span><span class="a">' + fmtV(bestV, s) + ' ' + s.unit + '</span></div>' +
        '<div class="rec-row"><span>Average</span><span class="a">' + fmtV(avg, s) + ' ' + s.unit + '</span></div><div class="rec-row"><span>Entries</span><span class="a">' + pts.length + '</span></div></div>' +
        '<p class="hint" style="margin:8px 2px">The dashed line is your trend. Tap a point or a row to see each day.</p>' +
        '<div class="sec-lbl">HISTORY</div><div class="card hist-card">' + list + '</div></div>';
    },
  };
  P2.routeScreen.trend = function () { return { id: 'trend' }; };
  P2.A['trend-series'] = function (el) { L.st.trendSeries = el.getAttribute('data-k'); L.st.trendFocus = null; P2.render(); };
  P2.A['trend-range'] = function (el) { L.st.trendRange = el.getAttribute('data-v'); L.st.trendFocus = null; P2.render(); };
  P2.A['trend-pt'] = function (el) { L.st.trendFocus = +el.getAttribute('data-i'); P2.render(); };

  /* ---------------- Registry ---------------- */
  var BENCH = 'bench-press';
  P2.registerScreen({
    id: 'exdetail', group: 'library', label: 'Exercise detail',
    states: [
      { id: 'history', label: 'Bench press, with history + goal' }, { id: 'stalled', label: 'Overhead press (lighter NEXT)' }, { id: 'reps', label: 'Dips (reps only)' },
      { id: 'new', label: 'Your own exercise, no history' }, { id: 'archived', label: 'Archived exercise' },
      { id: 'settings', label: 'Settings sheet' }, { id: 'goal', label: 'Goal sheet' }, { id: 'history-sheet', label: 'History sheet' }, { id: 'add', label: 'Add to routine sheet' },
    ],
    enter: function (st) {
      L.land('exdetail', { id: BENCH });
      var id = st === 'stalled' ? 'overhead-press' : st === 'reps' ? 'dip' : BENCH;
      if (st === 'new') {
        var e = { id: 'custom-demo', name: 'Cable crossover', type: 'weight', logBy: 'weight', equipment: 'Cable', p: 'chest', s: ['deltoids'], rest: 90, jump: 2.5, art: false, custom: true, level: 'Intermediate', aliases: [], steps: [] };
        Dt.exercises.push(e); Dt.ex[e.id] = e; id = e.id;
      }
      if (st === 'history' || st === 'goal') L.st.goals[BENCH] = { target: 100, deadline: D.add(Dt.S.today, 49) };
      if (st === 'archived') L.st.archivedEx[id] = true;
      L.st.howOpen = st === 'new'; L.st.simOpen = st === 'history';
      P2.go('exdetail', { id: id }, { anim: 'fade' });
      if (st === 'settings') P2.sheet.open('exSettings', { id: id });
      if (st === 'goal') P2.A['xg-sheet']({ getAttribute: function () { return id; } });
      if (st === 'history-sheet') { hmore = false; P2.sheet.open('exHistory', { id: id }); }
      if (st === 'add') P2.sheet.open('addToRoutine', { id: id });
    },
    ref: { imgs: [{ src: 'reference/05-history.png', cap: 'Exercise detail (lower half: Goal, Next, How to, History, Notes, Similar)' }] },
    notes: {
      copied: ['Top bar with Duplicate, Archive / Restore and favourite star (plus Edit and Delete for your own exercises); big art, name, "Also:" aliases and the PRIMARY / SECONDARY / EQUIPMENT trio.',
        'Card order: Add to routine, PERSONAL RECORD (record, 1RM est., relative strength, Best set, Best workout, sparkline), Goal, NEXT with the plain-language reason, How to fold, History (5 rows + See all), Notes, Settings, Similar.',
        'NEXT comes from our progression engine using the exercise rule; changing the rule or jump in Settings changes it live. Estimated 1RM uses Epley.', 'Settings sheet: progression rule (Manual, Linear, Double, Add sets, AMRAP), jump, rest timer in 15 s taps, warm-up, each side, suggest in quick workouts, pair of dumbbells, assisted machine.',
        'History sheet (30D / 90D / 1Y / All, chart, sessions with +N more, best weight by reps, records, Full view) and the full Trend screen with series chips, dashed trend line, summary rows and tappable history.'],
      changed: ['Our own line art and light indigo cards; records and goals are drawn with hairline cards and no shadows.', 'Goal deadline is a short preset list instead of a date picker.', 'Notes and merge are stubs; attach-media is a toast.', 'Rep ladders and plate maths are left out.'],
    },
  });
  P2.registerScreen({
    id: 'trend', group: 'library', label: 'Exercise trend (full chart)',
    states: [{ id: 'e1rm', label: 'Bench press · est. 1RM' }, { id: 'volume', label: 'Bench press · volume' }, { id: 'sparse', label: 'Dips · reps (sparse)' }],
    enter: function (st) {
      L.land('trend', { id: st === 'sparse' ? 'dip' : BENCH });
      L.st.trendSeries = st === 'volume' ? 'vol' : null; P2.render();
    },
    ref: { spec: {
      title: 'Trend screen (no screenshot in the study)',
      layout: ['Back, title "Trend" and exercise name', 'Series chips (only when more than one series has 2+ points)', 'Big readout of the focused value, delta in green when better, range or touched date', 'Chart: smooth line + soft area, dashed least-squares trend, grid values right, 3 date ticks, dot per point', 'Range control 30D / 90D / 1Y / All', 'Sentence: Steady / Up about X a week or month / Down about / "Log it a couple more times..."', 'Summary rows: Trend, Change in this period, Best, Average, Entries', 'History list newest first with change vs the previous point; tapping highlights the point'],
      states: ['Several series (e1RM, heaviest, reps, volume, sets)', 'Sparse data falls back to the smallest range with 3+ points'],
    } },
    notes: { copied: ['Series, readout, dashed trend line, sentence rules (flat below 2% of the mean, weekly vs monthly) and summary rows from the study.'], changed: ['Tap a point or list row (no drag crosshair); no draw-in animation.'] },
  });
})();
