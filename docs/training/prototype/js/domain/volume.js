(function (P) {
  /** Working-set volume in kg (warm-up sets excluded per doc 02 §7.3). */
  P.domain.setVolumeKg = function (set, exerciseType, bodyWeightKg) {
    if (!set || !set.done || set.kind === 'W') return 0;
    var reps = Number(set.reps) || 0;
    if (reps <= 0) return 0;
    var bw = Number(bodyWeightKg) || 72;
    if (exerciseType === 'bodyweight_reps') {
      return Math.round((bw * 0.65 + (Number(set.weightKg) || 0)) * reps * 10) / 10;
    }
    if (exerciseType === 'assisted') {
      return Math.round(Math.max(0, bw - (Number(set.weightKg) || 0)) * reps * 10) / 10;
    }
    return Math.round((Number(set.weightKg) || 0) * reps * 10) / 10;
  };

  P.domain.exerciseVolumeKg = function (ex, bodyWeightKg) {
    var def = P.domain.getExercise(ex.exerciseId);
    var type = (def && def.exerciseType) || ex.exerciseType || 'weight_reps';
    return (ex.sets || []).reduce(function (sum, s) {
      return sum + P.domain.setVolumeKg(s, type, bodyWeightKg);
    }, 0);
  };

  P.domain.sessionVolumeKg = function (session, bodyWeightKg) {
    return Math.round(
      (session.exercises || []).reduce(function (sum, ex) {
        return sum + P.domain.exerciseVolumeKg(ex, bodyWeightKg);
      }, 0)
    );
  };

  P.domain.completedSetsCount = function (session) {
    return (session.exercises || []).reduce(function (sum, ex) {
      return sum + (ex.sets || []).filter(function (s) { return s.done; }).length;
    }, 0);
  };
})(window.P = window.P || {});
