/* Routine editor + per-exercise plan sheet (study B section 2). Everything autosaves into Dt.routines. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, L = P2.L, F = P2.fmt, esc = P2.esc, ic = P2.icon, W = P2.W;

  var KINDS = { working: ['', 'Normal'], warmup: ['W', 'Warm-up'], failure: ['F', 'Failure'], drop: ['D', 'Drop set'] };
  var KIND_ORDER = ['working', 'warmup', 'failure', 'drop'];
  function R() { return Dt.routine(P2.view.params.id); }
  function mark(id) { L.st.dirty = L.st.dirty || {}; L.st.dirty[id] = true; }
  function repStep(e) { return e.type === 'time' ? 5 : 1; }
  function jumpOf(it) { var e = Dt.ex[it.ex]; return (it.rule && it.rule.jump) || (L.st.ex[it.ex] && L.st.ex[it.ex].jump) || e.jump || 2.5; }

  /* ---------------- plan helpers ---------------- */
  function planOf(it) {
    if (!it.plan) { it.plan = []; for (var k = 0; k < it.sets; k++) it.plan.push({ kind: 'working', reps: it.reps, weight: 0 }); }
    return it.plan;
  }
  function view(it) { var a = []; for (var k = 0; k < it.sets; k++) a.push({ kind: 'working', reps: it.reps, weight: 0 }); return a; }
  function syncPlan(it) {
    var w = it.plan.filter(function (s) { return s.kind !== 'warmup'; });
    it.sets = Math.max(1, w.length); if (w[0]) it.reps = w[0].reps;
  }
  function summary(it) {
    var e = Dt.ex[it.ex], u = e.type === 'time' ? 's' : '';
    if (!it.plan) {
      var rg = it.rule && (it.rule.kind === 'double' || it.rule.kind === 'volume') && it.rule.repMin ? it.rule.repMin + '-' + it.rule.repMax : it.reps;
      return it.sets + ' × ' + rg + u;
    }
    var parts = it.plan.slice(0, 4).map(function (s) {
      return (s.kind === 'warmup' ? 'W ' : '') + (s.repMax ? s.reps + '-' + s.repMax : s.reps) + u + (s.weight ? '×' + F.num(s.weight) : '');
    });
    return parts.join(' · ') + (it.plan.length > 4 ? ' …' : '');
  }
  function restLine(it) { return it.rest != null ? 'Rest ' + (it.rest ? F.ms(it.rest) : 'off') : ''; }
  function countOf(r, id) { return r.items.filter(function (i) { return i.ex === id; }).length; }

  /* ---------------- picker list ---------------- */
  function pickFilter() {
    var f = L.st.ed, o = { q: f.q, fav: f.fav, zone: null, muscle: f.muscle, type: null, equip: null, level: null, noKit: f.noKit, mine: f.mine, inRoutines: f.inRoutines, archived: false };
    return L.libFilter(o);
  }
  function pickRow(r, e) {
    var n = countOf(r, e.id);
    return '<button class="pick-row' + (n ? ' on' : '') + '" data-a="re-toggle" data-lp="ex-preview" data-id="' + e.id + '" aria-pressed="' + (n > 0) + '"><span>' + W.art(e.id, 44, { static: true }) + '</span>' +
      '<span class="grow"><div class="nm">' + esc(e.name) + '</div><div class="ls">' + esc(e.equipment) + '</div></span>' +
      '<span class="pick-circ pc2' + (n ? ' on' : '') + '">' + (n > 1 ? '<b>' + n + '</b>' : n ? ic('checkmark', 16) : ic('add', 16)) + '</span></button>';
  }
  function pickHtml(r) {
    var list = pickFilter(), f = L.st.ed;
    if (!list.length) {
      return '<div class="lempty small"><b>No exercises match</b><div class="row-pills"><button class="btn btn-muted pill-btn" data-a="re-clear">Clear filters</button><button class="btn btn-muted pill-btn" data-a="re-newex">New exercise</button></div></div>';
    }
    return list.map(function (e) { return pickRow(r, e); }).join('') +
      (f.q.trim() ? '<button class="pill-link" data-a="re-newex">Not here? Create "' + esc(f.q.trim()) + '"</button>' : '');
  }
  function pickChips() {
    var f = L.st.ed, any = Dt.routines.some(function (r) { return r.items.length; }), mine = Dt.exercises.some(function (e) { return e.custom; });
    var h = L.chip('Favourites', f.fav, 're-f', 'data-k="fav"') + (any ? L.chip('In your routines', f.inRoutines, 're-f', 'data-k="inRoutines"') : '') + L.chip('No kit', f.noKit, 're-f', 'data-k="noKit"') + (mine ? L.chip('Created by you', f.mine, 're-f', 'data-k="mine"') : '');
    h += L.MUSCLE_ORDER.map(function (m) { return L.chip(Dt.muscleLabel(m), f.muscle === m, 're-fm', 'data-m="' + m + '"'); }).join('');
    return h;
  }

  /* ---------------- render ---------------- */
  function exRow(r, it, i) {
    var e = Dt.ex[it.ex], n = r.items.length, prev = r.items[i - 1], chainTop = prev && prev.link, chainBot = !!it.link, chained = chainTop || chainBot;
    var tag = (it.link === 1 ? '<span class="etag">Superset</span>' : it.link === 2 ? '<span class="etag">Jump set</span>' : '') + (countOf(r, it.ex) > 1 ? '<span class="etag">Repeat</span>' : '') + (it.each ? '<span class="etag">Each side</span>' : '');
    var linkBtn = i < n - 1 ? '<button class="link-btn' + (it.link ? ' on' : '') + '" data-a="re-link" data-i="' + i + '" aria-label="' + (it.link === 0 || !it.link ? 'Chain with the next one' : it.link === 1 ? 'Make it a jump set' : 'Unchain from the next one') + '">' + ic(it.link ? 'link' : 'link-outline', 16) + '<span>' + (!it.link ? 'Chain with the next one' : it.link === 1 ? 'Superset · tap for jump set' : 'Jump set · tap to unchain') + '</span></button>' : '';
    return '<div class="ed-ex' + (chained ? ' chained' : '') + (chainTop ? ' ct' : '') + (chainBot ? ' cb' : '') + '"><div class="card ed-card"><div class="ed-top">' +
      '<span class="mv"><button data-a="re-move" data-i="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move up">' + ic('chevron-up', 16) + '</button><button data-a="re-move" data-i="' + i + '" data-d="1"' + (i === n - 1 ? ' disabled' : '') + ' aria-label="Move down">' + ic('chevron-down', 16) + '</button></span>' +
      '<span data-lp="ex-preview" data-id="' + e.id + '">' + W.art(e.id, 44, { static: true }) + '</span>' +
      '<button class="grow ed-nm" data-a="re-plan" data-i="' + i + '"><b>' + esc(e.name) + '</b><span class="s">' + esc(summary(it)) + (restLine(it) ? ' · ' + restLine(it) : '') + '</span>' + (tag ? '<span class="tags">' + tag + '</span>' : '') + '</button>' +
      '<button class="round-btn sm" data-a="re-del" data-i="' + i + '" aria-label="Remove ' + esc(e.name) + '">' + ic('trash-outline', 18) + '</button></div>' +
      '<div class="ed-bot"><span class="lbl">Sets</span>' + L.stepper(it.sets, 're-sets', 'data-i="' + i + '"', 'sets') + '</div></div>' + linkBtn + '</div>';
  }
  function barHtml(r) { return '<div class="start-bar ed-bar"><button class="btn btn-ghost" data-a="re-save" style="flex:2">Save</button><button class="btn btn-primary' + (r.items.length ? '' : ' is-off') + '" data-a="re-start" style="flex:3">Start workout</button></div>'; }
  P2.routes.routineEdit = {
    chrome: 'full',
    render: function (p) {
      var r = Dt.routine(p.id);
      if (!r) return L.hdr('Routine') + '<div class="scroll">' + L.empty('help-circle-outline', 'Routine not found', 'It may have been deleted.') + '</div>';
      var S = Dt.S, dirty = L.st.dirty && L.st.dirty[r.id];
      var dots = L.PALETTE.map(function (c, i) { return '<button class="cdot' + (r.colorIdx === i ? ' on' : '') + '" style="background:' + c[1] + '" data-a="re-color" data-i="' + i + '" aria-label="' + c[0] + '" aria-pressed="' + (r.colorIdx === i) + '"></button>'; }).join('');
      var days = '', i;
      for (i = 0; i < 7; i++) days += '<button class="dayc' + ((S.plan[i] || []).indexOf(r.id) >= 0 ? ' on' : '') + '" data-a="re-day" data-i="' + i + '" aria-pressed="' + ((S.plan[i] || []).indexOf(r.id) >= 0) + '" aria-label="' + D.DAYL[i] + '">' + D.DAYS[i].charAt(0) + '</button>';
      var muscles = L.routineMuscles(r);
      var map = '<div class="card dcard fold"><button class="fold-h" data-a="re-map" aria-expanded="' + !!L.st.ed.open.map + '"><b>Body map</b>' + ic(L.st.ed.open.map ? 'chevron-down' : 'chevron-forward', 18) + '</button>' +
        (L.st.ed.open.map ? '<div class="fold-b" style="display:flex;justify-content:center">' + (muscles.length ? W.fig(muscles, 170, ['front', 'back']) : '<p class="hint">Add exercises to see the muscles this routine works.</p>') + '</div>' : '') + '</div>';
      return '<div class="hdr ed-hdr"><button class="round-btn" data-a="lib-back" aria-label="Back">' + ic('chevron-back', 22) + '</button>' +
        '<input class="ed-name" id="ed-name" data-i="re-name" value="' + esc(r.name) + '" maxlength="40" placeholder="Routine name" aria-label="Routine name"/>' +
        (r.items.length ? L.rbtn('copy-outline', 're-dup', 'Duplicate routine', '', 'sm') : '') + L.rbtn('trash-outline', 'routine-delete', 'Delete routine', 'data-id="' + r.id + '"', 'sm') + '</div>' +
        '<div class="scroll ed-scroll"><div class="cdots">' + dots + '</div>' +
        '<div class="sec-lbl" style="margin-top:14px">Schedule</div><div class="days-row">' + days + '</div>' +
        '<button class="card dcard row-card" data-a="re-group"><span class="row-ico">' + ic('folder-open-outline', 20) + '</span><span class="grow"><b>Group</b><span class="s">' + esc(r.group || 'No group') + '</span></span>' + ic('chevron-forward', 18) + '</button>' + map +
        '<div class="sec-lbl">Exercises · ' + r.items.length + '</div>' +
        (r.items.length ? r.items.map(function (it, k) { return exRow(r, it, k); }).join('') : '<p class="hint">Add exercises from the list below.</p>') +
        '<div class="sec-lbl" style="margin-top:22px">Add exercises</div>' +
        '<label class="search-box" style="margin:6px 0 10px">' + ic('search', 20) + '<input id="re-q" type="text" placeholder="Add exercises" value="' + esc(L.st.ed.q) + '" data-i="re-search" aria-label="Add exercises"/></label>' +
        '<div class="hscroll" id="re-chips">' + pickChips() + '</div><div id="ed-pick">' + pickHtml(r) + '</div></div>' +
        (dirty ? barHtml(r) : '');
    },
    after: function (el, p) {
      if (p.focus && !L.st.focusDone) {
        L.st.focusDone = true;
        var i = el.querySelector('#ed-name'); if (i) setTimeout(function () { i.focus(); i.select(); }, 60);
      }
    },
  };
  P2.routeScreen.routineEdit = function () { return { id: 'routine-editor' }; };

  /* ---------------- actions ---------------- */
  function change() { var r = R(); if (r) { L.touch(r); mark(r.id); } P2.render(); }
  function refreshPick() { var r = R(), el = document.querySelector('#ed-pick'), c = document.querySelector('#re-chips'); if (el) el.innerHTML = pickHtml(r); if (c) c.innerHTML = pickChips(); }
  P2.I['re-name'] = function (el) { var r = R(); r.name = el.value; mark(r.id); if (!document.querySelector('.ed-bar')) P2.viewEl().insertAdjacentHTML('beforeend', barHtml(r)); };
  P2.I['re-search'] = function (el) { L.st.ed.q = el.value; refreshPick(); };
  P2.A['re-f'] = function (el) { var k = el.getAttribute('data-k'); L.st.ed[k] = !L.st.ed[k]; refreshPick(); };
  P2.A['re-fm'] = function (el) { var m = el.getAttribute('data-m'); L.st.ed.muscle = L.st.ed.muscle === m ? null : m; refreshPick(); };
  P2.A['re-clear'] = function () { var f = L.st.ed; f.q = ''; f.fav = f.inRoutines = f.noKit = f.mine = false; f.muscle = null; P2.render(); };
  P2.A['re-newex'] = function () {
    var r = R(); L.openForm({ name: L.st.ed.q.trim(), then: function (e) { r.items.push(L.defaultItem(e.id)); L.st.ed.q = ''; L.touch(r); mark(r.id); P2.render(); } });
  };
  P2.A['re-toggle'] = function (el) {
    var r = R(), id = el.getAttribute('data-id'), last = -1;
    r.items.forEach(function (it, i) { if (it.ex === id) last = i; });
    if (last >= 0) r.items.splice(last, 1); else r.items.push(L.defaultItem(id));
    change();
  };
  P2.A['re-color'] = function (el) { var r = R(), i = +el.getAttribute('data-i'); r.colorIdx = i; r.tone = L.PALETTE[i][1]; change(); };
  P2.A['re-day'] = function (el) {
    var r = R(), i = +el.getAttribute('data-i'), a = (Dt.S.plan[i] || []).slice(), k = a.indexOf(r.id);
    if (k >= 0) a.splice(k, 1); else a.push(r.id);
    if (a.length) Dt.S.plan[i] = a; else delete Dt.S.plan[i];
    L.syncActivePlan(); change();
  };
  P2.A['re-map'] = function () { L.st.ed.open.map = !L.st.ed.open.map; P2.render(); };
  P2.A['re-group'] = function () { P2.sheet.open('groupPick', {}); };
  P2.sheetDefs.groupPick = function () {
    var r = R(), gs = L.groups();
    return { title: 'Group', sub: 'A group is a folder to sort your routines. The exercises stay with the routine.',
      body: W.sheetRow('remove-circle-outline', 'No group', '', 'gp-set', 'data-g=""', !r.group) + gs.map(function (g) { return W.sheetRow('folder-open-outline', esc(g), '', 'gp-set', 'data-g="' + esc(g) + '"', r.group === g); }).join('') + W.sheetRow('add-circle-outline', 'New group', '', 'gp-new') };
  };
  P2.A['gp-set'] = function (el) { var r = R(); r.group = el.getAttribute('data-g') || null; P2.sheet.close(); change(); };
  P2.A['gp-new'] = function () {
    P2.sheet.close(); L.prompt({ title: 'New group', hint: 'Push / Pull / Legs, 5×5...', label: 'Create group', fn: function (v) { var r = R(); r.group = v; if (L.st.groupOrder.indexOf(v) < 0) L.st.groupOrder.push(v); change(); } });
  };
  P2.A['re-dup'] = function () { var c = L.dupRoutine(R().id); P2.go('routineEdit', { id: c.id }, { anim: 'fade' }); P2.toast({ title: 'Routine duplicated', sub: c.name, icon: 'copy' }); };
  P2.A['re-sets'] = function (el) {
    var r = R(), it = r.items[+el.getAttribute('data-i')], d = +el.getAttribute('data-d');
    if (it.plan) {
      var w = it.plan.filter(function (s) { return s.kind !== 'warmup'; });
      if (d > 0) { var cl = JSON.parse(JSON.stringify(w[w.length - 1] || { kind: 'working', reps: it.reps, weight: 0 })); cl.kind = 'working'; it.plan.push(cl); }
      else if (w.length > 1) { var idx = it.plan.lastIndexOf(w[w.length - 1]); it.plan.splice(idx, 1); }
      syncPlan(it);
    } else it.sets = Math.max(1, Math.min(10, it.sets + d));
    change();
  };
  P2.A['re-move'] = function (el) {
    var r = R(), i = +el.getAttribute('data-i'), j = i + (+el.getAttribute('data-d')); if (j < 0 || j >= r.items.length) return;
    var t = r.items[i]; r.items[i] = r.items[j]; r.items[j] = t; change();
  };
  P2.A['re-del'] = function (el) {
    var r = R(), i = +el.getAttribute('data-i'), it = r.items.splice(i, 1)[0]; change();
    P2.toast({ title: 'Removed from the routine', sub: Dt.ex[it.ex].name, icon: 'trash', undo: function () { r.items.splice(i, 0, it); change(); } });
  };
  P2.A['re-link'] = function (el) {
    var r = R(), it = r.items[+el.getAttribute('data-i')], n = ((it.link || 0) + 1) % 3; it.link = n;
    change(); if (n) P2.toast({ title: n === 1 ? 'Superset' : 'Jump set', sub: n === 1 ? 'No rest between, straight to the next one' : 'Rest after each, then move on', icon: 'link' });
  };
  P2.A['re-save'] = function () { var r = R(); if (L.st.dirty) delete L.st.dirty[r.id]; L.back(); P2.toast({ title: 'Routine saved', sub: r.name, icon: 'checkmark-circle' }); };
  P2.A['re-start'] = function () { var r = R(); if (!r.items.length) return P2.toast({ title: 'Add an exercise first', icon: 'barbell-outline' }); P2.session.start({ routineId: r.id }); };

  /* ---------------- per-exercise plan sheet ---------------- */
  P2.A['re-plan'] = function (el) { P2.sheet.open('setPlan', { i: +el.getAttribute('data-i') }); };
  function itemOf(p) { return R().items[p.i]; }
  function sp(fn) { return function (el) { var it = itemOf(P2.sheet.top().props); fn(it, el, P2.sheet.top().props); mark(R().id); P2.sheet.render(); P2.render(); }; }
  P2.A['sp-kind'] = sp(function (it, el) { var s = planOf(it)[+el.getAttribute('data-k')], k = KIND_ORDER.indexOf(s.kind); s.kind = KIND_ORDER[(k + 1) % KIND_ORDER.length]; syncPlan(it); });
  P2.A['sp-reps'] = sp(function (it, el) {
    var s = planOf(it)[+el.getAttribute('data-k')], st = repStep(Dt.ex[it.ex]), d = (+el.getAttribute('data-d')) * st;
    s.reps = Math.max(1, Math.min(300, s.reps + d)); if (s.repMax) s.repMax = Math.max(s.reps + 1, s.repMax + d); syncPlan(it);
  });
  P2.A['sp-weight'] = sp(function (it, el) { var s = planOf(it)[+el.getAttribute('data-k')], j = jumpOf(it); s.weight = Math.max(0, Math.round((s.weight + (+el.getAttribute('data-d')) * j) * 100) / 100); });
  P2.A['sp-del'] = sp(function (it, el) { var pl = planOf(it); if (pl.filter(function (s) { return s.kind !== 'warmup'; }).length <= 1 && pl[+el.getAttribute('data-k')].kind !== 'warmup') return; pl.splice(+el.getAttribute('data-k'), 1); syncPlan(it); });
  P2.A['sp-add'] = sp(function (it) { var pl = planOf(it), w = pl.filter(function (s) { return s.kind !== 'warmup'; }), c = JSON.parse(JSON.stringify(w[w.length - 1] || { reps: it.reps, weight: 0 })); c.kind = 'working'; pl.push(c); syncPlan(it); });
  P2.A['sp-warm'] = sp(function (it) {
    var pl = planOf(it), w = pl.filter(function (s) { return s.kind !== 'warmup'; }), top = Math.max.apply(null, w.map(function (s) { return s.weight; }).concat([0]));
    var ramp = top > 0 ? [[0.5, 8], [0.7, 5], [0.85, 3]].map(function (x) { return { kind: 'warmup', reps: x[1], weight: Math.max(jumpOf(it), Math.round(top * x[0] / jumpOf(it)) * jumpOf(it)) }; }) : [{ kind: 'warmup', reps: 10, weight: 0 }, { kind: 'warmup', reps: 6, weight: 0 }];
    it.plan = ramp.concat(pl.filter(function (s) { return s.kind !== 'warmup'; })); syncPlan(it);
  });
  P2.A['sp-clear'] = sp(function (it) { delete it.plan; });
  P2.A['sp-range'] = sp(function (it) {
    var pl = planOf(it), on = pl.some(function (s) { return s.repMax; });
    pl.forEach(function (s) { if (on) delete s.repMax; else s.repMax = s.reps + 4; });
  });
  P2.A['sp-rest'] = sp(function (it, el) { var base = it.rest != null ? it.rest : Dt.ex[it.ex].rest; it.rest = Math.max(0, Math.min(600, base + (+el.getAttribute('data-d')) * 15)); });
  P2.A['sp-rest-reset'] = sp(function (it) { delete it.rest; });
  P2.A['sp-prog'] = sp(function (it) { it.rule = it.rule || { kind: 'linear' }; if (it.rule.kind === 'manual') it.rule.kind = it.rule._was || 'linear'; else { it.rule._was = it.rule.kind; it.rule.kind = 'manual'; } });
  P2.A['sp-each'] = sp(function (it) { it.each = !it.each; });
  P2.A['sp-again'] = function () {
    var r = R(), p = P2.sheet.top().props, it = r.items[p.i], c = JSON.parse(JSON.stringify(it)); c.link = 0; r.items.push(c); mark(r.id); P2.sheet.closeAll(true); P2.render();
    P2.toast({ title: 'Added again at the end', sub: 'Move it to where you do it', icon: 'copy' });
  };
  P2.A['sp-note'] = function () {
    var r = R(), p = P2.sheet.top().props, it = r.items[p.i];
    P2.sheet.close(); L.prompt({ title: 'Routine note', hint: 'Cues, setup, how it felt...', value: it.note || '', max: 120, fn: function (v) { it.note = v; mark(r.id); P2.sheet.open('setPlan', p); P2.render(); } });
  };
  P2.sheetDefs.setPlan = function (p) {
    var r = R(), it = r.items[p.i]; if (!it) return { title: 'Plan', body: '' };
    var e = Dt.ex[it.ex], time = e.type === 'time', pl = it.plan || view(it), unit = time ? 's' : '', ranged = pl.some(function (s) { return s.repMax; }), fav = !!Dt.S.favs[e.id];
    var rows = '', wn = 0;
    pl.forEach(function (s, k) {
      var lab = s.kind === 'working' ? (++wn) : KINDS[s.kind][0];
      rows += '<div class="sp-row"><button class="sp-bub k-' + s.kind + '" data-a="sp-kind" data-k="' + k + '" aria-label="Set ' + (k + 1) + ': ' + KINDS[s.kind][1] + '. Tap to change type">' + lab + '</button>' +
        L.stepper(s.repMax ? s.reps + '-' + s.repMax + unit : s.reps + unit, 'sp-reps', 'data-k="' + k + '"', 'reps') +
        (e.type === 'weight' ? L.stepper(s.weight ? F.num(s.weight) : 'Auto', 'sp-weight', 'data-k="' + k + '"', 'weight') : '<span></span>') +
        '<button class="x-btn" data-a="sp-del" data-k="' + k + '" aria-label="Remove set ' + (k + 1) + '">' + ic('close', 18) + '</button></div>';
    });
    var intro = e.type === 'weight' ? 'Choose the type, reps and weight of each set. Leave the weight on Auto to start from your last session.' : time ? 'Choose the time of each set. Auto starts from your last session.' : 'Choose the type and reps of each set.';
    var rest = it.rest != null ? it.rest : Dt.ex[it.ex].rest, restOn = it.rest != null;
    return {
      title: esc(e.name) + '<button class="star-mini' + (fav ? ' on' : '') + '" data-a="ex-fav" data-id="' + e.id + '" aria-label="Favourite" aria-pressed="' + fav + '">' + ic(fav ? 'star' : 'star-outline', 20) + '</button>', cls: 'tall',
      body: '<p class="hint" style="margin-bottom:10px">' + intro + '</p><button class="btn btn-ghost btn-block note-btn" data-a="sp-note">' + ic('pin-outline', 16) + ' Routine note</button>' + (it.note ? '<div class="note-show">' + esc(it.note) + '</div>' : '') +
        '<div class="sp-hdr"><span>SET</span><span>' + (time ? 'TIME' : 'REPS') + '</span><span>' + (e.type === 'weight' ? 'WEIGHT (KG)' : '') + '</span><span></span></div>' + rows +
        '<div class="set-foot"><button class="dash-btn" data-a="sp-add">' + ic('add', 16) + ' Add set</button><button class="dash-btn" data-a="sp-warm">Warm-up</button>' + (it.plan ? '<button class="dash-btn" data-a="sp-clear">Clear plan</button>' : '') + '</div>' +
        (time ? '' : L.switchRow('Rep range', 'Plan 8-12 instead of a single number', ranged, 'sp-range')) +
        '<div class="opt"><span class="grow"><div class="ot">Rest timer</div><div class="os">' + (restOn ? 'Only here · <button class="inline-link" data-a="sp-rest-reset">tap to undo</button>' : 'Same as the exercise') + '</div></span>' + L.stepper(rest ? F.ms(rest) : 'Off', 'sp-rest', '', 'rest') + '</div>' +
        L.switchRow('Weight progression', 'Off keeps the target manual', !(it.rule && it.rule.kind === 'manual'), 'sp-prog') + L.switchRow('Each side', 'Log left and right', !!it.each, 'sp-each') +
        W.sheetRow('copy-outline', 'Add again', 'Repeat this exercise later in the routine', 'sp-again'),
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>',
    };
  };

  /* ---------------- Registry ---------------- */
  P2.registerScreen({
    id: 'routine-editor', group: 'library', label: 'Routine editor',
    states: [{ id: 'filled', label: 'Push routine' }, { id: 'new', label: 'New blank routine' }, { id: 'unsaved', label: 'Changed (Save bar shown)' }, { id: 'plan', label: 'Per-set plan sheet' }, { id: 'superset', label: 'With a superset' }, { id: 'search', label: 'Picker, nothing found' }],
    enter: function (st) {
      L.land('routines', {});
      var id = 'push';
      if (st === 'new') { var r = L.newRoutine('New routine'); id = r.id; }
      if (st === 'superset') { var p = Dt.routine('push'); p.items[3].link = 1; p.items[4].link = 2; }
      if (st === 'unsaved') { L.st.dirty = { push: true }; Dt.routine('push').items[0].sets = 5; }
      if (st === 'search') { L.st.ed.q = 'zzzz'; }
      L.st.focusDone = true;
      P2.go('routineEdit', { id: id, focus: false }, { anim: 'fade' });
      if (st === 'plan') { var it = Dt.routine('push').items[0]; it.plan = [{ kind: 'warmup', reps: 8, weight: 40 }, { kind: 'working', reps: 8, weight: 70, repMax: 10 }, { kind: 'working', reps: 8, weight: 70, repMax: 10 }, { kind: 'working', reps: 8, weight: 0, repMax: 10 }]; syncPlan(it); P2.sheet.open('setPlan', { i: 0 }); }
    },
    ref: { spec: {
      title: 'Routine editor (no screenshot in the study)',
      layout: ['Back, editable name (autosaves), duplicate and delete icons', 'Six colour dots', 'SCHEDULE: seven weekday initials', 'Group card, collapsible Body map', 'EXERCISES · n: rows with reorder handle, art, name, plan summary, sets stepper, trash; chain button between rows (Superset, then Jump set, then unchained)',
        'Add exercises: search, chips (Favourites, In your routines, No kit, Created by you, muscles), pickable library rows with plus / check / count', 'Floating SAVE + START WORKOUT bar once something changed', 'Per-exercise sheet: set table (type bubble, reps, weight with Auto, remove), Add set, Warm-up, Clear plan, rest, progression, each side, Add again'],
      states: ['Blank routine (name focused)', 'Changed (bar appears)', 'Superset rail', 'Per-set plan sheet'],
    } },
    notes: {
      copied: ['Layout order, colour dots, weekday schedule, group sheet, body map fold, chain button cycle with "Superset" and "Jump set" toasts, swipe-delete replaced by trash with the "Removed from the routine" Undo toast.', 'Inline add-exercises list with plus / check / count controls, long-press preview and "Not here? Create" link.',
        'Per-set plan: set-type bubble (tap cycles Normal, Warm-up, Failure, Drop), reps, weight with "Auto", Add set, Warm-up ramp, Clear plan, per-routine rest, Add again.'],
      changed: ['Reorder uses up / down buttons instead of drag handles.', 'Rep ranges are one switch for all sets, not per-set long press.', 'Backups and Ladder rows are left out.'],
    },
  });
})();
