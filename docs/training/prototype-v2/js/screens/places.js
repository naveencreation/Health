/* builder:profile - My places (study C section 7): gear per place, plate and dumbbell stock. The active place feeds the plate maths. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, esc = P2.esc, ic = P2.icon, PF = P2.pf, U = P2.u;
  var DB_KG = [1, 2, 2.5, 3, 4, 5, 6, 7, 7.5, 8, 9, 10, 12, 12.5, 14, 15, 16, 17.5, 18, 20, 22, 22.5, 24, 25, 26, 27.5, 28, 30, 32, 32.5, 34, 35, 36, 37.5, 40, 42.5, 45, 47.5, 50];
  var DB_LB = [5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
  function dbSizes() { return U.units() === 'lb' ? DB_LB : DB_KG; }
  function pl(id) { return Dt.place(id); }
  function changed() { Dt.applyCfg(); P2.render(); }

  function placeCard(p) {
    var on = Dt.activePlace === p.id, n = Dt.fitCount(p.gear), nPl = Object.keys(p.plates).filter(function (k) { return p.plates[k] > 0; }).length;
    var chips = Dt.GEAR.map(function (g) {
      var has = p.gear.indexOf(g) >= 0, lock = g === 'Bodyweight';
      return '<button class="pf-gear' + (has ? ' on' : '') + (lock ? ' lock' : '') + '" data-a="pf-gear" data-id="' + p.id + '" data-g="' + g + '"' + (lock ? ' disabled' : '') + ' aria-pressed="' + has + '">' + ic(lock || has ? 'checkmark' : 'add', 13) + g + '</button>';
    }).join('');
    return '<div class="card pf-place' + (on ? ' active' : '') + '"><div class="pf-plh"><button class="pf-sel' + (on ? ' on' : '') + '" data-a="pf-place-act" data-id="' + p.id + '" aria-label="' + (on ? 'Active place' : 'Train here') + '">' + (on ? ic('checkmark', 16) : '') + '</button>' +
      '<button class="pf-plt" data-a="pf-place-act" data-id="' + p.id + '"><b>' + esc(p.name) + '</b><span>' + (on ? 'You\'re here · ' + n + ' exercises here' : n + ' exercises here · tap to train here') + '</span></button>' +
      '<button class="round-btn sm" data-a="pf-place-rename" data-id="' + p.id + '" aria-label="Rename ' + esc(p.name) + '">' + ic('pencil', 15) + '</button><button class="round-btn sm" data-a="pf-place-del" data-id="' + p.id + '" aria-label="Delete ' + esc(p.name) + '">' + ic('trash-outline', 16) + '</button></div>' +
      PF.lbl('WHAT IS THERE') + '<div class="pf-gears">' + chips + '</div>' +
      (p.gear.indexOf('Barbell') >= 0 ? PF.row({ act: 'pf-plates-edit', attrs: 'data-id="' + p.id + '"', label: 'Plates and bar', value: nPl ? nPl + ' sizes' : 'Everything available', chev: true, cls: 'flat' }) : '') +
      (p.gear.indexOf('Dumbbell') >= 0 ? PF.row({ act: 'pf-db-edit', attrs: 'data-id="' + p.id + '"', label: 'Dumbbells', value: p.dumbbells.length ? p.dumbbells.length + ' sizes' : 'Everything available', chev: true, cls: 'flat' }) : '') + '</div>';
  }
  P2.routes.places = {
    chrome: 'full',
    render: function () {
      var a = Dt.activePlaceObj(), b;
      if (!Dt.places.length) {
        b = '<div class="card pf-train"><b>Train wherever you are</b><span>A place is a list of the kit you have there. Pick one to start and edit it later.</span><div class="pf-three">' +
          ['gym', 'home', 'outdoors'].map(function (k) { return '<button class="chip btnlike outline" data-a="pf-preset" data-k="' + k + '">' + ic(Dt.PRESETS[k].icon, 14) + Dt.PRESETS[k].name + '</button>'; }).join('') + '</div></div>';
      } else b = Dt.places.map(placeCard).join('');
      return PF.page(PF.hdr('MY PLACES', a ? 'Training at ' + a.name : 'Anywhere'), '<p class="pf-p">Say what you have in each place and the library only shows what you can actually do there.</p>' + b +
        '<button class="btn btn-primary btn-block" style="margin-top:12px" data-a="pf-place-new">' + ic('add', 18) + 'New place</button>');
    },
  };
  P2.A['pf-preset'] = function (el) { var pr = Dt.PRESETS[el.getAttribute('data-k')], p = Dt.makePlace(pr.name, pr.gear, pr.name === 'Gym'); Dt.activePlace = p.id; changed(); };
  P2.A['pf-place-act'] = function (el) { var id = el.getAttribute('data-id'); Dt.activePlace = Dt.activePlace === id ? null : id; changed(); };
  P2.A['pf-gear'] = function (el) {
    var p = pl(el.getAttribute('data-id')), g = el.getAttribute('data-g'), i = p.gear.indexOf(g);
    if (i >= 0) p.gear.splice(i, 1); else p.gear.push(g); changed();
  };
  P2.A['pf-place-new'] = function () { PF.prompt('New place', '', 'Home, gym, the park…', function (v) { var p = Dt.makePlace(v, ['Bodyweight'], false); Dt.activePlace = p.id; changed(); }, '', 30); };
  P2.A['pf-place-rename'] = function (el) { var p = pl(el.getAttribute('data-id')); PF.prompt('Rename place', p.name, 'Home, gym, the park…', function (v) { p.name = v; changed(); }, '', 30); };
  P2.A['pf-place-del'] = function (el) {
    var p = pl(el.getAttribute('data-id'));
    PF.confirm('Delete place', 'Only the place goes. Your exercises and sessions stay.', 'Delete', function () { Dt.places = Dt.places.filter(function (x) { return x.id !== p.id; }); if (Dt.activePlace === p.id) Dt.activePlace = null; changed(); });
  };

  /* ---- Plates and bar ---- */
  P2.A['pf-plates-edit'] = function (el) { P2.sheet.open('pf-plateedit', { id: el.getAttribute('data-id') }); };
  P2.sheetDefs['pf-plateedit'] = function (p) {
    var pp = pl(p.id), sizes = U.plates(), any = !Object.keys(pp.plates).some(function (k) { return pp.plates[k] > 0; }), step = U.units() === 'lb' ? 5 : 2.5;
    return { title: esc(pp.name) + ': plates and bar', sub: 'Pairs you own. Leave it empty if you have everything.', cls: 'tall', body:
      PF.group([PF.row({ label: 'BAR WEIGHT', right: '<span class="pf-step"><button data-a="pf-bar-d" data-id="' + p.id + '" data-d="' + -step + '" aria-label="Lighter bar">' + ic('remove', 18) + '</button><span class="v">' + PF.nfmt(pp.bar) + ' ' + U.units() + '</span><button data-a="pf-bar-d" data-id="' + p.id + '" data-d="' + step + '" aria-label="Heavier bar">' + ic('add', 18) + '</button></span>' })]) +
      PF.lbl('PAIRS') + PF.group(sizes.map(function (s) {
        var n = pp.plates[s] || 0;
        return PF.row({ label: PF.nfmt(s) + ' ' + U.units(), right: '<span class="pf-step"><button data-a="pf-pair" data-id="' + p.id + '" data-s="' + s + '" data-d="-1" aria-label="Fewer ' + s + '">' + ic('remove', 18) + '</button><span class="v">' + (any ? 'Any' : n) + '</span><button data-a="pf-pair" data-id="' + p.id + '" data-s="' + s + '" data-d="1" aria-label="More ' + s + '">' + ic('add', 18) + '</button></span>' });
      })) + '<button class="pf-link" data-a="pf-plates-clear" data-id="' + p.id + '">Everything available</button>', foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  };
  P2.A['pf-bar-d'] = function (el) { var p = pl(el.getAttribute('data-id')); p.bar = Math.max(1, Math.min(U.units() === 'lb' ? 130 : 60, p.bar + (+el.getAttribute('data-d')))); Dt.applyCfg(); PF.tool = {}; P2.render(); };
  P2.A['pf-pair'] = function (el) {
    var p = pl(el.getAttribute('data-id')), s = el.getAttribute('data-s'), d = +el.getAttribute('data-d');
    if (!Object.keys(p.plates).some(function (k) { return p.plates[k] > 0; })) { p.plates = {}; U.plates().forEach(function (x) { p.plates[x] = 2; }); }
    var n = Math.max(0, Math.min(20, (p.plates[s] || 0) + d));
    if (n === 0) delete p.plates[s]; else p.plates[s] = n;
    PF.tool = {}; P2.render();
  };
  P2.A['pf-plates-clear'] = function (el) { pl(el.getAttribute('data-id')).plates = {}; PF.tool = {}; P2.render(); };

  /* ---- Dumbbells ---- */
  P2.A['pf-db-edit'] = function (el) { P2.sheet.open('pf-dbedit', { id: el.getAttribute('data-id') }); };
  P2.sheetDefs['pf-dbedit'] = function (p) {
    var pp = pl(p.id), sizes = dbSizes().concat(pp.dumbbells.filter(function (x) { return dbSizes().indexOf(x) < 0; })).sort(function (a, b) { return a - b; });
    return { title: esc(pp.name) + ': dumbbells', sub: 'The weight of one dumbbell. Progression and the + and − buttons will only land on these here.', cls: 'tall',
      body: '<div class="pf-pills">' + sizes.map(function (s) { return '<button class="pf-pill' + (pp.dumbbells.indexOf(s) >= 0 ? ' on' : '') + '" data-a="pf-db" data-id="' + p.id + '" data-s="' + s + '" aria-pressed="' + (pp.dumbbells.indexOf(s) >= 0) + '">' + PF.nfmt(s) + '</button>'; }).join('') +
        '<button class="pf-pill" data-a="pf-db-other" data-id="' + p.id + '">' + ic('add', 13) + 'Another weight</button></div><button class="pf-link" data-a="pf-db-clear" data-id="' + p.id + '">Everything available</button>',
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  };
  P2.A['pf-db'] = function (el) { var p = pl(el.getAttribute('data-id')), s = +el.getAttribute('data-s'), i = p.dumbbells.indexOf(s); if (i >= 0) p.dumbbells.splice(i, 1); else p.dumbbells.push(s); p.dumbbells.sort(function (a, b) { return a - b; }); P2.render(); };
  P2.A['pf-db-clear'] = function (el) { pl(el.getAttribute('data-id')).dumbbells = []; P2.render(); };
  P2.A['pf-db-other'] = function (el) {
    var p = pl(el.getAttribute('data-id'));
    P2.sheet.open('pf-num', { title: 'Another weight', path: '', u: '', min: 0.5, max: 150, step: 0.5, unit: U.units(), v: 10, set: function (v) { if (p.dumbbells.indexOf(v) < 0) p.dumbbells.push(v); p.dumbbells.sort(function (a, b) { return a - b; }); P2.render(); } });
  };

  P2.registerScreen({
    id: 'places', group: 'profile', label: 'Places',
    states: [{ id: 'list', label: 'Places' }, { id: 'empty', label: 'Empty (no places)' }, { id: 'plates', label: 'Plates and bar sheet' }, { id: 'dumbbells', label: 'Dumbbells sheet' }],
    enter: function (st) {
      PF.enter(st === 'empty' ? 'first' : 'planned'); PF.open('places', {}, { reset: true });
      var g = Dt.places[0]; if (st === 'plates' && g) P2.sheet.open('pf-plateedit', { id: g.id }); if (st === 'dumbbells' && g) { if (g.gear.indexOf('Dumbbell') < 0) g.gear.push('Dumbbell'); P2.sheet.open('pf-dbedit', { id: g.id }); }
    },
    ref: { imgs: [{ src: 'reference/10-places.png', cap: 'My places' }] },
    notes: {
      copied: ['Header MY PLACES with "Training at {name}" (or Anywhere) and the intro line; one card per place with the round selector, name, "You\'re here · n exercises here", rename and delete.', 'WHAT IS THERE chips (Bodyweight locked on), Plates and bar row when Barbell is on, Dumbbells row when Dumbbell is on, New place button, empty state with Gym / Home / Outdoors presets.', 'Plates sheet: bar weight, pairs per plate size with 0 removing a size, Everything available. Dumbbell sheet: size chips, Another weight, Everything available.', 'Tapping the active place again returns to Anywhere.'],
      changed: ['Light cards with a coloured outline on the active place instead of the dark glow.', 'Exercise counts come from our own catalogue (equipment match, custom exercises always fit).', 'The plate calculator and the 1RM shortcut read the active place\'s bar and plate stock from here.'],
    },
  });
})();
