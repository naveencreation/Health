/* Library (study B section 3): search, "By area", filters sheet, grouped list, create / edit exercise sheet. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, L = P2.L, esc = P2.esc, ic = P2.icon, W = P2.W;

  /* ---------------- filtering ---------------- */
  function inRoutine(id) { return Dt.routines.some(function (r) { return r.items.some(function (i) { return i.ex === id; }); }); }
  L.libFilter = function (f, ignoreArchive) {
    var q = f.q.trim().toLowerCase();
    return Dt.exercises.filter(function (e) {
      var arch = !!L.st.archivedEx[e.id];
      if (!ignoreArchive && (f.archived ? !arch : arch)) return false;
      if (q && e.name.toLowerCase().indexOf(q) < 0 && Dt.muscleLabel(e.p).toLowerCase().indexOf(q) < 0 && !e.aliases.some(function (a) { return a.toLowerCase().indexOf(q) >= 0; })) return false;
      if (f.fav && !Dt.S.favs[e.id]) return false;
      if (f.muscle && e.p !== f.muscle && e.s.indexOf(f.muscle) < 0) return false;
      if (f.zone) { var z = L.zone(f.zone); if (!z.m.some(function (m) { return e.p === m || e.s.indexOf(m) >= 0; })) return false; }
      if (f.type && L.typeOf(e) !== f.type) return false;
      if (f.equip && e.equipment !== f.equip) return false;
      if (f.level && e.level !== f.level) return false;
      if (f.noKit && !L.noKit(e)) return false;
      if (f.mine && !e.custom) return false;
      if (f.inRoutines && !inRoutine(e.id)) return false;
      return true;
    });
  };
  function sheetCount(f) { return ['type', 'equip', 'level', 'noKit', 'mine', 'inRoutines', 'archived'].filter(function (k) { return !!f[k]; }).length; }
  function anyFilter(f) { return sheetCount(f) || f.fav || f.zone || f.muscle || f.q.trim(); }
  function areaLabel(f) { return f.muscle ? Dt.muscleLabel(f.muscle) : f.zone ? L.zone(f.zone).label : 'By area'; }

  function groups(list, f) {
    var by = {};
    list.forEach(function (e) { (by[e.p] = by[e.p] || []).push(e); });
    var want = f.muscle ? [f.muscle] : f.zone ? L.zone(f.zone).m : [];
    return L.MUSCLE_ORDER.filter(function (m) { return by[m]; }).sort(function (a, b) {
      var wa = want.indexOf(a) >= 0 ? 0 : 1, wb = want.indexOf(b) >= 0 ? 0 : 1;
      return wa - wb || L.MUSCLE_ORDER.indexOf(a) - L.MUSCLE_ORDER.indexOf(b);
    }).map(function (m) { return { m: m, list: by[m] }; });
  }

  function row(e) {
    var fav = !!Dt.S.favs[e.id];
    return '<div class="lrow"><button class="lrow-main" data-a="open-exercise" data-lp="ex-preview" data-id="' + e.id + '">' + W.art(e.id, 52, { static: true }) +
      '<span class="grow"><span class="nm">' + esc(e.name) + '</span><span class="ls">' + esc(e.equipment + ' · ' + e.level) + (e.custom ? ' · Yours' : '') + '</span></span></button>' +
      '<button class="lrow-star' + (fav ? ' on' : '') + '" data-a="lib-star" data-id="' + e.id + '" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Remove ' : 'Favourite ') + esc(e.name) + '">' + ic(fav ? 'star' : 'star-outline', 22) + '</button></div>';
  }
  function listHtml() {
    var f = L.st.lib, list = L.libFilter(f);
    if (!list.length) {
      if (f.fav && !f.q && !f.zone && !f.muscle && sheetCount(f) === 0) return L.empty('star-outline', 'No favourites yet', 'Tap the star on an exercise to keep it here.');
      return L.empty('search', 'No exercises found', 'Try a different search or clear your filters.', '<button class="btn btn-muted pill-btn" data-a="lib-clear">Clear filters</button>' + (f.q.trim() ? '<button class="pill-link" data-a="lib-create">Create "' + esc(f.q.trim()) + '"</button>' : ''));
    }
    return groups(list, f).map(function (g) {
      return '<div class="lgroup-h"><span>' + esc(Dt.muscleLabel(g.m).toUpperCase()) + '</span><i>' + g.list.length + '</i></div><div class="card lgroup">' + g.list.map(row).join('') + '</div>';
    }).join('');
  }

  function chipsHtml() {
    var f = L.st.lib, n = sheetCount(f), favCount = Object.keys(Dt.S.favs).filter(function (id) { return Dt.ex[id]; }).length;
    function x(label, key) { return '<span class="chip on rm">' + esc(label) + '<button data-a="lib-rm" data-k="' + key + '" aria-label="Remove ' + esc(label) + '">' + ic('close', 14) + '</button></span>'; }
    var h = '<button class="chip btnlike ' + (f.zone || f.muscle ? 'on' : 'outline') + '" data-a="lib-area">' + esc(areaLabel(f)) + ' ' + ic('chevron-down', 13) + '</button>' +
      '<button class="chip btnlike ' + (n ? 'on' : 'outline') + '" data-a="lib-filters">' + ic('options-outline', 14) + ' Filters' + (n ? ' · ' + n : '') + '</button>';
    if (f.type) h += x(f.type, 'type');
    if (f.noKit) h += x('No kit', 'noKit');
    if (f.equip) h += x(f.equip, 'equip');
    if (f.level) h += x(f.level, 'level');
    if (f.mine) h += x('Created by you', 'mine');
    if (f.inRoutines) h += x('In your routines', 'inRoutines');
    if (f.archived) h += x('Archived', 'archived');
    h += '<button class="chip btnlike ' + (f.fav ? 'on' : 'outline') + '" data-a="lib-fav" aria-pressed="' + f.fav + '">' + ic(f.fav ? 'star' : 'star-outline', 14) + ' Favourites' + (favCount ? ' · ' + favCount : '') + '</button>';
    if (anyFilter(f) && !(f.q.trim() && !sheetCount(f) && !f.fav && !f.zone && !f.muscle)) h += '<button class="chip btnlike outline" data-a="lib-clear">Clear filters</button>';
    return h;
  }
  function subtitle() { var n = L.libFilter(L.st.lib).length, all = Dt.exercises.length; return n === all ? all + ' exercises in your library' : n + ' of ' + all + ' exercises'; }

  P2.routes.library = {
    chrome: 'tab',
    render: function () {
      var f = L.st.lib, n = sheetCount(f);
      return '<div class="lib-head" id="lib-head"><div class="lib-title"><div class="grow"><h1>Exercises</h1><div class="lib-sub" id="lib-sub">' + esc(subtitle()) + '</div></div>' +
        '<button class="round-btn fold-only" data-a="lib-focus-search" aria-label="Search exercises">' + ic('search', 20) + '</button>' +
        '<button class="round-btn fold-only fbadge" data-a="lib-filters" aria-label="Filters">' + ic('options-outline', 20) + (n ? '<i>' + n + '</i>' : '') + '</button>' +
        '<button class="round-btn" data-a="lib-create" aria-label="New exercise">' + ic('add', 24) + '</button></div>' +
        '<label class="search-box lib-search">' + ic('search', 20) + '<input id="lib-q" type="text" placeholder="Search exercises" value="' + esc(f.q) + '" data-i="lib-search" aria-label="Search exercises"/>' +
        (f.q ? '<button data-a="lib-clear-q" aria-label="Clear search" style="display:inline-flex;min-width:32px;min-height:32px;align-items:center;justify-content:center">' + ic('close-circle', 18) + '</button>' : '') + '</label>' +
        '<div class="hscroll lib-chips" id="lib-chips">' + chipsHtml() + '</div></div>' +
        '<div class="scroll lib-scroll" id="lib-scroll"><div id="lib-list">' + listHtml() + '</div></div>' +
        '<button class="round-btn totop" id="lib-top" data-a="lib-top" aria-label="Back to top" hidden>' + ic('arrow-up', 20) + '</button>';
    },
    after: function (el) {
      var sc = el.querySelector('#lib-scroll'), head = el.querySelector('#lib-head'), top = el.querySelector('#lib-top');
      if (!sc) return;
      function upd() {
        var y = sc.scrollTop, folded = head.classList.contains('folded');
        if (!folded && y > 90) head.classList.add('folded'); else if (folded && y < 20) head.classList.remove('folded');
        top.hidden = y < 500;
      }
      sc.addEventListener('scroll', upd);
      upd();
    },
  };
  P2.routeScreen.library = function () { return { id: 'library' }; };

  function refreshList() {
    var l = document.querySelector('#lib-list'), s = document.querySelector('#lib-sub'), c = document.querySelector('#lib-chips');
    if (l) l.innerHTML = listHtml(); if (s) s.textContent = subtitle(); if (c) c.innerHTML = chipsHtml();
  }
  P2.I['lib-search'] = function (el) { L.st.lib.q = el.value; refreshList(); };
  P2.A['lib-clear-q'] = function () { L.st.lib.q = ''; P2.render(); };
  P2.A['lib-focus-search'] = function () {
    var sc = document.querySelector('#lib-scroll'); if (sc) sc.scrollTop = 0;
    setTimeout(function () { var i = document.querySelector('#lib-q'); if (i) i.focus(); }, 40);
  };
  P2.A['lib-top'] = function () { var sc = document.querySelector('#lib-scroll'); if (sc) sc.scrollTo ? sc.scrollTo({ top: 0, behavior: P2.reducedMotion ? 'auto' : 'smooth' }) : (sc.scrollTop = 0); };
  P2.A['lib-star'] = function (el) { var id = el.getAttribute('data-id'); if (Dt.S.favs[id]) delete Dt.S.favs[id]; else Dt.S.favs[id] = 1; P2.render(); };
  P2.A['lib-fav'] = function () { L.st.lib.fav = !L.st.lib.fav; P2.render(); };
  P2.A['lib-rm'] = function (el) { var k = el.getAttribute('data-k'); L.st.lib[k] = (k === 'noKit' || k === 'mine' || k === 'inRoutines' || k === 'archived') ? false : null; P2.render(); };
  P2.A['lib-clear'] = function () {
    var f = L.st.lib; f.q = ''; f.fav = false; f.zone = f.muscle = f.type = f.equip = f.level = null; f.noKit = f.mine = f.inRoutines = f.archived = false;
    P2.sheet.closeAll(true); P2.render();
  };
  P2.A['lib-area'] = function () { P2.sheet.open('libArea', {}); };
  P2.A['lib-filters'] = function () { P2.sheet.open('libFilters', {}); };
  P2.A['lib-create'] = function () { L.openForm({ name: L.st.lib.q.trim() }); };

  /* ---------------- By area sheet ---------------- */
  P2.sheetDefs.libArea = function () {
    var f = L.st.lib, base = Dt.exercises.filter(function (e) { return !L.st.archivedEx[e.id]; });
    function cnt(ms) { return base.filter(function (e) { return ms.some(function (m) { return e.p === m || e.s.indexOf(m) >= 0; }); }).length; }
    function card(label, n, attrs, on) { return '<button class="area-card' + (on ? ' on' : '') + '" data-a="area-pick" ' + attrs + '><b>' + esc(label) + '</b><span>' + n + (n === 1 ? ' exercise' : ' exercises') + '</span></button>'; }
    var h = '';
    L.ZONES.forEach(function (z) {
      if (z.m.length === 1) h += '<div class="area-grid one">' + card(z.label, cnt(z.m), 'data-z="' + z.id + '"', f.zone === z.id && !f.muscle) + '</div>';
      else h += '<div class="area-h"><span>' + esc(z.label.toUpperCase()) + '</span><button data-a="area-pick" data-z="' + z.id + '">All · ' + cnt(z.m) + '</button></div><div class="area-grid">' +
        z.m.map(function (m) { return card(Dt.muscleLabel(m), cnt([m]), 'data-m="' + m + '"', f.muscle === m); }).join('') + '</div>';
    });
    return { title: 'By area', body: h, cls: 'tall', foot: f.zone || f.muscle ? '<button class="btn btn-ghost btn-block" data-a="area-pick" data-z="">Clear area</button>' : '' };
  };
  P2.A['area-pick'] = function (el) {
    var f = L.st.lib, z = el.getAttribute('data-z'), m = el.getAttribute('data-m');
    f.zone = z || null; f.muscle = m || null; P2.sheet.closeAll(true); P2.render();
  };

  /* ---------------- Filters sheet ---------------- */
  function togg(key, val) { var f = L.st.lib; f[key] = f[key] === val ? null : val; }
  P2.A['flt-set'] = function (el) { var k = el.getAttribute('data-k'), v = el.getAttribute('data-v'), f = L.st.lib; if (k === 'noKit') f.noKit = !f.noKit; else if (k === 'mine' || k === 'inRoutines') f[k] = !f[k]; else if (k === 'archived') { f.archived = !f.archived; } else togg(k, v); P2.sheet.render(); refreshBehind(); };
  function refreshBehind() { refreshList(); }
  P2.sheetDefs.libFilters = function () {
    var f = L.st.lib, n = L.libFilter(f).length, mineN = Dt.exercises.filter(function (e) { return e.custom; }).length, archN = Object.keys(L.st.archivedEx).filter(function (k) { return L.st.archivedEx[k]; }).length;
    function chips(k, list) { return '<div class="chips">' + list.map(function (v) { return L.chip(v, f[k] === v, 'flt-set', 'data-k="' + k + '" data-v="' + v + '"'); }).join('') + '</div>'; }
    var show = '';
    if (mineN) show += L.chip('Created by you', f.mine, 'flt-set', 'data-k="mine"');
    if (Dt.routines.length) show += L.chip('In your routines', f.inRoutines, 'flt-set', 'data-k="inRoutines"');
    if (archN) show += L.chip('Archived · ' + archN, f.archived, 'flt-set', 'data-k="archived"');
    return {
      title: 'Filters', cls: 'tall',
      body: '<div class="sec-lbl" style="margin-top:4px">Type</div>' + chips('type', L.TYPES) +
        '<div class="sec-lbl">Equipment</div><div class="chips">' + L.chip('No kit', f.noKit, 'flt-set', 'data-k="noKit"') + L.EQUIP.map(function (v) { return L.chip(v, f.equip === v, 'flt-set', 'data-k="equip" data-v="' + v + '"'); }).join('') + '</div>' +
        '<div class="sec-lbl">Level</div>' + chips('level', L.LEVELS) + (show ? '<div class="sec-lbl">Show</div><div class="chips">' + show + '</div>' : ''),
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">' + n + (n === 1 ? ' exercise' : ' exercises') + ' in your library</button>' +
        '<button class="btn-danger-link" style="align-self:center" data-a="lib-clear-sheet">Clear filters</button>',
    };
  };
  P2.A['lib-clear-sheet'] = function () { var f = L.st.lib; f.type = f.equip = f.level = null; f.noKit = f.mine = f.inRoutines = f.archived = false; P2.sheet.render(); refreshBehind(); };

  /* ---------------- Create / edit exercise sheet ---------------- */
  var MORE_EQUIP_FROM = 6;
  L.openForm = function (o) {
    o = o || {};
    var e = o.id ? Dt.ex[o.id] : null, src = e || o.copyOf || null;
    L.st.draft = {
      id: e ? e.id : null, then: o.then || null, name: o.name !== undefined ? o.name : src ? (o.copyOf ? src.name + ' (copy)' : src.name) : '', err: false,
      logBy: src ? (src.logBy === 'weight' ? 'weight' : src.logBy === 'dist' ? 'dist' : src.type === 'time' ? 'time' : src.type === 'reps' ? 'weight' : 'weight') : 'weight',
      muscle: src ? src.p : (o.muscle || 'chest'), s: src ? src.s.slice() : [], equip: src ? src.equipment : 'Dumbbell', level: src ? src.level : 'Intermediate',
      etype: src ? L.typeOf(src) : 'Strength', steps: src ? (src.steps || []).join('\n') : '', aliases: src ? (src.aliases || []).join(', ') : '', adv: !!(o.id && src && (src.s.length || (src.steps || []).length)),
      moreEq: false, zone: null,
    };
    P2.sheet.open('exForm', {});
  };
  var DR = function () { return L.st.draft; };
  P2.I['xf-name'] = function (el) { DR().name = el.value; if (DR().err && el.value.trim()) { DR().err = false; var m = document.querySelector('#xf-err'); if (m) m.remove(); el.classList.remove('bad'); } };
  P2.I['xf-steps'] = function (el) { DR().steps = el.value; };
  P2.I['xf-alias'] = function (el) { DR().aliases = el.value; };
  P2.A['xf-logby'] = function (el) { DR().logBy = el.getAttribute('data-v'); P2.sheet.render(); };
  P2.A['xf-zone'] = function (el) { DR().zone = el.getAttribute('data-z'); P2.sheet.render(); };
  P2.A['xf-muscle'] = function (el) { var d = DR(), m = el.getAttribute('data-m'); d.muscle = m; d.s = d.s.filter(function (x) { return x !== m; }); P2.sheet.render(); };
  P2.A['xf-equip'] = function (el) { DR().equip = el.getAttribute('data-v'); P2.sheet.render(); };
  P2.A['xf-moreeq'] = function () { DR().moreEq = !DR().moreEq; P2.sheet.render(); };
  P2.A['xf-newgear'] = function () {
    L.prompt({ title: 'New gear', hint: 'Landmine, sled, trap bar...', label: 'Add', fn: function (v) { L.st.gear = L.st.gear || []; if (L.st.gear.indexOf(v) < 0) L.st.gear.push(v); DR().equip = v; DR().moreEq = true; P2.sheet.render(); } });
  };
  P2.A['xf-adv'] = function () { DR().adv = !DR().adv; P2.sheet.render(); };
  P2.A['xf-sec'] = function (el) { var d = DR(), m = el.getAttribute('data-m'), i = d.s.indexOf(m); if (i >= 0) d.s.splice(i, 1); else d.s.push(m); P2.sheet.render(); };
  P2.A['xf-level'] = function (el) { DR().level = el.getAttribute('data-v'); P2.sheet.render(); };
  P2.A['xf-etype'] = function (el) { DR().etype = el.getAttribute('data-v'); P2.sheet.render(); };
  P2.A['xf-media'] = function () { P2.toast({ title: 'Media picker', sub: 'An image, GIF or video would attach here', icon: 'image-outline' }); };
  P2.A['xf-save'] = function () {
    var d = DR();
    if (!d.name.trim()) {
      d.err = true; P2.sheet.render();
      var i = document.querySelector('[data-i="xf-name"]'); if (i) { i.classList.add('bad', 'shake'); i.focus(); }
      return;
    }
    var type = d.logBy === 'weight' ? 'weight' : 'time', steps = d.steps.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    var al = d.aliases.split(',').map(function (x) { return x.trim(); }).filter(Boolean), e;
    var fields = { name: d.name.trim(), type: type, logBy: d.logBy, equipment: d.equip, p: d.muscle, s: d.s.slice(), level: d.level, etype: d.etype, steps: steps, aliases: al };
    if (d.id) { e = Dt.ex[d.id]; for (var k in fields) e[k] = fields[k]; }
    else {
      e = { id: 'custom-' + L.uid('e'), rest: 90, jump: 2.5, art: false, custom: true, compound: false };
      for (var k2 in fields) e[k2] = fields[k2];
      Dt.exercises.push(e); Dt.ex[e.id] = e;
    }
    var then = d.then, edit = !!d.id;
    L.st.draft = null; P2.sheet.close(); P2.render();
    P2.toast({ title: edit ? 'Changes saved' : 'Exercise created', sub: e.name, icon: 'checkmark-circle' });
    if (then) then(e);
  };
  P2.sheetDefs.exForm = function () {
    var d = DR(), edit = !!d.id, zone = d.zone || (L.ZONES.filter(function (z) { return z.m.indexOf(d.muscle) >= 0; })[0] || L.ZONES[0]).id;
    var eqAll = L.EQUIP.concat(L.st.gear || []), eqShown = d.moreEq ? eqAll : eqAll.slice(0, MORE_EQUIP_FROM);
    if (eqShown.indexOf(d.equip) < 0) eqShown = eqShown.concat([d.equip]);
    function tile(v, icon, t, s) { return '<button class="logby' + (d.logBy === v ? ' on' : '') + '" data-a="xf-logby" data-v="' + v + '" aria-pressed="' + (d.logBy === v) + '">' + ic(icon, 20) + '<b>' + t + '</b><span>' + s + '</span></button>'; }
    var adv = '';
    if (d.adv) {
      adv = '<div class="sec-lbl">Secondary muscles</div><div class="chips">' + L.MUSCLE_ORDER.filter(function (m) { return m !== d.muscle; }).map(function (m) { return L.chip(Dt.muscleLabel(m), d.s.indexOf(m) >= 0, 'xf-sec', 'data-m="' + m + '"'); }).join('') + '</div>' +
        '<div class="sec-lbl">Level</div>' + L.seg(L.LEVELS.map(function (v) { return [v, v]; }), d.level, 'xf-level', 'v') +
        '<div class="sec-lbl">Type</div><div class="chips">' + L.TYPES.map(function (v) { return L.chip(v, d.etype === v, 'xf-etype', 'data-v="' + v + '"'); }).join('') + '</div>' +
        (d.etype === 'Cardio' ? '<p class="hint" style="margin-top:6px">Cardio doesn\'t add to your weekly sets per muscle.</p>' : '') +
        '<div class="sec-lbl">How to (optional)</div><textarea class="txt-area" data-i="xf-steps" rows="4" placeholder="One step per line" aria-label="How to">' + esc(d.steps) + '</textarea>' +
        '<div class="sec-lbl">Also called (optional)</div><input class="txt-input" data-i="xf-alias" placeholder="Separate names with commas" value="' + esc(d.aliases) + '" aria-label="Also called"/>';
    }
    return {
      title: edit ? 'Edit exercise' : 'New exercise', sub: 'Only the name is required. The rest helps, but you can add it later.', cls: 'tall',
      body: '<input class="txt-input' + (d.err ? ' bad' : '') + '" data-i="xf-name" placeholder="Name, like Cable crossover" maxlength="60" value="' + esc(d.name) + '" aria-label="Exercise name"/>' + (d.err ? '<div class="field-err" id="xf-err">Give it a name</div>' : '') +
        '<div class="sec-lbl">Log by</div><div class="logby-row">' + tile('weight', 'barbell-outline', 'Reps & weight', 'Sets of reps') + tile('time', 'timer-outline', 'Time', 'Holds, planks') + tile('dist', 'walk-outline', 'Distance & time', 'Runs, rows') + '</div>' +
        '<div class="sec-lbl">Muscle</div><div class="chips">' + L.ZONES.map(function (z) { return L.chip(z.label, zone === z.id, 'xf-zone', 'data-z="' + z.id + '"'); }).join('') + '</div>' +
        '<div class="chips" style="margin-top:8px">' + L.zone(zone).m.map(function (m) { return L.chip(Dt.muscleLabel(m), d.muscle === m, 'xf-muscle', 'data-m="' + m + '"'); }).join('') + '</div>' +
        '<div class="sec-lbl">Equipment</div><div class="chips">' + eqShown.map(function (v) { return L.chip(v, d.equip === v, 'xf-equip', 'data-v="' + esc(v) + '"'); }).join('') +
        '<button class="chip btnlike outline" data-a="xf-newgear">' + ic('add', 14) + ' New</button>' + (!d.moreEq && eqAll.length > MORE_EQUIP_FROM ? '<button class="chip btnlike outline" data-a="xf-moreeq">+' + (eqAll.length - MORE_EQUIP_FROM) + ' more</button>' : '') + '</div>' +
        '<button class="adv-toggle" data-a="xf-adv" aria-expanded="' + d.adv + '"><span>ADVANCED</span>' + ic(d.adv ? 'chevron-up' : 'chevron-down', 16) + '</button>' + adv +
        '<div class="sec-lbl">Demo</div><button class="row-btn" data-a="xf-media"><span class="row-ico">' + ic('image-outline', 20) + '</span><span class="grow"><div class="rb-t">Add media</div><div class="rb-s">Image, GIF or video</div></span></button>',
      foot: '<button class="btn btn-primary btn-block" data-a="xf-save">' + (edit ? 'Save changes' : 'Add exercise') + '</button>',
    };
  };

  /* ---------------- Registry ---------------- */
  P2.registerScreen({
    id: 'library', group: 'library', label: 'Library',
    states: [
      { id: 'all', label: 'All exercises' }, { id: 'filtered', label: 'Legs · Barbell filters' }, { id: 'favs', label: 'Favourites only' },
      { id: 'empty', label: 'No results' }, { id: 'nofav', label: 'No favourites yet' }, { id: 'filters', label: 'Filters sheet open' }, { id: 'area', label: 'By area sheet open' }, { id: 'create', label: 'New exercise sheet' },
    ],
    enter: function (st) {
      L.land('library', {});
      var f = L.st.lib;
      if (st === 'filtered') { f.zone = 'legs'; f.equip = 'Barbell'; }
      else if (st === 'favs') f.fav = true;
      else if (st === 'nofav') { f.fav = true; Dt.S.favs = {}; }
      else if (st === 'empty') f.q = 'zzzz';
      P2.render();
      if (st === 'filters') P2.sheet.open('libFilters', {});
      if (st === 'area') P2.sheet.open('libArea', {});
      if (st === 'create') L.openForm({});
    },
    ref: { imgs: [{ src: 'reference/06-library.png', cap: 'Library' }, { src: 'reference/store-05-library.jpg', cap: 'Store shot' }] },
    notes: {
      copied: ['Header title + live count, "+" for a new exercise, full-width search; the search folds into round search and filter buttons (with a count badge) once you scroll.', 'Chip row order: By area, Filters (with count), removable active chips, Favourites (with count), Clear filters.',
        'List grouped by primary muscle with an all-caps header and count, one rounded card per group, 52px art, name, "Equipment · Level" and a star.', 'Filters sheet (Type, Equipment with No kit, Level, Show) with a live "N exercises in your library" button; By area sheet with zone cards and muscle cards plus counts.',
        'New / edit exercise sheet: required name with red hint, Log by tiles, zone then muscle chips, equipment with New and +more, collapsible Advanced, Demo media row.', 'Empty copy for no results and for no favourites; Back to top after scrolling.'],
      changed: ['Our own line art, 10px hairline cards and indigo selected chips instead of the dark soft cards.', 'Our 42-exercise catalogue instead of ~470, so lists are short; levels come from our data.', 'Long-press on a row opens the same preview sheet used in Train.', 'Media attach is a stub toast.'],
    },
  });
})();

/* Train step 2 "+" now opens the full exercise form and adds the result to the picks. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, L = P2.L;
  P2.A['create-ex'] = function () {
    var t = Dt.S.train;
    L.openForm({
      name: (t && t.search) || '', muscle: (t && t.selected[0]) || 'chest',
      then: function (e) { if (t) { t.picks.push(e.id); t.suggested.unshift(e.id); t.search = ''; P2.render(); } },
    });
  };
})();
