(function (P) {
  function countWeekWorkouts(history) {
    var now = new Date();
    var day = (now.getDay() + 6) % 7; // Mon=0
    var mon = new Date(now);
    mon.setHours(0, 0, 0, 0);
    mon.setDate(now.getDate() - day);
    var trainedDays = {};
    var count = 0;
    (history || []).forEach(function (s) {
      var d = new Date(s.startedAt);
      if (d >= mon) {
        count++;
        trainedDays[(d.getDay() + 6) % 7] = true;
      }
    });
    return { count: count, trainedDays: trainedDays };
  }

  P.screens['train'] = {
    title: 'Training',
    render: function () {
      var st = P.store.get();
      var header =
        P.ui.subHeader('Gym & Training',
          '<button type="button" class="icon-circle-btn" aria-label="History" data-action="nav:push" data-screen="train.history"><span class="icon-circle-inner">' + P.icon('calendar-outline', 18) + '</span></button>' +
          '<button type="button" class="icon-circle-btn" aria-label="Training settings" data-action="nav:push" data-screen="train.settings"><span class="icon-circle-inner">' + P.icon('settings-outline', 18) + '</span></button>') +
        P.ui.trainNav('train');

      // Empty state for new user
      if (!st.history.length && !st.routines.length && !st.activeProgram) {
        return (
          header +
          '<div class="px-16 stack-14 pb-24 mt-8">' +
          P.ui.emptyState({
            icon: 'barbell-outline',
            title: 'Your training lives here',
            body: 'Start a guided beginner program, log a quick session, or browse 42 illustrated exercises.',
            actionsHtml:
              P.ui.button({ label: 'Follow a beginner program', variant: 'training', full: true, action: 'nav:push', attrs: ' data-screen="train.program" data-id="prog_fb_beg"' }) +
              P.ui.button({ label: 'Start empty workout', variant: 'secondary', full: true, action: 'train:startEmpty' }) +
              P.ui.button({ label: 'Browse exercises', variant: 'ghost', full: true, action: 'nav:push', attrs: ' data-screen="train.library"' }),
          }) +
          '</div>'
        );
      }

      var ap = st.activeProgram;
      var prog = ap && st.programs.find(function (p) { return p.id === ap.programId; });
      var todayDay = prog ? prog.days[(ap.rotationIndex || 0) % prog.days.length] : null;
      var musclesForToday = todayDay
        ? Array.from(new Set(todayDay.exercises.map(function (id) { var e = P.domain.getExercise(id); return e ? e.primaryMuscle : null; }).filter(Boolean))).slice(0, 3)
        : ['Chest', 'Shoulders', 'Triceps'];

      var wk = countWeekWorkouts(st.history);
      var goal = st.settings.weeklyGoal || 3;
      var pct = Math.min(100, Math.round((wk.count / goal) * 100));
      var dowNames = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
      var plannedDows = (ap && ap.weekdays) ? ap.weekdays.map(function (d) { return (d + 6) % 7; }) : [0, 2, 4];

      var mStats = P.domain.muscleStats(st.history, 7);
      var heatObj = {};
      var trainedSorted = mStats.slice().sort(function (a, b) { return b.sets - a.sets; });
      mStats.forEach(function (m) { heatObj[m.id] = m; });
      var mostTrained = trainedSorted[0];
      var leastTrained = trainedSorted.filter(function (m) { return m.sets === 0; })[0] || trainedSorted[trainedSorted.length - 1];

      // Top strength highlight (Bench Press)
      var benchPoints = [];
      (st.history || []).slice().reverse().forEach(function (s) {
        var ex = s.exercises.find(function (e) { return e.exerciseId === 'bench-press'; });
        if (ex) {
          var best = Math.max.apply(null, ex.sets.map(function (x) { return P.domain.e1rm(x.weightKg, x.reps, x.rpe); }));
          if (best > 0) benchPoints.push(best);
        }
      });
      var latestE1 = benchPoints.length ? benchPoints[benchPoints.length - 1] : 82.5;
      var deltaE1 = benchPoints.length >= 2 ? Math.round((latestE1 - benchPoints[0]) * 10) / 10 : 4.5;

      return (
        header +
        '<div class="px-16 stack-14 pb-24">' +
        // 2. Today hero card
        '<div class="card" style="border-color:var(--training-border);">' +
        '<div class="row-between">' +
        '<div>' +
        '<div class="t-label-sm" style="color:var(--training-dark);text-transform:uppercase;">' + (prog ? P.esc(prog.name) + ' · Week ' + ap.weekNumber : 'Ready to train') + '</div>' +
        '<div class="t-h2 mt-4">' + P.esc(todayDay ? todayDay.label : (st.routines[0]?.name || 'Push Day')) + '</div>' +
        '<div class="t-body-sm muted">' + (todayDay ? todayDay.exercises.length : 5) + ' exercises · ~45 min</div>' +
        '</div>' +
        '<button type="button" class="btn btn-training btn-md" data-action="train:openStart">' + P.icon('play', 16) + '<span>Start</span></button>' +
        '</div>' +
        '<div class="chip-row mt-12">' +
        musclesForToday.map(function (m) { return P.ui.chip({ label: m, tone: 'training' }); }).join('') +
        '</div></div>' +

        // 3. This week ring + Mon-Sun strip
        '<div class="card row gap-12">' +
        P.components.ringChart(pct, 68, 7, 'var(--training)', '<div class="t-label-lg tnum">' + wk.count + '/' + goal + '</div>') +
        '<div style="flex:1;">' +
        '<div class="row-between"><span class="t-h3">This week</span><span class="chip tone-warn" style="min-height:24px;padding:2px 8px;font-size:11px;">' + P.icon('flame', 12) + ' 6 wk streak</span></div>' +
        '<div class="row-between mt-8">' +
        dowNames.map(function (n, idx) {
          var done = !!wk.trainedDays[idx];
          var plan = plannedDows.indexOf(idx) !== -1;
          return (
            '<div style="text-align:center;">' +
            '<div class="t-label-sm muted">' + n + '</div>' +
            '<div style="width:18px;height:18px;border-radius:9px;margin-top:4px;background:' + (done ? 'var(--training)' : 'transparent') + ';border:1.5px solid ' + (done || plan ? 'var(--training)' : 'var(--border-inset)') + ';color:#FFFFFF;display:flex;align-items:center;justify-content:center;">' +
            (done ? P.icon('checkmark', 11) : '') +
            '</div></div>'
          );
        }).join('') +
        '</div></div></div>' +

        // 4. Quick start row
        '<div class="chip-scroll">' +
        P.ui.chip({ label: 'Empty', icon: 'add-outline', action: 'train:startEmpty', hit: true }) +
        P.ui.chip({ label: 'Routines', icon: 'layers-outline', action: 'nav:push', attrs: ' data-screen="train.routines"', hit: true }) +
        P.ui.chip({ label: 'By muscle', icon: 'body-outline', action: 'nav:push', attrs: ' data-screen="train.bodymap" data-mode="pick"', hit: true }) +
        P.ui.chip({ label: 'Log past', icon: 'time-outline', action: 'train:startBackdated', hit: true }) +
        '</div>' +

        // 5. Muscle snapshot
        '<div class="card card-pressable" data-action="nav:push" data-screen="train.muscles">' +
        '<div class="row-between"><span class="t-h3">Muscle snapshot (7d)</span>' + P.icon('chevron-forward', 18) + '</div>' +
        '<div class="row gap-12 mt-12">' +
        '<div class="row gap-6" style="width:130px;flex-shrink:0;">' +
        '<div style="flex:1;">' + P.components.bodyMap({ sex: st.settings.bodySex, side: 'front', mode: 'heat', heatStats: heatObj, heightPx: 112 }) + '</div>' +
        '<div style="flex:1;">' + P.components.bodyMap({ sex: st.settings.bodySex, side: 'back', mode: 'heat', heatStats: heatObj, heightPx: 112 }) + '</div>' +
        '</div>' +
        '<div style="flex:1;" class="stack-12">' +
        '<div><div class="t-body-sm muted">Most trained</div><div class="t-label">' + P.esc(mostTrained ? mostTrained.label + ' (' + mostTrained.sets + ' sets)' : '—') + '</div></div>' +
        '<div><div class="t-body-sm muted">Needs focus</div><div class="t-label">' + P.esc(leastTrained ? leastTrained.label : 'Balanced') + '</div></div>' +
        '</div></div></div>' +

        // 6. Recent workouts (3 rows)
        '<div class="card">' +
        '<div class="row-between mb-8"><span class="t-h3">Recent workouts</span><button type="button" class="t-label" style="color:var(--training-dark);min-height:36px;" data-action="nav:push" data-screen="train.history">See all</button></div>' +
        '<div class="stack-12">' +
        st.history.slice(0, 3).map(function (h) {
          var v = P.domain.sessionVolumeKg(h, st.today.weightKg);
          var prs = P.domain.sessionPrs(h, st.history);
          return (
            '<button type="button" class="row-between" style="width:100%;text-align:left;min-height:46px;" data-action="nav:openTrainSession" data-id="' + P.esc(h.id) + '">' +
            '<div><div class="t-label-lg">' + P.esc(h.name) + '</div><div class="t-body-sm muted tnum">' + P.fmt.dateShort(h.startedAt) + ' · ' + P.fmt.dur(h.durationSec) + ' · ' + P.fmt.vol(v) + '</div></div>' +
            '<div class="row gap-6">' + (prs.length ? '<span class="chip tone-warn" style="min-height:24px;padding:2px 7px;font-size:11px;">' + prs.length + ' PR</span>' : '') + P.icon('chevron-forward', 16) + '</div>' +
            '</button>'
          );
        }).join('') +
        '</div></div>' +

        // 7. Strength highlight
        '<button type="button" class="card card-pressable row-between" style="text-align:left;" data-action="nav:push" data-screen="train.exerciseProgress" data-id="bench-press">' +
        '<div><div class="t-body-sm muted">Strength highlight</div>' +
        '<div class="t-h3 mt-4">Bench Press e1RM <span class="tnum">' + P.fmt.w(latestE1) + '</span></div>' +
        '<div class="t-body-sm" style="color:var(--protein-dark);">↑ ' + P.fmt.w(deltaE1) + ' over 6 weeks</div></div>' +
        P.icon('trending-up-outline', 24) +
        '</button>' +

        // 8. Upcoming
        (prog
          ? '<div class="card">' +
            '<div class="t-h3 mb-8">Upcoming</div>' +
            '<div class="stack-12" style="gap:8px;">' +
            prog.days.slice(0, 3).map(function (d, idx) {
              var dayNames = ['Mon', 'Wed', 'Fri', 'Sat'];
              return '<div class="row-between t-body"><span>' + dayNames[idx] + ' · ' + P.esc(d.label) + '</span><span class="t-body-sm muted">' + d.exercises.length + ' exercises</span></div>';
            }).join('') +
            '</div></div>'
          : '') +

        // 9. Quick tools row
        '<div class="card">' +
        '<div class="row-between mb-8"><span class="t-h3">Gym tools</span><button type="button" class="t-label" style="color:var(--training-dark);" data-action="nav:push" data-screen="train.tools">All tools</button></div>' +
        '<div class="chip-scroll">' +
        P.ui.chip({ label: 'Plates', icon: 'disc-outline', action: 'tools:open', attrs: ' data-tool="plates"', hit: true }) +
        P.ui.chip({ label: 'Warm-up', icon: 'flame-outline', action: 'tools:open', attrs: ' data-tool="warmup"', hit: true }) +
        P.ui.chip({ label: '1RM', icon: 'calculator-outline', action: 'tools:open', attrs: ' data-tool="1rm"', hit: true }) +
        P.ui.chip({ label: 'RPE', icon: 'speedometer-outline', action: 'tools:open', attrs: ' data-tool="rpe"', hit: true }) +
        '</div></div>' +

        // 10. Shortcut tiles
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">' +
        [
          { label: 'Exercise library', sub: P.domain.allExercises().length + ' exercises', icon: 'library-outline', scr: 'train.library' },
          { label: 'Routines & plans', sub: st.routines.length + ' routines · ' + st.programs.length + ' plans', icon: 'clipboard-outline', scr: 'train.routines' },
          { label: 'Strength progress', sub: 'e1RM, volume, PRs', icon: 'stats-chart-outline', scr: 'train.progress' },
          { label: 'Workout history', sub: st.history.length + ' sessions', icon: 'calendar-outline', scr: 'train.history' },
        ].map(function (t) {
          return (
            '<button type="button" class="card card-compact card-pressable" style="text-align:left;" data-action="nav:push" data-screen="' + t.scr + '">' +
            '<div style="color:var(--training-dark);">' + P.icon(t.icon, 20) + '</div>' +
            '<div class="t-label-lg mt-8">' + t.label + '</div>' +
            '<div class="t-body-sm muted">' + t.sub + '</div>' +
            '</button>'
          );
        }).join('') +
        '</div>' +
        '</div>'
      );
    },
  };
})(window.P = window.P || {});
