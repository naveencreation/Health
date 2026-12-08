/* builder:profile - Profile tab (study C section 2), Edit profile sheet (2.1), Gym pass (9), Measurements (4). */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, esc = P2.esc, ic = P2.icon, PF = P2.pf, U = P2.u, TM = window.TM;
  var P = window.P;

  /* ---- Derived numbers ---- */
  function hist() { return Dt.S.history; }
  function totals() {
    var sec = 0, vol = 0, prs = 0; hist().forEach(function (h) { sec += h.durationSec || 0; vol += h.volume || 0; prs += h.prs || 0; });
    return { n: hist().length, sec: sec, vol: vol, prs: prs };
  }
  function span(sec) { var m = Math.round(sec / 60); return m < 60 ? m + ' min' : m < 2880 ? Math.round(m / 60) + ' h' : Math.round(m / 1440 * 10) / 10 + ' days'; }
  function volTxt(kg) { return kg >= 1000 ? (Math.round(kg / 100) / 10) + ' t' : Math.round(kg) + ' kg'; }
  var MEDALS = [
    { id: 'step', n: 'First step', d: 'Finished setting up', test: function () { return true; }, c: '#F47551' },
    { id: 'w1', n: 'First workout', d: 'Log one session', test: function (t) { return t.n >= 1; }, c: '#4F46E5' },
    { id: 'r1', n: 'First routine', d: 'Finish a routine', test: function () { return hist().some(function (h) { return h.routineId; }); }, c: '#0EA5E9' },
    { id: 'pr1', n: 'First record', d: 'Set a personal record', test: function (t) { return t.prs >= 1; }, c: '#16A34A' },
    { id: 'w5', n: '5 workouts', d: 'Log five sessions', test: function (t) { return t.n >= 5; }, c: '#B45309' },
    { id: 'w10', n: '10 workouts', d: 'Log ten sessions', test: function (t) { return t.n >= 10; }, c: '#4F46E5' },
    { id: 's3', n: '3-day streak', d: 'Train three days in a row', test: function () { return Dt.streak() >= 3; }, c: '#F97316' },
    { id: 's7', n: '7-day streak', d: 'Train seven days in a row', test: function () { return Dt.streak() >= 7; }, c: '#F97316' },
    { id: 't1', n: 'One tonne', d: 'Lift 1 t in total', test: function (t) { return t.vol >= 1000; }, c: '#16A34A' },
    { id: 't10', n: 'Ten tonnes', d: 'Lift 10 t in total', test: function (t) { return t.vol >= 10000; }, c: '#0EA5E9' },
    { id: 'goal', n: 'Goal met', d: 'Hit your weekly goal', test: function () { return Dt.weekStats().pct >= 100; }, c: '#B45309' },
    { id: 'meas', n: 'Measured', d: 'Log a body measurement', test: function () { return Object.keys(Dt.meas).length > 0; }, c: '#0EA5E9' },
    { id: 'note', n: 'Wrote it down', d: 'Keep a journal note', test: function () { return Dt.notes.length > 0; }, c: '#4F46E5' },
  ];
  function medals() { var t = totals(); return MEDALS.map(function (m) { return { m: m, on: !!m.test(t) }; }); }
  function level() { var t = totals(), un = medals().filter(function (x) { return x.on; }).length; return 1 + Math.floor((t.n * 10 + t.prs * 5 + un * 5) / 50); }
  function handle() { var u = Dt.prof.username || Dt.prof.name.toLowerCase().replace(/[^a-z0-9]/g, ''); return '@' + (u || 'you'); }
  function medalSvg(m, on, size) {
    return '<span class="pf-medal' + (on ? '' : ' off') + '" style="width:' + size + 'px;height:' + size + 'px;--mc:' + m.c + '">' + ic(on ? 'ribbon' : 'lock-closed', Math.round(size * 0.46)) + '</span>';
  }
  function initial() { return esc((Dt.prof.name || 'A').trim().charAt(0).toUpperCase() || 'A'); }
  function avatar(size) { return '<span class="pf-av" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.42) + 'px">' + (Dt.prof.photo ? ic('person', Math.round(size * 0.5)) : initial()) + '</span>'; }
  function seal() { var b = Dt.prof.badge; return b ? '<span class="pf-seal" style="color:' + { gold: '#D97706', blue: '#2563EB', green: '#16A34A' }[b] + '">' + ic('checkmark-circle', 20) + '</span>' : ''; }

  /* ---- Profile tab ---- */
  function statPills() {
    var t = totals(), pills = [['barbell-outline', t.n + ' Workouts'], ['timer-outline', span(t.sec)], ['trending-up-outline', volTxt(t.vol)]];
    if (Dt.cfg.gamification) pills.push(['medal-outline', 'Lv. ' + level()]);
    pills.push(['scale-outline', U.fmtW(Dt.prof.weight)]);
    return '<div class="hscroll pf-pillrow">' + pills.map(function (p) { return '<span class="chip outline">' + ic(p[0], 14) + esc(p[1]) + '</span>'; }).join('') + '</div>';
  }
  function medalsSection() {
    if (!Dt.cfg.gamification) return '';
    var all = medals(), on = all.filter(function (x) { return x.on; }), shelf = on.concat(all.filter(function (x) { return !x.on; })).slice(0, 4);
    return '<div class="sec-head"><span class="h-section">Medals</span><button class="link-pill" data-a="pf-medals">See all ' + ic('chevron-forward', 12) + '</button></div>' +
      '<button class="card pf-shelf" data-a="pf-medals" aria-label="Medals ' + on.length + ' of ' + all.length + '"><span class="pf-medals">' + shelf.map(function (x) { return medalSvg(x.m, x.on, 54) + (x.on && x.m.id !== 'step' && false ? '<i class="dot"></i>' : ''); }).join('') + '</span>' +
      '<span class="pf-cap">Medals <b>' + on.length + '</b> of ' + all.length + '</span></button>';
  }
  function photosSection() {
    var n = Dt.photos, tones = ['#C7D2FE', '#FED7AA', '#BBF7D0', '#FBCFE8'], rot = [-7, 4, -2, 6];
    var body = n ? '<div class="pf-fan">' + [3, 2, 1, 0].filter(function (i) { return i < n; }).map(function (i) {
      return '<span class="pf-snap" style="--r:' + rot[i] + 'deg;--x:' + (i * 34) + 'px;background:' + tones[i] + ';z-index:' + (4 - i) + '">' + ic('image-outline', 28) + '</span>';
    }).join('') + '</div>' : '<button class="btn btn-ghost btn-block" data-a="pf-photo-add">' + ic('camera-outline', 20) + 'Add a photo</button>';
    return '<div class="sec-head"><span class="h-section">Photos <span class="muted">' + n + '</span></span>' + (n ? '<button class="link-pill" data-a="pf-photos">See all ' + ic('chevron-forward', 12) + '</button>' : '') + '</div>' +
      '<div class="card pf-photos">' + body + (n ? '<button class="chip btnlike outline" data-a="pf-photo-add" style="margin-top:10px">' + ic('add', 14) + 'Add a photo</button>' : '') + '</div>';
  }
  function barcode(code, type, w, h) {
    var s = 0; for (var i = 0; i < code.length; i++) s = (s * 31 + code.charCodeAt(i)) | 0;
    function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
    var out = '';
    if (type === 'QR') {
      var N = 21, c = Math.floor(w / N), off = (w - c * N) / 2, hh = h;
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var fin = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13), on;
        if (fin) { var fx = x % 14 > 6 ? x - 14 : x, fy = y > 13 ? y - 14 : y; on = !(fx > 0 && fx < 6 && fy > 0 && fy < 6) || (fx > 1 && fx < 5 && fy > 1 && fy < 5); }
        else on = rnd() > 0.5;
        if (on) out += '<rect x="' + (off + x * c) + '" y="' + (y * c) + '" width="' + c + '" height="' + c + '"/>';
      }
      return '<svg viewBox="0 0 ' + w + ' ' + (N * c) + '" width="' + w + '" height="' + Math.min(h, N * c) + '" fill="#111827" aria-hidden="true">' + out + '</svg>';
    }
    var x2 = 4; while (x2 < w - 6) { var bw = 1 + Math.floor(rnd() * 3); out += '<rect x="' + x2 + '" y="0" width="' + bw + '" height="' + h + '"/>'; x2 += bw + 1 + Math.floor(rnd() * 3); }
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" fill="#111827" preserveAspectRatio="none" aria-hidden="true">' + out + '</svg>';
  }
  PF.barcode = barcode;
  function passCard(p) {
    return '<button class="card pf-pass" style="--pc:' + p.color + '" data-a="pf-pass-show" data-id="' + p.id + '" aria-label="Show ' + esc(p.gym) + ' pass"><span class="pf-passh"><b>' + esc(p.gym) + '</b><span>' + esc(p.type) + '</span></span>' +
      '<span class="pf-code">' + barcode(p.code, p.type, p.type === 'QR' ? 110 : 190, p.type === 'QR' ? 110 : 54) + '</span><span class="pf-passn">' + esc(p.member || Dt.prof.name) + '</span></button>';
  }
  function passSection() {
    if (!Dt.cfg.gymPass) return '';
    var ps = Dt.passes;
    return '<div class="sec-head"><span class="h-section">Gym pass' + (ps.length > 1 ? ' <span class="muted">' + ps.length + '</span>' : '') + '</span><button class="link-pill" data-a="pf-go" data-r="gympass">See all ' + ic('chevron-forward', 12) + '</button></div>' +
      (ps.length ? '<div class="hscroll pf-pass-row">' + ps.map(passCard).join('') + '</div>' :
        '<button class="pf-dashed" data-a="pf-passadd">' + ic('qr-code-outline', 26) + '<b>Add pass</b><span>Keep your gym\'s code here and get in without the card</span></button>');
  }
  function historySection() {
    var yr = +Dt.S.today.slice(0, 4), counts = []; for (var i = 0; i < 12; i++) counts.push(0);
    hist().forEach(function (h) { if (+h.date.slice(0, 4) === yr) counts[+h.date.slice(5, 7) - 1]++; });
    var tot = counts.reduce(function (a, b) { return a + b; }, 0), months = counts.filter(Boolean).length, max = Math.max.apply(null, counts) || 1, best = counts.indexOf(Math.max.apply(null, counts));
    var vol = 0; hist().forEach(function (h) { if (+h.date.slice(0, 4) === yr) vol += h.volume; });
    var mi = 'JFMAMJJASOND';
    return '<div class="sec-head"><span class="h-section">History <span class="muted">' + tot + '</span></span>' + (tot ? '<button class="link-pill" data-a="pf-go" data-r="history" data-t="History">See all ' + ic('chevron-forward', 12) + '</button>' : '') + '</div>' +
      '<div class="card pf-year"><div class="pf-ystats"><div><b>' + tot + '</b><span>WORKOUTS</span></div><div><b>' + volTxt(vol) + '</b><span>LIFTED</span></div><div><b>' + months + '/12</b><span>MONTHS</span></div></div>' +
      '<div class="pf-bars">' + counts.map(function (c, i) {
        return '<button class="pf-bar" data-a="pf-month" data-m="' + (i + 1) + '" aria-label="' + D.MON[i] + ': ' + c + ' workouts"' + (c ? '' : ' disabled') + '><i style="height:' + (c ? 6 + Math.round(c / max * 46) : 4) + 'px" class="' + (c ? 'on' : '') + '"></i><span>' + mi.charAt(i) + '</span></button>';
      }).join('') + '</div>' + (tot ? '<div class="pf-best">Best month · <b>' + D.MON[best] + '</b></div>' : '') + '</div>';
  }
  P2.routes.profile = {
    chrome: 'tab',
    render: function () {
      var n = hist().length, ws = Dt.weekStats();
      return '<div class="scroll pf-profile">' +
        '<div class="pf-cover' + (Dt.prof.cover ? ' has' : '') + '"><button class="round-btn sm pf-gear" data-a="pf-go" data-r="settings" aria-label="Settings">' + ic('settings-outline', 18) + '</button>' +
        '<button class="pf-covertap" data-a="pf-cover" aria-label="Change cover photo"></button><span class="pf-grab"></span></div>' +
        '<div class="pf-idrow">' + avatar(84) + '<button class="chip btnlike outline pf-edit" data-a="pf-edit">' + ic('pencil', 13) + 'Edit profile</button></div>' +
        '<div class="pf-name">' + esc(Dt.prof.name) + seal() + '</div><div class="pf-handle">' + esc(handle()) + '</div>' + statPills() +
        '<button class="card pf-recap" data-a="pf-recap">' + ic('calendar-outline', 20) + '<span class="pf-rt"><span class="pf-rl">Pull for your ' + D.MON[+Dt.S.today.slice(5, 7) - 1] + ' recap</span><span class="pf-rh">' + (n ? 'Your month in numbers' : 'Needs a few workouts first') + '</span></span>' + ic('chevron-forward', 16) + '</button>' +
        medalsSection() + photosSection() + passSection() + historySection() +
        '<div class="sec-head"><span class="h-section">More</span></div>' + PF.group([
          PF.row({ icon: 'calculator-outline', label: 'Tools', hint: '12 calculators', act: 'pf-go', attrs: 'data-r="tools"', chev: true }),
          PF.row({ icon: 'journal-outline', label: 'Journal', hint: Dt.notes.length + ' notes', act: 'pf-go', attrs: 'data-r="notes"', chev: true }),
          PF.row({ icon: 'location-outline', label: 'My places', hint: (Dt.activePlaceObj() ? 'Training at ' + esc(Dt.activePlaceObj().name) : 'Anywhere'), act: 'pf-go', attrs: 'data-r="places"', chev: true }),
          PF.row({ icon: 'body-outline', label: 'Measurements', hint: Object.keys(Dt.meas).length + ' logged', act: 'pf-go', attrs: 'data-r="measures"', chev: true }),
          PF.row({ icon: 'settings-outline', label: 'Settings', act: 'pf-go', attrs: 'data-r="settings"', chev: true }),
        ]) + '</div>';
    },
  };
  P2.A['pf-edit'] = function () { P2.sheet.open('pf-profile', {}); };
  P2.A['pf-cover'] = function () { P2.sheet.open('pf-photosrc', { what: 'cover' }); };
  P2.A['pf-photo-add'] = function () { P2.sheet.open('pf-photosrc', { what: 'snap' }); };
  P2.A['pf-photos'] = function () { PF.toast('Photo timeline', Dt.photos + ' photos, newest first', 'images-outline'); };
  P2.A['pf-month'] = function (el) {
    var m = +el.getAttribute('data-m');
    if (PF.has('history')) PF.open('history', { month: m }); else PF.toast(D.MON[m - 1] + ' history', 'The History screen is built in another pass', 'time-outline');
  };
  P2.A['pf-recap'] = function () {
    if (PF.has('recap')) return PF.open('recap', {});
    PF.toast('Monthly recap', 'The recap screen is built in another pass', 'calendar-outline');
  };
  P2.sheetDefs['pf-photosrc'] = function (p) {
    return { title: p.what === 'cover' ? 'Cover photo' : p.what === 'avatar' ? 'Profile photo' : 'Add a photo', sub: 'It stays on your phone', body:
      PF.group([PF.row({ act: 'pf-photosrc-pick', attrs: 'data-s="camera"', icon: 'camera-outline', label: 'Camera', chev: true }), PF.row({ act: 'pf-photosrc-pick', attrs: 'data-s="gallery"', icon: 'images-outline', label: 'Gallery', hint: p.what === 'snap' ? 'You can add several' : '', chev: true })]) };
  };
  P2.A['pf-photosrc-pick'] = function () {
    var w = P2.sheet.top().props.what; P2.sheet.close();
    if (w === 'cover') Dt.prof.cover = true; else if (w === 'avatar') Dt.prof.photo = true; else Dt.photos = Math.min(12, Dt.photos + 1);
    P2.render(); PF.toast(w === 'snap' ? 'Photo added' : 'Photo set', '', 'checkmark-circle-outline');
  };
  P2.sheetDefs['pf-medals'] = function () {
    var all = medals(), n = all.filter(function (x) { return x.on; }).length;
    return { title: 'Medals', sub: n + ' of ' + all.length + ' earned · Level ' + level(), cls: 'tall', body: '<div class="pf-mgrid">' + all.map(function (x) {
      return '<div class="pf-mcell">' + medalSvg(x.m, x.on, 56) + '<b>' + esc(x.m.n) + '</b><span>' + esc(x.m.d) + '</span></div>';
    }).join('') + '</div>' };
  };
  P2.A['pf-medals'] = function () { P2.sheet.open('pf-medals', {}); };

  /* ---- Edit profile sheet ---- */
  P2.sheetDefs['pf-profile'] = function () {
    var p = Dt.prof, acts = [[1.2, 'Sedentary'], [1.375, 'Light'], [1.55, 'Moderate'], [1.725, 'Active']];
    return { title: 'Your profile', sub: 'Autofills the calculators', cls: 'tall', body:
      '<div class="pf-ban"><button class="pf-banimg" data-a="pf-cover" aria-label="Change cover">' + ic('image-outline', 20) + '</button><button class="pf-avedit" data-a="pf-avatar" aria-label="Change photo">' + avatar(72) + '</button></div>' +
      '<div class="pf-chiprow">' + (p.photo ? '<button class="chip outline btnlike" data-a="pf-rm-photo">Remove photo</button>' : '') + (p.cover ? '<button class="chip outline btnlike" data-a="pf-rm-cover">Remove cover</button>' : '') + '</div>' +
      PF.group([
        '<label class="pf-row"><span class="pf-rt"><span class="pf-rl">Name</span></span><input class="pf-in" data-i="pf-name" value="' + esc(p.name) + '" maxlength="30" aria-label="Name"/></label>',
        '<label class="pf-row"><span class="pf-rt"><span class="pf-rl">Username</span></span><span class="pf-at">@</span><input class="pf-in" data-i="pf-user" value="' + esc(p.username) + '" placeholder="' + esc(handle().slice(1)) + '" maxlength="24" aria-label="Username"/></label>',
        '<div class="pf-row"><span class="pf-rt"><span class="pf-rl">Badge</span></span><span class="pf-badges">' + [['gold', '#D97706'], ['blue', '#2563EB'], ['green', '#16A34A']].map(function (b) {
          return '<button class="pf-bdot' + (p.badge === b[0] ? ' on' : '') + '" style="background:' + b[1] + '" data-a="pf-badge" data-b="' + b[0] + '" aria-label="' + b[0] + ' badge" aria-pressed="' + (p.badge === b[0]) + '"></button>'; }).join('') + '</span></div>',
      ]) +
      PF.group([
        PF.segRow('Sex', 'prof.sex', [{ v: 'male', l: 'Male' }, { v: 'female', l: 'Female' }], p.sex),
        PF.stepper({ path: 'prof.age', label: 'Age', min: 10, max: 90, step: 1, unit: 'years', fmt: function (v) { return v + ''; } }),
        PF.stepper({ path: 'prof.height', label: 'Height', min: Math.round(U.toL(100)), max: Math.round(U.toL(250)), step: 1, u: 'l', unit: U.lenUnit(), fmt: function (v) { return U.fmtHeight(v); } }),
        PF.stepper({ path: 'prof.weight', label: 'Weight', min: Math.round(U.toW(30)), max: Math.round(U.toW(250)), step: U.units() === 'lb' ? 1 : 0.5, u: 'w', unit: U.units(), fmt: function (v) { return U.fmtW(v); } }),
        PF.stepper({ path: 'S.weeklyGoal', label: 'Weekly goal', min: 1, max: 14, step: 1, unit: 'sessions a week', fmt: function (v) { return v + '×'; } }),
      ]) + PF.lbl('ACTIVITY') + PF.pills('prof.activity', acts.map(function (a) { return { v: a[0], l: a[1] + ' (×' + a[0] + ')' }; }), p.activity),
      foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  };
  // weekly goal lives on the shared state, so bind a pseudo-root
  var getRoot = PF.get, setRoot = PF.set;
  PF.get = function (path) { return path === 'S.weeklyGoal' ? Dt.S.weeklyGoal : getRoot(path); };
  PF.set = function (path, val, quiet) { if (path === 'S.weeklyGoal') { Dt.S.weeklyGoal = val; if (!quiet) P2.render(); return; } setRoot(path, val, quiet); };
  P2.I['pf-name'] = function (el) { Dt.prof.name = el.value || 'Alex'; };
  P2.I['pf-user'] = function (el) { var v = el.value.replace(/[^A-Za-z0-9_.]/g, ''); if (v !== el.value) el.value = v; Dt.prof.username = v; };
  P2.A['pf-badge'] = function (el) { var b = el.getAttribute('data-b'); Dt.prof.badge = Dt.prof.badge === b ? null : b; P2.render(); };
  P2.A['pf-avatar'] = function () { P2.sheet.open('pf-photosrc', { what: 'avatar' }); };
  P2.A['pf-rm-photo'] = function () { Dt.prof.photo = false; P2.render(); };
  P2.A['pf-rm-cover'] = function () { Dt.prof.cover = false; P2.render(); };

  /* ---- Gym pass ---- */
  P2.routes.gympass = {
    chrome: 'full',
    render: function () {
      var ps = Dt.passes;
      return PF.page(PF.hdr('Gym pass', 'Profile', '<button class="chip on btnlike" data-a="pf-passadd">' + ic('add', 14) + 'Add pass</button>'),
        (ps.length ? ps.map(function (p, i) {
          return '<div class="card pf-passbig" style="--pc:' + p.color + '"><button class="pf-passtap" data-a="pf-pass-show" data-id="' + p.id + '" aria-label="Show ' + esc(p.gym) + '"><span class="pf-passh"><b>' + esc(p.gym) + '</b><span>' + esc(p.type) + '</span></span><span class="pf-code">' + barcode(p.code, p.type, p.type === 'QR' ? 130 : 230, p.type === 'QR' ? 130 : 64) +
            '</span><span class="pf-passn">Member · ' + esc(p.member || Dt.prof.name) + '</span></button><button class="round-btn sm pf-more" data-a="pf-passmenu" data-id="' + p.id + '" aria-label="More">' + ic('ellipsis-horizontal', 18) + '</button></div>';
        }).join('') : '<button class="pf-dashed" data-a="pf-passadd">' + ic('qr-code-outline', 26) + '<b>Add pass</b><span>Keep your gym\'s code here and get in without the card</span></button>') +
        '<div class="pf-note">' + ic('lock-closed-outline', 14) + 'Stays on your phone only. Nothing is uploaded.</div>');
    },
  };
  function pass(id) { return Dt.passes.filter(function (p) { return p.id === id; })[0]; }
  P2.routes.passshow = {
    chrome: 'full',
    render: function (p) {
      var g = pass(p.id) || Dt.passes[0];
      if (!g) return '<div class="pf-show-full"></div>';
      return '<div class="pf-show-full" data-a="pf-back" role="button" tabindex="0" aria-label="Close"><b>' + esc(g.gym) + '</b><span>' + esc(g.member || Dt.prof.name) + '</span><div class="pf-code big">' + barcode(g.code, g.type, g.type === 'QR' ? 240 : 320, g.type === 'QR' ? 240 : 110) + '</div><div class="pf-codetxt">' + esc(g.code) + '</div><p>Hold it to the reader. Brightness goes up on its own.</p><em>Tap anywhere to close</em></div>';
    },
  };
  P2.A['pf-pass-show'] = function (el) { var id = el.getAttribute('data-id'); PF.open('passshow', { id: id }); };
  P2.A['pf-passadd'] = function () { P2.sheet.open('pf-passadd', {}); };
  P2.sheetDefs['pf-passadd'] = function () {
    return { title: 'Add pass', sub: 'Stays on your phone only', body: [['camera-outline', 'Take a photo of the code', 'With your phone\'s camera', 'scan'], ['images-outline', 'From a photo or screenshot', 'For example, a screenshot from your gym\'s app', 'scan'], ['keypad-outline', 'Type the number', 'For barcodes: the number printed under it', 'type'], ['image-outline', 'Save a picture of the code', 'For codes the app can\'t read: it shows your photo at full brightness', 'photo']].map(function (o) {
      return PF.row({ act: 'pf-passadd-pick', attrs: 'data-k="' + o[3] + '"', icon: o[0], label: o[1], hint: o[2], chev: true }).replace('class="pf-row"', 'class="pf-row opt-card"');
    }).join('') };
  };
  P2.A['pf-passadd-pick'] = function (el) {
    var k = el.getAttribute('data-k'); P2.sheet.close();
    var base = { id: null, gym: 'My gym', code: k === 'scan' ? 'MEMBER-004417' : '', type: k === 'scan' ? 'QR' : k === 'photo' ? 'Photo' : 'EAN-13', color: Dt.FOLDER_COLORS[Dt.passes.length % 5], member: '' };
    if (k === 'scan') PF.toast('Reading the code…', 'Found a QR code', 'qr-code-outline');
    PF.ui.pass = base; P2.sheet.open('pf-passedit', {});
  };
  function validCode(p) {
    if (p.type === 'EAN-13') return /^\d{13}$/.test(p.code);
    if (p.type === 'Code 39') return /^[A-Z0-9 .\-$\/+%]+$/.test(p.code);
    if (p.type === 'Photo') return true;
    return p.code.length > 0;
  }
  P2.sheetDefs['pf-passedit'] = function () {
    var p = PF.ui.pass, ok = validCode(p);
    return { title: p.id ? 'Edit pass' : 'Add pass', cls: 'tall', body:
      PF.lbl('GYM NAME') + '<input class="txt-input" data-i="pf-pg" value="' + esc(p.gym) + '" maxlength="40" aria-label="Gym name"/>' +
      PF.lbl('CODE') + '<input class="txt-input" data-i="pf-pc" value="' + esc(p.code) + '" inputmode="' + (p.type === 'EAN-13' ? 'numeric' : 'text') + '" aria-label="Code"/>' +
      (ok ? '' : '<div class="pf-err">That number doesn\'t fit this code type</div>') + PF.lbl('CODE TYPE') + PF.pills('ui.pass.type', Dt.PASS_TYPES.concat(['Photo']).map(function (t) { return { v: t, l: t }; }), p.type) +
      PF.lbl('COLOUR') + '<div class="pf-dots">' + Dt.FOLDER_COLORS.map(function (c) { return '<button class="pf-dot' + (p.color === c ? ' on' : '') + '" style="background:' + c + '" data-a="pf-set" data-b="ui.pass.color" data-v="' + esc(JSON.stringify(c)) + '" aria-label="Colour"></button>'; }).join('') + '</div>' +
      (p.id ? PF.group([PF.toggle({ path: 'ui.pass.qs', label: 'Use for the Quick Settings tile' })]) : ''),
      foot: '<button class="btn btn-primary btn-block' + (ok ? '' : ' is-off') + '" data-a="pf-passsave"' + (ok ? '' : ' disabled') + '>Save</button>' };
  };
  P2.I['pf-pg'] = function (el) { PF.ui.pass.gym = el.value; };
  P2.I['pf-pc'] = function (el) { PF.ui.pass.code = el.value; var b = document.querySelector('#sheets [data-a="pf-passsave"]'); if (b) { var ok = validCode(PF.ui.pass); b.disabled = !ok; b.classList.toggle('is-off', !ok); } };
  P2.A['pf-passsave'] = function () {
    var p = PF.ui.pass; if (!validCode(p)) return;
    if (p.id) { var o = pass(p.id); for (var k in p) o[k] = p[k]; } else { p.id = 'g' + Date.now().toString(36); Dt.passes.unshift(p); }
    P2.sheet.closeAll(); P2.render(); PF.toast('Pass saved', p.gym, 'qr-code-outline');
  };
  P2.A['pf-passmenu'] = function (el) { P2.sheet.open('pf-passmenu', { id: el.getAttribute('data-id') }); };
  P2.sheetDefs['pf-passmenu'] = function (p) {
    var i = Dt.passes.indexOf(pass(p.id)), a = ' data-id="' + p.id + '"';
    return { title: esc((pass(p.id) || {}).gym || ''), body: PF.group([
      PF.row({ act: 'pf-pm', attrs: 'data-k="show"' + a, icon: 'eye-outline', label: 'Show at the door' }), PF.row({ act: 'pf-pm', attrs: 'data-k="edit"' + a, icon: 'create-outline', label: 'Edit pass' }),
      i > 0 ? PF.row({ act: 'pf-pm', attrs: 'data-k="up"' + a, icon: 'arrow-up', label: 'Move up' }) : '', i < Dt.passes.length - 1 ? PF.row({ act: 'pf-pm', attrs: 'data-k="down"' + a, icon: 'arrow-down', label: 'Move down' }) : '',
      PF.row({ act: 'pf-pm', attrs: 'data-k="del"' + a, icon: 'trash-outline', label: 'Delete', cls: 'danger', tone: 'danger' })].filter(Boolean)) };
  };
  P2.A['pf-pm'] = function (el) {
    var k = el.getAttribute('data-k'), id = el.getAttribute('data-id'), i = Dt.passes.indexOf(pass(id));
    P2.sheet.close();
    if (k === 'show') PF.open('passshow', { id: id });
    else if (k === 'edit') { PF.ui.pass = JSON.parse(JSON.stringify(pass(id))); P2.sheet.open('pf-passedit', {}); }
    else if (k === 'up' || k === 'down') { var d = k === 'up' ? -1 : 1, t = Dt.passes[i]; Dt.passes[i] = Dt.passes[i + d]; Dt.passes[i + d] = t; P2.render(); }
    else { var gone = Dt.passes.splice(i, 1)[0]; P2.render(); P2.toast({ title: 'Pass deleted', icon: 'trash-outline', undo: function () { Dt.passes.splice(i, 0, gone); P2.render(); } }); }
  };

  /* ---- Measurements (registered only if the Progress builder has not provided a route) ---- */
  function defOf(k) { return Dt.MEAS.filter(function (m) { return m.key === k; })[0] || Dt.customMeas && Dt.customMeas.filter(function (m) { return m.key === k; })[0]; }
  function spark(a) {
    if (a.length < 2) return '';
    var vs = a.map(function (x) { return x.v; }), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs), r = hi - lo || 1;
    return '<svg class="pf-spark" viewBox="0 0 60 20" width="60" height="20" aria-hidden="true"><polyline fill="none" stroke="var(--weight)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="' + vs.map(function (v, i) { return (i * 60 / (vs.length - 1)).toFixed(1) + ',' + (18 - (v - lo) / r * 16).toFixed(1); }).join(' ') + '"/></svg>';
  }
  function measVal(m, v) {
    if (m.kind === 'pct') return v + ' %';
    if (m.kind === 'bp') return v.v + '/' + v.v2;
    if (m.kind === 'other') return v + ' ' + m.unit;
    return U.fmtL(v);
  }
  var customMeas = (Dt.customMeas = []);
  function allMeas() { return Dt.MEAS.concat(Dt.customMeas); }
  P2.registerMeasures = function () {
    if (P2.routes.measures) return;
    P2.routes.measures = {
      chrome: 'full',
      render: function () {
        var n = 0; Object.keys(Dt.meas).forEach(function (k) { n += Dt.meas[k].length; });
        var rm = Dt.measRemind, due = '';
        var last = ''; Object.keys(Dt.meas).forEach(function (k) { Dt.meas[k].forEach(function (x) { if (x.d > last) last = x.d; }); });
        if (rm !== 'never' && last) { var left = D.diff(D.add(last, +rm), Dt.S.today); due = left < 0 ? 'Time to measure' : left === 0 ? 'Today' : left === 1 ? 'Tomorrow' : 'In ' + left + ' days'; }
        return PF.page(PF.hdr('MEASUREMENTS', n ? n + ' readings' : 'Nothing logged'), '<p class="pf-p">Neck to calf: watch your body change, not just the bar.</p>' +
          '<div class="card pf-remind"><div class="pf-rl">Remind me to measure · days</div>' + PF.seg('ui.mr', [{ v: 'never', l: 'Never' }, { v: '7', l: '7' }, { v: '14', l: '14' }, { v: '30', l: '30' }, { v: 'custom', l: 'Custom' }], PF.ui.mr || rm) + (due ? '<div class="pf-due' + (due === 'Time to measure' ? ' hot' : '') + '">' + due + '</div>' : '') + '</div>' +
          allMeas().map(function (m) {
            var a = Dt.meas[m.key] || [], l = a[a.length - 1], pv = a[a.length - 2], delta = '';
            if (l && pv && m.kind !== 'bp') { var d = l.v - pv.v; if (d) delta = '<span class="pf-delta ' + (d > 0 ? 'up' : 'down') + '">' + ic(d > 0 ? 'arrow-up' : 'arrow-down', 11) + P2.fmt.num(Math.round(Math.abs(m.kind === 'len' ? U.toL(d) : d) * 10) / 10) + '</span>'; }
            return '<button class="card pf-meas" data-a="pf-meas" data-k="' + m.key + '"><span class="pf-mn">' + esc(m.name) + '</span><span class="pf-mv">' + (l ? measVal(m, m.kind === 'bp' ? l : l.v) : '<em>Not logged yet</em>') + '</span>' + delta + spark(a) + '</button>';
          }).join('') + '<button class="btn btn-primary btn-block" style="margin-top:12px" data-a="pf-meas-new">' + ic('add', 18) + 'New measurement</button>');
      },
    };
    P2.A['pf-meas-new'] = function () { PF.ui.nm = { name: '', kind: 'len', unit: '' }; P2.sheet.open('pf-measnew', {}); };
    P2.sheetDefs['pf-measnew'] = function () {
      var n = PF.ui.nm;
      return { title: 'New measurement', sub: 'Anything you want to follow: wrist, resting pulse, body water…', body: '<input class="txt-input" data-i="pf-nm" maxlength="40" placeholder="Wrist, resting pulse…" value="' + esc(n.name) + '" aria-label="Name"/>' +
        PF.lbl('KIND') + PF.seg('ui.nm.kind', [{ v: 'len', l: 'Length' }, { v: 'other', l: 'Other' }], n.kind) + (n.kind === 'other' ? PF.lbl('UNIT') + '<input class="txt-input" data-i="pf-nu" maxlength="8" placeholder="mm, bpm, kg…" value="' + esc(n.unit) + '" aria-label="Unit"/>' : ''),
        foot: '<button class="btn btn-primary btn-block" data-a="pf-nm-save">Save</button>' };
    };
    P2.I['pf-nm'] = function (el) { PF.ui.nm.name = el.value; }; P2.I['pf-nu'] = function (el) { PF.ui.nm.unit = el.value; };
    P2.A['pf-nm-save'] = function () {
      var n = PF.ui.nm; if (!n.name.trim()) return PF.toast('Add a name first', '', 'alert-circle-outline');
      var m = n.kind === 'len' ? { key: 'c' + Date.now().toString(36), name: n.name.trim(), kind: 'len', min: 5, max: 200, def: 30, custom: true } : { key: 'c' + Date.now().toString(36), name: n.name.trim(), kind: 'other', unit: n.unit || '', min: 0, max: 100, def: 0, custom: true };
      Dt.customMeas.push(m); P2.sheet.close(); P2.A['pf-meas']({ getAttribute: function () { return m.key; } });
    };
    P2.A['pf-meas'] = function (el) {
      var k = el.getAttribute('data-k'), m = defOf(k) || allMeas().filter(function (x) { return x.key === k; })[0], l = Dt.measLatest(k);
      PF.ui.m = m.kind === 'bp' ? { key: k, v: l ? l.v : 120, v2: l ? l.v2 : 80, v3: l ? l.v3 : null, note: '' } : { key: k, v: l ? l.v : m.def, note: '', side: 'one', which: 'left' };
      P2.sheet.open('pf-measure', { key: k });
    };
    P2.sheetDefs['pf-measure'] = function (p) {
      var m = allMeas().filter(function (x) { return x.key === p.key; })[0], v = PF.ui.m, hist = (Dt.meas[m.key] || []).slice().reverse(), body = '';
      if (m.kind === 'bp') {
        body = PF.group([PF.stepper({ path: 'ui.m.v', label: 'Systolic', min: 60, max: 250, step: 1 }), PF.stepper({ path: 'ui.m.v2', label: 'Diastolic', min: 30, max: 160, step: 1 }),
          v.v3 === null ? PF.row({ act: 'pf-pulse', icon: 'add', label: '+ Pulse', hint: 'Optional' }) : PF.stepper({ path: 'ui.m.v3', label: 'Pulse', min: 30, max: 220, step: 1 })]);
      } else {
        var u = m.kind === 'len' ? 'l' : '', unit = m.kind === 'len' ? U.lenUnit() : m.kind === 'pct' ? '%' : m.unit;
        body = (m.sides ? PF.seg('ui.m.side', [{ v: 'one', l: 'One value' }, { v: 'each', l: 'Each side' }], v.side) + (v.side === 'each' ? PF.seg('ui.m.which', [{ v: 'left', l: 'Left' }, { v: 'right', l: 'Right' }], v.which) : '') : '') +
          '<div class="stepper-big"><button class="round-btn" data-a="pf-step" data-b="ui.m.v" data-d="' + -(m.kind === 'pct' ? 0.5 : (u === 'l' && U.lenUnit() === 'in' ? 0.25 : 0.5)) + '" data-min="' + (m.kind === 'other' ? 0 : PF.disp(u, m.min)) + '" data-max="' + (m.kind === 'other' ? 99999 : PF.disp(u, m.max)) + '"' + (u ? ' data-u="l"' : '') + ' aria-label="Decrease">' + ic('remove', 22) + '</button>' +
          '<button class="val pf-bigv" data-a="pf-num" data-b="ui.m.v" data-min="' + (m.kind === 'other' ? 0 : PF.disp(u, m.min)) + '" data-max="' + (m.kind === 'other' ? 99999 : PF.disp(u, m.max)) + '" data-step="0.5"' + (u ? ' data-u="l"' : '') + ' data-title="' + esc(m.name) + '" data-unit="' + esc(unit) + '">' + PF.nfmt(PF.disp(u, v.v)) + '<small>' + esc(unit) + '</small></button>' +
          '<button class="round-btn" data-a="pf-step" data-b="ui.m.v" data-d="' + (m.kind === 'pct' ? 0.5 : (u === 'l' && U.lenUnit() === 'in' ? 0.25 : 0.5)) + '" data-min="' + (m.kind === 'other' ? 0 : PF.disp(u, m.min)) + '" data-max="' + (m.kind === 'other' ? 99999 : PF.disp(u, m.max)) + '"' + (u ? ' data-u="l"' : '') + ' aria-label="Increase">' + ic('add', 22) + '</button></div>';
      }
      return { title: esc(m.name), cls: 'tall', body: body + '<input class="txt-input" style="margin-top:10px" data-i="pf-mnote" placeholder="Note (optional)" value="' + esc(v.note) + '" aria-label="Note"/>' +
        (hist.length ? PF.lbl('HISTORY') + PF.group(hist.map(function (h, i) {
          return '<div class="pf-row"><span class="pf-rt"><span class="pf-rl">' + measVal(m, m.kind === 'bp' ? h : h.v) + '</span><span class="pf-rh">' + D.md(h.d) + '</span></span><button class="round-btn sm" data-a="pf-meas-del" data-i="' + (hist.length - 1 - i) + '" aria-label="Delete reading">' + ic('trash-outline', 16) + '</button></div>';
        })) : '') + (m.custom ? '<button class="btn-danger-link" data-a="pf-meas-rm" data-k="' + m.key + '">Delete this measurement</button>' : ''),
        foot: '<button class="btn btn-primary btn-block" data-a="pf-meas-save">Save</button>' };
    };
    P2.I['pf-mnote'] = function (el) { PF.ui.m.note = el.value; };
    P2.A['pf-pulse'] = function () { PF.ui.m.v3 = 70; P2.sheet.render(); };
    P2.A['pf-meas-save'] = function () {
      var v = PF.ui.m, a = Dt.meas[v.key] = Dt.meas[v.key] || [], e = { d: Dt.S.today, v: v.v };
      if (v.v2 !== undefined) { e.v2 = v.v2; e.v3 = v.v3; } if (v.note) e.note = v.note;
      a.push(e); P2.sheet.close(); P2.render(); PF.toast('Saved', '', 'checkmark-circle-outline');
    };
    P2.A['pf-meas-del'] = function (el) { var a = Dt.meas[PF.ui.m.key]; a.splice(+el.getAttribute('data-i'), 1); P2.sheet.render(); P2.render(); };
    P2.A['pf-meas-rm'] = function (el) {
      var k = el.getAttribute('data-k');
      PF.confirm('Delete this measurement?', 'Every value you logged for it goes too.', 'Delete', function () { Dt.customMeas = Dt.customMeas.filter(function (m) { return m.key !== k; }); delete Dt.meas[k]; P2.sheet.closeAll(); P2.render(); });
    };
    PF.ui.mr = null;
    var segSet = PF.set;
    var bpf = PF.set;
    PF.set = function (path, val, quiet) {
      if (path === 'ui.mr') {
        if (val === 'custom') { PF.prompt('Remind me every how many days?', '21', '1 to 365', function (v) { var n = Math.max(1, Math.min(365, parseInt(v, 10) || 21)); Dt.measRemind = String(n); PF.ui.mr = String(n); P2.render(); }, '', 3); return; }
        Dt.measRemind = val; PF.ui.mr = val; if (!quiet) P2.render(); return;
      }
      bpf(path, val, quiet);
    };
    P2.registerScreen({
      id: 'measures', group: 'profile', label: 'Measurements', states: [{ id: 'list', label: 'List' }, { id: 'sheet', label: 'Value sheet (waist)' }, { id: 'bp', label: 'Blood pressure sheet' }],
      enter: function (st) { PF.enter(); PF.open('measures', {}, { reset: true }); if (st === 'sheet') P2.A['pf-meas']({ getAttribute: function () { return 'waist'; } }); if (st === 'bp') P2.A['pf-meas']({ getAttribute: function () { return 'bp'; } }); },
      ref: { imgs: [{ src: 'reference/11-body.png', cap: 'Progress, Body tab (links here)' }], spec: { title: 'Measurements (no screenshot of this screen)', layout: ['Header MEASUREMENTS and "{n} readings"', 'Intro line, reminder block (Never, 7, 14, 30, Custom)', 'Rows: name, latest value, delta chip, sparkline; Not logged yet', 'New measurement button'], states: ['Value sheet with ruler, note, SAVE and HISTORY', 'Blood pressure: systolic, diastolic, optional pulse', 'Limbs: One value or Each side'] } },
      notes: { copied: ['Twelve built-in measures in the same order with the same ranges and defaults.', 'Reminder segmented row with due text; delta chips and sparklines; history with delete; new custom measurement (length or other).'], changed: ['The ruler is a stepper with a slider and typing; body fat uses 0.5 % steps.', 'Shown here because no Progress route named measures was registered when this loaded.'] },
    });
  };
  document.addEventListener('DOMContentLoaded', P2.registerMeasures);

  /* ---- Registry ---- */
  P2.registerScreen({
    id: 'profile', group: 'profile', label: 'Profile',
    states: [{ id: 'main', label: 'With history' }, { id: 'new', label: 'New user (empty)' }, { id: 'edit', label: 'Edit profile sheet' }, { id: 'medals', label: 'Medals sheet' }],
    enter: function (st) {
      if (st === 'new') { PF.enter('first', 'profile'); Dt.activePlace = null; }
      else PF.enter('planned', 'profile');
      PF.stack.length = 0;
      if (st === 'edit') P2.sheet.open('pf-profile', {}); if (st === 'medals') P2.sheet.open('pf-medals', {});
    },
    ref: { imgs: [{ src: 'reference/12-profile.png', cap: 'Profile' }] },
    notes: {
      copied: ['Header with gear and Edit profile pill, name with badge, @handle, stat pills (workouts, time, lifted, level, body weight).', 'Sections in order: Medals, Photos, Gym pass, History with year bars and Best month.', 'Edit profile sheet: name, username, badge, sex, age, height, weight, weekly goal, activity pills with the same clamps.', 'The recap hint: "Pull for your month recap".'],
      changed: ['The pull-down gesture is a visible row that opens the recap (route recap) or says it is built elsewhere.', 'Cover and avatar are placeholders (gradient and initial); photo pickers just flip a flag.', 'Medals use our own simple rules and ribbon glyphs; level is a simple XP count.', 'Extra "More" list links Tools, Journal, Places and Measurements for navigation in the prototype.'],
    },
  });
  P2.registerScreen({
    id: 'gympass', group: 'profile', label: 'Gym pass',
    states: [{ id: 'list', label: 'Passes' }, { id: 'empty', label: 'Empty' }, { id: 'show', label: 'Show at the door' }, { id: 'add', label: 'Add pass sheet' }, { id: 'edit', label: 'Editor sheet' }],
    enter: function (st) {
      PF.enter(); if (st === 'empty') Dt.passes = []; else if (Dt.passes.length === 0) { Dt.passes.push({ id: 'g1', gym: 'Iron Works', code: '4006381333931', type: 'EAN-13', color: '#4F46E5', member: '' }); }
      PF.open('gympass', {}, { reset: true });
      if (st === 'show') PF.open('passshow', { id: Dt.passes[0].id });
      if (st === 'add') P2.sheet.open('pf-passadd', {});
      if (st === 'edit') { PF.ui.pass = JSON.parse(JSON.stringify(Dt.passes[0])); P2.sheet.open('pf-passedit', {}); }
    },
    ref: { spec: { title: 'Gym pass (no screenshot in the study)', layout: ['Eyebrow PROFILE, title Gym pass, top-right Add pass', 'Card per pass: format label, code on a light panel, gym name, member', '"..." menu: Show at the door, Edit, Move up, Move down, Delete (Undo toast)', 'Footer: Stays on your phone only. Nothing is uploaded.'], states: ['Empty: dashed card "Add pass"', 'Show view: full-screen, high contrast, tap anywhere to close', 'Add sheet: camera, screenshot, type the number, save a picture', 'Editor: gym name, code, code type, colour; Save enabled only for a valid code'] } },
    notes: { copied: ['List, empty state, show view, add options, editor with validation per code type, card menu with Undo delete.'], changed: ['Codes are drawn as decorative bars and a QR-like grid. No scanning in a static prototype.'] },
  });
})();
