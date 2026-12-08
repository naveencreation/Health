/* Routines (study B section 1): weekly plan / rotation, saved plans, folder tiles, ready-made plans, routine and group menus. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, L = P2.L, F = P2.fmt, esc = P2.esc, ic = P2.icon, W = P2.W;

  function planNames(ids) { return ids.map(function (id) { var r = Dt.routine(id); return r ? r.name : ''; }).filter(Boolean).join(' + '); }
  function weekDate(i) { return D.add(D.weekStart(Dt.S.today), i); }
  function activePlan() { return L.st.plans.filter(function (p) { return p.id === L.st.activePlan; })[0]; }

  /* ---------------- plan sections ---------------- */
  function fixedCard() {
    var S = Dt.S, rows = '';
    for (var i = 0; i < 7; i++) {
      var d = weekDate(i), ids = S.plan[i] || [], eff = Dt.planFor(d), moved = S.overrides[d] !== undefined && S.overrides[d].join() !== ids.join(), today = d === S.today;
      var shown = moved ? eff : ids;
      rows += '<button class="plan-row' + (today ? ' today' : '') + '" data-a="plan-day" data-i="' + i + '"><span class="dn">' + D.DAYS[i] + '</span><span class="grow ' + (shown.length ? 'has' : 'rest') + '">' + (shown.length ? esc(planNames(shown)) : 'Rest day') + '</span>' +
        (moved ? '<span class="moved">moved</span>' : '') + ic('chevron-forward', 16) + '</button>';
    }
    var chips = Dt.routines.length || L.st.plans.length ? '<div class="hscroll plan-chips">' + L.st.plans.map(function (p) {
      return '<button class="chip btnlike ' + (p.id === L.st.activePlan ? 'on' : 'outline') + '" data-a="plan-chip" data-id="' + p.id + '">' + esc(p.name) + (p.id === L.st.activePlan ? ' ' + ic('ellipsis-horizontal', 14) : '') + '</button>';
    }).join('') + '<button class="chip btnlike outline" data-a="plan-new">' + ic('add', 14) + ' New plan</button></div>' : '';
    return '<div class="card plan-card">' + rows + '</div>' + chips;
  }
  function letter(i) { return String.fromCharCode(65 + (i % 26)); }
  function rotCard() {
    var R = L.st.rot, n = R.steps.length, done = Math.min(R.done, n), nextIdx = n ? done % n : -1;
    var intro = n ? 'Next up is whatever follows your last workout, whatever the day.' : "Add your routines in the order you'll do them: A, B, C...";
    var strip = n ? '<div class="rot-strip">' + R.steps.map(function (s, i) { return '<i class="' + (i < done ? 'd' : i === nextIdx ? 'c' : '') + '"></i>'; }).join('') + '</div><div class="hint">' + done + ' of ' + n + ' done this round</div>' : '';
    var rows = R.steps.map(function (s, i) {
      var isNext = i === nextIdx, isDone = i < done;
      if (s.t === 'rest') {
        return '<button class="rot-row" data-a="rot-step" data-id="' + s.id + '"><span class="badge rest">' + ic('bed-outline', 18) + '</span><span class="grow"><b>Rest day</b><span class="s">' + (isNext ? 'Next · ' : '') + 'Moves on by itself the next day</span></span>' + ic('ellipsis-horizontal', 18) + '</button>';
      }
      var r = Dt.routine(s.r); if (!r) return '';
      return '<button class="rot-row' + (isNext ? ' next' : '') + '" data-a="rot-step" data-id="' + s.id + '"><span class="badge' + (isDone ? ' ok' : '') + '">' + (isDone ? ic('checkmark', 18) : letter(i)) + '</span><span class="grow"><b>' + esc(r.name) + '</b><span class="s">' + (isNext ? 'Next · ' : '') + r.items.length + ' exercises</span></span>' +
        (r.items.length ? W.fig(L.routineMuscles(r).slice(0, 4), 28, ['front']) : '') + ic('ellipsis-horizontal', 18) + '</button>';
    }).join('');
    var foot = '<button class="rot-add" data-a="rot-add">' + ic('add', 18) + ' Add routines</button>' + (n ? '<button class="rot-add" data-a="rot-rest">' + ic('bed-outline', 18) + ' Add a rest day</button><div class="hr"></div><button class="rot-add" data-a="rot-new-round">' + ic('refresh', 18) + ' Start a new round</button>' : '');
    return '<div class="card plan-card rot"><p class="hint" style="padding:12px 14px 4px">' + intro + '</p>' + strip + rows + foot + '</div>';
  }

  function groupBlock(g) {
    var list = Dt.routines.filter(function (r) { return r.group === g; }), open = !L.st.collapsed[g];
    return '<div class="card gcard"><div class="g-h"><button class="g-toggle" data-a="grp-toggle" data-g="' + esc(g) + '" aria-expanded="' + open + '">' + ic('folder-open-outline', 20) + '<b>' + esc(g) + '</b><span class="n">' + list.length + '</span><span class="car' + (open ? ' open' : '') + '">' + ic('chevron-forward', 16) + '</span></button>' +
      '<button class="round-btn sm" data-a="grp-menu" data-g="' + esc(g) + '" aria-label="' + esc(g) + ' menu">' + ic('ellipsis-horizontal', 18) + '</button></div>' +
      (open ? '<div class="rgrid">' + list.map(function (r) { return L.folder(r, true); }).join('') + '</div>' : '') + '</div>';
  }

  P2.routes.routines = {
    chrome: 'full',
    render: function () {
      var rot = L.st.mode === 'rotation', ungrouped = Dt.routines.filter(function (r) { return !r.group; }), arch = L.st.archived;
      var right = '<div class="hdr-actions">' + L.rbtn('download-outline', 'rt-import', 'Import routines', '', 'sm') + (Dt.routines.length ? L.rbtn('share-outline', 'rt-share', 'Share my week', '', 'sm') : '') + '</div>';
      var groups = L.groups().map(groupBlock).join('');
      return L.hdr('Routines', { right: right }) + '<div class="scroll">' +
        '<div class="plan-head"><span class="eyebrow">' + (rot ? 'Rotation' : 'Weekly plan') + '</span>' + L.seg([['fixed', 'Fixed week'], ['rotation', 'Rotation']], L.st.mode, 'plan-mode', 'v') + '</div>' +
        (rot ? rotCard() : fixedCard()) +
        '<div class="sec-head" style="margin-top:24px"><span class="eyebrow">Your routines</span></div>' +
        (!Dt.routines.length && !arch.length ? '<p class="hint" style="margin-bottom:12px">No routines yet. Create one and add your exercises.</p>' : '') +
        groups + (ungrouped.length ? '<div class="rgrid">' + ungrouped.map(function (r) { return L.folder(r, true); }).join('') + '</div>' : '') +
        (arch.length ? '<div class="card gcard arch"><div class="g-h"><button class="g-toggle" data-a="arch-toggle" aria-expanded="' + L.st.archOpen + '">' + ic('archive-outline', 20) + '<b>Archived</b><span class="n">' + arch.length + '</span><span class="car' + (L.st.archOpen ? ' open' : '') + '">' + ic('chevron-forward', 16) + '</span></button></div>' +
          (L.st.archOpen ? '<div class="rgrid">' + arch.map(function (r) { return L.folder(r, false); }).join('') + '</div>' : '') + '</div>' : '') +
        '<div class="rt-actions"><button class="btn btn-primary btn-block" data-a="rt-new">New routine</button><button class="btn btn-ghost btn-block" data-a="rt-templates">' + ic('layers-outline', 18) + ' Ready-made plans</button><button class="btn btn-ghost btn-block" data-a="rt-import">' + ic('download-outline', 18) + ' Import routines</button></div></div>';
    },
  };
  P2.routeScreen.routines = function () { return { id: 'routines' }; };

  /* ---------------- plan actions ---------------- */
  P2.A['plan-mode'] = function (el) { L.st.mode = el.getAttribute('data-v'); P2.render(); };
  P2.A['plan-day'] = function (el) { P2.sheet.open('setDay', { i: +el.getAttribute('data-i') }); };
  P2.sheetDefs.setDay = function (p) {
    var i = p.i, d = weekDate(i), S = Dt.S, ids = S.plan[i] || [], movedOv = S.overrides[d] !== undefined && S.overrides[d].join() !== ids.join();
    var rows = '';
    if (movedOv) rows += W.sheetRow('arrow-undo-outline', 'Back to the weekly plan', ids.length ? esc(planNames(ids)) : 'Rest day', 'sd-reset', 'data-i="' + i + '"');
    rows += W.sheetRow('moon-outline', 'Rest day', '', 'sd-rest', 'data-i="' + i + '"', !ids.length);
    Dt.routines.forEach(function (r) { rows += W.sheetRow('albums-outline', esc(r.name), r.group ? esc(r.group) : '', 'sd-toggle', 'data-i="' + i + '" data-id="' + r.id + '"', ids.indexOf(r.id) >= 0); });
    return { title: 'Set ' + D.DAYL[i], sub: 'Tap every routine for this day. They go in the order you add them.', body: rows, cls: 'tall', foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  };
  function planChanged() { L.syncActivePlan(); P2.sheet.render(); P2.render(); }
  P2.A['sd-rest'] = function (el) { delete Dt.S.plan[+el.getAttribute('data-i')]; planChanged(); };
  P2.A['sd-toggle'] = function (el) {
    var i = +el.getAttribute('data-i'), id = el.getAttribute('data-id'), a = (Dt.S.plan[i] || []).slice(), k = a.indexOf(id);
    if (k >= 0) a.splice(k, 1); else a.push(id);
    if (a.length) Dt.S.plan[i] = a; else delete Dt.S.plan[i];
    planChanged();
  };
  P2.A['sd-reset'] = function (el) { delete Dt.S.overrides[weekDate(+el.getAttribute('data-i'))]; planChanged(); };

  P2.A['plan-chip'] = function (el) {
    var id = el.getAttribute('data-id');
    if (id === L.st.activePlan) return P2.sheet.open('planChipMenu', { id: id });
    var p = L.st.plans.filter(function (x) { return x.id === id; })[0];
    Dt.S.plan = JSON.parse(JSON.stringify(p.plan)); Dt.S.overrides = {}; L.st.activePlan = id; P2.render();
    P2.toast({ title: 'Plan switched', sub: p.name, icon: 'calendar-outline' });
  };
  P2.sheetDefs.planChipMenu = function (p) {
    var pl = L.st.plans.filter(function (x) { return x.id === p.id; })[0];
    return { title: esc(pl.name), sub: 'Changes to the week are saved in this plan', body: W.sheetRow('create-outline', 'Rename', '', 'plan-rename', 'data-id="' + p.id + '"') + '<button class="opt danger" data-a="plan-delete" data-id="' + p.id + '"><span class="row-ico">' + ic('trash-outline', 20) + '</span><span class="grow"><div class="ot">Delete plan</div></span></button>' };
  };
  P2.A['plan-rename'] = function (el) {
    var pl = L.st.plans.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
    P2.sheet.close(); L.prompt({ title: 'Rename plan', value: pl.name, hint: 'Plan name', fn: function (v) { pl.name = v; P2.render(); } });
  };
  P2.A['plan-delete'] = function (el) {
    var id = el.getAttribute('data-id');
    P2.sheet.close();
    L.confirm({ title: 'Delete plan', body: 'Your logged days stay as they are.', label: 'Delete plan', danger: true, fn: function () {
      L.st.plans = L.st.plans.filter(function (x) { return x.id !== id; });
      var nx = L.st.plans[0];
      L.st.activePlan = nx ? nx.id : null; Dt.S.plan = nx ? JSON.parse(JSON.stringify(nx.plan)) : {}; Dt.S.overrides = {};
      P2.render(); P2.toast({ title: 'Plan deleted', icon: 'trash' });
    } });
  };
  P2.A['plan-new'] = function () { P2.sheet.open('newPlan', {}); };
  P2.sheetDefs.newPlan = function () {
    return { title: 'New plan', sub: 'Changes to the week are saved in the selected plan',
      body: W.sheetRow('copy-outline', 'Save this week', 'Keep the current week as a plan you can come back to', 'np-pick', 'data-k="copy"') + W.sheetRow('add-circle-outline', 'Start an empty week', 'The current week stays saved as a plan', 'np-pick', 'data-k="empty"') };
  };
  P2.A['np-pick'] = function (el) {
    var k = el.getAttribute('data-k'); P2.sheet.close();
    L.prompt({ title: 'Plan name', hint: 'Plan name', label: 'Create plan', fn: function (name) {
      if (k === 'empty' && !activePlan() && Object.keys(Dt.S.plan).length) { L.st.plans.push({ id: L.uid('pl'), name: 'My week', plan: JSON.parse(JSON.stringify(Dt.S.plan)) }); }
      var np = { id: L.uid('pl'), name: name, plan: k === 'copy' ? JSON.parse(JSON.stringify(Dt.S.plan)) : {} };
      L.st.plans.push(np); L.st.activePlan = np.id; Dt.S.plan = JSON.parse(JSON.stringify(np.plan)); Dt.S.overrides = {};
      P2.render(); P2.toast({ title: 'Plan created', sub: name, icon: 'checkmark-circle' });
    } });
  };

  /* ---------------- rotation ---------------- */
  function stepIdx(id) { return L.st.rot.steps.map(function (s) { return s.id; }).indexOf(id); }
  P2.A['rot-step'] = function (el) { P2.sheet.open('rotStep', { id: el.getAttribute('data-id') }); };
  P2.sheetDefs.rotStep = function (p) {
    var R = L.st.rot, i = stepIdx(p.id), s = R.steps[i]; if (!s) return { title: 'Step', body: '' };
    var isNext = i === R.done % R.steps.length, a = 'data-id="' + p.id + '"', rows = '';
    if (s.t === 'rest') {
      rows += W.sheetRow('play-skip-forward-outline', isNext ? 'Skip this rest day' : 'Make it the next one', '', 'rot-next', a);
    } else {
      var r = Dt.routine(s.r);
      rows += W.sheetRow('play-skip-forward-outline', 'Make it the next one', '', 'rot-next', a) + (r.items.length ? W.sheetRow('play', 'Start workout', '', 'start-routine', 'data-id="' + r.id + '"') : '') + W.sheetRow('create-outline', 'Edit', '', 'routine-edit', 'data-id="' + r.id + '"') + W.sheetRow('copy-outline', 'Add again', 'Repeat it later in the round', 'rot-again', a);
    }
    rows += (i > 0 ? W.sheetRow('arrow-up', 'Move earlier', '', 'rot-move', a + ' data-d="-1"') : '') + (i < R.steps.length - 1 ? W.sheetRow('arrow-down', 'Move later', '', 'rot-move', a + ' data-d="1"') : '') +
      '<button class="opt danger" data-a="rot-remove" ' + a + '><span class="row-ico">' + ic('close-circle-outline', 20) + '</span><span class="grow"><div class="ot">Remove from rotation</div></span></button>';
    return { title: s.t === 'rest' ? 'Rest day' : esc(Dt.routine(s.r).name), sub: s.t === 'rest' ? 'Rotation step' : 'Step ' + (i + 1) + ' of ' + R.steps.length, body: rows };
  };
  P2.A['rot-next'] = function (el) {
    var R = L.st.rot, i = stepIdx(el.getAttribute('data-id')), isNext = i === R.done % R.steps.length, s = R.steps[i];
    R.done = isNext && s.t === 'rest' ? Math.min(R.steps.length, R.done + 1) : i; P2.sheet.closeAll(true); P2.render();
  };
  P2.A['rot-again'] = function (el) { var R = L.st.rot, i = stepIdx(el.getAttribute('data-id')); R.steps.splice(i + 1, 0, { id: L.uid('st'), t: 'r', r: R.steps[i].r }); P2.sheet.closeAll(true); P2.render(); P2.toast({ title: 'Added again', icon: 'copy' }); };
  P2.A['rot-move'] = function (el) {
    var R = L.st.rot, i = stepIdx(el.getAttribute('data-id')), j = i + (+el.getAttribute('data-d')), t = R.steps[i];
    R.steps[i] = R.steps[j]; R.steps[j] = t; P2.sheet.render(); P2.render();
  };
  P2.A['rot-remove'] = function (el) { var R = L.st.rot, i = stepIdx(el.getAttribute('data-id')); R.steps.splice(i, 1); R.done = Math.min(R.done, R.steps.length); P2.sheet.closeAll(true); P2.render(); };
  var addPicks = [];
  P2.A['rot-add'] = function () { addPicks = []; P2.sheet.open('rotAdd', {}); };
  P2.A['rot-pick'] = function (el) { var id = el.getAttribute('data-id'), k = addPicks.indexOf(id); if (k >= 0) addPicks.splice(k, 1); else addPicks.push(id); P2.sheet.render(); };
  P2.A['rot-add-done'] = function () { addPicks.forEach(function (id) { L.st.rot.steps.push({ id: L.uid('st'), t: 'r', r: id }); }); P2.sheet.close(); P2.render(); };
  P2.sheetDefs.rotAdd = function () {
    return { title: 'Add routines', sub: 'They go in the order you tap them.', cls: 'tall',
      body: Dt.routines.map(function (r) { var k = addPicks.indexOf(r.id); return '<button class="opt' + (k >= 0 ? ' sel' : '') + '" data-a="rot-pick" data-id="' + r.id + '"><span class="row-ico">' + (k >= 0 ? '<b>' + (k + 1) + '</b>' : ic('albums-outline', 20)) + '</span><span class="grow"><div class="ot">' + esc(r.name) + '</div><div class="os">' + r.items.length + ' exercises</div></span></button>'; }).join('') || '<div class="empty">Create a routine first.</div>',
      foot: '<button class="btn btn-primary btn-block' + (addPicks.length ? '' : ' is-off') + '" data-a="rot-add-done">Done</button>' };
  };
  P2.A['rot-rest'] = function () { L.st.rot.steps.push({ id: L.uid('st'), t: 'rest' }); P2.render(); };
  P2.A['rot-new-round'] = function () { L.st.rot.done = 0; P2.render(); P2.toast({ title: 'New round', icon: 'refresh' }); };

  /* ---------------- toolbar ---------------- */
  P2.A['rt-import'] = function () { P2.sheet.open('rtImport', {}); };
  P2.sheetDefs.rtImport = function () {
    return { title: 'Import routines', sub: 'Paste a plan code or pick a shared file',
      body: '<textarea class="txt-area" rows="4" placeholder="Paste a plan code" aria-label="Plan code"></textarea><p class="hint" style="margin-top:8px">Files stay on your phone. Nothing is uploaded.</p>',
      foot: '<button class="btn btn-primary btn-block" data-a="rt-import-go">Import</button>' };
  };
  P2.A['rt-import-go'] = function () { P2.sheet.close(); P2.toast({ title: 'Nothing to import', sub: 'Paste a valid plan code first', icon: 'alert-circle-outline' }); };
  P2.A['rt-share'] = function () { P2.sheet.open('rtShare', {}); };
  P2.sheetDefs.rtShare = function () {
    return { title: 'Share', body: W.sheetRow('calendar-outline', 'Share my week', 'All your routines and the day each one is on.', 'rt-shared') + W.sheetRow('document-outline', 'Plan as PDF', 'A clean sheet with your week and every routine, ready to print or send.', 'rt-shared') +
      '<div class="sec-lbl">SHARE ROUTINE</div>' + Dt.routines.map(function (r) { return W.sheetRow('albums-outline', esc(r.name), esc((r.group ? r.group + ' · ' : '') + r.items.length + ' exercises'), 'rt-shared'); }).join('') };
  };
  P2.A['rt-shared'] = function () { P2.sheet.close(); P2.toast({ title: 'Share sheet', sub: 'The system share sheet opens here', icon: 'share-outline' }); };
  P2.A['rt-new'] = function () { var r = L.newRoutine('New routine'); L.open('routineEdit', { id: r.id, focus: true }); };
  P2.A['rt-templates'] = function () { P2.sheet.open('templates', {}); };
  P2.sheetDefs.templates = function () {
    return { title: 'Ready-made plans', sub: 'Classic programmes, built from your own library. You can change anything afterwards.', cls: 'tall',
      body: L.TEMPLATES.map(function (t) {
        return '<button class="card tpl" data-a="tpl-add" data-id="' + t.id + '"><span class="row-ico">' + ic('layers-outline', 20) + '</span><span class="grow"><b>' + esc(t.name) + '</b><span class="s">' + esc(t.blurb) + '</span></span><span class="days">' + t.days.length + ' days</span></button>'; }).join('') };
  };
  P2.A['tpl-add'] = function (el) {
    var t = L.TEMPLATES.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0], undo = L.addTemplate(t);
    P2.sheet.closeAll(true); P2.render();
    P2.toast({ title: t.days.length + ' routines added', sub: t.name, icon: 'checkmark-circle', undo: function () { undo(); P2.render(); } });
  };

  /* ---------------- groups ---------------- */
  P2.A['grp-toggle'] = function (el) { var g = el.getAttribute('data-g'); L.st.collapsed[g] = !L.st.collapsed[g]; P2.render(); };
  P2.A['arch-toggle'] = function () { L.st.archOpen = !L.st.archOpen; P2.render(); };
  P2.A['grp-menu'] = function (el) { P2.sheet.open('grpMenu', { g: el.getAttribute('data-g') }); };
  P2.sheetDefs.grpMenu = function (p) {
    var o = L.groups(), i = o.indexOf(p.g), a = 'data-g="' + esc(p.g) + '"', n = Dt.routines.filter(function (r) { return r.group === p.g; }).length;
    return { title: esc(p.g), sub: n + (n === 1 ? ' routine' : ' routines'),
      body: (i > 0 ? W.sheetRow('arrow-up', 'Move group up', '', 'grp-move', a + ' data-d="-1"') : '') + (i < o.length - 1 ? W.sheetRow('arrow-down', 'Move group down', '', 'grp-move', a + ' data-d="1"') : '') +
        (n > 1 ? W.sheetRow('swap-vertical', 'Reorder routines', '', 'grp-reorder', a) : '') + W.sheetRow('create-outline', 'Rename group', '', 'grp-rename', a) + W.sheetRow('folder-open-outline', 'Remove group, keep routines', '', 'grp-remove', a) +
        '<button class="opt danger" data-a="grp-delete" ' + a + '><span class="row-ico">' + ic('trash-outline', 20) + '</span><span class="grow"><div class="ot">Delete group and routines</div></span></button>' };
  };
  P2.A['grp-move'] = function (el) {
    var o = L.groups(), g = el.getAttribute('data-g'), i = o.indexOf(g), j = i + (+el.getAttribute('data-d')), t = o[i]; o[i] = o[j]; o[j] = t; L.st.groupOrder = o; P2.sheet.closeAll(true); P2.render();
  };
  P2.A['grp-rename'] = function (el) {
    var g = el.getAttribute('data-g'); P2.sheet.close();
    L.prompt({ title: 'Rename group', value: g, hint: 'Push / Pull / Legs, 5×5...', fn: function (v) {
      Dt.routines.forEach(function (r) { if (r.group === g) r.group = v; });
      L.st.groupOrder = L.st.groupOrder.map(function (x) { return x === g ? v : x; }); P2.render();
    } });
  };
  P2.A['grp-remove'] = function (el) { var g = el.getAttribute('data-g'); Dt.routines.forEach(function (r) { if (r.group === g) r.group = null; }); P2.sheet.closeAll(true); P2.render(); P2.toast({ title: 'Group removed', sub: 'Routines kept', icon: 'folder-open-outline' }); };
  P2.A['grp-delete'] = function (el) {
    var g = el.getAttribute('data-g'), list = Dt.routines.filter(function (r) { return r.group === g; });
    P2.sheet.close();
    L.confirm({ title: 'Delete "' + g + '"?', body: list.length + (list.length === 1 ? ' routine' : ' routines') + ' will be deleted. Your workout history is kept.', label: 'Delete', danger: true, fn: function () {
      var undos = list.map(function (r) { return L.deleteRoutine(r.id); }); P2.render();
      P2.toast({ title: 'Group deleted', icon: 'trash', undo: function () { undos.reverse().forEach(function (u) { u(); }); P2.render(); } });
    } });
  };
  P2.A['grp-reorder'] = function (el) { P2.sheet.replace('reorderRoutines', { g: el.getAttribute('data-g') }); };
  P2.sheetDefs.reorderRoutines = function (p) {
    var list = Dt.routines.filter(function (r) { return r.group === p.g; });
    return { title: 'Reorder routines', sub: 'Move them to change the order they show in.',
      body: list.map(function (r, i) { return '<div class="opt"><span class="grow"><div class="ot">' + esc(r.name) + '</div></span><span class="mv2">' + (i > 0 ? '<button data-a="rr-move" data-id="' + r.id + '" data-d="-1" aria-label="Move up">' + ic('chevron-up', 18) + '</button>' : '<span></span>') + (i < list.length - 1 ? '<button data-a="rr-move" data-id="' + r.id + '" data-d="1" aria-label="Move down">' + ic('chevron-down', 18) + '</button>' : '<span></span>') + '</span></div>'; }).join(''),
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  };
  P2.A['rr-move'] = function (el) {
    var r = Dt.routine(el.getAttribute('data-id')), list = Dt.routines.filter(function (x) { return x.group === r.group; }), i = list.indexOf(r), o = list[i + (+el.getAttribute('data-d'))];
    var a = Dt.routines.indexOf(r), b = Dt.routines.indexOf(o); Dt.routines[a] = o; Dt.routines[b] = r; P2.sheet.render(); P2.render();
  };

  /* ---------------- routine "..." menu ---------------- */
  P2.A['routine-menu'] = function (el) { P2.sheet.open('routineMenu', { id: el.getAttribute('data-id') }); };
  P2.sheetDefs.routineMenu = function (p) {
    var r = Dt.routine(p.id); if (!r) return { title: 'Routine', body: '' };
    var arch = L.st.archived.indexOf(r) >= 0, a = 'data-id="' + r.id + '"';
    return { title: esc(r.name), sub: r.items.length + (r.items.length === 1 ? ' exercise' : ' exercises') + (r.items.length ? ' · ' + esc(Dt.muscleList(L.routineMuscles(r).slice(0, 3))) : ''),
      body: (arch ? '' : W.sheetRow('create-outline', 'Edit', '', 'routine-edit', a) + (r.items.length ? W.sheetRow('play', 'Start workout', 'Begins right away', 'start-routine', a) : '') +
        W.sheetRow('share-outline', 'Share routine', '', 'rt-shared') + W.sheetRow('copy-outline', 'Duplicate routine', '', 'routine-dup', a) +
        W.sheetRow('archive-outline', 'Archive routine', 'Out of the way, history kept', 'routine-archive', a)) +
        (arch ? W.sheetRow('arrow-undo-outline', 'Restore routine', '', 'routine-restore', a) : '') +
        '<button class="opt danger" data-a="routine-delete" ' + a + '><span class="row-ico">' + ic('trash-outline', 20) + '</span><span class="grow"><div class="ot">Delete</div></span></button>' };
  };
  P2.A['routine-edit'] = function (el) { var id = el.getAttribute('data-id'); P2.sheet.closeAll(true); L.open('routineEdit', { id: id }); };
  P2.A['routine-dup'] = function (el) { var c = L.dupRoutine(el.getAttribute('data-id')); P2.sheet.closeAll(true); P2.render(); P2.toast({ title: 'Routine duplicated', sub: c.name, icon: 'copy' }); };
  P2.A['routine-archive'] = function (el) {
    var id = el.getAttribute('data-id'), undo = L.archiveRoutine(id); P2.sheet.closeAll(true); P2.render();
    P2.toast({ title: 'Routine archived', icon: 'archive', undo: function () { undo(); P2.render(); } });
  };
  P2.A['routine-restore'] = function (el) { L.restoreRoutine(el.getAttribute('data-id')); P2.sheet.closeAll(true); P2.render(); P2.toast({ title: 'Routine restored', icon: 'arrow-undo' }); };
  P2.A['routine-delete'] = function (el) {
    var id = el.getAttribute('data-id'), r = Dt.routine(id); P2.sheet.close();
    L.confirm({ title: 'Delete this routine?', body: r.name, label: 'Delete', danger: true, fn: function () {
      var undo = L.deleteRoutine(id); P2.sheet.closeAll(true);
      if (P2.view.name === 'routineEdit') L.back(); else P2.render();
      P2.toast({ title: 'Routine deleted', sub: r.name, icon: 'trash', undo: function () { undo(); P2.render(); } });
    } });
  };

  /* ---------------- Registry ---------------- */
  P2.registerScreen({
    id: 'routines', group: 'library', label: 'Routines',
    states: [
      { id: 'fixed', label: 'Fixed week (PPL plan)' }, { id: 'rotation', label: 'Rotation mode' }, { id: 'noplan', label: 'No weekly plan' }, { id: 'empty', label: 'No routines yet' },
      { id: 'templates', label: 'Ready-made plans sheet' }, { id: 'menu', label: 'Routine "..." menu' }, { id: 'day', label: 'Set day sheet' }, { id: 'group', label: 'Group menu' },
    ],
    enter: function (st) {
      L.land('routines', {}, st === 'noplan' ? 'noplan' : 'planned');
      if (st === 'rotation') L.st.mode = 'rotation';
      if (st === 'empty') { Dt.routines.length = 0; Dt.S.plan = {}; Dt.S.overrides = {}; L.st.plans = []; L.st.activePlan = null; L.st.rot.steps = []; }
      if (st === 'noplan') L.st.archived = [];
      if (st === 'fixed') { var r = Dt.routine('legs'); L.st.archived.push(JSON.parse(JSON.stringify({ id: 'old1', name: 'Arms finisher', family: 'pull', tone: '#FBCFE8', colorIdx: 5, group: null, items: [{ ex: 'bicep-curl', sets: 3, reps: 10, rule: { kind: 'linear' } }, { ex: 'tricep-pushdown', sets: 3, reps: 12, rule: { kind: 'linear' } }] }))); }
      P2.render();
      if (st === 'templates') P2.sheet.open('templates', {});
      if (st === 'menu') P2.sheet.open('routineMenu', { id: 'push' });
      if (st === 'day') P2.sheet.open('setDay', { i: 2 });
      if (st === 'group') P2.sheet.open('grpMenu', { g: 'PPL' });
    },
    ref: { imgs: [{ src: 'reference/07-routines.png', cap: 'Routines' }] },
    notes: {
      copied: ['Header with Import and Share; WEEKLY PLAN / ROTATION label with a Fixed week / Rotation toggle; seven day rows with the routine names joined by " + " or "Rest day", today highlighted, a "moved" marker.',
        'Day tap opens "Set {weekday}": Rest day, every routine with its group, multi-select hint, and "Back to the weekly plan" when the day was moved.', 'Saved plan chips (active one filled, tap again for Rename / Delete plan, "+ New plan" with Save this week / Start an empty week).',
        'Rotation: intro text, progress strip, "N of M done this round", step rows with letters or checks, rest steps, Add routines, Add a rest day, Start a new round, and the per-step menus.', 'YOUR ROUTINES as group cards (collapsible, "..." menu with move, reorder, rename, remove, delete) and an Archived fold; folder tiles with a Start workout link.',
        'Routine menu: Edit, Start, Share, Duplicate, Archive with Undo, Delete with a confirm. "NEW ROUTINE", "Ready-made plans" and "Import routines" at the bottom.'],
      changed: ['Folder tiles use our indigo / pastel palette and hairline cards; our own eight ready-made plans, written from our exercise catalogue.', 'Drag reorder is replaced by up / down buttons.', 'Rotation here is a self-contained view: Home still follows the fixed week.', 'Import, share and PDF are stub sheets and toasts.'],
    },
  });
})();
