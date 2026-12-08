/* builder:profile - Settings (study C section 3), About (13), Help topics (14). Rows are a declarative table; everything is in-memory and mirrored onto Dt.S via Dt.applyCfg. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, esc = P2.esc, ic = P2.icon, PF = P2.pf, U = P2.u, W = P2.W;
  var cfg = function () { return Dt.cfg; };
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function secFmt(v) { return v ? (v >= 60 ? Math.floor(v / 60) + ' min' + (v % 60 ? ' ' + (v % 60) + ' s' : '') : v + ' s') : 'Off'; }
  function opt(a) { return a.map(function (x) { return typeof x === 'object' ? x : { v: x, l: x }; }); }

  /* ---- Unit switch keeps the step options valid ---- */
  var baseSet = PF.set;
  PF.set = function (path, val, quiet) {
    var before = cfg().units;
    baseSet(path, val, true);
    if (path === 'cfg.units' && before !== val) {
      if (U.weightSteps().indexOf(cfg().weightStep) < 0) cfg().weightStep = val === 'lb' ? 5 : 2.5;
      Dt.places.forEach(function (p) { p.bar = val === 'lb' ? 45 : 20; p.plates = {}; p.dumbbells = []; });
      PF.tool = {}; Dt.applyCfg();
    }
    if (!quiet) P2.render();
  };

  var LANGS = ['English', 'Deutsch', 'Español', 'Français', 'Italiano', 'Português', 'Nederlands', 'Polski', 'Türkçe', 'Русский', 'हिन्दी', '日本語', '한국어', '中文'];
  var DELOAD = ['Never', 'Every 4 weeks', 'Every 5 weeks', 'Every 6 weeks', 'Every 8 weeks'];
  var homeOn = function () { return cfg().homeCards.filter(function (c) { return c.on; }).length; };

  /* ---- The table ---- */
  var CATS = [
    { id: 'general', label: 'General', group: 'YOUR APP', icon: 'options-outline', groups: [{ rows: [
      { t: 'choice', k: 'theme', label: 'Theme', hint: 'Calorify is light only for now, so this is a placeholder', opts: ['Auto', 'Dark', 'AMOLED black', 'Light'] },
      { t: 'choice', k: 'language', label: 'Language', opts: LANGS },
      { t: 'seg', k: 'units', label: 'Units', opts: ['kg', 'lb'], hint: 'lb also switches distance to miles and the default length unit to inches' },
      { t: 'seg', k: 'lengthUnit', label: 'Body measurements', opts: ['cm', 'in'], cur: function () { return U.lenUnit(); }, hint: 'Follows Units until you pick one' },
      { t: 'choice', k: 'weekStart', label: 'Week starts on', opts: ['Monday', 'Saturday', 'Sunday'], hint: 'Week strip, weekly goal, streak weeks and calendars' },
      { t: 'toggle', k: 'streakByGoal', label: 'Streak by weekly goal', hint: 'Count weeks that met your goal instead of planned days' },
      { t: 'choice', k: 'calSpan', label: 'Activity calendar', opts: ['12 weeks', '12 months'], hint: '12 months shows the whole year; swipe sideways for older ones' },
      { t: 'toggle', k: 'heatLabels', label: 'Days and months on the activity map' },
      { t: 'link', label: 'Background', id: 'bg', value: function () { return cfg().bg; }, act: 'st-sheet', attrs: 'data-s="pf-bg"' },
      { t: 'link', label: 'App icon', hint: 'Android only', id: 'icon', value: function () { return cfg().appIcon; }, act: 'st-sheet', attrs: 'data-s="pf-appicon"' },
      { t: 'link', label: 'Performance', id: 'perf', value: function () { return cfg().perf; }, act: 'st-sheet', attrs: 'data-s="pf-perf"' },
      { t: 'choice', k: 'textSize', label: 'Text size', opts: ['Small', 'Normal', 'Large'], hint: 'On top of your phone\'s text size' },
      { t: 'toggle', k: 'ai', label: 'Features with AI', hint: 'Hides AI-assisted helpers, like pasting a routine from an assistant' },
    ] }], extra: function () { return showcase('Look preview', 'Theme, text size and background show up here as you change them.'); } },

    { id: 'training', label: 'Training', group: 'YOUR APP', icon: 'barbell-outline', groups: [
      { title: 'REST', rows: [
        { t: 'step', k: 'restTimer', label: 'Rest timer', hint: 'Between sets, unless the exercise has its own', min: 0, max: 600, step: 15, fmt: secFmt },
        { t: 'step', k: 'restPause', label: 'Rest-pause and cluster rest', hint: 'Before rest-pause or cluster sets', min: 0, max: 180, step: 5, fmt: secFmt },
        { t: 'step', k: 'restBetweenEx', label: 'Rest between exercises', hint: 'After the last set, before the next exercise', min: 0, max: 900, step: 15, fmt: secFmt, jump: function () { return cfg().restTimer || 90; } },
        { t: 'step', k: 'restBetweenSides', label: 'Rest between sides', hint: 'Per-side exercises: the first tick ends one side', min: 0, max: 300, step: 5, fmt: secFmt, jump: function () { return 15; } },
      ] },
      { title: 'WHILE YOU TRAIN', rows: [
        { t: 'choice', k: 'effort', label: 'Log effort per set', opts: [{ v: 'Off', l: 'Off' }, { v: 'RPE', l: 'RPE', s: '10 means nothing left, 8 means two reps spare' }, { v: 'RIR', l: 'RIR', s: 'Reps in reserve: how many you had left' }], hint: 'RPE 10 means nothing left; 8 means two reps spare. With effort logged, the 1RM estimate uses the RPE chart.' },
        { t: 'choice', k: 'weightStep', label: 'Weight step', hint: 'What the − and + buttons add', opts: function () { return U.weightSteps().map(function (v) { return { v: v, l: v + ' ' + U.units() }; }); }, value: function () { return cfg().weightStep + ' ' + U.units(); } },
        { t: 'choice', k: 'autoProgression', label: 'Auto progression', hint: 'Pre-fills the next step when you start. Add reps adds one rep per set up to 12, then adds weight and restarts at 8. Each exercise can still be tuned on its own page.',
          opts: [{ v: 'Off', l: 'Off' }, { v: 'Add weight', l: 'Add weight', s: 'Same reps, a little heavier' }, { v: 'Add reps', l: 'Add reps', s: 'One more rep per set, then heavier' }] },
        { t: 'choice', k: 'deload', label: 'Deload week', hint: 'An easier week every few weeks: half the sets, 10% less weight, not counted for progression.', opts: DELOAD, value: function () { var v = cfg().deload; return v === 'Never' ? 'Never' : v; } },
        { t: 'toggle', k: 'moveOn', label: 'Move on automatically', hint: 'Moves on after the last set' },
        { t: 'toggle', k: 'chainTimed', label: 'Chain timed sets', hint: 'After the rest, the next timed set starts on its own' },
        { t: 'toggle', k: 'countdown', label: 'Countdown before starting', hint: '3, 2, 1 before the first set' },
        { t: 'toggle', k: 'keepAwake', label: 'Keep the screen on while training' },
        { t: 'toggle', k: 'sleepEnergy', label: 'Sleep and energy', hint: 'Ask when you finish a workout' },
        { t: 'toggle', k: 'tuneSets', label: 'Tune sets per muscle', hint: 'After a routine, rate each muscle and the sets adjust' },
        { t: 'link', label: 'Workout voice', tag: 'BETA', id: 'voice', hint: 'Speaks rest time and what comes next', value: function () { return cfg().voice ? 'On' : 'Off'; }, act: 'st-voice' },
        { t: 'link', label: 'NFC sticker', id: 'nfc', hint: 'Tap the phone on a sticker to start today\'s workout', value: function () { return cfg().nfc ? 'On' : 'Off'; }, act: 'st-sheet', attrs: 'data-s="pf-nfc"' },
        { t: 'link', label: 'Quick Settings tiles', id: 'qs', hint: 'Android only', act: 'st-sheet', attrs: 'data-s="pf-qs"' },
      ] },
      { title: 'ROUTINES', rows: [
        { t: 'toggle', k: 'miniBody', label: 'Small body map on routines', hint: 'Muscles each routine works' },
        { t: 'toggle', k: 'multiPerDay', label: 'Several routines a day', hint: 'More than one routine on the same weekday' },
        { t: 'toggle', k: 'suggestNext', label: 'Suggest the next step', hint: 'Suggests the harder version' },
      ] },
      { title: 'HOW IT LOOKS', rows: [
        { t: 'seg', k: 'layout', label: 'Workout layout', opts: ['Cards', 'List'], hint: 'Cards: one exercise at a time. List: the whole workout on one screen' },
        { t: 'choice', k: 'demo', label: 'Exercise demo while training', opts: ['Large', 'Small', 'Hidden'] },
        { t: 'choice', k: 'demoAnim', label: 'Demo animation', opts: ['Loop', '10 seconds'], hint: '10 seconds plays once then holds the start pose; tap to replay', show: function () { return cfg().demo !== 'Hidden'; } },
        { t: 'link', label: 'My places', icon: 'location-outline', hint: 'The kit you have where you train', route: 'places' },
      ] },
    ] },

    { id: 'reminders', label: 'Reminders & alarm', group: 'YOUR APP', icon: 'notifications-outline', banner: true, groups: [{ rows: [
      { t: 'link', label: 'Training reminder', id: 'reminder', value: function () { return reminderText(); }, act: 'st-reminder' },
      { t: 'choice', k: 'notifSounds', label: 'Notification sounds', hint: 'Android: Workouts, Food and fasting, Photos and measurements', opts: ['Normal', 'Silent', 'From phone'] },
      { t: 'choice', k: 'alarmSound', label: 'Alarm sound', hint: 'Your own file up to 15 s', opts: [{ v: 'Default', l: 'Default' }, { v: 'Soft bell', l: 'Soft bell' }, { v: 'My file (bell.mp3)', l: 'Choose a sound...' }] },
      { t: 'choice', k: 'restEnd', label: 'When rest ends', opts: [{ v: 'Always ring', l: 'Always ring', s: 'Alarm volume, even on silent' }, { v: 'Follow silent mode', l: 'Follow silent mode', s: 'Notification volume, vibrates when muted' }, { v: 'Vibrate only', l: 'Vibrate only' }] },
      { t: 'toggle', k: 'restLight', label: 'Light at the end of rest', hint: 'The screen edges glow when rest is over' },
      { t: 'toggle', k: 'noticeSound', label: 'Notice sound', hint: 'A soft chime with each in-app message' },
      { t: 'toggle', k: 'notifPerm', label: 'Allow notifications (system)', hint: 'Prototype switch: turn it off to see the warning banner' },
    ] }], extra: function () { return showcase('Alerts preview', 'A quiet reminder looks like this on your lock screen.', 'notifications-outline'); } },

    { id: 'home', label: 'Home', group: 'HOME AND EXTRAS', icon: 'home-outline', groups: [
      { title: 'HOME CARDS', custom: function () { return homeCards(); } },
      { rows: [
        { t: 'link', label: 'Health data', id: 'health', hint: 'Steps from Health Connect (Android)', value: function () { return homeOn() + ' on'; }, act: 'st-health' },
        { t: 'toggle', k: 'gamification', label: 'Medals and levels', hint: 'Shows medals and your level on Profile' },
        { t: 'toggle', k: 'gymPass', label: 'Gym pass', hint: 'Your gym card in your profile' },
      ] },
    ] },

    { id: 'widgets', label: 'Widgets', group: 'HOME AND EXTRAS', icon: 'apps-outline', mobile: true, groups: [{ rows: [
      { t: 'link', label: 'Add activity widget', hint: 'Your map of trained days', act: 'st-widget' },
      { t: 'link', label: 'Add stats widget', hint: 'Streak, volume and sessions this week', act: 'st-widget' },
      { t: 'link', label: 'Add muscle map widget', hint: 'The muscles you have worked', act: 'st-widget' },
      { t: 'link', label: 'Today done or not', hint: 'At a glance: did you train today?', act: 'st-widget' },
      { t: 'link', label: 'Add week widget', hint: 'Your week\'s plan, day by day', act: 'st-widget' },
      { t: 'link', label: 'Add sets per muscle widget', hint: 'Your sets this week for each muscle, as a list (Android)', act: 'st-widget' },
      { t: 'toggle', k: 'seeThrough', label: 'See-through background', hint: 'Lets the wallpaper show through (Android)' },
      { t: 'step', k: 'opacity', label: 'Opacity', min: 0, max: 100, step: 5, fmt: function (v) { return v + '%'; }, show: function () { return cfg().seeThrough; } },
    ] }], extra: function () { return showcase('Widget preview', 'This is how the stats widget looks on your home screen.', 'apps-outline'); } },

    { id: 'beta', label: 'Beta', group: 'HOME AND EXTRAS', icon: 'flask-outline', groups: [{ rows: [
      { t: 'toggle', k: 'nutrition', label: 'Nutrition', tag: 'BETA', hint: 'Meals, water and supplements' },
      { t: 'toggle', k: 'routes', label: 'Routes', tag: 'BETA', hint: 'Runs, rides and hikes from GPX or FIT files' },
      { t: 'toggle', k: 'recovery', label: 'Recovery', tag: 'BETA', hint: 'Sauna, cold and breathing, kept apart from your lifting' },
      { t: 'link', label: 'Open Recovery', icon: 'snow-outline', route: 'recovery', show: function () { return cfg().recovery; } },
    ] }], extra: function () {
      return PF.lbl('ABOUT NUTRITION') + PF.group([
        PF.row({ icon: 'fitness-outline', label: 'Part of your training', hint: 'Meals sit next to your workouts' }), PF.row({ icon: 'close-circle-outline', label: 'No scanning, ever', hint: 'Foods are picked by hand' }),
        PF.row({ icon: 'phone-portrait-outline', label: 'Everything on your phone', hint: 'More than 500 foods with photos' }), PF.row({ icon: 'flask-outline', label: 'Still in beta', hint: 'Expect rough edges' }),
      ]) + '<button class="pf-link" data-a="st-toast" data-t="Suggest an idea" data-s="Opens the issue tracker">Suggest an idea</button>';
    } },

    { id: 'data', label: 'Data & backup', group: 'DATA AND HELP', icon: 'cloud-upload-outline', groups: [{ rows: [
      { t: 'link', label: 'Import from another app', icon: 'cloud-download-outline', id: 'import', hint: 'Hevy, Strong, Lyfta, Liftosaur, JEFIT, FitNotes and more', act: 'st-sheet', attrs: 'data-s="pf-import"', chev: true },
      { t: 'link', label: 'Import a route', icon: 'map-outline', act: 'st-toast', attrs: 'data-t="Pick a GPX or FIT file" data-s="Prototype: no file picker"', show: function () { return cfg().routes; } },
      { t: 'link', label: 'Export workouts (CSV)', icon: 'document-text-outline', id: 'export', act: 'st-export' },
      { t: 'link', label: 'Report', icon: 'stats-chart-outline', act: 'st-sheet', attrs: 'data-s="pf-report"' },
      { t: 'link', label: 'Export backup (ZIP)', icon: 'share-outline', act: 'st-toast', attrs: 'data-t="Backup ready" data-s="calorify-backup-' + '2026-11-17.zip' + ' (share sheet)"' },
      { t: 'link', label: 'Import backup', icon: 'download-outline', act: 'st-import-backup' },
      { t: 'link', label: 'Auto backup', icon: 'refresh-outline', id: 'autobackup', value: function () { return cfg().autoBackup; }, act: 'st-sheet', attrs: 'data-s="pf-autobackup"' },
      { t: 'link', label: 'Wear OS watch', icon: 'watch-outline', hint: 'Sync routines and history with a watch', act: 'st-toast', attrs: 'data-t="Watch not found" data-s="Open the watch app first"' },
      { t: 'link', label: 'Export to Strava', tag: 'BETA', icon: 'trending-up-outline', act: 'st-sheet', attrs: 'data-s="pf-strava"' },
      { t: 'link', label: 'Delete workouts only', icon: 'trash-outline', danger: true, act: 'st-del-workouts' },
      { t: 'link', label: 'Delete all my data', icon: 'trash-outline', danger: true, act: 'st-del-all' },
    ] }] },

    { id: 'support', label: 'Support', group: 'DATA AND HELP', icon: 'heart-outline', groups: [{ rows: [
      { t: 'link', label: 'Report a bug', icon: 'bug-outline', hint: 'Tell us what broke', act: 'st-toast', attrs: 'data-t="Report a bug" data-s="Opens the issue tracker"' },
      { t: 'link', label: 'Request a feature', icon: 'bulb-outline', hint: 'What would help your training?', act: 'st-toast', attrs: 'data-t="Request a feature" data-s="Opens the issue tracker"' },
      { t: 'link', label: 'Help topics', icon: 'help-circle-outline', hint: 'Short answers to common questions', route: 'help' },
      { t: 'link', label: 'Rate the app', icon: 'star-outline', hint: 'A rating helps others find it', act: 'st-toast', attrs: 'data-t="Thank you" data-s="Opens the store page"' },
    ] }], extra: function () {
      return '<div class="card pf-thanks">' + ic('heart', 28) + '<b>Thanks for being here</b><span>Your feedback shapes what we build next. Every bug report and idea is read.</span></div>';
    } },
  ];
  var CAT = {}; CATS.forEach(function (c) { CAT[c.id] = c; });
  var GROUP_ORDER = ['YOUR APP', 'HOME AND EXTRAS', 'DATA AND HELP'];

  function reminderText() {
    var r = cfg().reminder; if (!r) return 'Off';
    if (r.mode === 'smart') return 'Smart';
    return (r.h < 10 ? '0' : '') + r.h + ':' + (r.m < 10 ? '0' : '') + r.m;
  }
  function showcase(t, s, icon) {
    return '<div class="card pf-show"><span class="pf-ico">' + ic(icon || 'color-palette-outline', 18) + '</span><span class="pf-rt"><span class="pf-rl">' + esc(t) + '</span><span class="pf-rh">' + esc(s) + '</span></span></div>';
  }

  function hasRowShow(r) { return !r.show || r.show(); }
  function cur(r) { return r.cur ? r.cur() : cfg()[r.k]; }
  function rowHtml(r, cat) {
    if (!hasRowShow(r)) return '';
    var id = cat + '.' + (r.k || r.id || slug(r.label)), path = 'cfg.' + r.k, label = esc(r.label) + (r.tag ? ' <span class="pf-tag">' + r.tag + '</span>' : '');
    if (r.t === 'toggle') return PF.row({ act: 'pf-flip', attrs: 'data-b="' + path + '"', label: label, hint: r.hint, id: id, right: PF.sw(cfg()[r.k]) });
    if (r.t === 'choice') {
      var opts = opt(typeof r.opts === 'function' ? r.opts() : r.opts), c = cfg()[r.k], m = opts.filter(function (o) { return o.v === c; })[0];
      return PF.choiceRow({ path: path, label: label, hint: r.hint, opts: opts, title: r.label, id: id, value: r.value ? r.value() : (m ? m.l : String(c)) });
    }
    if (r.t === 'seg') return PF.segRow(label, path, opt(r.opts), cur(r), r.hint, id);
    if (r.t === 'step') return PF.stepper({ path: path, label: label, hint: r.hint, min: r.min, max: r.max, step: r.step, fmt: r.fmt, jump: r.jump ? r.jump() : undefined, id: id, title: r.label });
    var a = r.route ? PF.go(r.route, null, r.label) : 'data-a="' + r.act + '" ' + (r.attrs || '');
    return PF.row({ act: 'pf-go-raw', attrs: '', label: label, hint: r.hint, id: id, icon: r.icon, tone: r.danger ? 'danger' : '', value: r.value ? esc(r.value()) : undefined, chev: r.t === 'link' && !r.danger, cls: r.danger ? 'danger' : '' }).replace('data-a="pf-go-raw" ', a + ' ');
  }
  function groupHtml(g, cat) {
    if (g.custom) return PF.lbl(g.title) + g.custom();
    var rows = g.rows.map(function (r) { return rowHtml(r, cat); }).filter(Boolean);
    return (g.title ? PF.lbl(g.title) : '') + PF.group(rows);
  }

  /* ---- Home cards panel: switch + reorder arrows ---- */
  function homeCards() {
    var cs = cfg().homeCards;
    return '<div class="pf-hint-top">What you switch on shows up in Home. Use the arrows to change the order.</div>' + '<div class="card pf-group">' + cs.map(function (c, i) {
      return '<div class="pf-row" data-row="home.card-' + c.id + '"><span class="pf-rt"><span class="pf-rl">' + esc(c.label) + '</span><span class="pf-rh">' + esc(c.hint) + '</span></span>' +
        '<span class="pf-mv"><button data-a="st-card-move" data-i="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move ' + esc(c.label) + ' up">' + ic('chevron-up', 16) + '</button>' +
        '<button data-a="st-card-move" data-i="' + i + '" data-d="1"' + (i === cs.length - 1 ? ' disabled' : '') + ' aria-label="Move ' + esc(c.label) + ' down">' + ic('chevron-down', 16) + '</button></span>' +
        '<button class="pf-swbtn" data-a="st-card-flip" data-i="' + i + '" aria-label="' + esc(c.label) + '">' + PF.sw(c.on) + '</button></div>';
    }).join('') + '</div>';
  }
  P2.A['st-card-move'] = function (el) {
    var i = +el.getAttribute('data-i'), d = +el.getAttribute('data-d'), a = cfg().homeCards, t = a[i]; a[i] = a[i + d]; a[i + d] = t; P2.render();
  };
  P2.A['st-card-flip'] = function (el) { var c = cfg().homeCards[+el.getAttribute('data-i')]; c.on = !c.on; P2.render(); };

  /* ---- Settings home: search + category list ---- */
  PF.ui.q = '';
  function banner() {
    if (cfg().notifPerm) return '';
    return '<div class="pf-banner">' + ic('notifications-off-outline', 20) + '<span class="pf-rt"><b>Notifications are off</b><span>The rest alarm won\'t go off with the screen locked</span></span><button class="chip on" data-a="pf-set" data-b="cfg.notifPerm" data-v="true">TURN ON</button></div>';
  }
  function listHtml() {
    return GROUP_ORDER.map(function (g) {
      return PF.lbl(g) + PF.group(CATS.filter(function (c) { return c.group === g; }).map(function (c) {
        return PF.row({ act: 'st-cat', attrs: 'data-c="' + c.id + '"', label: esc(c.label === 'About' ? 'About' : c.label), icon: c.icon, chev: true });
      }).concat(g === 'DATA AND HELP' ? [PF.row({ act: 'pf-go', attrs: 'data-r="about" data-t="About"', label: 'About Training', icon: 'information-circle-outline', chev: true })] : []));
    }).join('');
  }
  function searchResults(q) {
    var nq = norm(q.trim()), out = '';
    if (!nq) {
      return PF.lbl('COMMON QUESTIONS') + helpList(HELP.filter(function (h) { return h.common; }));
    }
    var hits = [];
    CATS.forEach(function (c) {
      c.groups.forEach(function (g) { (g.rows || []).forEach(function (r) {
        if (hasRowShow(r) && (norm(r.label).indexOf(nq) >= 0 || norm(c.label).indexOf(nq) >= 0)) hits.push({ c: c, r: r });
      }); });
    });
    if (hits.length) {
      out += PF.lbl('SETTINGS') + PF.group(hits.map(function (h) {
        return PF.row({ act: 'st-jump', attrs: 'data-c="' + h.c.id + '"' + (h.r ? ' data-id="' + h.c.id + '.' + (h.r.k || h.r.id || slug(h.r.label)) + '"' : ''), icon: h.c.icon, label: esc(h.r ? h.r.label : h.c.label), hint: esc(h.r ? h.c.label : 'Category'), chev: true });
      }));
    }
    var words = nq.split(/\s+/).filter(function (w) { return w.length >= 2; });
    var qs = words.length ? HELP.filter(function (h) { var t = norm(h.q + ' ' + h.a); return words.every(function (w) { return t.indexOf(w) >= 0; }); }) : [];
    if (qs.length) out += PF.lbl('QUESTIONS') + helpList(qs);
    return out || '<div class="pf-empty"><b>Nothing matches that</b><span>Try another word.</span></div>';
  }
  P2.routes.settings = {
    chrome: 'full',
    render: function (p) {
      var c = p.cat && CAT[p.cat];
      if (c) {
        var body = (c.banner ? banner() : '') + c.groups.map(function (g) { return groupHtml(g, c.id); }).join('') + (c.extra ? c.extra() : '');
        return '<div class="pf-hdr"><button class="round-btn" data-a="pf-back" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="pf-ht"><div class="pf-e">SETTINGS</div><div class="pf-t">' + esc(c.label) + '</div></div></div><div class="scroll pf-scroll">' + body + '</div>';
      }
      return PF.page(PF.hdr('Settings', ''), '<div class="pf-search"><div class="search-box" data-a="st-focus" style="margin:0">' + ic('search', 18) + '<input id="st-q" data-i="st-q" placeholder="Search settings or ask" value="' + esc(PF.ui.q) + '" aria-label="Search settings or ask"/></div></div>' +
        '<div id="st-list"' + (PF.ui.sq ? ' hidden' : '') + '>' + listHtml() + '</div><div id="st-res"' + (PF.ui.sq ? '' : ' hidden') + '>' + (PF.ui.sq ? searchResults(PF.ui.q) : '') + '</div>');
    },
    after: function (el, p) {
      if (p.hl) {
        var r = el.querySelector('[data-row="' + p.hl + '"]');
        if (r) { r.classList.add('pf-flash'); if (r.scrollIntoView) r.scrollIntoView({ block: 'center' }); }
      }
    },
  };
  function showResults() {
    var l = document.getElementById('st-list'), r = document.getElementById('st-res'); if (!l || !r) return;
    PF.ui.sq = true; l.hidden = true; r.hidden = false; r.innerHTML = searchResults(PF.ui.q);
  }
  P2.A['st-focus'] = function () { if (!PF.ui.sq) showResults(); var i = document.getElementById('st-q'); if (i) i.focus(); };
  P2.I['st-q'] = function (el) {
    PF.ui.q = el.value; PF.ui.sq = true; showResults();
  };
  P2.A['st-cat'] = function (el) { PF.open('settings', { cat: el.getAttribute('data-c') }); };
  P2.A['st-jump'] = function (el) { PF.ui.q = ''; PF.ui.sq = false; PF.open('settings', { cat: el.getAttribute('data-c'), hl: el.getAttribute('data-id') || undefined }); };
  P2.A['st-sheet'] = function (el) { P2.sheet.open(el.getAttribute('data-s'), {}); };
  P2.A['st-toast'] = function (el) { PF.toast(el.getAttribute('data-t'), el.getAttribute('data-s') || ''); };
  P2.A['st-widget'] = function () { PF.toast('Add it from your launcher', 'Long-press the home screen, then Widgets', 'apps-outline'); };
  P2.A['st-health'] = function () { PF.toast('Health Connect', 'Steps need permission on Android 14 and up', 'footsteps-outline'); };
  P2.A['st-export'] = function () {
    if (!Dt.S.history.length) return PF.toast('Nothing to export yet', 'Log a session first');
    PF.toast('Workouts exported', 'calorify-workouts-2026-11-17.csv (' + Dt.S.history.length + ' sessions)', 'document-text-outline');
  };
  P2.A['st-import-backup'] = function () { PF.confirm('Import a backup?', 'This replaces your current data, media included.', 'Choose file', function () { PF.toast('Couldn\'t read that backup', 'Prototype: no file picker', 'alert-circle-outline'); }); };
  P2.A['st-del-workouts'] = function () {
    PF.confirm('Delete ' + Dt.S.history.length + ' workouts?', 'Your history, records and medals go. Routines, exercises, photos, measurements and settings stay. Export a backup first.', 'Delete workouts', function () {
      Dt.S.history = []; Dt.S.checkins = {}; P2.render(); PF.toast('Workouts deleted', '', 'trash-outline');
    });
  };
  P2.A['st-del-all'] = function () {
    PF.confirm('Delete everything?', 'Sessions, records, routines, notes and profile. This cannot be undone. Export a backup first.', 'Delete everything', function () {
      PF.toast('All data deleted', '', 'trash-outline'); P2.startFirstRun();
    });
  };
  P2.A['st-voice'] = function () { if (cfg().voice) { PF.set('cfg.voice', false); } else P2.sheet.open('pf-voice', {}); };

  /* ---- Sheets ---- */
  function simpleSheet(name, o) { P2.sheetDefs[name] = o; }
  simpleSheet('pf-bg', function () {
    var pats = ['Dots', 'None', 'Grid', 'Your photo'], c = cfg();
    return { title: 'Background', sub: 'It sits behind everything, dimmed so the app stays readable.', body:
      '<div class="pf-tiles4">' + pats.map(function (p) { return '<button class="pf-tile' + (c.bg === p ? ' on' : '') + ' pat-' + slug(p) + '" data-a="pf-set" data-b="cfg.bg" data-v="' + esc(JSON.stringify(p)) + '"><span class="pf-tile-art"></span><span>' + p + '</span></button>'; }).join('') + '</div>' +
      PF.lbl('HOW DARK') + PF.seg('cfg.bgDark', ['Soft', 'Medium', 'Strong'], c.bgDark) +
      '<button class="btn btn-ghost btn-block" style="margin-top:14px" data-a="st-toast" data-t="Choose a photo" data-s="Prototype: no file picker">Choose a photo</button>', foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  });
  simpleSheet('pf-appicon', function () {
    var cols = ['Light', 'Sand', 'Graphite', 'Sage', 'Night'], c = cfg(), cc = { Light: '#F4F4F5', Sand: '#E7D9C0', Graphite: '#3F3F46', Sage: '#B9CBB5', Night: '#1E1B4B' };
    return { title: 'App icon', sub: 'Your home screen may take a few seconds to show the change.', body: PF.lbl('COLOURS') + '<div class="pf-dots">' + cols.map(function (n) {
      return '<button class="pf-dot' + (c.appIcon === n ? ' on' : '') + '" style="background:' + cc[n] + '" data-a="pf-set" data-b="cfg.appIcon" data-v="' + esc(JSON.stringify(n)) + '" aria-label="' + n + '"><span>' + n + '</span></button>';
    }).join('') + '</div>' + PF.lbl('DESIGNS') + PF.pills('ui.iconDesign', ['Material', 'Medal', 'Glass', 'Stopwatch', 'Marble', 'Original'].map(function (x) { return { v: x, l: x }; }), PF.ui.iconDesign || 'Material') };
  });
  var PERF = { Saver: { blur: false, motion: true }, Balanced: { blur: true, motion: false }, Maximum: { blur: true, motion: false, fine: true } };
  simpleSheet('pf-perf', function () {
    var c = cfg(), lv = [['Saver', 'No blur and calmer motion'], ['Balanced', 'Blur and animations without draining the battery'], ['Maximum', 'Finer blur everywhere']];
    return { title: 'Performance', body: lv.map(function (l) {
      return PF.row({ act: 'pf-set', attrs: 'data-b="cfg.perf" data-v="' + esc(JSON.stringify(l[0])) + '"', label: l[0], hint: l[1], cls: 'pf-lvl' + (c.perf === l[0] ? ' on' : ''), right: c.perf === l[0] ? ic('checkmark-circle', 22) : '' });
    }).join('') + PF.lbl('FINE-TUNING') + PF.group([
      PF.toggle({ path: 'ui.blur', label: 'Blur effects' }), PF.toggle({ path: 'ui.reduce', label: 'Reduce motion' }), PF.toggle({ path: 'ui.hz', label: 'Screen at 120 Hz' }),
    ]) + '<div class="hint" style="margin-top:8px">Current level: ' + c.perf + '</div>', foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  });
  PF.ui.blur = true; PF.ui.reduce = false; PF.ui.hz = true;
  simpleSheet('pf-voice', function () {
    return { title: 'How the voice works', body: '<div class="pf-p">When you tick a set it says your rest time and what is next. It counts 3, 2, 1 at the end of rest and speaks over your music at a low volume.</div>',
      foot: '<button class="btn btn-ghost btn-block" data-a="st-toast" data-t="Try the voice" data-s="\'Rest 90 seconds. Next: Incline press\'">Try the voice</button><button class="btn btn-primary btn-block" data-a="st-voice-on">Turn it on</button>' };
  });
  P2.A['st-voice-on'] = function () { P2.sheet.close(); PF.set('cfg.voice', true); };
  simpleSheet('pf-nfc', function () {
    return { title: 'One sticker for every day of the week', body: '<div class="pf-p">It opens today\'s workout, or says it is a rest day. Write it once.</div>' + PF.group([
      PF.row({ act: 'st-toast', attrs: 'data-t="Hold the phone to a sticker" data-s="NTAG213, NTAG215 or NTAG216"', label: 'Write a sticker', icon: 'phone-portrait-outline', chev: true }), PF.toggle({ path: 'cfg.nfc', label: 'Use the sticker' })]) };
  });
  simpleSheet('pf-qs', function () {
    return { title: 'Quick Settings tiles', body: PF.group([
      PF.row({ act: 'st-toast', attrs: 'data-t="Tile added" data-s="Today\'s workout"', label: 'Today\'s workout', hint: 'Start from the shade', icon: 'play-outline', chev: true }),
      PF.row({ act: 'st-toast', attrs: 'data-t="Tile added" data-s="Gym pass"', label: 'Gym pass', hint: 'Show your code at the door', icon: 'qr-code-outline', chev: true })]) };
  });

  /* Reminder */
  P2.A['st-reminder'] = function () {
    var r = cfg().reminder; PF.ui.rem = r ? { mode: r.mode, h: r.h, m: r.m, again: r.again } : { mode: 'fixed', h: 19, m: 0, again: 0 };
    P2.sheet.open('pf-reminder', {});
  };
  function habit() {
    var h = Dt.S.history, cnt = {}, max = 0;
    h.forEach(function (s) { var d = D.dow(s.date); cnt[d] = (cnt[d] || 0) + 1; max = Math.max(max, cnt[d]); });
    if (h.length < 3 || max < 2) return 'Log a few more sessions and it will learn your days.';
    var days = Object.keys(cnt).filter(function (d) { return cnt[d] >= 0.6 * max; }).slice(0, 6).map(function (d) { return D.DAYS[+d]; });
    return 'You usually train ' + days.join(', ') + ' around 18:15.';
  }
  simpleSheet('pf-reminder', function () {
    var r = PF.ui.rem, t = (r.h < 10 ? '0' : '') + r.h + ':' + (r.m < 10 ? '0' : '') + r.m;
    return { title: 'Training reminder', cls: 'tall', body: PF.seg('ui.rem.mode', [{ v: 'fixed', l: 'Fixed time' }, { v: 'smart', l: 'Smart' }], r.mode) + (r.mode === 'fixed' ?
      '<div class="pf-bigtime">' + t + '</div>' + PF.group([PF.stepper({ path: 'ui.rem.h', label: 'Hour', min: 0, max: 23, step: 1 }), PF.stepper({ path: 'ui.rem.m', label: 'Minute', min: 0, max: 45, step: 15 })]) +
      '<div class="hint" style="margin:8px 2px">A nudge at this time, only on the days your routine is planned.</div>' :
      '<div class="card pf-habit"><b>' + esc(habit()) + '</b></div><div class="hint" style="margin:8px 2px">It uses the days and the time you actually train, and stays quiet on a day you already trained.</div>') +
      PF.lbl('HAVEN\'T TRAINED YET? REMIND ME AGAIN') + PF.seg('ui.rem.again', [{ v: 0, l: 'No' }, { v: 1, l: '+1 h' }, { v: 2, l: '+2 h' }, { v: 3, l: '+3 h' }], r.again) +
      '<div class="hint" style="margin:8px 2px">Just once, and only if you haven\'t logged a workout that day.</div>',
      foot: '<button class="btn btn-primary btn-block" data-a="st-rem-save">Save</button><button class="btn-danger-link" data-a="st-rem-never">Never</button>' };
  });
  P2.A['st-rem-save'] = function () { var r = PF.ui.rem; cfg().reminder = { mode: r.mode, h: r.h, m: r.m, again: r.again }; Dt.applyCfg(); P2.sheet.close(); PF.toast('Reminder saved', r.mode === 'smart' ? 'Smart' : 'Daily at ' + reminderText(), 'notifications-outline'); };
  P2.A['st-rem-never'] = function () { cfg().reminder = null; Dt.applyCfg(); P2.sheet.close(); P2.render(); };

  /* Data sheets */
  simpleSheet('pf-import', function () {
    var apps = ['Hevy (workout_data.csv)', 'Strong (strong.csv)', 'Lyfta (LyftaExport.csv)', 'Liftosaur', 'JEFIT', 'StrongLifts (.csv)', 'FitNotes (.fitnotes)', 'openGym (.json/.zip)', 'Garmin (.fit/.zip)', 'Any CSV with date, exercise, reps and weight'];
    return { title: 'Import from another app', sub: 'Which apps it reads', cls: 'tall', body: '<div class="pf-apps">' + apps.map(function (a) { return '<span class="chip outline">' + esc(a) + '</span>'; }).join('') + '</div>' +
      '<div class="hint" style="margin:10px 2px">If the file does not state units it asks which unit it is in.</div>',
      foot: '<button class="btn btn-primary btn-block" data-a="st-import-go">Choose file</button><button class="btn btn-ghost btn-block" data-a="st-import-paste">Paste a workout from Hevy</button>' };
  });
  P2.A['st-import-go'] = function () { P2.sheet.open('pf-choice', { title: 'Which unit is that file in?', opts: [{ v: 'kg', l: 'Kilograms' }, { v: 'lb', l: 'Pounds' }], cur: null, set: function () { PF.toast('Imported 12 sessions', '3 weigh-ins', 'checkmark-circle-outline'); } }); };
  P2.A['st-import-paste'] = function () { P2.sheet.close(); PF.toast('Nothing new to import', 'Copy a workout from Hevy first', 'information-circle-outline'); };
  simpleSheet('pf-report', function () {
    var u = PF.ui; u.rr = u.rr || '30D'; u.rk = u.rk || 'Summary';
    return { title: 'Report', body: PF.lbl('RANGE') + PF.seg('ui.rr', ['7D', '30D', '90D', '1Y'], u.rr) + PF.lbl('KIND') + PF.pills('ui.rk', [{ v: 'Summary', l: 'Summary' }, { v: 'Training', l: 'Training, for your coach' }, { v: 'Everything', l: 'Everything' }], u.rk),
      foot: '<button class="btn btn-primary btn-block" data-a="st-toast" data-t="Report ready" data-s="PDF shared">Share PDF</button><div class="pf-two"><button class="btn btn-ghost" data-a="st-toast" data-t="CSV exported">Export CSV</button><button class="btn btn-ghost" data-a="st-toast" data-t="Copied as Markdown">Copy as Markdown</button></div>' };
  });
  simpleSheet('pf-autobackup', function () {
    return { title: 'Auto backup', body: PF.lbl('WHEN') + PF.pills('cfg.autoBackup', ['Off', 'After each workout', 'Once a day', 'Once a week', 'When you leave the app'].map(function (x) { return { v: x, l: x }; }), cfg().autoBackup) +
      PF.group([PF.row({ act: 'st-toast', attrs: 'data-t="Choose a folder" data-s="A folder shared with your sync app"', label: 'Choose folder', hint: 'Share it with Nextcloud or Syncthing', chev: true, icon: 'folder-outline' }), PF.stepper({ path: 'cfg.backupCopies', label: 'Copies to keep', min: 1, max: 30, step: 1 })]) +
      '<button class="btn btn-ghost btn-block" style="margin-top:12px" data-a="st-toast" data-t="Synced" data-s="Merged changes, nothing deleted">Sync now</button><div class="hint" style="margin-top:8px">Last backup: never</div>', foot: '<button class="btn btn-primary btn-block" data-a="sheet-close">Done</button>' };
  });
  simpleSheet('pf-strava', function () {
    var S = Dt.S, last = S.history.slice().sort(function (a, b) { return b.ts - a.ts; })[0], u = PF.ui;
    u.sm = u.sm || (last ? last.date.slice(0, 7) : S.today.slice(0, 7)); if (!u.sd && last) u.sd = last.date;
    var days = {}; S.history.forEach(function (h) { days[h.date] = 1; });
    var list = S.history.filter(function (h) { return h.date === u.sd; });
    return { title: 'Strava', cls: 'tall', sub: 'Pick a workout to take it to Strava', body: '<div class="pf-tag" style="position:static;display:inline-block;margin-bottom:8px">BETA</div><div class="hint" style="margin-bottom:8px">You get a .fit file: upload it at strava.com/upload/select and it shows up as a Weight Training with your sets.</div>' +
      PF.calendar(u.sm, function (k) { return days[k] ? 'dot' : ''; }, u.sd, 'st-strava-day', 'st-strava-month') +
      (list.length ? list.map(function (h) { return '<button class="opt" data-a="st-toast" data-t="' + esc('Calorify ' + h.date + '.fit') + '" data-s="Share sheet opened"><span class="grow"><div class="ot">' + D.long(h.date) + '</div><div class="os">' + h.setCount + ' sets · ' + Math.round(h.durationSec / 60) + ' min</div></span>' + ic('share-outline', 20) + '</button>'; }).join('') :
        '<div class="empty">No workouts to export yet.</div>') };
  });
  P2.A['st-strava-day'] = function (el) { PF.ui.sd = el.getAttribute('data-d'); P2.sheet.render(); };
  P2.A['st-strava-month'] = function (el) { PF.ui.sm = PF.shiftMonth(PF.ui.sm, +el.getAttribute('data-d')); P2.sheet.render(); };

  /* ---- Help topics ---- */
  var HELP = [
    { q: 'How do I make a superset?', a: 'In the routine editor, link two exercises. Tap the link again for a jump set.', show: { r: 'routines', t: 'Routines' }, common: true },
    { q: 'How do I use a rep range like 8-12?', a: 'Long-press the reps in the routine editor and set a low and high end.', show: { r: 'routines', t: 'Routines' }, common: true },
    { q: 'How do I mark a rest, sick or travel day?', a: 'Long-press the day in the Home week strip and pick Illness, Travel, Injury or Rest.', show: { r: 'home' }, common: true },
    { q: 'Can I use lb for just one exercise?', a: 'Yes. Open the exercise menu during a workout and change its unit.', common: true },
    { q: 'How do I rest differently for one exercise?', a: 'Each exercise has its own rest in its settings, 15 to 600 seconds. Otherwise the Rest timer default applies.', show: { cat: 'training', id: 'training.restTimer' }, common: true },
    { q: 'How do I bring workouts from Hevy or Strong?', a: 'Settings, Data & backup, Import from another app, then choose the file.', show: { cat: 'data', id: 'data.import' }, common: true },
    { q: 'How do I move my data to a new phone?', a: 'Export a backup (ZIP) on the old phone, then import it on the new one.', show: { cat: 'data', id: 'data.export' }, common: true },
    { q: 'The app feels slow. What can I do?', a: 'Settings, General, Performance. Pick Saver for no blur and calmer motion.', show: { cat: 'general', id: 'general.perf' }, common: true },
    { q: 'Why did my streak break?', a: 'A planned day without a workout breaks it. Mark the day off, or switch on Streak by weekly goal.', show: { cat: 'general', id: 'general.streakByGoal' } },
    { q: 'How do I change the order of Home?', a: 'Settings, Home, Home cards. Use the arrows to move a card and the switch to hide it.', show: { cat: 'home' }, common: true },
    { q: 'How do I create my own exercise?', a: 'Open the Library and tap New exercise. Custom exercises show in every place.', show: { r: 'library', t: 'Library' }, common: true },
    { q: 'How do I log left and right separately?', a: 'Turn on Each side in the exercise settings.' },
    { q: 'Are dumbbells counted as one or a pair?', a: 'Turn on the pair setting for the exercise; volume then counts both.' },
    { q: 'What if a timed set goes past the time?', a: 'Choose Keep counting in the timed set settings and it keeps going until you stop it.' },
    { q: 'How many plates do I need?', a: 'Use the Plate calculator in Tools, and set your bar and plates in My places.', show: { r: 'tools' } },
    { q: 'Can it add warm-up sets for me?', a: 'Yes. Set it per exercise, or use the Warm-up calculator in Tools.', show: { r: 'tool', p: { id: 'warm' } } },
    { q: 'How do I keep my gym card in the app?', a: 'Profile, Gym pass, Add pass. Switch it on under Settings, Home.', show: { r: 'gympass', t: 'Gym pass' } },
    { q: 'My steps are not showing.', a: 'Steps need Health Connect permission on Android 14 and up.', show: { cat: 'home', id: 'home.health' } },
    { q: 'Can I start a workout by tapping my phone?', a: 'With an NFC sticker, on phones that have NFC.', show: { cat: 'training', id: 'training.nfc' } },
    { q: 'How do I compare with my last workout?', a: 'The race pill in a session shows how you are doing against last time.' },
  ];
  function helpList(items) {
    if (!items.length) return '<div class="pf-empty"><b>Nothing matches that</b><span>Try another word.</span></div>';
    return items.map(function (h) {
      var s = h.show, btn = '';
      if (s) btn = '<button class="chip btnlike" data-a="st-show" data-s="' + esc(JSON.stringify(s)) + '">Show me ' + ic('chevron-forward', 12) + '</button>';
      return '<div class="card pf-qa"><div class="pf-q">' + esc(h.q) + '</div><div class="pf-a">' + esc(h.a) + '</div>' + btn + '</div>';
    }).join('');
  }
  P2.A['st-show'] = function (el) {
    var s = PF.dv(el, 's');
    if (s.cat) { PF.ui.q = ''; PF.ui.sq = false; return PF.open('settings', { cat: s.cat, hl: s.id }); }
    if (!PF.has(s.r)) return PF.toast(s.t || 'Not built yet', 'This screen is built in another pass', 'time-outline');
    if (s.r === 'home') { PF.stack.length = 0; return P2.go('home', {}); }
    PF.open(s.r, s.p || {});
  };
  PF.ui.hq = '';
  P2.routes.help = {
    chrome: 'full',
    render: function () {
      var q = norm(PF.ui.hq).split(/\s+/).filter(function (w) { return w.length >= 2; });
      var items = q.length ? HELP.filter(function (h) { var t = norm(h.q + ' ' + h.a); return q.every(function (w) { return t.indexOf(w) >= 0; }); }) : HELP;
      return PF.page(PF.hdr('Help topics', HELP.length + ' short answers'), '<div class="pf-search"><div class="search-box" style="margin:0">' + ic('search', 18) + '<input data-i="st-hq" placeholder="Ask a question" value="' + esc(PF.ui.hq) + '" aria-label="Search help"/></div></div><div id="st-hres">' + helpList(items) + '</div>');
    },
  };
  P2.I['st-hq'] = function (el) {
    PF.ui.hq = el.value;
    var q = norm(el.value).split(/\s+/).filter(function (w) { return w.length >= 2; });
    var items = q.length ? HELP.filter(function (h) { var t = norm(h.q + ' ' + h.a); return q.every(function (w) { return t.indexOf(w) >= 0; }); }) : HELP;
    document.getElementById('st-hres').innerHTML = helpList(items);
  };

  /* ---- About ---- */
  P2.routes.about = {
    chrome: 'full',
    render: function () {
      return PF.page(PF.hdr('About', ''), '<div class="pf-about"><div class="pf-logo">' + ic('barbell', 34) + '</div><div class="pf-an">Nomzo Training</div><span class="chip">Version 1.0.2 (prototype)</span></div>' +
        PF.group([PF.row({ icon: 'phone-portrait-outline', label: 'Offline first', hint: 'Your training works without a connection and syncs when it can.' }),
          PF.row({ icon: 'lock-closed-outline', label: 'Your data is yours', hint: 'Export it to CSV whenever you like, and delete it all in one tap.' }),
          PF.row({ icon: 'sparkles-outline', label: 'Honest maths', hint: 'Volume, records and streaks come from your own sets.' })]) +
        PF.lbl('WHAT\'S INSIDE') + PF.group([PF.row({ icon: 'barbell-outline', label: Dt.exercises.length + ' exercises', hint: 'Each one with step-by-step instructions.' }),
          PF.row({ icon: 'calculator-outline', label: '12 calculators', hint: '1RM, plates, BMI, calories, body fat, FFMI, warm-up, RPE load, DOTS, Wilks, protein and water, with published formulas.' }),
          PF.row({ icon: 'trending-up-outline', label: 'Built by lifters, for lifters', hint: '' })]) +
        '<div class="pf-two" style="margin-top:12px"><button class="card pf-lk" data-a="st-toast" data-t="Privacy policy" data-s="Opens in the browser"><b>PRIVACY</b>Policy</button><button class="card pf-lk" data-a="st-toast" data-t="Contact" data-s="Opens your mail app"><b>CONTACT</b>Say hello</button></div>');
    },
  };

  /* ---- Registry ---- */
  var IMG = 'reference/';
  P2.registerScreen({
    id: 'settings', group: 'profile', label: 'Settings',
    states: [{ id: 'home', label: 'Category list' }, { id: 'search', label: 'Search focused (common questions)' }, { id: 'general', label: 'General' }, { id: 'training', label: 'Training' }, { id: 'reminders', label: 'Reminders & alarm' },
      { id: 'homecat', label: 'Home' }, { id: 'widgets', label: 'Widgets' }, { id: 'beta', label: 'Beta' }, { id: 'data', label: 'Data & backup' }, { id: 'support', label: 'Support' }, { id: 'about', label: 'About' }, { id: 'help', label: 'Help topics' }],
    enter: function (st) {
      PF.enter();
      if (st === 'about') return PF.open('about', {}, { reset: true });
      if (st === 'help') return PF.open('help', {}, { reset: true });
      PF.open('settings', {}, { reset: true });
      if (st === 'search') { PF.ui.sq = true; return P2.render(); }
      if (st && st !== 'home') PF.open('settings', { cat: st === 'homecat' ? 'home' : st });
    },
    ref: { imgs: [{ src: IMG + '08-settings.png', cap: 'Settings, category list' }], spec: { title: 'Settings sub-pages (no screenshot in the study)', layout: ['Eyebrow SETTINGS, category title, back', 'Rise-in cards of rows: label, control, hint', 'General: theme, language, units, week start, streak mode, calendar span, background, app icon, performance, text size, AI', 'Training: REST, WHILE YOU TRAIN, ROUTINES, HOW IT LOOKS', 'Reminders: training reminder sheet, sounds, rest-end behaviour', 'Home cards order, Widgets, Beta switches, Data & backup, Support'], states: ['Search swaps the list for matching rows and help answers', 'Notification warning banner when permission is off'] } },
    notes: {
      copied: ['Search field, three labelled groups (YOUR APP, HOME AND EXTRAS, DATA AND HELP), nine categories with the same defaults, steps and ranges.', 'Search matches rows and help questions; empty focus shows Common questions; a result jumps to its row and flashes it.', 'Rest steppers (15 s, 5 s steps, Off at 0, plus-from-Off jumps), weight step options per unit, auto progression, deload, countdown and the other toggles.', 'Reminder sheet (Fixed or Smart, again-reminder), sounds, rest-end choice, permission banner.'],
      changed: ['Light only: the Theme row stays but defaults to Light and says so. Our nav, pills and 10px hairline cards replace the dark raised cards.', 'Widgets and Nutrition rows kept for parity, but nutrition itself is a separate Calorify module.', 'Home card reorder uses up / down arrows instead of drag handles.', 'Settings used by the session are mirrored on the shared state: units, weightStep, restDefault, autoProgress / autoProgressMode, countdownOn, weeklyGoal (profile), weekStart.'],
    },
  });
})();
