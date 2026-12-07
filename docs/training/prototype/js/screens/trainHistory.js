(function (P) {
  var histFilter = 'all';
  var editingSessionId = null;

  P.screens['train.history'] = {
    title: 'History',
    render: function () {
      var st = P.store.get();
      var list = (st.history || []).slice().sort(function (a, b) {
        return new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime();
      });

      if (histFilter === 'month') {
        var now = new Date();
        list = list.filter(function (s) {
          var d = new Date(s.startedAt);
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
      }

      // Build current month calendar grid
      var nowD = new Date();
      var yr = nowD.getFullYear();
      var mo = nowD.getMonth();
      var firstDow = (new Date(yr, mo, 1).getDay() + 6) % 7;
      var daysInMonth = new Date(yr, mo + 1, 0).getDate();
      var trainedDates = {};
      (st.history || []).forEach(function (s) {
        var d = new Date(s.startedAt);
        if (d.getMonth() === mo && d.getFullYear() === yr) trainedDates[d.getDate()] = true;
      });
      var monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

      var calCells = '';
      for (var b = 0; b < firstDow; b++) calCells += '<div></div>';
      for (var day = 1; day <= daysInMonth; day++) {
        var isToday = day === nowD.getDate();
        var hasDot = !!trainedDates[day];
        calCells +=
          '<div style="height:34px;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:8px;' +
          (isToday ? 'border:1.5px solid var(--training);' : '') + '">' +
          '<span class="t-body-sm tnum" style="font-weight:' + (isToday ? '700' : '500') + ';">' + day + '</span>' +
          '<span style="width:5px;height:5px;border-radius:50%;margin-top:1px;background:' + (hasDot ? 'var(--training)' : 'transparent') + ';"></span>' +
          '</div>';
      }

      return (
        P.ui.subHeader('Workout History') +
        P.ui.trainNav('train.history') +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<div class="card card-compact">' +
        '<div class="row-between mb-8"><span class="t-h3">' + monthNames[mo] + ' ' + yr + '</span><span class="t-body-sm muted tnum">' + Object.keys(trainedDates).length + ' workouts</span></div>' +
        '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;">' +
        ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(function (w) { return '<div class="t-label-sm muted">' + w + '</div>'; }).join('') +
        calCells +
        '</div></div>' +

        '<div class="chip-row">' +
        P.ui.chip({ label: 'All', active: histFilter === 'all', action: 'hist:filter', attrs: ' data-val="all"', hit: true }) +
        P.ui.chip({ label: 'This month', active: histFilter === 'month', action: 'hist:filter', attrs: ' data-val="month"', hit: true }) +
        '</div>' +

        (list.length === 0
          ? P.ui.emptyState({
              icon: 'calendar-outline',
              title: 'Your workouts will show up here',
              body: 'Complete a session to build your training log and streak.',
              actionsHtml: P.ui.button({ label: 'Start a workout', variant: 'training', full: true, action: 'train:openStart' }),
            })
          : '<div class="stack-12">' +
            list.map(function (s) {
              var vol = P.domain.sessionVolumeKg(s, st.today.weightKg);
              var prs = P.domain.sessionPrs(s, st.history);
              return (
                '<button type="button" class="card card-compact card-pressable row-between" style="text-align:left;" data-action="nav:openTrainSession" data-id="' + P.esc(s.id) + '">' +
                '<div>' +
                '<div class="row gap-6"><span class="t-h3">' + P.esc(s.name) + '</span>' +
                (st.debug.offline ? '<span class="chip tone-muted" style="min-height:20px;padding:1px 6px;font-size:10px;">Not backed up yet</span>' : '') +
                '</div>' +
                '<div class="t-body-sm muted tnum mt-4">' + P.fmt.dateShort(s.startedAt) + ' · ' + P.fmt.dur(s.durationSec) + ' · ' + P.fmt.vol(vol) + '</div>' +
                '</div>' +
                '<div class="row gap-6">' +
                (prs.length ? '<span class="chip tone-warn" style="min-height:24px;padding:2px 7px;font-size:11px;">' + prs.length + ' PR</span>' : '') +
                P.icon('chevron-forward', 16) +
                '</div></button>'
              );
            }).join('') +
            '</div>') +
        '</div>'
      );
    },
    setFilter: function (v) { histFilter = v; },
  };

  // Session Detail (with Edit mode recalculating PRs and kcal)
  P.screens['train.session'] = {
    title: 'Session Detail',
    render: function (params) {
      var st = P.store.get();
      var id = (params && params.id) || (st.history[0] && st.history[0].id);
      var sess = st.history.find(function (h) { return h.id === id; });
      if (!sess) {
        return P.ui.subHeader('Session') + '<div class="px-16 mt-16">' + P.ui.emptyState({ title: 'Session deleted', body: 'This workout is no longer in history.' }) + '</div>';
      }

      var isEdit = editingSessionId === sess.id;
      var vol = P.domain.sessionVolumeKg(sess, st.today.weightKg);
      var sets = P.domain.completedSetsCount(sess);
      var prs = P.domain.sessionPrs(sess, st.history);
      var rightBtn = isEdit
        ? '<button type="button" class="btn btn-training btn-sm" data-action="session:saveEdit" data-id="' + P.esc(sess.id) + '">Save</button>'
        : '<button type="button" class="icon-circle-btn" aria-label="Session options" data-action="session:menu" data-id="' + P.esc(sess.id) + '"><span class="icon-circle-inner">' + P.icon('ellipsis-horizontal', 18) + '</span></button>';

      return (
        P.ui.subHeader(sess.name, rightBtn) +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<div class="t-body-sm muted">' + P.fmt.dateShort(sess.startedAt) + ' · ' + P.fmt.dur(sess.durationSec) + '</div>' +

        '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">' +
        '<div class="card card-compact"><div class="t-body-sm muted">Volume</div><div class="t-h3 tnum">' + P.fmt.vol(vol) + '</div></div>' +
        '<div class="card card-compact"><div class="t-body-sm muted">Sets</div><div class="t-h3 tnum">' + sets + '</div></div>' +
        '<button type="button" class="card card-compact card-pressable" style="text-align:left;" data-action="complete:kcalInfo" data-id="' + P.esc(sess.id) + '">' +
        '<div class="row-between"><span class="t-body-sm muted">Est. burned</span>' + P.icon('information-circle-outline', 14) + '</div>' +
        '<div class="t-h3 tnum" style="color:var(--primary);">~' + (sess.kcal || 0) + ' kcal</div></button>' +
        '</div>' +
        '<div class="t-body-sm muted" style="margin-top:-6px;">' +
        (st.settings.addWorkoutKcalToBudget
          ? 'Counted in Today’s calorie balance (estimated net MET minus step overlap).'
          : 'Estimated only · Not added to Today’s food budget (' + (st.profile.activityMultiplier || 1.55) + '× TDEE already covers workouts).') +
        '</div>' +

        sess.exercises.map(function (ex) {
          return (
            '<div class="card card-compact">' +
            '<div class="t-label-lg mb-8">' + P.esc(ex.name) + '</div>' +
            '<div class="stack-12" style="gap:6px;">' +
            ex.sets.map(function (s, si) {
              if (isEdit) {
                return (
                  '<div class="row-between t-body">' +
                  '<span class="set-badge">' + (si + 1) + '</span>' +
                  '<button type="button" class="set-input-btn tnum" style="width:86px;" data-action="session:editVal" data-id="' + P.esc(sess.id) + '" data-ex="' + P.esc(ex.exerciseId) + '" data-si="' + si + '" data-field="weightKg">' + P.fmt.w(s.weightKg) + '</button>' +
                  '<button type="button" class="set-input-btn tnum" style="width:72px;" data-action="session:editVal" data-id="' + P.esc(sess.id) + '" data-ex="' + P.esc(ex.exerciseId) + '" data-si="' + si + '" data-field="reps">' + s.reps + ' reps</button>' +
                  '</div>'
                );
              }
              return (
                '<div class="row-between t-body">' +
                '<span class="t-body-sm muted">Set ' + (si + 1) + (s.kind !== 'N' ? ' (' + s.kind + ')' : '') + '</span>' +
                '<span class="tnum" style="font-weight:600;">' + P.fmt.w(s.weightKg) + ' × ' + s.reps + (s.rpe ? ' · RPE ' + s.rpe : '') + '</span>' +
                '</div>'
              );
            }).join('') +
            '</div></div>'
          );
        }).join('') +

        (sess.note ? '<div class="card card-compact"><div class="t-label">Note</div><div class="t-body muted mt-4">' + P.esc(sess.note) + '</div></div>' : '') +

        (prs.length ? '<div class="chip tone-warn">' + P.icon('trophy', 14) + ' ' + prs.length + ' PR(s) in this session</div>' : '') +

        P.ui.button({ label: 'Repeat workout', icon: 'refresh-outline', variant: 'training', full: true, action: 'session:repeat', attrs: ' data-id="' + P.esc(sess.id) + '"' }) +
        '</div>'
      );
    },
    setEditing: function (id) { editingSessionId = id; },
  };
})(window.P = window.P || {});
