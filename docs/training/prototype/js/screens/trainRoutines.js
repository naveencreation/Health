(function (P) {
  var rTab = 'routines';
  var editDraft = null;
  var expandedDayIdx = 0;

  P.screens['train.routines'] = {
    title: 'Routines & Programs',
    render: function () {
      var st = P.store.get();
      var ap = st.activeProgram;
      var activeProg = ap && st.programs.find(function (p) { return p.id === ap.programId; });

      var rightBtn = rTab === 'routines'
        ? '<button type="button" class="icon-circle-btn" aria-label="New routine" data-action="routine:new"><span class="icon-circle-inner">' + P.icon('add', 20) + '</span></button>'
        : '';

      var body = '';
      if (rTab === 'routines') {
        var activeRoutines = (st.routines || []).filter(function (r) { return !r.archived; });
        body =
          (activeProg
            ? '<button type="button" class="card card-compact card-pressable row-between" style="background:var(--training-light);border-color:var(--training-border);text-align:left;" data-action="nav:push" data-screen="train.program" data-id="' + P.esc(activeProg.id) + '">' +
              '<div><div class="t-label-sm" style="color:var(--training-dark);">ACTIVE PROGRAM</div>' +
              '<div class="t-label-lg">' + P.esc(activeProg.name) + ' · Week ' + ap.weekNumber + '</div></div>' +
              P.icon('chevron-forward', 18) +
              '</button>'
            : '') +
          (activeRoutines.length === 0
            ? P.ui.emptyState({
                icon: 'clipboard-outline',
                title: 'No routines yet',
                body: 'Build your own routine or start from one of our 6 guided programs.',
                actionsHtml: P.ui.button({ label: 'Create routine', variant: 'training', full: true, action: 'routine:new' }),
              })
            : activeRoutines.map(function (r) {
                var estMin = Math.max(20, r.exercises.length * 9);
                return (
                  '<div class="card card-compact">' +
                  '<div class="row-between">' +
                  '<button type="button" style="flex:1;text-align:left;" data-action="routine:edit" data-id="' + P.esc(r.id) + '">' +
                  '<div class="t-h3">' + P.esc(r.name) + '</div>' +
                  '<div class="t-body-sm muted">' + r.exercises.length + ' exercises · ~' + estMin + ' min' + (r.lastDoneDaysAgo != null ? ' · ' + r.lastDoneDaysAgo + 'd ago' : '') + '</div>' +
                  '</button>' +
                  '<div class="row gap-6">' +
                  '<button type="button" class="icon-circle-btn" aria-label="Routine options" data-action="routine:menu" data-id="' + P.esc(r.id) + '"><span class="icon-circle-inner">' + P.icon('ellipsis-horizontal', 18) + '</span></button>' +
                  '<button type="button" class="btn btn-training btn-sm" data-action="train:startRoutine" data-id="' + P.esc(r.id) + '">' + P.icon('play', 14) + '</button>' +
                  '</div></div></div>'
                );
              }).join('')) +
          P.ui.button({ label: '+ New routine', variant: 'secondary', full: true, action: 'routine:new' });
      } else {
        body = (st.programs || []).map(function (p) {
          var isAct = ap && ap.programId === p.id;
          return (
            '<button type="button" class="card card-compact card-pressable row-between" style="text-align:left;' + (isAct ? 'border-color:var(--training-border);' : '') + '" data-action="nav:push" data-screen="train.program" data-id="' + P.esc(p.id) + '">' +
            '<div>' +
            '<div class="row gap-8"><span class="t-h3">' + P.esc(p.name) + '</span>' + (isAct ? '<span class="chip tone-training" style="min-height:22px;padding:1px 7px;font-size:11px;">Active</span>' : '') + '</div>' +
            '<div class="t-body-sm muted mt-4">' + p.daysPerWeek + ' days/wk · ' + P.esc(p.level) + ' · ' + P.esc(p.equipment) + '</div>' +
            '</div>' +
            P.icon('chevron-forward', 18) +
            '</button>'
          );
        }).join('');
      }

      return (
        P.ui.subHeader('Routines & Programs', rightBtn) +
        P.ui.trainNav('train.routines') +
        '<div class="px-16 stack-12 pb-24 mt-8">' +
        P.ui.segmented({
          options: [{ label: 'My routines', value: 'routines' }, { label: 'Programs', value: 'programs' }],
          value: rTab,
          action: 'routines:tab',
        }) +
        body +
        '</div>'
      );
    },
    setTab: function (t) { rTab = t; },
  };

  // Routine Editor
  P.screens['train.routineEdit'] = {
    title: 'Edit Routine',
    render: function (params) {
      if (!editDraft || (params && params.initId && editDraft._initId !== params.initId)) {
        var st = P.store.get();
        var existing = params && params.id ? st.routines.find(function (r) { return r.id === params.id; }) : null;
        editDraft = existing
          ? JSON.parse(JSON.stringify(existing))
          : { id: P.uid('rout'), name: 'New Routine', archived: false, exercises: [] };
        editDraft._initId = (params && params.initId) || editDraft.id;
      }

      var estMin = editDraft.exercises.length * 9;
      return (
        P.ui.subHeader(editDraft.name || 'Edit Routine') +
        '<div class="px-16 stack-12 pb-24 mt-8">' +
        '<label class="t-label">Routine name</label>' +
        '<input id="routine-name-inp" class="input-field" type="text" value="' + P.esc(editDraft.name) + '"/>' +

        editDraft.exercises.map(function (re, idx) {
          var def = P.domain.getExercise(re.exerciseId) || { name: re.exerciseId };
          var nextSameSuperset = editDraft.exercises[idx + 1] && re.supersetGroup && editDraft.exercises[idx + 1].supersetGroup === re.supersetGroup;
          return (
            '<div class="card card-compact" style="' + (re.supersetGroup ? 'border-left:3px solid var(--training);' : '') + '">' +
            '<div class="row-between">' +
            '<div class="t-label-lg">' + (re.supersetGroup ? '[' + re.supersetGroup + '] ' : '') + P.esc(def.name) + '</div>' +
            '<div class="row gap-4">' +
            (idx > 0 ? '<button type="button" class="chip" data-action="re:moveUp" data-idx="' + idx + '">' + P.icon('arrow-up', 14) + '</button>' : '') +
            '<button type="button" class="chip" data-action="re:exMenu" data-idx="' + idx + '">' + P.icon('ellipsis-horizontal', 14) + '</button>' +
            '</div></div>' +
            '<div class="row-between mt-8">' +
            '<span class="t-body-sm muted">Sets</span>' +
            P.ui.stepper({ label: 'Sets', display: String(re.sets), decAction: 're:setsDec', incAction: 're:setsInc', attrs: ' data-idx="' + idx + '"' }) +
            '</div>' +
            '<div class="row-between mt-8">' +
            '<span class="t-body-sm muted">Rep range</span>' +
            P.ui.stepper({ label: 'Rep max', display: re.repMin + '–' + re.repMax, decAction: 're:repDec', incAction: 're:repInc', attrs: ' data-idx="' + idx + '"' }) +
            '</div>' +
            '<div class="row-between mt-8">' +
            '<span class="t-body-sm muted">Rest</span>' +
            P.ui.stepper({ label: 'Rest', display: (re.restSec || 90) + ' s', decAction: 're:restDec', incAction: 're:restInc', attrs: ' data-idx="' + idx + '"' }) +
            '</div>' +
            (idx < editDraft.exercises.length - 1
              ? '<div class="mt-8"><button type="button" class="chip' + (nextSameSuperset ? ' tone-training' : '') + '" data-action="re:toggleSuperset" data-idx="' + idx + '">' +
                P.icon('link-outline', 14) + ' ' + (nextSameSuperset ? 'Unlink superset' : 'Link superset with next') + '</button></div>'
              : '') +
            '</div>'
          );
        }).join('') +

        P.ui.button({ label: '+ Add exercises', variant: 'secondary', full: true, action: 're:addExercises' }) +

        '<div class="card row-between">' +
        '<span class="t-body-sm muted">Estimated duration: ~' + estMin + ' min</span>' +
        P.ui.button({ label: 'Save routine', variant: 'training', size: 'md', action: 're:save', disabled: editDraft.exercises.length === 0 }) +
        '</div></div>'
      );
    },
    mount: function (root) {
      var inp = root && root.querySelector('#routine-name-inp');
      if (inp) {
        inp.addEventListener('input', function () {
          if (editDraft) editDraft.name = inp.value;
        });
      }
    },
    getDraft: function () { return editDraft; },
    setDraft: function (d) { editDraft = d; },
  };

  // Program Detail
  P.screens['train.program'] = {
    title: 'Program',
    render: function (params) {
      var st = P.store.get();
      var id = (params && params.id) || 'prog_fb_beg';
      var prog = st.programs.find(function (p) { return p.id === id; }) || st.programs[0];
      var isAct = st.activeProgram && st.activeProgram.programId === prog.id;

      return (
        P.ui.subHeader(prog.name) +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<div class="card">' +
        '<div class="t-h2">' + P.esc(prog.name) + '</div>' +
        '<div class="t-body muted mt-4">' + P.esc(prog.goal) + '</div>' +
        '<div class="chip-row mt-12">' +
        P.ui.chip({ label: prog.daysPerWeek + ' days/week', tone: 'training' }) +
        P.ui.chip({ label: prog.level, tone: 'muted' }) +
        P.ui.chip({ label: prog.weeks + ' weeks', tone: 'muted' }) +
        P.ui.chip({ label: prog.equipment, tone: 'muted' }) +
        '</div></div>' +

        '<div class="t-h3">Workout days</div>' +
        prog.days.map(function (d, idx) {
          var open = expandedDayIdx === idx;
          return (
            '<div class="card card-compact">' +
            '<button type="button" class="row-between" style="width:100%;" data-action="prog:expandDay" data-idx="' + idx + '">' +
            '<span class="t-label-lg">' + P.esc(d.label) + ' (' + d.exercises.length + ' exercises)</span>' +
            P.icon(open ? 'chevron-up' : 'chevron-down', 18) +
            '</button>' +
            (open
              ? '<div class="stack-12 mt-12" style="gap:6px;">' +
                d.exercises.map(function (exId) {
                  var ex = P.domain.getExercise(exId) || { name: exId };
                  return '<div class="row-between t-body"><span>' + P.esc(ex.name) + '</span><span class="t-body-sm muted">' + (prog.mode === 'linear' ? '5×5' : '3×8–12') + '</span></div>';
                }).join('') +
                '</div>'
              : '') +
            '</div>'
          );
        }).join('') +

        '<div class="row gap-10">' +
        P.ui.button({ label: 'Customise', variant: 'secondary', size: 'lg', action: 'prog:customise', attrs: ' data-id="' + P.esc(prog.id) + '" style="flex:1;"' }) +
        P.ui.button({ label: isAct ? 'Update schedule' : 'Start program', variant: 'training', size: 'lg', action: 'prog:scheduleSheet', attrs: ' data-id="' + P.esc(prog.id) + '" style="flex:1.2;"' }) +
        '</div></div>'
      );
    },
    setExpandedDay: function (idx) { expandedDayIdx = idx; },
  };
})(window.P = window.P || {});
