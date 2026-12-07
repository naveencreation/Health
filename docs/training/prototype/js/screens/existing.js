(function (P) {
  function headerHtml(st) {
    return (
      '<header class="app-header">' +
      '<div class="row gap-10" style="min-width:0;">' +
      '<button type="button" class="avatar-btn" aria-label="Change avatar" data-action="toast:avatar">' +
      P.esc(st.profile.initials || 'AR') +
      '</button>' +
      '<div style="min-width:0;">' +
      '<div class="t-body-sm muted">Welcome</div>' +
      '<div class="t-h3" style="line-height:22px;">' + P.esc(st.profile.name || 'Arjun') + '</div>' +
      '</div></div>' +
      '<div class="row gap-4">' +
      '<button type="button" class="icon-circle-btn" aria-label="Search food" data-action="nav:scan"><span class="icon-circle-inner">' + P.icon('search-outline', 18) + '</span></button>' +
      '<button type="button" class="icon-circle-btn" aria-label="Notifications" data-action="toast:notif"><span class="icon-circle-inner">' + P.icon('notifications-outline', 18) + '</span></button>' +
      '</div></header>'
    );
  }

  function todayTrainingCard(st) {
    var live = st.live;
    if (live) {
      var elapsed = live.elapsedBeforeSec + (live.paused || !live.runningSince ? 0 : Math.floor((Date.now() - live.runningSince) / 1000));
      var doneSets = P.domain.completedSetsCount(live);
      return (
        '<div class="card card-pressable" data-action="live:expand" style="border-color:var(--training-border);background:var(--training-light);">' +
        '<div class="row-between">' +
        '<div class="row gap-10">' +
        '<div style="width:40px;height:40px;border-radius:10px;background:var(--training);color:#FFFFFF;display:flex;align-items:center;justify-content:center;">' + P.icon('barbell-outline', 20) + '</div>' +
        '<div><div class="t-label" style="color:var(--training-dark);">Gym &amp; Training · In progress</div>' +
        '<div class="t-body-sm muted tnum">' + P.esc(live.name) + ' · ' + P.fmt.mmss(elapsed) + ' · ' + doneSets + ' sets</div></div>' +
        '</div>' +
        '<span class="chip tone-training-solid">Resume</span>' +
        '</div></div>'
      );
    }

    var todayKey = P.fmt.dayKey();
    var doneToday = (st.history || []).find(function (h) { return P.fmt.dayKey(h.startedAt) === todayKey; });
    if (doneToday) {
      var vol = P.domain.sessionVolumeKg(doneToday, st.today.weightKg);
      var kEst = doneToday.kcal || P.domain.estimateSessionKcal(doneToday, st.today.weightKg).countedKcal;
      var calTag = st.settings.addWorkoutKcalToBudget
        ? ('+' + kEst + ' kcal counted')
        : ('~' + kEst + ' kcal est. · TDEE covered');
      return (
        '<div class="card" style="border-color:var(--training-border);">' +
        '<div class="row-between mb-8">' +
        '<span class="t-label-sm" style="color:var(--training-dark);text-transform:uppercase;">Gym &amp; Training</span>' +
        '<button type="button" class="t-body-sm" style="color:var(--training-dark);font-weight:700;" data-action="nav:openTrainHub">Open Training →</button>' +
        '</div>' +
        '<button type="button" class="row-between" style="width:100%;text-align:left;" data-action="nav:openTrainSession" data-id="' + P.esc(doneToday.id) + '">' +
        '<div class="row gap-10">' +
        '<div style="width:36px;height:36px;border-radius:10px;background:var(--training-light);color:var(--training-dark);display:flex;align-items:center;justify-content:center;">' + P.icon('checkmark-circle', 20) + '</div>' +
        '<div><div class="t-label-lg">Done · ' + P.esc(doneToday.name) + '</div>' +
        '<div class="t-body-sm muted tnum">' + P.fmt.dur(doneToday.durationSec) + ' · ' + P.fmt.vol(vol) + ' · ' + calTag + '</div></div>' +
        '</div>' +
        P.icon('chevron-forward', 18) +
        '</button></div>'
      );
    }

    var ap = st.activeProgram;
    var prog = ap && (st.programs || []).find(function (p) { return p.id === ap.programId; });
    if (prog && ap) {
      var dow = new Date().getDay();
      var scheduledIdx = (ap.weekdays || []).indexOf(dow);
      if (scheduledIdx !== -1 || ap.scheduleKind === 'rotation') {
        var day = prog.days[(scheduledIdx !== -1 ? scheduledIdx : (ap.rotationIndex || 0)) % prog.days.length];
        return (
          '<div class="card" style="border-color:var(--training-border);">' +
          '<div class="row-between">' +
          '<div style="cursor:pointer;flex:1;" data-action="nav:openTrainHub">' +
          '<div class="t-label-sm" style="color:var(--training-dark);text-transform:uppercase;">Gym &amp; Training · ' + P.esc(prog.name) + '</div>' +
          '<div class="t-h3 mt-4">' + P.esc(day.label) + '</div>' +
          '<div class="t-body-sm muted">' + day.exercises.length + ' exercises · ~45 min · Tap for Hub</div>' +
          '</div>' +
          '<button type="button" class="btn btn-training btn-sm" data-action="train:startToday" data-prog="' + P.esc(prog.id) + '" data-day="' + P.esc(day.label) + '">Start</button>' +
          '</div></div>'
        );
      }
      return (
        '<div class="card">' +
        '<div class="row-between">' +
        '<div style="cursor:pointer;flex:1;" data-action="nav:openTrainHub">' +
        '<div class="t-label-sm" style="color:var(--training-dark);text-transform:uppercase;">Gym &amp; Training</div>' +
        '<div class="t-label-lg mt-4">Rest day · Next: ' + P.esc(prog.days[0].label) + '</div>' +
        '<div class="t-body-sm muted">Tap to browse library, routines &amp; progress</div>' +
        '</div>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="train:openStart">Start</button>' +
        '</div></div>'
      );
    }

    return (
      '<div class="card">' +
      '<div class="row-between">' +
      '<div style="cursor:pointer;flex:1;" data-action="nav:openTrainHub">' +
      '<div class="t-label-sm" style="color:var(--training-dark);text-transform:uppercase;">Gym &amp; Training</div>' +
      '<div class="t-h3 mt-4">Open Training Hub</div>' +
      '<div class="t-body-sm muted">42 illustrated exercises, routines &amp; body map</div>' +
      '</div>' +
      '<button type="button" class="btn btn-training btn-sm" data-action="train:openStart">Start</button>' +
      '</div></div>'
    );
  }

  // 1. Today Screen
  P.screens['today'] = {
    title: 'Today',
    render: function () {
      var st = P.store.get();
      var td = st.today;
      var burn = P.domain.dailyBurnSummary(st);
      var rem = td.budgetKcal + burn.totalCountedBurnKcal - td.eatenKcal;
      var calPct = Math.min(100, Math.round((td.eatenKcal / Math.max(1, td.budgetKcal + burn.totalCountedBurnKcal)) * 100));
      var bmi = (td.weightKg / Math.pow(td.heightCm / 100, 2)).toFixed(1);
      var days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
      var todayDow = (new Date().getDay() + 6) % 7;

      return (
        headerHtml(st) +
        '<div class="px-16 stack-14 pb-24">' +
        // Date strip
        '<div class="row-between" style="gap:6px;">' +
        days.map(function (d, i) {
          var act = i === todayDow;
          return (
            '<div style="flex:1;padding:8px 0;border-radius:10px;text-align:center;background:' + (act ? 'var(--primary-light)' : 'var(--card)') + ';border:1px solid ' + (act ? 'var(--primary-border)' : 'var(--border)') + ';">' +
            '<div class="t-label-sm" style="color:' + (act ? 'var(--primary-deep)' : 'var(--text-muted)') + ';">' + d + '</div>' +
            '<div style="width:14px;height:14px;border-radius:7px;margin:4px auto 0;border:2px solid ' + (act ? 'var(--primary)' : 'var(--border-inset)') + ';background:' + (i < todayDow ? 'var(--primary)' : 'transparent') + ';"></div>' +
            '</div>'
          );
        }).join('') +
        '</div>' +

        // Hero Calorie Card
        '<div class="card" style="padding:18px;">' +
        '<div class="row-between" style="gap:14px;">' +
        P.components.ringChart(calPct, 108, 9, 'var(--primary)', '<div class="t-h2 tnum">' + rem.toLocaleString() + '</div><div class="t-body-sm muted">cal left</div>') +
        '<div style="flex:1;" class="stack-12">' +
        '<div class="row-between"><div><div class="t-body-sm muted">Eaten</div><div class="t-label-lg tnum">' + td.eatenKcal.toLocaleString() + '</div></div>' +
        '<div><div class="t-body-sm muted">' + (burn.stepsMeasured ? 'Burned (HC)' : 'Burned (est.)') + '</div><div class="t-label-lg tnum" style="color:var(--primary-dark);">+' + burn.totalCountedBurnKcal + '</div></div>' +
        '<div><div class="t-body-sm muted">Budget</div><div class="t-label-lg tnum">' + td.budgetKcal.toLocaleString() + '</div></div></div>' +
        (burn.workoutEstKcal > 0 && !burn.addBackOn
          ? '<div class="t-body-sm muted" style="margin-top:-6px;">Strength (~' + burn.workoutEstKcal + ' kcal est.) covered by ' + st.profile.activityMultiplier + '× TDEE</div>'
          : '') +
        '<div class="stack-12" style="gap:8px;">' +
        '<div><div class="row-between t-body-sm"><span>Protein</span><span class="tnum">' + td.proteinEatenG + ' / ' + td.proteinGoalG + ' g</span></div>' +
        '<div class="pbar-track mt-4" style="background:var(--protein-track);"><div class="pbar-fill" style="width:' + Math.min(100, Math.round(td.proteinEatenG / td.proteinGoalG * 100)) + '%;background:var(--protein);"></div></div></div>' +
        '<div><div class="row-between t-body-sm"><span>Carbs</span><span class="tnum">' + td.carbsEatenG + ' / ' + td.carbsGoalG + ' g</span></div>' +
        '<div class="pbar-track mt-4" style="background:var(--carbs-track);"><div class="pbar-fill" style="width:' + Math.min(100, Math.round(td.carbsEatenG / td.carbsGoalG * 100)) + '%;background:var(--carbs);"></div></div></div>' +
        '</div></div></div></div>' +

        // Meals summary card
        '<div class="card">' +
        '<div class="row-between"><span class="t-h3">Meals</span><span class="t-body-sm muted tnum">' + td.eatenKcal + ' kcal</span></div>' +
        '<div class="row-between mt-8 t-body-sm muted"><span>Breakfast · Dal Chilla (410 kcal)</span><span>Lunch · Paneer Bowl (830 kcal)</span></div>' +
        '</div>' +

        // Body & Activity section with Training card on top
        '<div class="t-h2 mt-4">Body &amp; activity</div>' +
        todayTrainingCard(st) +

        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">' +
        '<button type="button" class="card card-compact card-pressable" style="text-align:left;" data-action="nav:push" data-screen="stepTracker">' +
        '<div class="row gap-8"><span class="chip tone-primary" style="min-height:26px;padding:3px 7px;">' + P.icon('footsteps-outline', 14) + '</span><span class="t-label">Steps</span></div>' +
        '<div class="t-h2 tnum mt-8">' + td.steps.toLocaleString() + '</div>' +
        '<div class="t-body-sm muted">of ' + td.stepGoal.toLocaleString() + '</div>' +
        '<div class="pbar-track mt-8" style="background:var(--steps-track);"><div class="pbar-fill" style="width:' + Math.min(100, Math.round(td.steps / td.stepGoal * 100)) + '%;background:var(--steps);"></div></div>' +
        '</button>' +

        '<div class="card card-compact">' +
        '<div class="row gap-8"><span class="chip" style="min-height:26px;padding:3px 7px;background:var(--water-track);color:var(--water-dark);">' + P.icon('water-outline', 14) + '</span><span class="t-label">Water</span></div>' +
        '<div class="t-h2 tnum mt-8">' + td.waterMl.toLocaleString() + ' <span class="t-unit">mL</span></div>' +
        '<div class="t-body-sm muted">of ' + td.waterGoalMl.toLocaleString() + ' mL</div>' +
        '<div class="pbar-track mt-8" style="background:var(--water-track);"><div class="pbar-fill" style="width:' + Math.round(td.waterMl / td.waterGoalMl * 100) + '%;background:var(--water);"></div></div>' +
        '</div>' +

        '<div class="card card-compact">' +
        '<div class="row gap-8"><span class="chip" style="min-height:26px;padding:3px 7px;background:var(--weight-track);color:var(--weight-dark);">' + P.icon('scale-outline', 14) + '</span><span class="t-label">Weight</span></div>' +
        '<div class="t-h2 tnum mt-8">' + P.fmt.wNum(td.weightKg) + ' <span class="t-unit">' + P.fmt.units() + '</span></div>' +
        '<div class="t-body-sm muted">Goal ' + P.fmt.w(td.weightGoalKg) + '</div>' +
        '<div class="pbar-track mt-8" style="background:var(--weight-track);"><div class="pbar-fill" style="width:68%;background:var(--weight);"></div></div>' +
        '</div>' +

        '<div class="card card-compact">' +
        '<div class="row gap-8"><span class="chip tone-protein" style="min-height:26px;padding:3px 7px;">' + P.icon('body-outline', 14) + '</span><span class="t-label">BMI</span></div>' +
        '<div class="t-h2 tnum mt-8">' + bmi + '</div>' +
        '<div class="t-body-sm muted">Healthy range</div>' +
        '<div class="pbar-track mt-8" style="background:var(--protein-track);"><div class="pbar-fill" style="width:55%;background:var(--protein);"></div></div>' +
        '</div>' +
        '</div>' +
        '</div>'
      );
    },
  };

  // 2. Nomzo AI Coach Screen
  P.screens['nomzo'] = {
    title: 'Nomzo Coach',
    render: function () {
      var st = P.store.get();
      var msgs = st.nomzoMessages || [];
      return (
        headerHtml(st) +
        '<div class="px-16 stack-12 pb-24">' +
        '<div class="notice notice-info">' + P.icon('sparkles-outline', 16) + '<span>Nomzo knows your last 7 days of training, PRs &amp; protein target.</span></div>' +
        msgs.map(function (m) {
          if (m.role === 'user') {
            return '<div style="align-self:flex-end;max-width:85%;background:var(--primary);color:#FFFFFF;padding:10px 14px;border-radius:14px;font-size:14px;font-weight:500;">' + P.esc(m.text) + '</div>';
          }
          var propHtml = '';
          if (m.proposal) {
            var p = m.proposal;
            propHtml =
              '<div class="card mt-8" style="border-color:var(--training-border);">' +
              '<div class="row-between">' +
              '<div class="t-h3">' + P.esc(p.title) + '</div>' +
              '<span class="chip tone-training">~' + p.estMinutes + ' min</span>' +
              '</div>' +
              '<div class="stack-12 mt-12" style="gap:6px;">' +
              p.exercises.map(function (ex) {
                return '<div class="row-between t-body"><span>' + P.esc(ex.name) + '</span><span class="t-body-sm muted tnum">' + ex.sets + '×' + P.esc(ex.reps) + ' · ' + ex.restSec + 's</span></div>';
              }).join('') +
              '</div>' +
              '<div class="row gap-8 mt-12">' +
              '<button type="button" class="btn btn-training btn-sm" style="flex:1;" data-action="nomzo:startProp" data-id="' + P.esc(p.id) + '">Start now</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-action="nomzo:saveProp" data-id="' + P.esc(p.id) + '">Save routine</button>' +
              '</div></div>';
          }
          return (
            '<div style="max-width:94%;">' +
            '<div class="card" style="background:var(--surface-low);">' +
            '<div class="t-body">' + P.esc(m.text) + '</div>' +
            propHtml +
            '</div></div>'
          );
        }).join('') +
        '<div class="chip-scroll mt-4">' +
        '<button type="button" class="chip" data-action="nomzo:ask" data-q="post">What should I eat after training?</button>' +
        '<button type="button" class="chip" data-action="nomzo:ask" data-q="upper">Suggest an upper body session</button>' +
        '</div>' +
        '</div>'
      );
    },
  };

  // 3. Insights Screen (includes new Training section)
  P.screens['insights'] = {
    title: 'Insights',
    render: function () {
      var st = P.store.get();
      var weekBars = [
        { label: 'W-3', value: 2 },
        { label: 'W-2', value: 3 },
        { label: 'W-1', value: 3 },
        { label: 'This', value: 3, active: true },
      ];
      var mStats = P.domain.muscleStats(st.history, 7);
      var heatObj = {};
      mStats.forEach(function (m) { heatObj[m.id] = m; });

      var burn = P.domain.dailyBurnSummary(st);
      return (
        headerHtml(st) +
        '<div class="px-16 stack-14 pb-24">' +
        '<div class="t-h2">Weekly Insights</div>' +
        '<div class="card">' +
        '<div class="row-between"><span class="t-h3">Calories</span><span class="t-label tnum" style="color:var(--primary);">Avg 1,940 kcal</span></div>' +
        '<div class="t-body-sm muted mt-4">Today counted burn: +' + burn.totalCountedBurnKcal + ' kcal (' + (burn.stepsMeasured ? 'Measured steps' : 'Est. steps') + (burn.addBackOn ? ' + Workout' : ' · TDEE Option C2') + ')</div>' +
        '</div>' +
        '<div class="card">' +
        '<div class="row-between"><span class="t-h3">Steps</span><span class="t-label tnum" style="color:var(--steps);">Avg 7,140 / day</span></div>' +
        '<div class="t-body-sm muted mt-4">Goal 8,000 steps · ' + (burn.stepsMeasured ? 'Health Connect synced' : 'Estimated') + '</div>' +
        '</div>' +

        '<div class="t-h2 mt-4">Training</div>' +
        '<div class="card card-pressable" data-action="nav:openProgress">' +
        '<div class="row-between"><div><div class="t-h3">Workouts per week</div><div class="t-body-sm muted">Goal: ' + st.settings.weeklyGoal + ' / week</div></div>' + P.icon('chevron-forward', 18) + '</div>' +
        '<div class="mt-12">' + P.components.barChart(weekBars, { goal: st.settings.weeklyGoal, height: 120 }) + '</div>' +
        '</div>' +

        '<div class="card card-pressable" data-action="nav:openMuscles">' +
        '<div class="row-between"><div><div class="t-h3">Muscle balance (7 days)</div><div class="t-body-sm muted">Tap to open heatmap</div></div>' + P.icon('chevron-forward', 18) + '</div>' +
        '<div class="row mt-12" style="justify-content:space-around;">' +
        '<div style="width:90px;">' + P.components.bodyMap({ sex: st.settings.bodySex, side: 'front', mode: 'heat', heatStats: heatObj, heightPx: 140 }) + '</div>' +
        '<div style="width:90px;">' + P.components.bodyMap({ sex: st.settings.bodySex, side: 'back', mode: 'heat', heatStats: heatObj, heightPx: 140 }) + '</div>' +
        '</div></div>' +
        '</div>'
      );
    },
  };

  // 4. Profile Screen (existing Position preserved under Option B)
  P.screens['profile'] = {
    title: 'Profile',
    render: function () {
      var st = P.store.get();
      return (
        headerHtml(st) +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<div class="card row-between">' +
        '<div class="row gap-12">' +
        '<div class="avatar-btn">' + P.esc(st.profile.initials) + '</div>' +
        '<div><div class="t-h3">' + P.esc(st.profile.name) + '</div><div class="t-body-sm muted">72 kg · ' + P.esc(st.profile.activityLevel || 'moderate') + ' (' + (st.profile.activityMultiplier || 1.55) + '× TDEE)</div></div>' +
        '</div>' +
        '<button type="button" class="chip" data-action="toast:avatar">Avatar</button>' +
        '</div>' +

        '<div class="card stack-12" style="padding:8px 14px;">' +
        '<button type="button" class="row-between" style="min-height:46px;" data-action="nav:push" data-screen="train.settings">' +
        '<div class="row gap-10">' + P.icon('barbell-outline', 20) + '<span class="t-label-lg">Training settings</span></div>' +
        P.icon('chevron-forward', 18) +
        '</button>' +
        '<div style="height:1px;background:var(--border);"></div>' +
        '<div class="row-between" style="min-height:46px;">' +
        '<div class="row gap-10">' + P.icon('scale-outline', 20) + '<span class="t-label-lg">Weight unit</span></div>' +
        '<div style="width:116px;">' + P.ui.segmented({ options: [{ label: 'kg', value: 'kg' }, { label: 'lb', value: 'lb' }], value: st.settings.units, action: 'settings:units' }) + '</div>' +
        '</div>' +
        '</div>' +

        '<div class="t-label-sm muted px-16" style="text-transform:uppercase;">About</div>' +
        '<div class="card" style="padding:6px 14px;">' +
        '<button type="button" class="row-between" style="width:100%;min-height:46px;" data-action="nav:push" data-screen="train.licences">' +
        '<div class="row gap-10">' + P.icon('document-text-outline', 20) + '<span class="t-label-lg">Exercise art &amp; licences</span></div>' +
        P.icon('chevron-forward', 18) +
        '</button>' +
        '</div></div>'
      );
    },
  };

  // 5. Step Tracker Screen (updated quick workouts with Ionicons, Strength -> train.start)
  P.screens['stepTracker'] = {
    title: 'Steps & Activity',
    render: function () {
      var st = P.store.get();
      var presets = [
        { label: 'Strength training', icon: 'barbell-outline', action: 'train:openStart', badge: 'Training module' },
        { label: 'Brisk walk (30 min)', icon: 'walk-outline', action: 'step:quick', kcal: 135 },
        { label: 'Outdoor run (25 min)', icon: 'flame-outline', action: 'step:quick', kcal: 240 },
        { label: 'Cycling (30 min)', icon: 'bicycle-outline', action: 'step:quick', kcal: 210 },
      ];
      return (
        P.ui.subHeader('Steps & Activity') +
        '<div class="px-16 stack-14 pb-24 mt-12">' +
        '<div class="card">' +
        '<div class="row-between"><span class="t-label muted">Today’s steps</span><span class="chip ' + (st.today.stepsSource === 'health_connect' ? 'tone-protein' : 'tone-muted') + '" style="min-height:24px;padding:2px 8px;font-size:11px;">' + (st.today.stepsSource === 'health_connect' ? 'Measured · Health Connect' : 'Estimated') + '</span></div>' +
        '<div class="t-hero tnum mt-4">' + st.today.steps.toLocaleString() + '</div>' +
        '<div class="t-body-sm muted">~' + Math.round(st.today.steps * 0.04) + ' kcal · Goal ' + st.today.stepGoal.toLocaleString() + '</div>' +
        '</div>' +
        '<div class="t-h3">Quick workout</div>' +
        '<div class="stack-12">' +
        presets.map(function (p) {
          return (
            '<button type="button" class="card card-compact card-pressable row-between" data-action="' + p.action + '" data-name="' + P.esc(p.label) + '" data-kcal="' + (p.kcal || 0) + '">' +
            '<div class="row gap-10">' +
            '<span class="chip tone-training" style="min-height:36px;padding:6px 9px;">' + P.icon(p.icon, 18) + '</span>' +
            '<span class="t-label-lg">' + P.esc(p.label) + '</span>' +
            '</div>' +
            (p.badge ? '<span class="chip tone-training">' + p.badge + '</span>' : P.icon('add-circle-outline', 20)) +
            '</button>'
          );
        }).join('') +
        '</div></div>'
      );
    },
  };
})(window.P = window.P || {});
