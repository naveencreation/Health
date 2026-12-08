/* Train: step 1 "Choose your focus" (body map) and step 2 "Build your session" (study A section 3). */
(function () {
  'use strict';
  var P = window.P, P2 = window.P2, Dt = P2.data, esc = P2.esc, ic = P2.icon, W = P2.W, F = P2.fmt, PG = P2.progression;

  var T = (P2.train = {});

  /* ---- Pool + default-pick algorithm (3.4) ---- */
  function rank(e) { return (Dt.S.favs[e.id] ? 2 : 0) + (Dt.histFor(e.id).length ? 1 : 0); }
  function byRank(a, b) { return rank(b) - rank(a) || a.name.localeCompare(b.name); }

  T.pool = function (t) {
    if (t.kind === 'warmup') return Dt.WARMUP_POOL.map(function (id) { return Dt.ex[id]; });
    if (t.kind === 'cardio') return Dt.CARDIO_POOL.map(function (id) { return Dt.ex[id]; });
    if (!t.selected.length) return Dt.exercises.slice().sort(byRank);
    return Dt.exercises.filter(function (e) {
      if (Dt.S.dontSuggest[e.id]) return false;
      return t.selected.indexOf(e.p) >= 0 || e.s.some(function (m) { return t.selected.indexOf(m) >= 0; });
    }).sort(byRank);
  };

  T.defaultPicks = function (t) {
    if (t.kind === 'warmup') return Dt.WARMUP_POOL.slice(0, 6);
    if (t.kind === 'cardio') {
      var done = Dt.CARDIO_POOL.filter(function (id) { return Dt.histFor(id).length; })[0];
      return [done || Dt.CARDIO_POOL[0]];
    }
    if (!t.selected.length) return [];
    var pool = T.pool(t);
    if (pool.length <= 6) return pool.map(function (e) { return e.id; });
    var picks = [];
    t.selected.forEach(function (m) {
      var best = pool.filter(function (e) { return e.p === m && picks.indexOf(e.id) < 0; })[0];
      if (best && picks.length < 6) picks.push(best.id);
    });
    var rest = pool.filter(function (e) { return picks.indexOf(e.id) < 0; });
    rest.sort(function (a, b) { return (t.selected.indexOf(b.p) >= 0 ? 4 : 0) + rank(b) - ((t.selected.indexOf(a.p) >= 0 ? 4 : 0) + rank(a)); });
    for (var i = 0; i < rest.length && picks.length < 6; i++) picks.push(rest[i].id);
    return picks;
  };

  T.open = function (opts) {
    opts = opts || {};
    var t = Dt.S.train = {
      step: opts.step || 1, selected: (opts.selected || []).slice(), kind: opts.kind || 'focus', search: '', fMuscle: null, fEquip: null,
      manual: !!opts.manual, date: opts.date || null, picks: [], suggested: [], fromStep1: (opts.step || 1) === 1,
    };
    if (t.step === 2) T.prepare2(t);
    P2.go('train', {}, { anim: 'up' });
  };
  T.prepare2 = function (t) {
    t.suggested = T.defaultPicks(t);
    t.picks = t.suggested.slice();
    t.search = ''; t.fMuscle = null; t.fEquip = null;
  };

  /* ---- Step 1 ---- */
  function step1(t) {
    var chips = t.selected.map(function (m) {
      return '<span class="chip" data-ck="' + m + '">' + esc(Dt.muscleLabel(m)) + '<button data-a="bm-remove" data-m="' + m + '" aria-label="Remove ' + esc(Dt.muscleLabel(m)) + '" style="width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center">' + ic('close', 15) + '</button></span>';
    }).join('');
    function bm(side) { return P.components.bodyMap({ sex: 'male', side: side, mode: 'select', selected: t.selected, action: 'bm-toggle', heightPx: 330 }); }
    return W.header('Train', 'close', 'train-close') + '<div class="scroll" style="padding-top:0">' +
      '<div class="eyebrow step-eyebrow">Step 1 of 2</div><h1 class="h1-caps">Choose your focus</h1>' +
      '<div class="card bm-card"><div class="bm-pair"><div>' + bm('front') + '<div class="bm-lbl">FRONT</div></div><div>' + bm('back') + '<div class="bm-lbl">BACK</div></div></div></div>' +
      '<div class="caption">Tap the muscles you want to train, front and back.</div>' +
      '<div class="chips" id="focus-chips" data-chips>' + chips + '</div>' +
      '<button class="btn btn-primary btn-block' + (t.selected.length ? '' : ' is-off') + '" style="margin-top:14px" data-a="train-continue"' + (t.selected.length ? '' : ' aria-disabled="true"') + '>Continue</button>' +
      '<div class="eyebrow" style="margin:24px 0 10px">Or start with</div><div class="two-tiles">' +
      '<button class="card tile-card" data-a="train-kind" data-kind="warmup"><span class="row-ico" style="background:var(--warning-light);color:var(--warning-dark)">' + ic('flame', 20) + '</span><b>Warm-up</b><span>Mobility and activation, with or without kit</span></button>' +
      '<button class="card tile-card" data-a="train-kind" data-kind="cardio"><span class="row-ico" style="background:var(--weight-light);color:var(--weight-dark)">' + ic('heart', 20) + '</span><b>Cardio</b><span>Run, bike, row or skip, by distance and time</span></button></div></div>';
  }

  /* ---- Step 2 ---- */
  function listFor(t) {
    var all = T.pool(t), q = t.search.trim().toLowerCase();
    if (q) all = Dt.exercises.filter(function (e) { return e.name.toLowerCase().indexOf(q) >= 0 || Dt.muscleLabel(e.p).toLowerCase().indexOf(q) >= 0; }).sort(byRank);
    if (t.fMuscle) all = all.filter(function (e) { return e.p === t.fMuscle || e.s.indexOf(t.fMuscle) >= 0; });
    if (t.fEquip) all = all.filter(function (e) { return e.equipment === t.fEquip; });
    return all;
  }
  function row(e, t) {
    var on = t.picks.indexOf(e.id) >= 0, last = Dt.lastLine(e.id);
    return '<div class="pick-row' + (on ? ' on' : '') + '" role="button" tabindex="0" data-tg="' + e.id + '" data-on="' + (on ? 1 : 0) + '" data-a="pick-toggle" data-lp="ex-preview" data-id="' + e.id + '" aria-pressed="' + on + '">' +
      '<span data-a="ex-preview" data-id="' + e.id + '" aria-label="Preview ' + esc(e.name) + '">' + W.art(e.id, 44, { static: true }) + '</span>' +
      '<span class="grow"><div class="nm">' + esc(e.name) + '</div><div class="ls">' + esc(last || Dt.muscleLabel(e.p)) + '</div></span>' +
      '<span class="pick-circ">' + (on ? ic('checkmark', 16) : '') + '</span></div>';
  }
  function listHtml(t) {
    var items = listFor(t), q = t.search.trim();
    if (!items.length) {
      return q ? '<div class="empty"><b>No exercises match</b><button data-a="create-ex">Create it as your own instead</button></div>'
        : '<div class="empty"><b>Nothing for this focus yet</b>Go back and pick a muscle with exercises in your library.</div>';
    }
    if (q) return '<div class="eyebrow" style="margin:6px 0 8px">Results</div>' + items.map(function (e) { return row(e, t); }).join('');
    var sug = items.filter(function (e) { return t.suggested.indexOf(e.id) >= 0; });
    var primary = items.filter(function (e) { return t.suggested.indexOf(e.id) < 0 && (!t.selected.length || t.selected.indexOf(e.p) >= 0 || t.kind !== 'focus'); });
    var also = items.filter(function (e) { return t.suggested.indexOf(e.id) < 0 && primary.indexOf(e) < 0; });
    var html = '';
    if (sug.length) html += '<div class="eyebrow" style="margin:6px 0 8px">Suggested for you</div>' + sug.map(function (e) { return row(e, t); }).join('');
    if (primary.length) html += '<div class="eyebrow" style="margin:16px 0 8px">' + (sug.length ? 'More options' : 'All exercises') + '</div>' + primary.map(function (e) { return row(e, t); }).join('');
    if (also.length) html += '<div class="eyebrow" style="margin:16px 0 8px">Also works ' + esc(t.selected.map(Dt.muscleLabel).join(', ')) + '</div>' + also.map(function (e) { return row(e, t); }).join('');
    return html;
  }
  function startLabel(t) { return t.picks.length ? 'Start · ' + t.picks.length + (t.picks.length === 1 ? ' exercise' : ' exercises') : 'Pick an exercise'; }
  function step2(t) {
    var pool = T.pool(t), eq = {};
    pool.forEach(function (e) { eq[e.equipment] = 1; });
    var eqs = Object.keys(eq);
    var mChips = t.selected.length >= 2 && t.kind === 'focus'
      ? '<div class="hscroll">' + t.selected.map(function (m) { return '<button class="chip btnlike' + (t.fMuscle === m ? ' on' : ' outline') + '" data-a="train-fmuscle" data-m="' + m + '">' + esc(Dt.muscleLabel(m)) + '</button>'; }).join('') + '</div>' : '';
    var eChips = eqs.length > 1 && !t.search
      ? '<div class="hscroll"><button class="chip btnlike' + (!t.fEquip ? ' on' : ' outline') + '" data-a="train-fequip" data-e="">All</button>' + eqs.map(function (q) { return '<button class="chip btnlike' + (t.fEquip === q ? ' on' : ' outline') + '" data-a="train-fequip" data-e="' + q + '">' + q + '</button>'; }).join('') + '</div>' : '';
    var title = t.kind === 'warmup' ? 'Warm-up' : t.kind === 'cardio' ? 'Cardio' : 'Build your session';
    return '<div class="hdr"><button class="round-btn" data-a="train-back" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="grow"><div class="eyebrow">Step 2 of 2</div><div style="font-size:20px;font-weight:800;text-transform:uppercase;letter-spacing:.01em">' + title + '</div></div>' +
      '<button class="round-btn" data-a="train-close" aria-label="Close">' + ic('close', 22) + '</button></div>' +
      '<div class="scroll" style="padding-top:0;padding-bottom:120px"><div class="search-row"><label class="search-box">' + ic('search', 20) + '<input type="text" placeholder="Search any exercise…" value="' + esc(t.search) + '" data-i="train-search" aria-label="Search exercises"/>' +
      (t.search ? '<button data-a="train-clear-search" aria-label="Clear" style="display:inline-flex;min-width:32px;min-height:32px;align-items:center;justify-content:center">' + ic('close-circle', 18) + '</button>' : '') + '</label>' +
      '<button class="sq-btn' + (t.picks.length ? ' hot' : '') + '" data-a="train-reset" aria-label="' + (t.picks.length ? 'Clear picks' : 'Restore suggestions') + '">' + ic('refresh', 22) + '</button>' +
      '<button class="sq-btn" data-a="create-ex" aria-label="Create your own exercise">' + ic('add', 24) + '</button></div>' + mChips + eChips +
      (t.search || !t.suggested.length ? '' : '<p class="hint" style="margin:4px 0 12px">We picked a session for you. Tap to add or drop any of the ' + t.suggested.length + '.</p>') +
      '<div id="pick-list" data-stagger="6">' + listHtml(t) + '</div></div>' +
      '<div class="start-bar"><button class="btn btn-primary btn-block' + (t.picks.length ? '' : ' is-off') + '" data-a="train-start" id="train-start" data-morph="train-start">' + startLabel(t) + '</button></div>';
  }

  P2.routes.train = {
    chrome: 'full',
    render: function () { var t = Dt.S.train; if (!t) return ''; return t.step === 1 ? step1(t) : step2(t); },
  };

  /* ---- Actions ---- */
  function refreshStep2() {
    var t = Dt.S.train, list = document.querySelector('#pick-list'), btn = document.querySelector('#train-start');
    if (list) { list.innerHTML = listHtml(t); P2.motion.scan(list, 'v'); }
    if (btn) { P2.motion.labelMorph(btn, startLabel(t)); btn.classList.toggle('is-off', !t.picks.length); }
    var rs = document.querySelector('[data-a="train-reset"]'); if (rs) rs.classList.toggle('hot', !!t.picks.length);
  }
  P2.A['train-close'] = function () { Dt.S.train = null; P2.go('home', {}, { anim: 'fade' }); };
  P2.A['train-back'] = function () {
    var t = Dt.S.train;
    if (t.fromStep1 && t.kind === 'focus') { t.step = 1; P2.render(); P2.emit('route', 'train'); } else if (t.fromStep1) { t.step = 1; t.kind = 'focus'; P2.render(); P2.emit('route', 'train'); } else P2.A['train-close']();
  };
  P2.A['bm-toggle'] = function (el) {
    var t = Dt.S.train, m = el.getAttribute('data-muscle');
    if (!Dt.MUSCLES[m]) return;
    var i = t.selected.indexOf(m);
    if (i >= 0) t.selected.splice(i, 1); else t.selected.push(m);
    P2.render();
  };
  P2.A['bm-remove'] = function (el) { var t = Dt.S.train, i = t.selected.indexOf(el.getAttribute('data-m')); if (i >= 0) t.selected.splice(i, 1); P2.render(); };
  P2.A['train-continue'] = function () {
    var t = Dt.S.train; if (!t.selected.length) return P2.toast({ title: 'Pick a muscle first', icon: 'body-outline' });
    t.kind = 'focus'; t.step = 2; T.prepare2(t); P2.render(); P2.emit('route', 'train');
  };
  P2.A['train-kind'] = function (el) { var t = Dt.S.train; t.kind = el.getAttribute('data-kind'); t.step = 2; T.prepare2(t); P2.render(); P2.emit('route', 'train'); };
  P2.A['pick-toggle'] = function (el) {
    var t = Dt.S.train, id = el.getAttribute('data-id'), i = t.picks.indexOf(id);
    if (i >= 0) t.picks.splice(i, 1); else t.picks.push(id);
    refreshStep2();
  };
  P2.I['train-search'] = function (el) { Dt.S.train.search = el.value; refreshStep2(); };
  P2.A['train-clear-search'] = function () { Dt.S.train.search = ''; P2.render(); };
  P2.A['train-reset'] = function () {
    var t = Dt.S.train;
    if (t.picks.length) t.picks = []; else t.picks = t.suggested.slice().length ? t.suggested.slice() : T.defaultPicks(t);
    refreshStep2();
  };
  P2.A['train-fmuscle'] = function (el) { var t = Dt.S.train, m = el.getAttribute('data-m'); t.fMuscle = t.fMuscle === m ? null : m; P2.render(); };
  P2.A['train-fequip'] = function (el) { Dt.S.train.fEquip = el.getAttribute('data-e') || null; P2.render(); };
  P2.A['train-start'] = function () {
    var t = Dt.S.train;
    if (!t.picks.length) return P2.toast({ title: 'Pick an exercise', icon: 'barbell-outline' });
    // suggested first, in list order, then the rest in tap order
    var ordered = t.picks.slice().sort(function (a, b) { var ia = t.suggested.indexOf(a), ib = t.suggested.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    P2.session.start({ exIds: ordered, manual: t.manual, date: t.date, name: t.kind === 'warmup' ? 'Warm-up' : t.kind === 'cardio' ? 'Cardio' : null });
  };

  /* ---- Sheets: create exercise, exercise preview ---- */
  var draft = { name: '', muscle: 'chest' };
  P2.A['create-ex'] = function () { draft = { name: (Dt.S.train && Dt.S.train.search) || '', muscle: (Dt.S.train && Dt.S.train.selected[0]) || 'chest' }; P2.sheet.open('createEx', {}); };
  P2.I['draft-name'] = function (el) { draft.name = el.value; };
  P2.A['draft-muscle'] = function (el) { draft.muscle = el.getAttribute('data-m'); P2.sheet.render(); };
  P2.A['draft-save'] = function () {
    if (!draft.name.trim()) return P2.toast({ title: 'Give it a name', icon: 'create-outline' });
    var e = Dt.addCustomExercise(draft.name.trim(), draft.muscle), t = Dt.S.train;
    if (t) { t.picks.push(e.id); t.suggested.unshift(e.id); t.search = ''; }
    P2.sheet.closeAll(); P2.render(); P2.toast({ title: 'Exercise created', sub: e.name, icon: 'checkmark-circle' });
  };
  P2.sheetDefs.createEx = function () {
    return {
      title: 'New exercise', sub: 'Your own, kept in your library',
      body: '<input class="txt-input" data-i="draft-name" placeholder="Name, like Cable crossover" maxlength="60" value="' + esc(draft.name) + '" aria-label="Exercise name"/>' +
        '<div class="sec-lbl">Main muscle</div><div class="chips">' + Object.keys(Dt.MUSCLES).map(function (m) { return '<button class="chip btnlike' + (draft.muscle === m ? ' on' : ' outline') + '" data-a="draft-muscle" data-m="' + m + '">' + esc(Dt.MUSCLES[m]) + '</button>'; }).join('') + '</div>',
      foot: '<button class="btn btn-primary btn-block" data-a="draft-save">Save exercise</button>',
    };
  };
  P2.A['ex-preview'] = function (el) { P2.sheet.open('exPreview', { id: el.getAttribute('data-id') }); };
  P2.A['toggle-dontsuggest'] = function (el) { var id = el.getAttribute('data-id'); Dt.S.dontSuggest[id] = !Dt.S.dontSuggest[id]; P2.sheet.render(); };
  P2.sheetDefs.exPreview = function (p) {
    var e = Dt.ex[p.id], src = (P.EXERCISES || []).filter(function (x) { return x.id === p.id; })[0] || {};
    var steps = (src.steps || []).map(function (s, i) { return '<div style="display:flex;gap:10px;margin-bottom:8px"><span class="ov-num" style="flex-shrink:0">' + (i + 1) + '</span><span style="font-size:14px;line-height:1.4">' + esc(s) + '</span></div>'; }).join('');
    return {
      title: esc(e.name), sub: esc(Dt.muscleLabel(e.p)) + (e.s.length ? ' · also ' + esc(e.s.map(Dt.muscleLabel).join(', ')) : '') + ' · ' + esc(e.equipment), cls: 'tall',
      body: '<div class="art-card" style="height:200px">' + W.art(e.id, 190) + '</div>' + (steps ? '<div class="sec-lbl">How to</div>' + steps : '') +
        '<div class="opt" style="margin-top:14px"><span class="grow"><div class="ot">Don\'t suggest this again</div><div class="os">Keeps it out of auto-picked sessions</div></span><button class="switch' + (Dt.S.dontSuggest[e.id] ? ' on' : '') + '" data-a="toggle-dontsuggest" data-id="' + e.id + '" role="switch" aria-checked="' + !!Dt.S.dontSuggest[e.id] + '" aria-label="Don\'t suggest this again"></button></div>',
    };
  };

  /* ---- Registry ---- */
  P2.registerScreen({
    id: 'train-focus', group: 'core', label: 'Train · Choose focus',
    states: [{ id: 'empty', label: 'Nothing selected' }, { id: 'selected', label: 'Chest + triceps selected' }],
    enter: function (st) {
      P2.enterScenario('noplan', 'home');
      T.open({ step: 1, selected: st === 'selected' ? ['chest', 'triceps'] : [] });
    },
    ref: { imgs: [{ src: 'reference/03-train.png', cap: 'Train step 1' }, { src: 'reference/store-02-train.jpg', cap: 'Store shot' }] },
    notes: {
      copied: ['Step 1 of 2 eyebrow + "Choose your focus" heading, front and back body maps, caption copy, removable chips, Continue (disabled when empty).', '"Or start with" Warm-up and Cardio tiles jump straight to step 2 with a prebuilt pool.', 'Selecting from the hero pre-selects the suggested focus muscles.'],
      changed: ['Our own body map component (same one the v1 prototype and app use); selected muscles use the indigo training accent, not white.', 'Chips and cards use light tokens and a 10px radius.', 'Neck / knees etc. on the map are inert: only the 15 trainable groups toggle.'],
    },
  });
  P2.registerScreen({
    id: 'train-build', group: 'core', label: 'Train · Build session',
    states: [{ id: 'picked', label: 'Auto-picked (chest + triceps)' }, { id: 'none', label: 'Pick exercises (nothing selected)' }, { id: 'search', label: 'Search with no results' }],
    enter: function (st) {
      P2.enterScenario('noplan', 'home');
      if (st === 'none') T.open({ step: 2, selected: [] });
      else T.open({ step: 1, selected: ['chest', 'triceps'] }), P2.A['train-continue']();
      if (st === 'search') { Dt.S.train.search = 'zzz'; P2.render(); }
    },
    ref: { imgs: [{ src: 'reference/store-02-train.jpg', cap: 'Store shot of the Train flow' }], spec: {
      title: 'Build your session (reconstructed from the study)',
      layout: ['Back chevron, "STEP 2 OF 2", title', 'Search pill + reset + create (+) buttons', 'Muscle filter chips (2+ muscles) and equipment chips (All, Barbell, …)', 'Hint: "We picked a session for you…"', 'SUGGESTED FOR YOU, MORE OPTIONS, ALSO WORKS … sections of exercise rows', 'Sticky "START · N EXERCISES" bar'],
      states: ['Auto-picked (up to 6)', 'Nothing selected (Pick exercises)', 'Search with no hits: "Create it as your own instead"'],
    } },
    notes: {
      copied: ['Default-pick algorithm: best primary exercise per chosen muscle (favourites, then done-before), then fill to 6.', 'Rows show the LAST summary ("90×8 · 90×8") or the muscle when never done; thumbnail tap or long-press previews.', 'Reset clears picks, and restores the default when empty. + creates your own exercise.'],
      changed: ['Exercise rows use our exercise art and indigo selection state.', 'Preview sheet shows our own how-to copy.'],
    },
  });
})();
