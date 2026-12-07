(function (P) {
  P.screens['train.start'] = {
    title: 'Start a workout',
    render: function () {
      var st = P.store.get();
      var gym = (st.gyms || []).find(function (g) { return g.id === st.activeGymId; }) || st.gyms[0];
      var ap = st.activeProgram;
      var prog = ap && st.programs.find(function (p) { return p.id === ap.programId; });
      var todayDay = prog ? prog.days[(ap.rotationIndex || 0) % prog.days.length] : null;

      return (
        '<div class="stack-12">' +
        '<div class="row-between">' +
        '<span class="t-body-sm muted">Active gym</span>' +
        '<button type="button" class="chip tone-training" data-action="train:cycleGym">' + P.icon('location-outline', 14) + '<span>' + P.esc(gym ? gym.name : 'My Gym') + ' ▾</span></button>' +
        '</div>' +

        (todayDay
          ? '<button type="button" class="card card-compact card-pressable row-between" style="border-color:var(--training-border);background:var(--training-light);text-align:left;" data-action="train:startToday" data-prog="' + P.esc(prog.id) + '" data-day="' + P.esc(todayDay.label) + '">' +
            '<div><div class="t-label-sm" style="color:var(--training-dark);">TODAY’S PLAN</div><div class="t-h3">' + P.esc(todayDay.label) + '</div><div class="t-body-sm muted">' + todayDay.exercises.length + ' exercises · ~45 min</div></div>' +
            P.icon('play-circle', 28) +
            '</button>'
          : '') +

        '<div class="t-label muted mt-4">My routines</div>' +
        (st.routines || []).filter(function (r) { return !r.archived; }).slice(0, 3).map(function (r) {
          return (
            '<button type="button" class="card card-compact card-pressable row-between" style="text-align:left;" data-action="train:startRoutine" data-id="' + P.esc(r.id) + '">' +
            '<div><div class="t-label-lg">' + P.esc(r.name) + '</div><div class="t-body-sm muted">' + r.exercises.length + ' exercises</div></div>' +
            P.icon('play', 18) +
            '</button>'
          );
        }).join('') +

        '<div style="height:1px;background:var(--border);margin:4px 0;"></div>' +
        P.ui.button({ label: 'Empty workout', icon: 'add-outline', variant: 'secondary', full: true, action: 'train:startEmpty' }) +
        P.ui.button({ label: 'Pick by muscle (body map)', icon: 'body-outline', variant: 'secondary', full: true, action: 'train:pickByMuscle' }) +
        P.ui.button({ label: 'Log a past workout', icon: 'time-outline', variant: 'ghost', full: true, action: 'train:startBackdated' }) +
        '</div>'
      );
    },
  };
})(window.P = window.P || {});
