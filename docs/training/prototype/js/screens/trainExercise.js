(function (P) {
  var detailTab = 'overview';

  P.screens['train.exercise'] = {
    title: 'Exercise',
    render: function (params) {
      var exId = (params && params.id) || 'bench-press';
      var ex = P.domain.getExercise(exId) || P.EXERCISES[0];
      var st = P.store.get();
      var primSlug = P.domain.muscleToSlug(ex.primaryMuscle);
      var secSlugs = (ex.secondaryMuscles || []).map(P.domain.muscleToSlug).filter(Boolean);
      var customRest = P.domain.resolveRestSec(ex.id, null, null);
      var note = (st.exerciseOverrides && st.exerciseOverrides[ex.id] && st.exerciseOverrides[ex.id].note) || '';

      var sessions = [];
      (st.history || []).forEach(function (sess) {
        var match = sess.exercises.find(function (e) { return e.exerciseId === ex.id; });
        if (match) sessions.push({ sess: sess, ex: match });
      });

      var bests = P.domain.exerciseHistoryBests(ex.id, st.history);
      var tabHtml = '';

      if (detailTab === 'overview') {
        tabHtml =
          '<div class="card">' +
          '<div class="t-h3 mb-8">Muscles worked</div>' +
          '<div class="row" style="justify-content:space-around;">' +
          '<div style="width:110px;">' + P.components.bodyMap({ sex: st.settings.bodySex, side: 'front', mode: 'highlight', primary: primSlug, secondary: secSlugs, heightPx: 170 }) + '</div>' +
          '<div style="width:110px;">' + P.components.bodyMap({ sex: st.settings.bodySex, side: 'back', mode: 'highlight', primary: primSlug, secondary: secSlugs, heightPx: 170 }) + '</div>' +
          '</div></div>' +

          '<div class="card">' +
          '<div class="t-h3 mb-8">How to perform</div>' +
          '<ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:8px;">' +
          (ex.steps || []).map(function (step) {
            return '<li class="t-body">' + P.esc(step) + '</li>';
          }).join('') +
          '</ol>' +
          (ex.cues && ex.cues.length
            ? '<div class="t-label mt-12" style="color:var(--training-dark);">Form cues</div>' +
              ex.cues.map(function (c) { return '<div class="t-body-sm muted mt-4">• ' + P.esc(c) + '</div>'; }).join('')
            : '') +
          '</div>' +

          '<div class="card stack-12">' +
          '<div class="row-between">' +
          '<div><div class="t-label-lg">Default rest for this exercise</div><div class="t-body-sm muted">Overrides global ' + (ex.isCompound !== false ? st.settings.defaultRestCompound : st.settings.defaultRestIsolation) + 's default</div></div>' +
          P.ui.stepper({ label: 'Exercise rest', display: customRest + ' s', decAction: 'ex:restDec', incAction: 'ex:restInc', attrs: ' data-id="' + P.esc(ex.id) + '"' }) +
          '</div>' +
          '<div class="row-between">' +
          '<span class="t-label">Sticky note</span>' +
          '<button type="button" class="chip" data-action="ex:editNote" data-id="' + P.esc(ex.id) + '">' + (note ? 'Edit note' : '+ Add note') + '</button>' +
          '</div>' +
          (note ? '<div class="t-body-sm muted">' + P.esc(note) + '</div>' : '') +
          '</div>';
      } else if (detailTab === 'history') {
        tabHtml = sessions.length
          ? '<div class="stack-12">' + sessions.map(function (row) {
              var setsTxt = row.ex.sets.filter(function (s) { return s.done; }).map(function (s) {
                return P.fmt.wNum(s.weightKg) + '×' + s.reps;
              }).join(', ');
              return (
                '<button type="button" class="card card-compact card-pressable" style="text-align:left;" data-action="nav:openTrainSession" data-id="' + P.esc(row.sess.id) + '">' +
                '<div class="row-between"><span class="t-label-lg">' + P.esc(row.sess.name) + '</span><span class="t-body-sm muted">' + P.fmt.dateShort(row.sess.startedAt) + '</span></div>' +
                '<div class="t-body tnum mt-4">' + P.esc(setsTxt) + '</div>' +
                '</button>'
              );
            }).join('') + '</div>'
          : P.ui.emptyState({ icon: 'time-outline', title: 'No history yet', body: 'Log this exercise to see your history and progression.' });
      } else {
        // Records tab
        var pts = sessions.slice().reverse().map(function (row) {
          var top = Math.max.apply(null, row.ex.sets.map(function (s) { return P.domain.e1rm(s.weightKg, s.reps, s.rpe); }));
          return { label: P.fmt.dateShort(row.sess.startedAt).slice(4), value: top, display: P.fmt.w(top) };
        });
        var repLadder = Object.keys(bests.bestRepsAtWeight).sort(function (a, b) { return Number(b) - Number(a); });
        tabHtml = sessions.length
          ? '<div class="stack-12">' +
            '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">' +
            '<div class="card card-compact"><div class="t-body-sm muted">Best weight</div><div class="t-h3 tnum">' + P.fmt.w(bests.bestWeight) + '</div></div>' +
            '<div class="card card-compact"><div class="t-body-sm muted">Best e1RM</div><div class="t-h3 tnum">' + P.fmt.w(bests.bestE1rm) + '</div></div>' +
            '<div class="card card-compact"><div class="t-body-sm muted">Best set</div><div class="t-h3 tnum">' + P.fmt.vol(bests.bestSetVol) + '</div></div>' +
            '</div>' +
            '<div class="card"><div class="row-between mb-8"><span class="t-h3">e1RM trend</span><button type="button" class="t-label" style="color:var(--training-dark);" data-action="nav:push" data-screen="train.exerciseProgress" data-id="' + P.esc(ex.id) + '">Full chart →</button></div>' +
            P.components.lineChart(pts, { height: 135 }) + '</div>' +
            '<div class="card"><div class="t-h3 mb-8">Rep records</div>' +
            repLadder.map(function (w) {
              return '<div class="row-between t-body" style="padding:4px 0;"><span>' + P.fmt.w(Number(w)) + '</span><span class="tnum" style="font-weight:700;">' + bests.bestRepsAtWeight[w] + ' reps</span></div>';
            }).join('') +
            '</div></div>'
          : P.ui.emptyState({ icon: 'trophy-outline', title: 'No records yet', body: 'Log this exercise to track your personal records.' });
      }

      return (
        P.ui.subHeader(ex.name) +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        '<div class="card row gap-12">' +
        P.components.exerciseArt(ex, 108) +
        '<div style="flex:1;min-width:0;">' +
        '<div class="t-h3">' + P.esc(ex.name) + '</div>' +
        '<div class="chip-row mt-8">' +
        P.ui.chip({ label: ex.primaryMuscle, tone: 'training' }) +
        (ex.secondaryMuscles || []).map(function (m) { return P.ui.chip({ label: m }); }).join('') +
        P.ui.chip({ label: ex.equipment, tone: 'muted' }) +
        P.ui.chip({ label: ex.level, tone: 'muted' }) +
        '</div></div></div>' +

        P.ui.segmented({
          options: [
            { label: 'Overview', value: 'overview' },
            { label: 'History', value: 'history' },
            { label: 'Records', value: 'records' },
          ],
          value: detailTab,
          action: 'ex:tab',
        }) +

        tabHtml +

        '<div class="row gap-10 mt-8">' +
        P.ui.button({ label: st.live ? 'Add to workout' : 'Start with this', variant: 'training', size: 'md', action: 'ex:addToWorkout', attrs: ' data-id="' + P.esc(ex.id) + '" style="flex:1;"' }) +
        P.ui.button({ label: 'Add to routine', variant: 'secondary', size: 'md', action: 'ex:addToRoutine', attrs: ' data-id="' + P.esc(ex.id) + '" style="flex:1;"' }) +
        '</div>' +
        '</div>'
      );
    },
    setTab: function (t) { detailTab = t; },
  };
})(window.P = window.P || {});
