(function (P) {
  /** Computes historical bests for an exercise across prior completed sessions. */
  P.domain.exerciseHistoryBests = function (exerciseId, history, excludeSessionId) {
    var bestWeight = 0;
    var bestE1rm = 0;
    var bestSetVol = 0;
    var bestRepsAtWeight = {}; // weightKey -> maxReps
    var def = P.domain.getExercise(exerciseId);
    var type = (def && def.exerciseType) || 'weight_reps';
    var bw = (P.store && P.store.get().today && P.store.get().today.weightKg) || 72;

    (history || []).forEach(function (sess) {
      if (excludeSessionId && sess.id === excludeSessionId) return;
      (sess.exercises || []).forEach(function (ex) {
        if (ex.exerciseId !== exerciseId) return;
        (ex.sets || []).forEach(function (s) {
          if (!s.done || s.kind === 'W') return;
          var w = Number(s.weightKg) || 0;
          var r = Number(s.reps) || 0;
          if (w > bestWeight) bestWeight = w;
          var e1 = P.domain.e1rm(w, r, s.rpe);
          if (e1 > bestE1rm) bestE1rm = e1;
          var sv = P.domain.setVolumeKg(s, type, bw);
          if (sv > bestSetVol) bestSetVol = sv;
          if (w > 0 && r > 0) {
            var wk = String(w);
            if (!bestRepsAtWeight[wk] || r > bestRepsAtWeight[wk]) {
              bestRepsAtWeight[wk] = r;
            }
          }
        });
      });
    });

    return {
      bestWeight: bestWeight,
      bestE1rm: bestE1rm,
      bestSetVol: bestSetVol,
      bestRepsAtWeight: bestRepsAtWeight,
    };
  };

  /** Evaluates whether a completed set achieves one or more PRs vs prior history. */
  P.domain.detectSetPrs = function (exerciseId, set, priorBests) {
    if (!set || !set.done || set.kind === 'W') return [];
    var w = Number(set.weightKg) || 0;
    var r = Number(set.reps) || 0;
    if (r <= 0) return [];
    var prs = [];
    if (w > 0 && w > priorBests.bestWeight) prs.push('weight');
    var e1 = P.domain.e1rm(w, r, set.rpe);
    if (e1 > 0 && e1 > priorBests.bestE1rm) prs.push('e1rm');
    var def = P.domain.getExercise(exerciseId);
    var type = (def && def.exerciseType) || 'weight_reps';
    var bw = (P.store && P.store.get().today && P.store.get().today.weightKg) || 72;
    var sv = P.domain.setVolumeKg(set, type, bw);
    if (sv > 0 && sv > priorBests.bestSetVol) prs.push('volume');
    if (w > 0 && priorBests.bestWeight > 0 && w >= priorBests.bestWeight * 0.8) {
      var prevReps = priorBests.bestRepsAtWeight[String(w)] || 0;
      if (r > prevReps && prevReps > 0) prs.push('reps');
    }
    return prs;
  };

  /** Computes all PR records earned in a given session against older sessions. */
  P.domain.sessionPrs = function (session, history) {
    var older = (history || []).filter(function (s) {
      return s.id !== session.id && new Date(s.startedAt).getTime() <= new Date(session.startedAt).getTime();
    });
    var list = [];
    (session.exercises || []).forEach(function (ex) {
      var bests = P.domain.exerciseHistoryBests(ex.exerciseId, older, session.id);
      var running = JSON.parse(JSON.stringify(bests));
      var bestPrSet = null;
      (ex.sets || []).forEach(function (s) {
        if (!s.done || s.kind === 'W') return;
        var hits = P.domain.detectSetPrs(ex.exerciseId, s, running);
        if (hits.length) {
          var w = Number(s.weightKg) || 0;
          var r = Number(s.reps) || 0;
          var e1 = P.domain.e1rm(w, r, s.rpe);
          if (w > running.bestWeight) running.bestWeight = w;
          if (e1 > running.bestE1rm) running.bestE1rm = e1;
          bestPrSet = {
            exerciseId: ex.exerciseId,
            exerciseName: ex.name,
            weightKg: w,
            reps: r,
            e1rmKg: e1,
            kinds: hits,
          };
        }
      });
      if (bestPrSet) list.push(bestPrSet);
    });
    return list;
  };
})(window.P = window.P || {});
