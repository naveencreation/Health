(function (P) {
  P.domain.rpeToRir = function (rpe) {
    return Math.max(0, Math.round((10 - Number(rpe || 10)) * 2) / 2);
  };

  P.domain.rirToRpe = function (rir) {
    return Math.min(10, Math.max(6, Math.round((10 - Number(rir || 0)) * 2) / 2));
  };

  /** Computes target weight in kg for (e1RM, targetReps, targetRpe) rounded to stepKg. */
  P.domain.rpeLoad = function (e1rmKg, reps, rpe, stepKg) {
    var oneRm = Number(e1rmKg) || 0;
    if (oneRm <= 0) return 0;
    var pct = P.domain.rtsPct(reps || 5, rpe || 8);
    var raw = oneRm * (pct / 100);
    var step = stepKg || 2.5;
    return Math.round(raw / step) * step;
  };
})(window.P = window.P || {});
