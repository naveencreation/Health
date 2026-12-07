(function (P) {
  var activeTool = 'plates';
  var toolState = {
    plateTargetKg: 102.5,
    warmupWorkingKg: 80,
    oneRmWeightKg: 80,
    oneRmReps: 5,
    oneRmRpe: 8.5,
    rpeE1rmKg: 100,
    rpeReps: 8,
    rpeVal: 8,
  };
  var gymDraft = null;
  var customExDraft = { name: '', type: 'weight_reps', primary: 'Chest', equipment: 'Dumbbell', level: 'Beginner', isCompound: true, notes: '' };
  var creditsOpen = false;

  P.screens['train.settings'] = {
    title: 'Training Settings',
    render: function () {
      var st = P.store.get();
      var s = st.settings;
      var activeGym = (st.gyms || []).find(function (g) { return g.id === st.activeGymId; }) || st.gyms[0];
      return (
        P.ui.subHeader('Training Settings') +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<div class="card stack-12">' +
        '<div class="row-between"><span class="t-label-lg">Units</span><span class="chip tone-muted">' + P.esc(s.units.toUpperCase()) + ' (from Profile)</span></div>' +
        '<div class="row-between"><div><div class="t-label-lg">Default rest · Compound</div><div class="t-body-sm muted">Squat, Bench, Row, OHP</div></div>' +
        P.ui.stepper({ label: 'Compound rest', display: s.defaultRestCompound + ' s', decAction: 'set:compRestDec', incAction: 'set:compRestInc' }) + '</div>' +
        '<div class="row-between"><div><div class="t-label-lg">Default rest · Isolation</div><div class="t-body-sm muted">Curls, Raises, Extensions</div></div>' +
        P.ui.stepper({ label: 'Isolation rest', display: s.defaultRestIsolation + ' s', decAction: 'set:isoRestDec', incAction: 'set:isoRestInc' }) + '</div>' +
        '<div class="row-between"><span class="t-label-lg">Weight step</span>' +
        P.ui.stepper({ label: 'Weight step', display: P.fmt.w(s.weightStepKg), decAction: 'set:stepDec', incAction: 'set:stepInc' }) + '</div>' +
        '<div class="row-between"><span class="t-label-lg">Weekly workout goal</span>' +
        P.ui.stepper({ label: 'Weekly goal', display: s.weeklyGoal + ' / wk', decAction: 'set:goalDec', incAction: 'set:goalInc' }) + '</div>' +
        '</div>' +

        '<div class="card stack-12">' +
        '<div class="t-label-lg">RPE / RIR logging</div>' +
        P.ui.segmented({
          options: [{ label: 'Off', value: 'off' }, { label: 'RPE', value: 'rpe' }, { label: 'RIR', value: 'rir' }],
          value: s.rpeMode,
          action: 'set:rpeMode',
        }) +
        '<button type="button" class="row-between" style="min-height:42px;" data-action="set:toggle" data-key="restNotif">' +
        '<span class="t-body">Rest-end notification</span><span class="chip' + (s.restNotif ? ' tone-training-solid' : '') + '">' + (s.restNotif ? 'On' : 'Off') + '</span></button>' +
        '<button type="button" class="row-between" style="min-height:42px;" data-action="set:toggle" data-key="vibrate">' +
        '<span class="t-body">Vibrate at rest end</span><span class="chip' + (s.vibrate ? ' tone-training-solid' : '') + '">' + (s.vibrate ? 'On' : 'Off') + '</span></button>' +
        '<button type="button" class="row-between" style="min-height:42px;" data-action="set:toggle" data-key="keepAwake">' +
        '<span class="t-body">Keep screen on during workouts</span><span class="chip' + (s.keepAwake ? ' tone-training-solid' : '') + '">' + (s.keepAwake ? 'On' : 'Off') + '</span></button>' +
        '</div>' +

        '<div class="card stack-12">' +
        '<div><div class="t-label-lg">Calorie &amp; TDEE Integration (Option C2)</div>' +
        '<div class="t-body-sm muted mt-4">Profile activity: <strong>' + P.esc((st.profile.activityLevel || 'moderate') + ' (' + (st.profile.activityMultiplier || 1.55) + '× TDEE)') + '</strong> · Recommended default: <strong>' + (P.domain.isWorkoutAddBackDefaultOn(st.profile.activityLevel) ? 'On' : 'Off') + '</strong></div></div>' +
        '<button type="button" class="row-between" style="min-height:44px;text-align:left;" data-action="set:toggle" data-key="addWorkoutKcalToBudget">' +
        '<div style="padding-right:10px;"><div class="t-body">Add workout burn to Today’s kcal</div><div class="t-body-sm muted">' + (s.addWorkoutKcalToBudget ? 'On · Adds net MET estimate minus step overlap' : 'Off · Avoids double-counting with active TDEE multiplier') + '</div></div>' +
        '<span class="chip' + (s.addWorkoutKcalToBudget ? ' tone-training-solid' : '') + '">' + (s.addWorkoutKcalToBudget ? 'On' : 'Off') + '</span></button>' +
        '</div>' +

        '<div class="card stack-12" style="padding:6px 14px;">' +
        '<button type="button" class="row-between" style="min-height:46px;" data-action="nav:push" data-screen="train.gyms">' +
        '<div><div class="t-label-lg">Gym profiles</div><div class="t-body-sm muted">' + P.esc(activeGym ? activeGym.name : '') + '</div></div>' + P.icon('chevron-forward', 18) +
        '</button>' +
        '<div style="height:1px;background:var(--border);"></div>' +
        '<button type="button" class="row-between" style="min-height:46px;" data-action="nav:push" data-screen="train.licences">' +
        '<span class="t-label-lg">Exercise art &amp; licences</span>' + P.icon('chevron-forward', 18) +
        '</button>' +
        '</div></div>'
      );
    },
  };

  P.screens['train.gyms'] = {
    title: 'Gym Profiles',
    render: function () {
      var st = P.store.get();
      return (
        P.ui.subHeader('Gym Profiles', '<button type="button" class="icon-circle-btn" aria-label="New profile" data-action="gym:newSheet"><span class="icon-circle-inner">' + P.icon('add', 20) + '</span></button>') +
        '<div class="px-16 stack-12 pb-24 mt-8">' +
        (st.gyms || []).map(function (g) {
          var act = g.id === st.activeGymId;
          return (
            '<div class="card card-compact row-between" style="' + (act ? 'border-color:var(--training);background:var(--training-light);' : '') + '">' +
            '<button type="button" style="flex:1;text-align:left;" data-action="gym:activate" data-id="' + P.esc(g.id) + '">' +
            '<div class="row gap-8"><span class="t-h3">' + P.esc(g.name) + '</span>' + (act ? '<span class="chip tone-training-solid" style="min-height:22px;padding:1px 7px;font-size:11px;">Active</span>' : '') + '</div>' +
            '<div class="t-body-sm muted mt-4">' + g.equipment.join(' · ') + '</div>' +
            '</button>' +
            '<button type="button" class="icon-circle-btn" aria-label="Edit gym profile" data-action="gym:edit" data-id="' + P.esc(g.id) + '"><span class="icon-circle-inner">' + P.icon('pencil-outline', 16) + '</span></button>' +
            '</div>'
          );
        }).join('') +
        P.ui.button({ label: '+ New gym profile', variant: 'secondary', full: true, action: 'gym:newSheet' }) +
        '</div>'
      );
    },
  };

  P.screens['train.gymEdit'] = {
    title: 'Edit Gym Profile',
    render: function (params) {
      var st = P.store.get();
      if (!gymDraft || (params && params.id && gymDraft.id !== params.id)) {
        var found = (st.gyms || []).find(function (g) { return g.id === (params && params.id); }) || st.gyms[0];
        gymDraft = JSON.parse(JSON.stringify(found));
      }
      var allEq = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Kettlebell', 'Bodyweight', 'Cardio'];
      var plateSizes = [25, 20, 15, 10, 5, 2.5, 1.25];
      return (
        P.ui.subHeader('Edit Gym Profile') +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<label class="t-label">Profile name</label>' +
        '<input id="gym-name-inp" class="input-field" type="text" value="' + P.esc(gymDraft.name) + '"/>' +

        '<div class="card"><div class="t-h3 mb-8">Available equipment</div><div class="chip-row">' +
        allEq.map(function (eq) {
          var on = gymDraft.equipment.indexOf(eq) !== -1;
          return P.ui.chip({ label: eq, active: on, action: 'ge:toggleEq', attrs: ' data-eq="' + eq + '"', hit: true });
        }).join('') +
        '</div></div>' +

        '<div class="card"><div class="t-h3 mb-8">Standard bar weight</div><div class="chip-row">' +
        [20, 15, 10].map(function (b) {
          return P.ui.chip({ label: P.fmt.w(b), active: gymDraft.barKg === b, action: 'ge:bar', attrs: ' data-bar="' + b + '"', hit: true });
        }).join('') +
        '</div></div>' +

        '<div class="card stack-12"><div class="t-h3">Plate pairs available</div>' +
        plateSizes.map(function (sz) {
          var cnt = (gymDraft.plates && gymDraft.plates[String(sz)]) || 0;
          return (
            '<div class="row-between">' +
            '<span class="plate-pill tnum" style="background:' + P.domain.plateColor(sz) + ';min-width:54px;">' + sz + ' kg</span>' +
            P.ui.stepper({ label: sz + ' kg pairs', display: cnt + ' pairs', decAction: 'ge:plateDec', incAction: 'ge:plateInc', attrs: ' data-sz="' + sz + '"' }) +
            '</div>'
          );
        }).join('') +
        '</div>' +

        P.ui.button({ label: 'Save gym profile', variant: 'training', full: true, action: 'ge:save' }) +
        '</div>'
      );
    },
    mount: function (root) {
      var inp = root && root.querySelector('#gym-name-inp');
      if (inp) inp.addEventListener('input', function () { if (gymDraft) gymDraft.name = inp.value; });
    },
    getDraft: function () { return gymDraft; },
    setDraft: function (d) { gymDraft = d; },
  };

  P.screens['train.tools'] = {
    title: 'Training Tools',
    render: function (params) {
      if (params && params.tool) activeTool = params.tool;
      if (params && params.w) toolState.plateTargetKg = Number(params.w);
      var st = P.store.get();
      var gym = (st.gyms || []).find(function (g) { return g.id === st.activeGymId; }) || st.gyms[0];
      var panel = '';

      if (activeTool === 'plates') {
        var solved = P.domain.plates(toolState.plateTargetKg, gym);
        panel =
          '<div class="card stack-12">' +
          '<div class="t-h3">Plate calculator</div>' +
          '<div class="row-between"><span class="t-body">Target weight</span>' +
          P.ui.stepper({ label: 'Target weight', display: P.fmt.w(toolState.plateTargetKg), decAction: 'tool:plateDec', incAction: 'tool:plateInc' }) + '</div>' +
          '<div class="t-body-sm muted">Bar: ' + P.fmt.w(solved.barKg) + ' · Loaded: <strong>' + P.fmt.w(solved.loadedKg) + '</strong></div>' +
          P.components.plateStrip(toolState.plateTargetKg, gym) +
          (!solved.exact
            ? '<div class="notice notice-info">Exact target unavailable with current plates. Nearest: ' + P.fmt.w(solved.nearestLowerKg) + ' or ' + P.fmt.w(solved.nearestHigherKg) + '.</div>'
            : '') +
          '</div>';
      } else if (activeTool === 'warmup') {
        var rows = P.domain.warmup(toolState.warmupWorkingKg, gym);
        panel =
          '<div class="card stack-12">' +
          '<div class="t-h3">Warm-up ramp</div>' +
          '<div class="row-between"><span class="t-body">Working weight</span>' +
          P.ui.stepper({ label: 'Working weight', display: P.fmt.w(toolState.warmupWorkingKg), decAction: 'tool:wuDec', incAction: 'tool:wuInc' }) + '</div>' +
          rows.map(function (r) {
            return '<div class="row-between t-body" style="padding:6px 0;border-bottom:1px solid var(--border);"><span class="chip tone-warn" style="min-height:24px;padding:2px 8px;">' + r.pct + '%</span><span class="tnum" style="font-weight:700;">' + P.fmt.w(r.weightKg) + ' × ' + r.reps + '</span></div>';
          }).join('') +
          (st.live ? P.ui.button({ label: 'Add warm-ups to active exercise', variant: 'training', full: true, action: 'tool:addWarmupsToLive' }) : '') +
          '</div>';
      } else if (activeTool === '1rm') {
        var est = P.domain.e1rm(toolState.oneRmWeightKg, toolState.oneRmReps, toolState.oneRmRpe);
        var tbl = P.domain.rmTable(est);
        panel =
          '<div class="card stack-12">' +
          '<div class="t-h3">Estimated 1RM</div>' +
          '<div class="row-between"><span class="t-body">Weight</span>' + P.ui.stepper({ label: '1RM weight', display: P.fmt.w(toolState.oneRmWeightKg), decAction: 'tool:1rmWDec', incAction: 'tool:1rmWInc' }) + '</div>' +
          '<div class="row-between"><span class="t-body">Reps (1–12)</span>' + P.ui.stepper({ label: '1RM reps', display: String(toolState.oneRmReps), decAction: 'tool:1rmRDec', incAction: 'tool:1rmRInc' }) + '</div>' +
          '<div class="row-between"><span class="t-body">RPE</span>' + P.ui.stepper({ label: '1RM RPE', display: String(toolState.oneRmRpe), decAction: 'tool:1rmRpeDec', incAction: 'tool:1rmRpeInc' }) + '</div>' +
          '<div class="card" style="background:var(--training-light);text-align:center;"><div class="t-body-sm" style="color:var(--training-dark);">Estimated 1RM</div><div class="t-hero tnum" style="color:var(--training-dark);">' + P.fmt.w(est) + '</div></div>' +
          tbl.map(function (r) {
            return '<div class="row-between t-body-sm"><span>' + r.pct + '% (~' + r.reps + ' reps)</span><span class="tnum" style="font-weight:700;">' + P.fmt.w(r.weightKg) + '</span></div>';
          }).join('') +
          '</div>';
      } else {
        var targetLoad = P.domain.rpeLoad(toolState.rpeE1rmKg, toolState.rpeReps, toolState.rpeVal, st.settings.weightStepKg);
        panel =
          '<div class="card stack-12">' +
          '<div class="t-h3">RPE target load</div>' +
          '<div class="row-between"><span class="t-body">e1RM</span>' + P.ui.stepper({ label: 'e1RM', display: P.fmt.w(toolState.rpeE1rmKg), decAction: 'tool:rpeE1Dec', incAction: 'tool:rpeE1Inc' }) + '</div>' +
          '<div class="row-between"><span class="t-body">Target reps</span>' + P.ui.stepper({ label: 'Target reps', display: String(toolState.rpeReps), decAction: 'tool:rpeRepDec', incAction: 'tool:rpeRepInc' }) + '</div>' +
          '<div class="row-between"><span class="t-body">Target RPE</span>' + P.ui.stepper({ label: 'Target RPE', display: String(toolState.rpeVal), decAction: 'tool:rpeValDec', incAction: 'tool:rpeValInc' }) + '</div>' +
          '<div class="card" style="background:var(--training-light);text-align:center;"><div class="t-body-sm" style="color:var(--training-dark);">Recommended load</div><div class="t-hero tnum" style="color:var(--training-dark);">' + P.fmt.w(targetLoad) + '</div></div>' +
          '</div>';
      }

      return (
        P.ui.subHeader('Training Tools') +
        P.ui.trainNav('train.tools') +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
        [
          { id: 'plates', label: 'Plate calc', icon: 'disc-outline' },
          { id: 'warmup', label: 'Warm-up', icon: 'flame-outline' },
          { id: '1rm', label: '1RM calc', icon: 'calculator-outline' },
          { id: 'rpe', label: 'RPE load', icon: 'speedometer-outline' },
        ].map(function (t) {
          var act = activeTool === t.id;
          return (
            '<button type="button" class="card card-compact row gap-8" style="border-color:' + (act ? 'var(--training)' : 'var(--border)') + ';background:' + (act ? 'var(--training-light)' : 'var(--card)') + ';" data-action="tools:tab" data-tool="' + t.id + '">' +
            P.icon(t.icon, 18) + '<span class="t-label-lg">' + t.label + '</span></button>'
          );
        }).join('') +
        '</div>' +
        panel +
        '</div>'
      );
    },
    _state: toolState,
    setTool: function (t) { activeTool = t; },
  };

  P.screens['train.customExercise'] = {
    title: 'Create Custom Exercise',
    render: function (params) {
      if (params && params.name) { customExDraft.name = params.name; params.name = null; }
      return (
        P.ui.subHeader('New Custom Exercise') +
        '<div class="px-16 stack-12 pb-24 mt-8">' +
        '<label class="t-label">Exercise name</label>' +
        '<input id="cex-name" class="input-field" type="text" placeholder="e.g. Cable Lateral Raise" value="' + P.esc(customExDraft.name) + '"/>' +
        '<div class="t-label mt-4">Tracking type</div>' +
        P.ui.segmented({
          options: [
            { label: 'Wt × Reps', value: 'weight_reps' },
            { label: 'Reps', value: 'bodyweight_reps' },
            { label: 'Time', value: 'duration' },
          ],
          value: customExDraft.type,
          action: 'cex:type',
        }) +
        '<div class="t-label mt-4">Primary muscle</div>' +
        '<div class="chip-row">' +
        ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes', 'Biceps', 'Triceps', 'Core'].map(function (m) {
          return P.ui.chip({ label: m, active: customExDraft.primary === m, action: 'cex:muscle', attrs: ' data-m="' + m + '"', hit: true });
        }).join('') +
        '</div>' +
        '<div class="t-label mt-4">Equipment</div>' +
        '<div class="chip-row">' +
        ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Kettlebell', 'Bodyweight'].map(function (eq) {
          return P.ui.chip({ label: eq, active: customExDraft.equipment === eq, action: 'cex:eq', attrs: ' data-eq="' + eq + '"', hit: true });
        }).join('') +
        '</div>' +
        '<div class="mt-12">' +
        P.ui.button({ label: 'Save custom exercise', variant: 'training', full: true, action: 'cex:save', disabled: !customExDraft.name.trim() }) +
        '</div></div>'
      );
    },
    mount: function (root) {
      var inp = root && root.querySelector('#cex-name');
      if (inp) {
        inp.addEventListener('input', function () {
          customExDraft.name = inp.value;
          var btn = root.querySelector('[data-action="cex:save"]');
          if (btn) btn.disabled = !customExDraft.name.trim();
        });
      }
    },
    _draft: customExDraft,
  };

  P.screens['train.licences'] = {
    title: 'Exercise art & licences',
    render: function () {
      var credits = P.ART_CREDITS || [];
      return (
        P.ui.subHeader('Exercise art & licences') +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<div class="card stack-12">' +
        '<div class="t-h3">Exercise illustrations</div>' +
        '<div class="t-body muted">Adapted from <strong>Workout Guide</strong> by Bryl Lim (github.com/bryllim/workout-guide), which builds on <strong>Everkinetic</strong> by Greg Priday (github.com/everkinetic/data). Licensed under <strong>CC BY-SA 4.0</strong> (creativecommons.org/licenses/by-sa/4.0). Changes: recolored to Calorify ink, path precision simplified, animated between 3 frames. Adapted illustrations are offered under CC BY-SA 4.0.</div>' +
        '</div>' +
        '<div class="card stack-12">' +
        '<div class="t-h3">Body map</div>' +
        '<div class="t-body muted">Based on SVG path data from <strong>react-native-body-highlighter</strong> by ELABBASSI Hicham, licensed under the <strong>MIT License</strong>.</div>' +
        '</div>' +
        '<div class="card stack-12">' +
        '<div class="t-h3">Exercise instructions &amp; programs</div>' +
        '<div class="t-body muted">Authored originally for Calorify / Nomzo. © Nomzo.</div>' +
        '</div>' +
        '<div class="card">' +
        '<button type="button" class="row-between" style="width:100%;" data-action="lic:toggle">' +
        '<span class="t-label-lg">Per-exercise art credits (' + credits.length + ')</span>' +
        P.icon(creditsOpen ? 'chevron-up' : 'chevron-down', 18) +
        '</button>' +
        (creditsOpen
          ? '<div class="stack-12 mt-12" style="gap:8px;">' +
            credits.map(function (c) {
              return '<div style="border-top:1px solid var(--border);padding-top:6px;"><div class="t-label">' + P.esc(c.name) + '</div><div class="t-body-sm muted">' + P.esc(c.creator) + (c.sourceName ? ' · via ' + P.esc(c.sourceName) : '') + ' · ' + P.esc(c.license) + '</div></div>';
            }).join('') +
            '</div>'
          : '') +
        '</div></div>'
      );
    },
    toggleCredits: function () { creditsOpen = !creditsOpen; },
  };
})(window.P = window.P || {});
