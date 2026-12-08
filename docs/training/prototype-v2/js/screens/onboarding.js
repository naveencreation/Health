/* builder:profile - First-run onboarding (study C section 1): welcome + 6 steps (+ optional speed step), ending in Home. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, esc = P2.esc, ic = P2.icon, PF = P2.pf, U = P2.u, P = window.P;
  var STEPS = ['welcome', 'name', 'photo', 'units', 'body', 'goal', 'place', 'speed'];

  function fresh() {
    return { page: 0, slow: false, anim: null, name: '', photo: false, sex: 'male', age: 28, height: 175, weight: 75, goal: 4,
      places: { gym: true, home: false, outdoors: false }, gear: { gym: Dt.PRESETS.gym.gear.slice(), home: Dt.PRESETS.home.gear.slice(), outdoors: Dt.PRESETS.outdoors.gear.slice() }, blur: true, anim2: true };
  }
  P2.startFirstRun = function (page) {
    P2.sheet.closeAll(true); Dt.scenario('first'); PF.ob = fresh(); PF.stack.length = 0; PF.tool = {};
    if (page) PF.ob.page = page;
    PF.ob.slow = page === 7;
    P2.go('onboarding', {}, { anim: 'fade' });
  };
  function total() { return PF.ob.slow ? 8 : 7; }
  function kicker(i) { return '<div class="ob-k">STEP ' + i + ' OF ' + (total() - 1) + '</div>'; }
  function tpl(i, title, why, hero, ctl) { return '<div class="ob-pg">' + (hero ? '<div class="ob-hero">' + hero + '</div>' : '') + kicker(i) + '<h1>' + esc(title) + '</h1><p class="ob-why">' + esc(why) + '</p>' + (ctl || '') + '</div>'; }
  function fig() { try { return P.components.bodyMap({ sex: PF.ob.sex, side: 'front', mode: 'select', selected: [], heightPx: 190 }); } catch (e) { return ic('body-outline', 90); } }
  function ringSvg(goal) {
    var cx = 90, cy = 90, r = 76, out = '', n = 7, seg = 360 / n, gap = 12;
    function pt(a) { var rad = (a - 90) * Math.PI / 180; return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]; }
    for (var i = 0; i < n; i++) {
      var a0 = i * seg + gap / 2, a1 = (i + 1) * seg - gap / 2, p0 = pt(a0), p1 = pt(a1);
      out += '<path d="M' + p0[0].toFixed(1) + ' ' + p0[1].toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + '" fill="none" stroke="' + (i < goal ? 'var(--training)' : 'var(--surface-high)') + '" stroke-width="12" stroke-linecap="round" style="transition:stroke var(--dur-fade) var(--ease)"/>';
    }
    return '<div class="ob-ring"><svg viewBox="0 0 180 180" width="180" height="180" aria-hidden="true">' + out + '</svg><div class="ob-ringc"><b>' + goal + '</b><span>' + (goal === 1 ? 'SESSION A WEEK' : 'SESSIONS A WEEK') + '</span></div></div>';
  }
  function ob() { return PF.ob; }
  function unionGear() { var g = []; ['gym', 'home', 'outdoors'].forEach(function (k) { if (ob().places[k]) ob().gear[k].forEach(function (x) { if (g.indexOf(x) < 0) g.push(x); }); }); return g; }
  function anyPlace() { return ['gym', 'home', 'outdoors'].some(function (k) { return ob().places[k]; }); }

  function page() {
    var o = ob(), i = o.page, u = U.units();
    if (i === 0) return '<div class="ob-pg welcome"><div class="ob-logo">' + ic('barbell', 54) + '</div><div class="ob-k">WELCOME TO</div><h1 class="ob-word">Nomzo</h1><p class="ob-why">Train with a plan that fits your week. Log sets in seconds and watch your lifts go up.</p>' +
      PF.group([PF.row({ icon: 'phone-portrait-outline', label: 'Offline first', hint: 'Log a workout in the gym with no signal. It syncs later.' }), PF.row({ icon: 'lock-closed-outline', label: 'Your data is yours', hint: 'Export it to CSV whenever you like, and delete it all in one tap.' }), PF.row({ icon: 'sparkles-outline', label: 'Honest maths', hint: 'Volume, records and streaks come from your own sets.' })]) + '</div>';
    if (i === 1) return tpl(1, 'What should we call you?', 'Only used to greet you.', '<span class="ob-av' + (o.name ? ' on' : '') + '" id="ob-av">' + (o.name ? esc(o.name.trim().charAt(0).toUpperCase()) : ic('person', 50)) + '</span><div class="ob-hi' + (o.name ? '' : ' dim') + '" id="ob-hi">Hi, ' + (o.name ? esc(o.name.trim()) : '…') + '</div>',
      '<div class="card ob-field">' + ic('person-circle-outline', 24) + '<input id="ob-name" data-i="ob-name" placeholder="Your name" value="' + esc(o.name) + '" autocapitalize="words" maxlength="30" aria-label="Your name"/></div>');
    if (i === 2) return tpl(2, 'Put a face to your profile', 'Optional. It stays on your phone and you can change it any time from your profile.', '<button class="ob-photo" data-a="ob-photo" aria-label="' + (o.photo ? 'Change photo' : 'Add a photo') + '"><span class="ob-av big' + (o.photo ? ' on' : '') + '">' + (o.photo ? ic('person', 54) : ic('person', 54)) + '</span><span class="ob-cam">' + ic('camera', 18) + '</span></button><div class="ob-link" id="ob-cap">' + (o.photo ? 'Change photo' : 'Add a photo') + '</div>');
    if (i === 3) {
      var big = u === 'kg' ? '100' : '225';
      return tpl(3, 'Kilos or pounds?', 'For weights, measurements and distances. You can change it anytime in Settings.', '<div class="ob-big">' + big + ' <em>' + u + '</em></div>',
        '<div class="ob-tiles">' + [['kg', '60 kg · 175 cm · 5 km'], ['lb', '135 lb · 5′9″ · 3 mi']].map(function (t) {
          return '<button class="card ob-tile' + (u === t[0] ? ' on' : '') + '" data-a="ob-units" data-v="' + t[0] + '" aria-pressed="' + (u === t[0]) + '"><b>' + t[0] + '</b><span>' + t[1] + '</span><i>' + ic('checkmark-circle', 22) + '</i></button>'; }).join('') + '</div>');
    }
    if (i === 4) {
      var hMin = Math.round(U.toL(100)), hMax = Math.round(U.toL(250)), wMin = Math.round(U.toW(30)), wMax = Math.round(U.toW(250)), wStep = u === 'lb' ? 1 : 0.5;
      var wVal = Math.min(wMax, Math.max(wMin, Math.round((U.toW(o.weight) - wMin) / wStep) * wStep + wMin));
      return tpl(4, 'A few numbers', 'They feed the calculators. You can change them any time in Settings.', '',
        PF.group([PF.segRow('SEX', 'ob.sex', [{ v: 'male', l: 'Male' }, { v: 'female', l: 'Female' }], o.sex)]) +
        '<div class="card ob-pick" style="padding:10px 12px;margin-top:10px"><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
        '<div><div class="pf-lbl" style="margin:4px 0">AGE</div><div data-wheel data-min="10" data-max="90" data-step="1" data-value="' + o.age + '" data-unit="yrs" data-label="Age" data-pick="ob-age"></div></div>' +
        '<div><div class="pf-lbl" style="margin:4px 0">HEIGHT</div><div data-wheel data-min="' + hMin + '" data-max="' + hMax + '" data-step="1" data-value="' + Math.min(hMax, Math.max(hMin, Math.round(U.toL(o.height)))) + '" data-unit="' + U.lenUnit() + '" data-label="Height" data-pick="ob-height"></div></div></div>' +
        '<div class="pf-lbl" style="margin:8px 0 0">BODYWEIGHT</div><div data-ruler data-min="' + wMin + '" data-max="' + wMax + '" data-step="' + wStep + '" data-value="' + wVal + '" data-unit="' + u + '" data-label="Bodyweight" data-pick="ob-weight" data-tick="14"></div></div>');
    }
    if (i === 5) return tpl(5, 'How often do you train?', 'Sets your weekly goal ring. Be honest, not ambitious.', ringSvg(o.goal), '<div class="ob-pill" role="group" aria-label="Sessions a week">' + [1, 2, 3, 4, 5, 6, 7].map(function (n) {
      return '<button class="' + (n <= o.goal ? 'on' : '') + (n === o.goal ? ' cur' : '') + '" data-a="ob-goal" data-v="' + n + '" aria-label="' + n + ' a week" aria-pressed="' + (n === o.goal) + '">' + n + '</button>'; }).join('') + '</div>');
    if (i === 6) {
      var cnt = anyPlace() ? Dt.fitCount(unionGear()) : Dt.exercises.length, keys = ['gym', 'home', 'outdoors'];
      var heroH = '<div class="ob-three">' + keys.map(function (k) { return '<span class="' + (o.places[k] ? 'on' : '') + '">' + ic(Dt.PRESETS[k].icon, 24) + '</span>'; }).join('') + '</div><div class="ob-count"><b>' + cnt + '</b><span>EXERCISES YOU CAN DO</span></div>';
      var rows = keys.map(function (k) {
        return PF.row({ act: 'ob-place', attrs: 'data-k="' + k + '"', icon: Dt.PRESETS[k].icon, label: Dt.PRESETS[k].name, hint: Dt.fitCount(o.gear[k]) + ' exercises', right: '<span class="pick-circ' + (o.places[k] ? ' on' : '') + '" style="' + (o.places[k] ? 'background:var(--training);border-color:var(--training)' : '') + '">' + (o.places[k] ? ic('checkmark', 15) : '') + '</span>' });
      }).join('');
      var gearSec = keys.filter(function (k) { return o.places[k]; }).map(function (k, idx, a) {
        return '<div class="pf-lbl">WHAT DO YOU HAVE ' + (a.length > 1 ? 'AT ' + Dt.PRESETS[k].name.toUpperCase() : 'THERE') + '?</div><div class="pf-pills">' + Dt.GEAR.filter(function (g) { return g !== 'Bodyweight'; }).map(function (g) {
          var on = o.gear[k].indexOf(g) >= 0; return '<button class="pf-pill' + (on ? ' on' : '') + '" data-a="ob-gear" data-k="' + k + '" data-g="' + g + '" aria-pressed="' + on + '">' + g + '</button>'; }).join('') + '</div>';
      }).join('');
      return tpl(6, 'Where do you train?', 'Pick every place you train. We\'ll only suggest what you can do in each one.', heroH, '<div class="card pf-group">' + rows + '</div>' + gearSec);
    }
    // 7: speed
    return tpl(7, 'Make it run smooth', 'Your phone seems to be working hard. Turn these off and everything will flow better.', '', PF.group([PF.toggle({ path: 'ob.blur', label: 'Blur effects', hint: 'Frosted glass behind sheets and bars' }), PF.toggle({ path: 'ob.anim2', label: 'Animations', hint: 'Screens and sheets that slide in' })]) +
      '<div class="hint" style="margin-top:8px">You can change it anytime in Settings › General › Performance.</div>');
  }

  P2.routes.onboarding = {
    chrome: 'full',
    render: function () {
      if (!PF.ob) PF.ob = fresh();
      var o = ob(), last = o.page === total() - 1, n = total();
      var label = last ? 'GET STARTED' : o.page === 2 && !o.photo ? 'LATER' : 'NEXT';
      return '<div class="ob"><div class="ob-top"><div class="ob-segs" role="progressbar" aria-valuemin="1" aria-valuemax="' + n + '" aria-valuenow="' + (o.page + 1) + '">' + Array.apply(null, Array(n)).map(function (x, i) { return i <= o.page ? '<i class="on" data-fill="100" data-fk="obseg-' + i + '"></i>' : '<i data-fillmem="0" data-fk="obseg-' + i + '"></i>'; }).join('') + '</div>' +
        '<button class="ob-skip" data-a="ob-skip">Skip</button></div><div class="ob-body"><div class="ob-slide' + (o.anim ? ' ' + o.anim : '') + '">' + page() + '</div></div>' +
        '<div class="ob-bar">' + (o.page > 0 ? '<button class="round-btn ob-back" data-a="ob-back" aria-label="Back">' + ic('arrow-back', 22) + '</button>' : '') + '<button class="btn btn-primary btn-block" data-a="ob-next">' + label + '</button></div></div>';
    },
    after: function () { if (ob()) ob().anim = null; },
  };
  function go(d) { var o = ob(); o.page = Math.max(0, Math.min(total() - 1, o.page + d)); o.anim = d > 0 ? 'fwd' : 'back'; if (o.page === 1) { /* keep name */ } P2.render(); }
  P2.A['ob-next'] = function () { if (ob().page >= total() - 1) return finish(); go(1); };
  P2.A['ob-back'] = function () { go(-1); };
  P2.A['ob-skip'] = function () { finish(); };
  P2.A['ob-units'] = function (el) { PF.set('cfg.units', el.getAttribute('data-v')); };
  P2.A['ob-goal'] = function (el) { ob().goal = +el.getAttribute('data-v'); P2.render(); };
  P2.A['ob-place'] = function (el) { var k = el.getAttribute('data-k'); ob().places[k] = !ob().places[k]; P2.render(); };
  P2.A['ob-gear'] = function (el) { var g = ob().gear[el.getAttribute('data-k')], x = el.getAttribute('data-g'), i = g.indexOf(x); if (i >= 0) g.splice(i, 1); else g.push(x); P2.render(); };
  P2.A['ob-photo'] = function () { P2.sheet.open('pf-obphoto', {}); };
  P2.sheetDefs['pf-obphoto'] = function () {
    return { title: 'Profile photo', sub: 'It stays on your phone', body: PF.group([PF.row({ act: 'ob-photo-set', icon: 'camera-outline', label: 'Camera', chev: true }), PF.row({ act: 'ob-photo-set', icon: 'images-outline', label: 'Gallery', chev: true })]) };
  };
  P2.A['ob-photo-set'] = function () { ob().photo = true; P2.sheet.close(); P2.render(); };
  P2.I['ob-name'] = function (el) {
    var o = ob(); o.name = el.value; var t = o.name.trim(), av = document.getElementById('ob-av'), hi = document.getElementById('ob-hi');
    if (av) { av.classList.toggle('on', !!t); av.innerHTML = t ? esc(t.charAt(0).toUpperCase()) : ic('person', 50); }
    if (hi) { hi.classList.toggle('dim', !t); hi.textContent = 'Hi, ' + (t || '…'); }
  };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'ob-name') { e.preventDefault(); go(1); }
  });
  PF.ob = null;
  P2.motion.pickers['ob-age'] = function (v) { if (ob()) ob().age = v; };
  P2.motion.pickers['ob-height'] = function (v) { if (ob()) ob().height = U.fromL(v); };
  P2.motion.pickers['ob-weight'] = function (v) { if (ob()) ob().weight = U.fromW(v); };

  /* ---- Finish: build the profile, places and goal, then land on Home ---- */
  function finish() {
    var o = ob(), units = Dt.cfg.units; P2.sheet.closeAll(true);
    Dt.scenario('first');                       // blank slate, then fill in what was answered
    var c = Dt.cfg, p = Dt.prof;
    c.units = units; Dt.applyCfg();
    p.name = o.name.trim() || 'Alex'; p.sex = o.sex; p.age = o.age; p.height = o.height; p.weight = o.weight; p.photo = o.photo;
    if (o.slow) { c.perf = o.blur ? 'Balanced' : 'Saver'; }
    Dt.S.weeklyGoal = o.goal;
    ['gym', 'home', 'outdoors'].forEach(function (k) {
      if (!o.places[k]) return;
      var gear = o.gear[k].concat(['Bodyweight']), pl = Dt.makePlace(Dt.PRESETS[k].name, gear, k === 'gym');
      if (!Dt.activePlace) Dt.activePlace = pl.id;
    });
    Dt.applyCfg(); PF.tool = {}; PF.stack.length = 0; PF.ob = null;
    P2.go('home', {}, { anim: 'fade' });
    P2.toast({ title: 'Welcome, ' + p.name, sub: 'First step medal earned', icon: 'ribbon' });
  }

  P2.registerScreen({
    id: 'onboarding', group: 'profile', label: 'First run (onboarding)',
    states: [{ id: '0', label: '0 Welcome' }, { id: '1', label: '1 Name' }, { id: '2', label: '2 Photo' }, { id: '3', label: '3 Units' }, { id: '4', label: '4 Body' }, { id: '5', label: '5 Goal' }, { id: '6', label: '6 Place' }, { id: '7', label: '7 Speed (slow phones only)' }],
    enter: function (st) { P2.startFirstRun(st ? +st : 0); },
    ref: { spec: {
      title: 'Onboarding (no screenshot in the study)',
      layout: ['Top bar: thin progress segments and a Skip link', 'Welcome: mark, kicker, wordmark, blurb, three promise rows', 'STEP 1 Name: avatar with live "Hi, name", one text field', 'STEP 2 Photo (optional): avatar with camera badge, button reads LATER until a photo is set', 'STEP 3 Units: big rolling number and two tiles, kg default', 'STEP 4 Body: figure, sex, age, height, weight (defaults male, 28, 175 cm, 75 kg)', 'STEP 5 Goal: ring of seven arcs and seven numbered circles, default 4', 'STEP 6 Place: Gym, Home, Outdoors with equipment chips and a live exercise count', 'Last page button reads GET STARTED'],
      states: ['STEP 7 Speed appears only on slow phones (blur and animations toggles)', 'Skip finishes with the defaults at any step', 'Finish writes the profile, creates the chosen places (first one active), sets the weekly goal and lands on an empty Home'] } },
    notes: {
      copied: ['Seven pages in the same order with the same questions, hints, ranges and defaults; progress segments, Skip, back arrow from page 2 and NEXT / LATER / GET STARTED labels.', 'Place presets: Gym = all gear, Home = dumbbell, kettlebell, band, weighted, Outdoors = band; a live exercise count; the first chosen place becomes active.', 'Finish creates the profile, goal and places and starts Home empty.'],
      changed: ['Brand copy is ours (offline first, your data, honest maths); the default name is "Alex".', 'Gym is preselected and created with a bar and a pair-count plate stock so the plate tools have something to work with.', 'Rolling number and hero art are simplified (no animation between units).', 'The speed page is reachable from the state picker; on a real phone it only shows on low-end devices.'],
    },
  });
})();
