(function (P) {
  /** Double progression (default) + linear progression (5x5), with stall and RPE cap notices. */
  P.domain.suggestNextTarget = function (exerciseId, opts) {
    var st = P.store.get();
    var history = st.history || [];
    var repMin = (opts && opts.repMin) || 8;
    var repMax = (opts && opts.repMax) || 12;
    var stepKg = (opts && opts.weightStepKg) || st.settings.weightStepKg || 2.5;
    var mode = (opts && opts.mode) || 'double';

    var appearances = [];
    history.forEach(function (sess) {
      var match = (sess.exercises || []).find(function (e) { return e.exerciseId === exerciseId; });
      if (match) {
        var working = (match.sets || []).filter(function (s) { return s.done && s.kind !== 'W'; });
        if (working.length) appearances.push({ date: sess.startedAt, sets: working });
      }
    });

    if (appearances.length === 0) {
      return {
        weightKg: null,
        repsLabel: repMin === repMax ? String(repMin) : repMin + '–' + repMax,
        reason: 'Pick a weight you can lift ' + repMax + ' times with good form',
        status: 'new',
      };
    }

    var latest = appearances[0].sets;
    var lastW = Math.max.apply(null, latest.map(function (s) { return Number(s.weightKg) || 0; }));
    var maxRpe = Math.max.apply(null, latest.map(function (s) { return Number(s.rpe) || 0; }));
    var allHitTop = latest.every(function (s) { return (Number(s.reps) || 0) >= repMax; });
    var allHitMin = latest.every(function (s) { return (Number(s.reps) || 0) >= repMin; });

    // Stall check across last 3 appearances
    var stalled = false;
    if (appearances.length >= 3) {
      var top0 = Math.max.apply(null, appearances[0].sets.map(function (s) { return (s.weightKg || 0) * 100 + (s.reps || 0); }));
      var top1 = Math.max.apply(null, appearances[1].sets.map(function (s) { return (s.weightKg || 0) * 100 + (s.reps || 0); }));
      var top2 = Math.max.apply(null, appearances[2].sets.map(function (s) { return (s.weightKg || 0) * 100 + (s.reps || 0); }));
      if (top0 <= top1 && top1 <= top2) stalled = true;
    }

    if (stalled) {
      var deloadW = Math.max(stepKg, Math.round((lastW * 0.9) / stepKg) * stepKg);
      if (deloadW >= lastW && lastW > stepKg) deloadW = lastW - stepKg;
      return {
        weightKg: deloadW,
        repsLabel: String(repMin),
        reason: '3 sessions at ' + P.fmt.w(lastW) + ' — optional −10% reset to ' + P.fmt.w(deloadW),
        status: 'deload',
      };
    }

    if (maxRpe >= 9.5) {
      return {
        weightKg: lastW,
        repsLabel: repMin === repMax ? String(repMin) : repMin + '–' + repMax,
        reason: 'Last session hit RPE ' + maxRpe + ' — hold ' + P.fmt.w(lastW) + ' for clean reps',
        status: 'hold_rpe',
      };
    }

    if (mode === 'linear' && allHitMin && lastW > 0) {
      return {
        weightKg: lastW + stepKg,
        repsLabel: String(repMin),
        reason: 'Hit all ' + repMin + ' reps — add ' + P.fmt.w(stepKg),
        status: 'up',
      };
    }

    if (allHitTop && lastW > 0) {
      return {
        weightKg: lastW + stepKg,
        repsLabel: repMin === repMax ? String(repMin) : repMin + '–' + repMax,
        reason: 'Hit ' + repMax + ' reps across sets — ready for +' + P.fmt.w(stepKg),
        status: 'up',
      };
    }

    var avgReps = Math.round(latest.reduce(function (a, s) { return a + (s.reps || 0); }, 0) / latest.length);
    var nextRep = Math.min(repMax, Math.max(repMin, avgReps + 1));
    return {
      weightKg: lastW,
      repsLabel: String(nextRep),
      reason: 'Aim for ' + nextRep + ' reps at ' + P.fmt.w(lastW) + ' before adding weight',
      status: 'reps',
    };
  };
})(window.P = window.P || {});
