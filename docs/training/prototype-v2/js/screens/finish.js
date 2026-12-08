/* Finish / summary (study A section 5). The workout is saved the moment Finish is pressed; Keep training undoes that. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, esc = P2.esc, ic = P2.icon, W = P2.W, F = P2.fmt, PG = P2.progression;

  function S() { return Dt.S; }

  /* ---- Headline priority: New personal record > Weekly goal reached > Streak alive > Another one in the bank ---- */
  function headline(rec) {
    var ws = Dt.weekStats(rec.date), streak = Dt.streak();
    if (rec.prs > 0) return { key: 'pr', eyebrowPill: rec.prs + (rec.prs === 1 ? ' new record' : ' new records'), h: 'New personal record', b: rec.prs > 1 ? 'You lifted more than ever on ' + rec.prs + ' exercises. They are in your records now.' : 'You lifted more than ever on an exercise. It is in your records now.' };
    if (ws.pct >= 100) return { key: 'goal', h: 'Weekly goal reached', b: 'You hit the sessions you set out to do this week.' };
    if (streak >= 3) return { key: 'streak', h: 'Streak alive', b: streak + ' days in a row. The hard part is not stopping.' };
    return { key: 'bank', h: 'Another one in the bank', b: 'Logged and counted. Consistency is what moves the numbers.' };
  }
  P2.finishHeadline = headline;

  P2.routes.finish = {
    chrome: 'full',
    render: function () {
      var lf = S().lastFinish; if (!lf) return '';
      var rec = lf.rec, h = headline(rec), nextId = Dt.todaysRoutines().pending[0], sets = rec.setCount;
      var vp = F.volParts(rec.volume);
      var vsCard = lf.vs === null
        ? '<div class="card info-card"><span class="ico">' + ic('flame', 20) + '</span><div><div class="t">First time logged</div><div class="s">Nothing earlier to compare these exercises with</div></div></div>'
        : '<div class="card info-card"><span class="ico">' + ic('trending-up', 20) + '</span><div><div class="eyebrow">VS LAST TIME</div><div class="s" style="margin-top:2px">Average change per exercise</div></div><span class="pct' + (lf.vs < 0 ? ' neg' : '') + '">' + (lf.vs > 0 ? '+' : '') + lf.vs + '%</span></div>';
      var recs = rec.prList.length ? '<div class="card" data-stagger="8" style="padding:14px;margin-top:12px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span style="color:var(--warning)">' + ic('trophy', 20) + '</span><b style="font-size:15px;font-weight:800">New records</b></div>' +
        rec.prList.slice(0, 5).map(function (r) { return '<div class="rec-row"><span>' + esc(Dt.ex[r.exId].name) + '</span><span class="a">' + (r.weight ? F.num(r.weight) + '×' : '') + r.reps + '</span></div>'; }).join('') + (rec.prList.length > 5 ? '<div class="hint">+' + (rec.prList.length - 5) + ' more</div>' : '') + '</div>' : '';
      var next = nextId ? '<div class="card" style="padding:14px;margin-top:12px"><div class="eyebrow" style="color:var(--training)">NEXT TODAY</div><div style="font-size:18px;font-weight:800;margin:3px 0 2px">' + esc(Dt.routine(nextId).name) + '</div>' +
        '<div class="hint">' + Dt.routine(nextId).items.length + ' exercises · ' + (Dt.todaysRoutines().ids.indexOf(nextId) + 1) + ' of ' + Dt.todaysRoutines().ids.length + ' today</div><button class="btn btn-primary btn-block" style="margin-top:12px" data-a="finish-next" data-id="' + nextId + '">Start workout</button></div>' : '';
      var namePill = !rec.routineId ? '<div><button class="name-pill" data-a="name-sheet">' + ic('create-outline', 15) + esc(lf.named || 'Name it') + '</button></div>' : '';
      var trophy = h.key === 'pr' ? '<span class="trophy">' + ic('trophy', 34) + '</span>' : '';
      return '<div class="scroll" style="padding-top:22px;padding-bottom:40px">' +
        '<section class="card fin-hero" data-reveal><span class="deco"></span>' + trophy + '<div class="eyebrow">Workout logged' + (h.eyebrowPill ? '<span class="pr-pill">' + ic('trophy', 13) + h.eyebrowPill + '</span>' : '') + '</div><h1>' + h.h + '</h1><p>' + h.b + '</p>' + namePill + '</section>' +
        '<div class="sum-tiles"><div class="card sum-tile"><div class="eyebrow" style="font-size:10px">Duration</div><div class="v">' + F.mmss(rec.durationSec) + '</div></div>' +
        '<div class="card sum-tile"><div class="eyebrow" style="font-size:10px">Sets</div><div class="v" data-count="' + sets + '" data-fmt="int">' + sets + '</div></div>' +
        '<div class="card sum-tile"><div class="eyebrow" style="font-size:10px">Volume</div><div class="v"><span data-count="' + (vp[1] === 't' ? vp[0] : vp[0]) + '" data-fmt="' + (vp[1] === 't' ? 'dec' : 'int') + '">' + vp[0] + '</span><small> ' + vp[1] + '</small></div></div></div>' +
        vsCard + recs + next +
        '<div class="fin-actions"><button class="btn ' + (nextId ? 'btn-muted' : 'btn-primary') + '" data-a="finish-done">Done</button><button class="round-btn" data-a="finish-share" aria-label="Share">' + ic('share-outline', 22) + '</button></div>' +
        '<div class="fin-ghosts">' +
        (lf.session.routineId && lf.session.changed ? '<button class="btn btn-ghost" data-a="routine-changes">Save changes to routine</button>' : '') +
        '<button class="btn btn-ghost" data-a="finish-keep">' + ic('arrow-undo-outline', 18) + ' Keep training</button>' +
        (sets > 0 ? '<button class="btn btn-ghost" data-a="soon" data-t="Share on a photo">Share on a photo</button>' : '') +
        (!rec.routineId && !lf.saved ? '<button class="btn btn-ghost" data-a="save-routine-sheet">Save as a routine</button>' : '') + '</div></div>';
    },
    after: function (el) {
      var lf = S().lastFinish; if (!lf || lf.celebrated || !lf.rec.setCount) return;
      lf.celebrated = true;
      var h = headline(lf.rec), origin = el.querySelector('.fin-hero h1') || el.querySelector('.fin-hero');
      setTimeout(function () { P2.motion.celebrate(h.key === 'pr' || h.key === 'goal' ? 'large' : 'medium', origin); }, 320);
    },
  };

  /* ---- Actions ---- */
  P2.A['finish-done'] = function () { S().lastFinish = null; P2.go('home', {}, { anim: 'fade' }); };
  P2.A['finish-share'] = function () { P2.toast({ title: 'Share card', sub: 'Streak card sharing ships later', icon: 'share-outline' }); };
  P2.A['finish-next'] = function (el) { var id = el.getAttribute('data-id'); S().lastFinish = null; P2.session.start({ routineId: id }); };
  P2.A['finish-keep'] = function () {
    var st = S(), lf = st.lastFinish; if (!lf) return;
    var i = st.history.indexOf(lf.rec); if (i >= 0) st.history.splice(i, 1);
    st.session = lf.session; st.session.paused = false; st.session.countdown = 0; st.parked = false; st.lastFinish = null;
    P2.go('session', {}, { anim: 'up' });
    P2.toast({ title: 'Workout reopened', sub: 'The clock picks up where it stopped', icon: 'arrow-undo-outline' });
  };
  var draftName = '';
  P2.A['name-sheet'] = function () { draftName = S().lastFinish.named || ''; P2.sheet.open('nameIt', { mode: 'name' }); };
  P2.A['save-routine-sheet'] = function () { draftName = S().lastFinish.rec.name; P2.sheet.open('nameIt', { mode: 'routine' }); };
  P2.I['draft-title'] = function (el) { draftName = el.value; };
  P2.A['name-save'] = function (el) {
    var lf = S().lastFinish, mode = el.getAttribute('data-mode'), name = (draftName || '').trim();
    if (!name) return P2.toast({ title: 'Give it a name', icon: 'create-outline' });
    if (mode === 'name') { lf.named = name; lf.rec.name = name; P2.sheet.closeAll(); P2.render(); return; }
    var items = lf.session.exercises.map(function (e) {
      return { ex: e.exId, sets: e.sets.filter(function (x) { return (x.kind || 'working') === 'working'; }).length || e.sets.length, reps: e.sets[0].reps, rule: { kind: 'linear' } };
    });
    var id = 'r_' + Date.now().toString(36);
    Dt.routines.push({ id: id, name: name, family: lf.rec.family, tone: '#E0E7FF', items: items });
    lf.saved = true; lf.rec.routineId = id; lf.rec.name = name; P2.sheet.closeAll(); P2.render();
    P2.toast({ title: 'Saved as a routine', sub: name, icon: 'checkmark-circle' });
  };
  P2.sheetDefs.nameIt = function (p) {
    var routine = p.mode === 'routine';
    return { title: routine ? 'Routine name' : 'Workout name', sub: routine ? 'Saves the exercise order, sets and reps' : 'e.g. Legs, Push, Full body',
      body: '<input class="txt-input" data-i="draft-title" maxlength="40" value="' + esc(draftName) + '" aria-label="Name"/>',
      foot: '<button class="btn btn-primary btn-block" data-a="name-save" data-mode="' + p.mode + '">Save</button>' };
  };
  P2.A['routine-changes'] = function () { P2.sheet.open('routineChanges', {}); };
  P2.sheetDefs.routineChanges = function () {
    var s = S().lastFinish.session;
    return { title: 'Save changes to routine', sub: 'Choose what to keep for next time',
      body: '<div class="opt sel"><span class="grow"><div class="ot">New exercise order and list</div><div class="os">' + s.exercises.map(function (e) { return esc(Dt.ex[e.exId].name); }).join(' · ') + '</div></div><span class="tick">' + ic('checkmark', 20) + '</span></div>',
      foot: '<button class="btn btn-primary btn-block" data-a="routine-save">Save</button><button class="btn btn-muted btn-block" data-a="sheet-close">Cancel</button>' };
  };
  P2.A['routine-save'] = function () {
    var lf = S().lastFinish, r = Dt.routine(lf.session.routineId);
    if (r) r.items = lf.session.exercises.map(function (e) { var old = r.items.filter(function (i) { return i.ex === e.exId; })[0]; return old || { ex: e.exId, sets: e.sets.length, reps: e.sets[0].reps, rule: { kind: 'linear' } }; });
    lf.session.changed = false; P2.sheet.closeAll(); P2.render(); P2.toast({ title: 'Routine updated', icon: 'checkmark-circle' });
  };

  /* ---- Registry: states build a realistic finished session via the real session code ---- */
  function fastFinish(opts) {
    var Ses = P2.session;
    P2.enterScenario(opts.scenario, 'home');
    if (opts.goal) S().weeklyGoal = opts.goal;
    Ses.start(opts.start);
    var s = S().session;
    s.elapsed = 42 * 60 + 10;
    s.exercises.forEach(function (e, i) {
      var h = Dt.histFor(e.exId), sug = opts.bump ? PG.suggest(h, e.rule) : null;
      if (sug && i < 2) e.sets = sug.sets.map(function (x) { return { reps: x.reps, weight: x.weight, kind: 'working', done: true, note: '', rest: null, pr: false }; });
      else if (h.length) e.sets = h[0].sets.filter(function (x) { return !x.kind || x.kind === 'working'; }).map(function (x) { return { reps: x.reps, weight: x.weight, kind: 'working', done: true, note: '', rest: null, pr: false }; });
      else e.sets.forEach(function (x) { x.done = true; });
    });
    if (opts.bump && opts.bumpKg) s.exercises[0].sets.forEach(function (x) { x.weight += opts.bumpKg; });
    P2.session.finish();
  }
  P2.registerScreen({
    id: 'finish', group: 'core', label: 'Finish / summary',
    states: [
      { id: 'pr', label: 'New personal record' }, { id: 'goal', label: 'Weekly goal reached' }, { id: 'streak', label: 'Streak alive' }, { id: 'bank', label: 'Another one in the bank (first workout)' },
    ],
    enter: function (st) {
      if (st === 'goal') fastFinish({ scenario: 'planned', goal: 2, start: { routineId: 'pull', noCountdown: true } });
      else if (st === 'streak') fastFinish({ scenario: 'planned', start: { routineId: 'pull', noCountdown: true } });
      else if (st === 'bank') fastFinish({ scenario: 'first', start: { exIds: ['bench-press', 'incline-dumbbell-press', 'dip'], noCountdown: true } });
      else fastFinish({ scenario: 'planned', bump: true, bumpKg: 5, start: { routineId: 'pull', noCountdown: true } });
    },
    ref: { spec: {
      title: 'Finish and summary (no screenshot in the study)',
      layout: ['"WORKOUT LOGGED" hero card: eyebrow, optional "2 new records" pill, headline, body, "Name it" pill when no routine', 'Three tiles: DURATION, SETS (counts up), VOLUME (counts up)', '"VS LAST TIME" card with signed % or "First time logged"', '"New records" card (trophy, up to 5 rows)', '"NEXT TODAY" card when another routine is planned', 'DONE + share button', 'Ghost buttons: Save changes to routine, Keep training, Share on a photo, Save as a routine'],
      states: ['Headline priority: New personal record > Weekly goal reached > Streak alive (3+ days) > Another one in the bank'],
    } },
    notes: {
      copied: ['Saved on finish; headline picks by the study priority order, tiles count up, confetti fires once.', 'vs last time, records list, Next today card, DONE returns Home with the hero in "done" state and the week strip updated.', 'Keep training removes the entry again and reopens the session; Save as a routine asks for a name.'],
      changed: ['Left out for now: forgot-to-finish, level-up, sleep / energy check-in, tune card, photos strip.', 'Records and success accents use indigo and amber rather than sand and white.'],
    },
  });
})();
