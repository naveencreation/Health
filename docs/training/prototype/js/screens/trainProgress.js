(function (P) {
  var range = '3M';
  var exMetric = 'e1rm'; // 'e1rm' | 'weight' | 'volume'
  var muscleDays = 7;
  var muscleSide = 'front';

  function buildWeeklyBars(history, weeksCount) {
    var now = new Date();
    var out = [];
    for (var w = weeksCount - 1; w >= 0; w--) {
      var start = new Date(now);
      start.setHours(0, 0, 0, 0);
      var dow = (now.getDay() + 6) % 7;
      start.setDate(now.getDate() - dow - w * 7);
      var end = new Date(start);
      end.setDate(start.getDate() + 7);
      var count = 0;
      var vol = 0;
      (history || []).forEach(function (s) {
        var d = new Date(s.startedAt);
        if (d >= start && d < end) {
          count++;
          vol += P.domain.sessionVolumeKg(s, P.store.get().today.weightKg);
        }
      });
      out.push({ label: w === 0 ? 'Now' : 'W-' + w, count: count, vol: Math.round(vol) });
    }
    return out;
  }

  P.screens['train.progress'] = {
    title: 'Strength Progress',
    render: function () {
      var st = P.store.get();
      var weeksN = range === '4W' ? 4 : range === '3M' ? 6 : range === '6M' ? 8 : 10;
      var weekly = buildWeeklyBars(st.history, weeksN);
      var goal = st.settings.weeklyGoal || 3;

      // Top lifts (bench-press, squat, barbell-row, overhead-press)
      var keyIds = ['bench-press', 'squat', 'barbell-row', 'overhead-press'];
      var topLifts = keyIds.map(function (id) {
        var def = P.domain.getExercise(id);
        var pts = [];
        (st.history || []).slice().reverse().forEach(function (s) {
          var ex = s.exercises.find(function (e) { return e.exerciseId === id; });
          if (ex) {
            var best = Math.max.apply(null, ex.sets.map(function (x) { return P.domain.e1rm(x.weightKg, x.reps, x.rpe); }));
            if (best > 0) pts.push(best);
          }
        });
        var cur = pts.length ? pts[pts.length - 1] : 0;
        var delta = pts.length >= 2 ? Math.round((cur - pts[0]) * 10) / 10 : 0;
        return { id: id, name: def ? def.name : id, cur: cur, delta: delta };
      }).filter(function (x) { return x.cur > 0; });

      var mStats = P.domain.muscleStats(st.history, 7).sort(function (a, b) { return b.sets - a.sets; }).slice(0, 5);

      return (
        P.ui.subHeader('Strength Analytics') +
        P.ui.trainNav('train.progress') +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        P.ui.segmented({
          options: [
            { label: '4W', value: '4W' },
            { label: '3M', value: '3M' },
            { label: '6M', value: '6M' },
            { label: '1Y', value: '1Y' },
          ],
          value: range,
          action: 'prog:range',
        }) +

        '<div class="card">' +
        '<div class="row-between mb-8"><span class="t-h3">Workouts per week</span><span class="t-body-sm muted">Goal ' + goal + '/wk</span></div>' +
        P.components.barChart(weekly.map(function (w) { return { label: w.label, value: w.count }; }), { goal: goal, height: 120 }) +
        '</div>' +

        '<div class="card">' +
        '<div class="t-h3 mb-8">Weekly volume</div>' +
        P.components.barChart(weekly.map(function (w) { return { label: w.label, value: w.vol, active: w.label === 'Now' }; }), { height: 120 }) +
        '</div>' +

        '<div class="card">' +
        '<div class="t-h3 mb-8">Top lifts (e1RM)</div>' +
        (topLifts.length === 0
          ? '<div class="t-body-sm muted">Log exercises at least twice to see e1RM progression.</div>'
          : '<div class="stack-12">' +
            topLifts.map(function (l) {
              return (
                '<button type="button" class="row-between" style="width:100%;text-align:left;min-height:44px;" data-action="nav:push" data-screen="train.exerciseProgress" data-id="' + P.esc(l.id) + '">' +
                '<div><div class="t-label-lg">' + P.esc(l.name) + '</div><div class="t-body-sm" style="color:' + (l.delta >= 0 ? 'var(--protein-dark)' : 'var(--text-secondary)') + ';">' + (l.delta >= 0 ? '↑ ' : '') + P.fmt.w(l.delta) + '</div></div>' +
                '<div class="row gap-6"><span class="t-h3 tnum">' + P.fmt.w(l.cur) + '</span>' + P.icon('chevron-forward', 16) + '</div>' +
                '</button>'
              );
            }).join('') +
            '</div>') +
        '</div>' +

        '<div class="card">' +
        '<div class="row-between mb-8"><span class="t-h3">Muscle distribution (7d)</span><button type="button" class="t-label" style="color:var(--training-dark);" data-action="nav:push" data-screen="train.muscles">Open map →</button></div>' +
        '<div class="stack-12" style="gap:10px;">' +
        mStats.map(function (m) {
          var pct = Math.min(100, Math.round((m.sets / Math.max(1, m.target)) * 100));
          return (
            '<div>' +
            '<div class="row-between t-body-sm"><span>' + P.esc(m.label) + '</span><span class="tnum">' + m.sets + ' / ' + m.target + ' sets</span></div>' +
            '<div class="pbar-track mt-4"><div class="pbar-fill" style="width:' + pct + '%;"></div></div>' +
            '</div>'
          );
        }).join('') +
        '</div></div>' +
        '</div>'
      );
    },
    setRange: function (r) { range = r; },
  };

  // Exercise Progress
  P.screens['train.exerciseProgress'] = {
    title: 'Exercise Progress',
    render: function (params) {
      var st = P.store.get();
      var exId = (params && params.id) || 'bench-press';
      var ex = P.domain.getExercise(exId) || P.EXERCISES[0];
      var sessions = [];
      (st.history || []).slice().reverse().forEach(function (s) {
        var m = s.exercises.find(function (e) { return e.exerciseId === ex.id; });
        if (m) sessions.push({ sess: s, ex: m });
      });

      var pts = sessions.map(function (row) {
        var val = 0;
        if (exMetric === 'e1rm') {
          val = Math.max.apply(null, row.ex.sets.map(function (s) { return P.domain.e1rm(s.weightKg, s.reps, s.rpe); }));
        } else if (exMetric === 'weight') {
          val = Math.max.apply(null, row.ex.sets.map(function (s) { return Number(s.weightKg) || 0; }));
        } else {
          val = P.domain.exerciseVolumeKg(row.ex, st.today.weightKg);
        }
        return {
          label: P.fmt.dateShort(row.sess.startedAt).slice(4),
          value: val,
          display: exMetric === 'volume' ? P.fmt.vol(val) : P.fmt.w(val),
        };
      });

      return (
        P.ui.subHeader(ex.name + ' Progress') +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        P.ui.segmented({
          options: [
            { label: 'e1RM', value: 'e1rm' },
            { label: 'Max Weight', value: 'weight' },
            { label: 'Volume', value: 'volume' },
          ],
          value: exMetric,
          action: 'ep:metric',
        }) +

        (pts.length < 2
          ? P.ui.emptyState({ icon: 'trending-up-outline', title: 'Not enough data yet', body: 'Log this exercise twice to see a trend.' })
          : '<div class="card">' + P.components.lineChart(pts, { height: 165 }) + '</div>') +

        '<div class="card"><div class="t-h3 mb-8">Recent sessions</div>' +
        (sessions.length === 0
          ? '<div class="t-body-sm muted">No sessions logged yet.</div>'
          : '<div class="stack-12" style="gap:8px;">' +
            sessions.slice().reverse().map(function (row) {
              var setsTxt = row.ex.sets.filter(function (s) { return s.done; }).map(function (s) { return P.fmt.wNum(s.weightKg) + '×' + s.reps; }).join(', ');
              return '<div class="row-between t-body"><span class="t-body-sm muted">' + P.fmt.dateShort(row.sess.startedAt) + '</span><span class="tnum">' + P.esc(setsTxt) + '</span></div>';
            }).join('') +
            '</div>') +
        '</div></div>'
      );
    },
    setMetric: function (m) { exMetric = m; },
  };

  // Muscle Heatmap
  P.screens['train.muscles'] = {
    title: 'Muscle Heatmap',
    render: function () {
      var st = P.store.get();
      var stats = P.domain.muscleStats(st.history, muscleDays);
      var heatObj = {};
      stats.forEach(function (m) { heatObj[m.id] = m; });
      var sorted = stats.slice().sort(function (a, b) { return b.sets - a.sets; });
      var underTrained = sorted.filter(function (m) { return m.sets < m.target / 3; });

      return (
        P.ui.subHeader('Muscle Heatmap') +
        '<div class="px-16 stack-14 pb-24 mt-8">' +
        P.ui.segmented({
          options: [{ label: '7 days', value: '7' }, { label: '30 days', value: '30' }],
          value: String(muscleDays),
          action: 'muscles:days',
        }) +

        '<div class="row gap-10">' +
        '<div style="flex:1;">' + P.ui.segmented({ options: [{ label: 'Front', value: 'front' }, { label: 'Back', value: 'back' }], value: muscleSide, action: 'muscles:side' }) + '</div>' +
        '<div style="width:110px;">' + P.ui.segmented({ options: [{ label: '♂', value: 'male' }, { label: '♀', value: 'female' }], value: st.settings.bodySex, action: 'bm:sex' }) + '</div>' +
        '</div>' +

        '<div class="card" style="padding:12px;">' +
        P.components.bodyMap({ sex: st.settings.bodySex, side: muscleSide, mode: 'heat', heatStats: heatObj, heightPx: 300, action: 'muscles:info' }) +
        '<div class="row-between mt-12 t-body-sm muted">' +
        '<span>0</span><span>1–4</span><span>5–9</span><span>10–14</span><span>15+ sets</span>' +
        '</div>' +
        '<div class="row gap-4 mt-4">' +
        [0.14, 0.32, 0.55, 0.78, 1.0].map(function (op) {
          return '<div style="flex:1;height:6px;border-radius:3px;background:rgba(var(--training-rgb),' + op + ');"></div>';
        }).join('') +
        '</div></div>' +

        (underTrained.length
          ? '<div class="card"><div class="t-label mb-8">Under-trained this period</div><div class="chip-row">' +
            underTrained.slice(0, 6).map(function (m) {
              return P.ui.chip({ label: m.label, tone: 'muted', action: 'muscles:info', attrs: ' data-muscle="' + m.id + '"' });
            }).join('') +
            '</div></div>'
          : '') +

        '<div class="card"><div class="t-h3 mb-8">Sets per muscle group</div><div class="stack-12" style="gap:10px;">' +
        sorted.map(function (m) {
          var pct = Math.min(100, Math.round((m.sets / Math.max(1, m.target)) * 100));
          return (
            '<button type="button" style="width:100%;text-align:left;" data-action="muscles:info" data-muscle="' + m.id + '">' +
            '<div class="row-between t-body-sm"><span>' + P.esc(m.label) + '</span><span class="tnum">' + m.sets + ' / ' + m.target + (m.sets >= m.target ? ' ✓' : '') + '</span></div>' +
            '<div class="pbar-track mt-4"><div class="pbar-fill" style="width:' + pct + '%;"></div></div>' +
            '</button>'
          );
        }).join('') +
        '</div></div>' +
        '</div>'
      );
    },
    setDays: function (d) { muscleDays = d; },
    setSide: function (s) { muscleSide = s; },
  };
})(window.P = window.P || {});
