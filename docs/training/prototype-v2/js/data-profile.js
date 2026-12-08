/*
 * builder:profile - persistent in-memory state for Profile, Settings, Tools, Notes, Places, Gym pass, Measurements,
 * Circuits and Recovery. Unlike Dt.S it survives scenario switches (except the "first" scenario, which blanks it).
 * Settings the session / home code may read are mirrored onto Dt.S (see Dt.applyCfg).
 */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, TM = window.TM;

  /* ---- Units ---- */
  var U = (P2.u = {});
  U.LB = TM.LB;
  U.units = function () { return (Dt.S && Dt.S.units) || 'kg'; };
  U.lenUnit = function () { return Dt.cfg.lengthUnit || (U.units() === 'lb' ? 'in' : 'cm'); };
  U.toW = function (kg) { return U.units() === 'lb' ? kg * U.LB : kg; };
  U.fromW = function (v) { return U.units() === 'lb' ? v / U.LB : v; };
  U.toL = function (cm) { return U.lenUnit() === 'in' ? cm / 2.54 : cm; };
  U.fromL = function (v) { return U.lenUnit() === 'in' ? v * 2.54 : v; };
  function r1(n) { return Math.round(n * 10) / 10; }
  U.fmtW = function (kg, dp) { var v = U.toW(kg); return P2.fmt.num(dp === undefined ? r1(v) : +v.toFixed(dp)) + ' ' + U.units(); };
  U.fmtL = function (cm) { var v = U.toL(cm); return P2.fmt.num(r1(v)) + ' ' + U.lenUnit(); };
  U.fmtHeight = function (cm) {
    if (U.lenUnit() !== 'in') return Math.round(cm) + ' cm';
    var t = Math.round(cm / 2.54); return Math.floor(t / 12) + '′' + (t % 12) + '″';
  };
  U.plates = function () { return U.units() === 'lb' ? TM.PLATES_LB : TM.PLATES_KG; };
  U.defaultBar = function () { return U.units() === 'lb' ? 45 : 20; };
  U.weightSteps = function () { return U.units() === 'lb' ? [1, 2.5, 5, 10] : [0.5, 1, 1.25, 2, 2.5, 5]; };

  /* ---- Profile + settings defaults ---- */
  var GEAR = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Weighted', 'Band', 'Kettlebell', 'Rings', 'Other'];
  Dt.GEAR = GEAR;
  Dt.PRESETS = {
    gym: { name: 'Gym', icon: 'barbell-outline', gear: GEAR.slice() },
    home: { name: 'Home', icon: 'home-outline', gear: ['Bodyweight', 'Dumbbell', 'Kettlebell', 'Band', 'Weighted'] },
    outdoors: { name: 'Outdoors', icon: 'leaf-outline', gear: ['Bodyweight', 'Band'] },
  };
  var DEF_PLATES = { 25: 2, 20: 2, 15: 2, 10: 2, 5: 2, 2.5: 2, 1.25: 2 };

  function defProf() { return { name: 'Alex', username: '', badge: null, sex: 'male', age: 28, height: 175, weight: 75, activity: 1.55, photo: false, cover: false }; }
  function defCfg() {
    return {
      // General
      theme: 'Light', language: 'English', units: 'kg', lengthUnit: null, weekStart: 'Monday', streakByGoal: false, calSpan: '12 weeks', heatLabels: true,
      bg: 'Dots', bgDark: 'Medium', appIcon: 'Light', perf: 'Balanced', textSize: 'Normal', ai: true,
      // Training
      restTimer: 90, restPause: 20, restBetweenEx: 0, restBetweenSides: 0, effort: 'Off', weightStep: 2.5, autoProgression: 'Off', deload: 'Never',
      moveOn: true, chainTimed: false, countdown: true, keepAwake: true, sleepEnergy: true, tuneSets: true, voice: false, nfc: false,
      miniBody: true, multiPerDay: false, suggestNext: true, layout: 'Cards', demo: 'Large', demoAnim: 'Loop',
      // Reminders
      reminder: null, notifSounds: 'Normal', alarmSound: 'Default', restEnd: 'Follow silent mode', restLight: false, noticeSound: true, notifPerm: true,
      // Home
      homeCards: [
        { id: 'week', label: 'Week checks', hint: 'The weekday strip', on: true }, { id: 'steps', label: 'Steps', hint: 'Needs Health Connect', on: false },
        { id: 'stats', label: 'This week', hint: 'Volume, sets, PRs and the goal ring', on: true }, { id: 'routines', label: 'Routines', hint: 'Your routine folders', on: true },
        { id: 'activity', label: 'Activity', hint: 'The heatmap of trained days', on: true }, { id: 'suggested', label: 'Suggested', hint: 'Recommended exercises', on: true },
        { id: 'shortcuts', label: 'Shortcuts', hint: 'Routines, Tools and Journal folders', on: true }, { id: 'nutrition', label: 'Nutrition', hint: 'Calorify nutrition lives in its own tab', on: false },
        { id: 'recovery', label: 'Recovery', hint: 'Sauna, cold and breathing', on: false }, { id: 'routes', label: 'Routes', hint: 'Runs, rides and hikes', on: false },
      ],
      gamification: true, gymPass: true,
      // Widgets / Beta
      seeThrough: false, opacity: 35, nutrition: false, routes: true, recovery: false,
      // Data
      autoBackup: 'Off', backupCopies: 5,
    };
  }
  Dt.defProf = defProf; Dt.defCfg = defCfg;
  Dt.prof = defProf();
  Dt.cfg = defCfg();

  /* ---- Places ---- */
  Dt.places = [];
  Dt.activePlace = null;
  var placeSeq = 1;
  Dt.makePlace = function (name, gear, withPlates) {
    var p = { id: 'pl' + (placeSeq++), name: name, gear: gear.slice(), bar: U.defaultBar(), plates: withPlates ? JSON.parse(JSON.stringify(DEF_PLATES)) : {}, dumbbells: [] };
    if (U.units() === 'lb') p.plates = {};
    Dt.places.push(p); return p;
  };
  Dt.place = function (id) { return Dt.places.filter(function (p) { return p.id === id; })[0] || null; };
  Dt.activePlaceObj = function () { return Dt.activePlace ? Dt.place(Dt.activePlace) : null; };
  Dt.fitCount = function (gear) {
    var n = 0;
    Dt.exercises.forEach(function (e) {
      var eq = e.equipment === 'Cardio' ? 'Machine' : e.equipment;
      if (e.custom || eq === 'Bodyweight' || !gear || gear.indexOf(eq) >= 0) n++;
    });
    return n;
  };

  /* ---- Journal ---- */
  Dt.NOTE_KINDS = {
    note: { label: 'Note', icon: 'pencil', color: '#4F46E5', tint: '#EEF2FF' },
    plan: { label: 'Plan', icon: 'map-outline', color: '#B45309', tint: '#FEF3C7' },
    win: { label: 'Win', icon: 'checkmark-circle', color: '#16A34A', tint: '#F0FDF4' },
    niggle: { label: 'Niggle', icon: 'warning', color: '#DC2626', tint: '#FEF2F2' },
  };
  Dt.FOLDER_COLORS = ['#4F46E5', '#16A34A', '#F47551', '#0EA5E9', '#B45309'];
  function seedNotes() {
    Dt.folders = [{ id: 'f1', name: 'Shoulder rehab', color: '#F47551' }];
    Dt.notes = [
      { id: 'n1', kind: 'win', text: 'Bench 80 kg for 5\nFelt smooth, bar speed was good. Try 82.5 next week.', date: '2026-11-16', ex: 'bench-press', folder: null, pin: false, links: [], media: 1, ts: 5 },
      { id: 'n2', kind: 'niggle', text: 'Left shoulder pinches on overhead press\nStarts at the second set. Warm up with band pull-aparts and keep the elbows a bit forward.', date: '2026-11-14', ex: 'overhead-press', folder: 'f1', pin: true, links: [{ name: 'Rehab video', url: 'https://example.com/rehab' }], media: 0, ts: 4 },
      { id: 'n3', kind: 'plan', text: 'Deload week from 23 Nov\nHalf the sets, 10% lighter. Keep squats at RPE 7.', date: '2026-11-14', ex: null, folder: null, pin: false, links: [], media: 0, ts: 3 },
      { id: 'n4', kind: 'note', text: 'Row cues\nPull to the belly button, chest proud, no swinging.', date: '2026-11-10', ex: 'barbell-row', folder: null, pin: true, links: [], media: 2, ts: 2 },
      { id: 'n5', kind: 'note', text: 'Slept badly\nSessions feel heavy after 5 hours of sleep. Keep it light on those days.', date: '2026-11-03', ex: null, folder: 'f1', pin: false, links: [], media: 0, ts: 1 },
    ];
  }
  Dt.noteSeq = 10;

  /* ---- Gym pass ---- */
  Dt.PASS_TYPES = ['QR', 'Code 128', 'EAN-13', 'Code 39'];
  function seedPasses() {
    Dt.passes = [
      { id: 'g1', gym: 'Iron Works', code: '4006381333931', type: 'EAN-13', color: '#4F46E5', member: '' },
      { id: 'g2', gym: 'City Pool & Fitness', code: 'CPF-208841', type: 'Code 128', color: '#0EA5E9', member: '' },
    ];
  }
  seedPasses();

  /* ---- Measurements ---- */
  Dt.MEAS = [
    { key: 'neck', name: 'Neck', kind: 'len', min: 15, max: 80, def: 38 }, { key: 'shoulders', name: 'Shoulders', kind: 'len', min: 25, max: 200, def: 115 },
    { key: 'chest', name: 'Chest', kind: 'len', min: 40, max: 200, def: 100 }, { key: 'arm', name: 'Arm', kind: 'len', min: 10, max: 80, def: 34, sides: true },
    { key: 'forearm', name: 'Forearm', kind: 'len', min: 10, max: 60, def: 28, sides: true }, { key: 'waist', name: 'Waist', kind: 'len', min: 30, max: 200, def: 84 },
    { key: 'abdomen', name: 'Abdomen', kind: 'len', min: 30, max: 200, def: 88 }, { key: 'hips', name: 'Hips', kind: 'len', min: 40, max: 200, def: 98 },
    { key: 'thigh', name: 'Thigh', kind: 'len', min: 20, max: 120, def: 56, sides: true }, { key: 'calf', name: 'Calf', kind: 'len', min: 15, max: 80, def: 38, sides: true },
    { key: 'bodyfat', name: 'Body fat', kind: 'pct', min: 3, max: 60, def: 20 }, { key: 'bp', name: 'Blood pressure', kind: 'bp' },
  ];
  Dt.meas = {};
  function seedMeas() {
    Dt.meas = {
      waist: [{ d: '2026-10-05', v: 85.5 }, { d: '2026-10-26', v: 84.5 }, { d: '2026-11-12', v: 84 }],
      chest: [{ d: '2026-10-05', v: 99 }, { d: '2026-11-12', v: 100.5 }],
      neck: [{ d: '2026-11-12', v: 38 }],
      arm: [{ d: '2026-10-05', v: 33.5 }, { d: '2026-11-12', v: 34.5 }],
      bodyfat: [{ d: '2026-10-05', v: 19 }, { d: '2026-11-12', v: 18 }],
      bp: [{ d: '2026-11-12', v: 118, v2: 76, v3: 62 }],
      hips: [{ d: '2026-11-12', v: 98 }],
    };
    Dt.measRemind = 'never';
  }
  Dt.measLatest = function (key) { var a = Dt.meas[key]; return a && a.length ? a[a.length - 1] : null; };

  /* ---- Circuits ---- */
  Dt.circuits = [];
  function seedCircuits() {
    Dt.circuits = [
      { id: 'c1', name: 'Core finisher', rounds: 3, roundRest: 60, steps: [
        { ex: 'plank', work: 40, rest: 15 }, { ex: 'russian-twist', work: 40, rest: 15 }, { ex: 'crunch', work: 40, rest: 15 }, { ex: 'glute-bridge', work: 40, rest: 15 }] },
      { id: 'c2', name: 'Cardio burner', rounds: 4, roundRest: 45, steps: [
        { ex: 'burpee', work: 30, rest: 15 }, { ex: 'kettlebell-swing', work: 40, rest: 20 }, { ex: 'push-up', work: 30, rest: 15 }] },
    ];
    Dt.circuitSeq = 5;
  }
  Dt.circuitTotal = function (c) {
    var per = 0; c.steps.forEach(function (s, i) { per += s.work + (i < c.steps.length - 1 ? s.rest : 0); });
    return per * c.rounds + (c.rounds > 1 ? c.roundRest * (c.rounds - 1) : 0);
  };

  /* ---- Recovery ---- */
  Dt.RECOV_KINDS = {
    sauna: { name: 'Sauna', sub: 'Time, heat and rounds', icon: 'flame-outline', tone: 'heat' },
    cold: { name: 'Cold plunge', sub: 'Ice bath or cold shower', icon: 'snow-outline', tone: 'cold' },
    contrast: { name: 'Contrast', sub: 'Hot and cold, round after round', icon: 'swap-horizontal-outline', tone: 'heat' },
    breath: { name: 'Breathing', sub: 'Guided, to slow everything down', icon: 'cloud-outline', tone: 'rest' },
  };
  function seedRecov() {
    Dt.recov = {
      goalHeat: 60, goalCold: 60, tipSeen: false, seq: 10,
      log: [
        { id: 'r1', kind: 'sauna', date: '2026-11-17', heat: 10, rest: 5, temp: 80, rounds: 2, feel: 4 },
        { id: 'r2', kind: 'breath', date: '2026-11-17', min: 5, pattern: 'Box' },
        { id: 'r3', kind: 'contrast', date: '2026-11-16', heat: 3, cold: 2, rounds: 3, feel: 5 },
        { id: 'r4', kind: 'sauna', date: '2026-11-16', heat: 15, rest: 5, temp: 85, rounds: 1, feel: 4 },
        { id: 'r5', kind: 'cold', date: '2026-11-14', cold: 2.5, temp: 8, feel: 5 },
      ],
    };
  }

  Dt.photos = 3;
  Dt.helpSeen = {};

  /* ---- (Re)seed everything ---- */
  Dt.seedProfile = function (blank) {
    Dt.prof = defProf(); Dt.cfg = defCfg();
    Dt.places = []; Dt.activePlace = null;
    seedNotes(); seedMeas(); seedCircuits(); seedRecov(); seedPasses();
    Dt.photos = 3;
    if (blank) { Dt.notes = []; Dt.folders = []; Dt.meas = {}; Dt.photos = 0; Dt.passes = []; Dt.circuits = []; Dt.recov.log = []; }
    else {
      var g = Dt.makePlace('Gym', GEAR, true); Dt.activePlace = g.id;
      Dt.makePlace('Home', Dt.PRESETS.home.gear, false);
    }
    Dt.applyCfg();
  };

  /* ---- Mirror settings onto Dt.S so session / home code can read them ---- */
  Dt.applyCfg = function () {
    var S = Dt.S, c = Dt.cfg; if (!S) return;
    S.cfg = c; S.prof = Dt.prof; S.places = Dt.places;
    S.units = c.units;
    S.lengthUnit = U.lenUnit();
    S.weekStart = c.weekStart;                       // 'Monday' | 'Saturday' | 'Sunday' (the date helpers still assume Monday)
    S.restDefault = c.restTimer;                     // seconds, 0 = off
    S.restPause = c.restPause; S.restBetweenExercises = c.restBetweenEx; S.restBetweenSides = c.restBetweenSides;
    S.weightStep = c.weightStep;                     // display unit step for the +/- buttons
    S.autoProgressMode = c.autoProgression;          // 'Off' | 'Add weight' | 'Add reps'
    S.autoProgress = c.autoProgression !== 'Off';    // existing boolean key used by session.js
    S.countdownOn = c.countdown;                     // session start countdown
    S.effortMode = c.effort;                         // 'Off' | 'RPE' | 'RIR'
    S.deloadEvery = c.deload;
    S.keepAwake = c.keepAwake; S.moveOn = c.moveOn; S.workoutLayout = c.layout;
    S.activePlace = Dt.activePlaceObj();
    S.streakByGoal = c.streakByGoal;
  };
  var baseScenario = Dt.scenario;
  Dt.scenario = function (name) {
    var s = baseScenario.apply(Dt, arguments);
    if (name === 'first') Dt.seedProfile(true);
    Dt.applyCfg();
    return s;
  };

  Dt.seedProfile(false);
})();
