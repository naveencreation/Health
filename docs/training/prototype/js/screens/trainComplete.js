(function (P) {
  P.screens['train.complete'] = {
    title: 'Workout Complete',
    render: function (params) {
      var st = P.store.get();
      var sess = (params && params.id && st.history.find(function (h) { return h.id === params.id; })) || st.lastCompleted || st.history[0];
      if (!sess) {
        return P.ui.subHeader('Workout Complete') + '<div class="px-16 mt-16">' + P.ui.emptyState({ title: 'No completed workout', body: 'Finish a session to see your summary.' }) + '</div>';
      }
      var vol = P.domain.sessionVolumeKg(sess, st.today.weightKg);
      var sets = P.domain.completedSetsCount(sess);
      var prs = P.domain.sessionPrs(sess, st.history);
      var kcalInfo = P.domain.estimateSessionKcal(sess, st.today.weightKg);
      var countedKcal = sess.kcal != null ? sess.kcal : kcalInfo.countedKcal;

      // Muscles trained
      var mCounts = P.domain.muscleStats([sess], 7);
      var heatObj = {};
      var trainedChips = [];
      mCounts.forEach(function (m) {
        if (m.sets > 0) {
          heatObj[m.id] = m;
          trainedChips.push(m.label);
        }
      });

      var protLeft = Math.max(0, (st.today.proteinGoalG || 135) - (st.today.proteinEatenG || 0));

      return (
        P.ui.subHeader('Workout complete', '', 'complete:done') +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<div class="card" style="text-align:center;background:var(--training-light);border-color:var(--training-border);">' +
        '<div style="width:48px;height:48px;border-radius:24px;background:var(--training);color:#FFFFFF;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;">' + P.icon('checkmark', 24) + '</div>' +
        '<div class="t-h2">' + (st.history.length <= 1 ? 'Great first workout!' : 'Workout complete') + '</div>' +
        '<div class="t-body muted mt-4">' + P.esc(sess.name) + ' · ' + P.fmt.dateShort(sess.startedAt) + '</div>' +
        '</div>' +

        // 2x2 stat tiles
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">' +
        '<div class="card card-compact"><div class="t-body-sm muted">Duration</div><div class="t-card tnum mt-4">' + P.fmt.dur(sess.durationSec) + '</div></div>' +
        '<div class="card card-compact"><div class="t-body-sm muted">Volume</div><div class="t-card tnum mt-4">' + P.fmt.vol(vol) + '</div></div>' +
        '<div class="card card-compact"><div class="t-body-sm muted">Completed sets</div><div class="t-card tnum mt-4">' + sets + '</div></div>' +
        '<button type="button" class="card card-compact card-pressable" style="text-align:left;border-color:var(--primary-border);" data-action="complete:kcalInfo" data-id="' + P.esc(sess.id) + '">' +
        '<div class="row-between"><span class="t-body-sm muted">Est. burned</span>' + P.icon('information-circle-outline', 16) + '</div>' +
        '<div class="t-card tnum mt-4" style="color:var(--primary);">~' + countedKcal + ' <span class="t-unit">kcal</span></div>' +
        '<div class="t-body-sm muted mt-4">' + (st.settings.addWorkoutKcalToBudget ? 'Added to Today' : 'Not added (TDEE C2)') + '</div>' +
        '</button>' +
        '</div>' +

        // PRs
        (prs.length
          ? '<div class="card"><div class="t-h3 mb-8">Personal records</div><div class="stack-12" style="gap:8px;">' +
            prs.map(function (p) {
              return (
                '<div class="row-between">' +
                '<div class="row gap-8"><span class="chip tone-warn" style="min-height:26px;padding:3px 8px;">' + P.icon('trophy', 14) + ' PR</span>' +
                '<span class="t-label">' + P.esc(p.exerciseName) + '</span></div>' +
                '<span class="t-body-sm tnum" style="font-weight:700;">' + P.fmt.w(p.weightKg) + ' × ' + p.reps + '</span>' +
                '</div>'
              );
            }).join('') +
            '</div></div>'
          : '') +

        // Muscles trained
        '<div class="card">' +
        '<div class="t-h3 mb-8">Muscles trained</div>' +
        '<div class="row gap-12">' +
        '<div class="row gap-6" style="width:120px;flex-shrink:0;">' +
        '<div style="flex:1;">' + P.components.bodyMap({ sex: st.settings.bodySex, side: 'front', mode: 'heat', heatStats: heatObj, heightPx: 110 }) + '</div>' +
        '<div style="flex:1;">' + P.components.bodyMap({ sex: st.settings.bodySex, side: 'back', mode: 'heat', heatStats: heatObj, heightPx: 110 }) + '</div>' +
        '</div>' +
        '<div class="chip-row" style="flex:1;">' +
        (trainedChips.length ? trainedChips.slice(0, 6).map(function (c) { return P.ui.chip({ label: c, tone: 'training' }); }).join('') : '<span class="t-body-sm muted">—</span>') +
        '</div></div></div>' +

        // Protein nudge (green)
        '<button type="button" class="card card-compact card-pressable row-between" style="background:var(--protein-track);border-color:#BBF7D0;text-align:left;" data-action="nav:scan">' +
        '<div><div class="t-label-lg" style="color:var(--protein-dark);">Nutrition nudge</div>' +
        '<div class="t-body-sm" style="color:var(--protein-dark);">You have ' + protLeft + ' g protein left today · Tap to log</div></div>' +
        P.icon('nutrition-outline', 22) +
        '</button>' +

        // Session rating
        '<div class="card">' +
        '<div class="t-label mb-8">How did this workout feel?</div>' +
        '<div class="row gap-8">' +
        ['easy', 'okay', 'hard'].map(function (f) {
          var act = sess.feeling === f;
          return '<button type="button" class="chip' + (act ? ' tone-training-solid' : '') + '" style="flex:1;justify-content:center;" data-action="complete:rate" data-id="' + P.esc(sess.id) + '" data-val="' + f + '">' + (f === 'easy' ? 'Easy' : f === 'okay' ? 'Good' : 'Tough') + '</button>';
        }).join('') +
        '</div></div>' +

        // Exercises summary
        '<div class="card"><div class="t-h3 mb-8">Exercises</div><div class="stack-12" style="gap:8px;">' +
        sess.exercises.map(function (ex) {
          var done = ex.sets.filter(function (s) { return s.done; });
          var best = done.slice().sort(function (a, b) { return (b.weightKg || 0) - (a.weightKg || 0); })[0];
          return '<div class="row-between t-body"><span>' + P.esc(ex.name) + ' (' + done.length + ' sets)</span><span class="t-body-sm muted tnum">' + (best ? P.fmt.w(best.weightKg) + ' × ' + best.reps : '—') + '</span></div>';
        }).join('') +
        '</div></div>' +

        P.ui.button({ label: 'Done', variant: 'training', full: true, action: 'complete:done' }) +
        '<div class="row gap-10">' +
        P.ui.button({ label: 'Save as routine', variant: 'secondary', size: 'md', action: 'session:saveAsRoutine', attrs: ' data-id="' + P.esc(sess.id) + '" style="flex:1;"' }) +
        P.ui.button({ label: 'Edit times', variant: 'ghost', size: 'md', action: 'complete:editTimes', attrs: ' data-id="' + P.esc(sess.id) + '" style="flex:1;"' }) +
        '</div>' +
        '</div>'
      );
    },
  };
})(window.P = window.P || {});
