(function (P) {
  // Public Reactive Training Systems (Tuchscherer) %1RM table: reps 1..12 by RPE 10..6.5
  var RTS_REPS = {
    1:  { 10: 100.0, 9.5: 97.8, 9: 95.5, 8.5: 93.9, 8: 92.2, 7.5: 90.7, 7: 89.2, 6.5: 87.8 },
    2:  { 10: 95.5,  9.5: 93.9, 9: 92.2, 8.5: 90.7, 8: 89.2, 7.5: 87.8, 7: 86.3, 6.5: 85.0 },
    3:  { 10: 92.2,  9.5: 90.7, 9: 89.2, 8.5: 87.8, 8: 86.3, 7.5: 85.0, 7: 83.7, 6.5: 82.4 },
    4:  { 10: 89.2,  9.5: 87.8, 9: 86.3, 8.5: 85.0, 8: 83.7, 7.5: 82.4, 7: 81.1, 6.5: 79.9 },
    5:  { 10: 86.3,  9.5: 85.0, 9: 83.7, 8.5: 82.4, 8: 81.1, 7.5: 79.9, 7: 78.6, 6.5: 77.4 },
    6:  { 10: 83.7,  9.5: 82.4, 9: 81.1, 8.5: 79.9, 8: 78.6, 7.5: 77.4, 7: 76.2, 6.5: 75.1 },
    7:  { 10: 81.1,  9.5: 79.9, 9: 78.6, 8.5: 77.4, 8: 76.2, 7.5: 75.1, 7: 73.9, 6.5: 72.3 },
    8:  { 10: 78.6,  9.5: 77.4, 9: 76.2, 8.5: 75.1, 8: 73.9, 7.5: 72.3, 7: 70.7, 6.5: 69.4 },
    9:  { 10: 76.2,  9.5: 75.1, 9: 73.9, 8.5: 72.3, 8: 70.7, 7.5: 69.4, 7: 68.0, 6.5: 66.7 },
    10: { 10: 73.9,  9.5: 72.3, 9: 70.7, 8.5: 69.4, 8: 68.0, 7.5: 66.7, 7: 65.3, 6.5: 64.0 },
    11: { 10: 70.7,  9.5: 69.4, 9: 68.0, 8.5: 66.7, 8: 65.3, 7.5: 64.0, 7: 62.6, 6.5: 61.3 },
    12: { 10: 68.0,  9.5: 66.7, 9: 65.3, 8.5: 64.0, 8: 62.6, 7.5: 61.3, 7: 59.9, 6.5: 58.6 },
  };

  function rtsPct(reps, rpe) {
    var r = Math.min(12, Math.max(1, Math.round(reps)));
    var snap = Math.min(10, Math.max(6.5, Math.round((rpe || 10) * 2) / 2));
    return (RTS_REPS[r] && RTS_REPS[r][snap]) || 100;
  }

  /** Epley (1985) e1RM with 1-rep identity and RTS RPE adjustment, capped at 12 reps. */
  P.domain.e1rm = function (weightKg, reps, rpe) {
    var w = Number(weightKg) || 0;
    var r = Math.floor(Number(reps) || 0);
    if (w <= 0 || r <= 0) return 0;
    var capped = Math.min(12, r);
    if (rpe && rpe >= 6.5 && rpe <= 10) {
      var pct = rtsPct(capped, rpe);
      return Math.round((w / (pct / 100)) * 10) / 10;
    }
    if (capped === 1) return Math.round(w * 10) / 10;
    return Math.round(w * (1 + capped / 30) * 10) / 10;
  };

  P.domain.rtsPct = rtsPct;

  P.domain.rmTable = function (oneRmKg) {
    var base = Number(oneRmKg) || 0;
    return [100, 95, 90, 85, 80, 75, 70, 65, 60].map(function (pct) {
      var estReps = pct === 100 ? 1 : Math.max(1, Math.round((100 / pct - 1) * 30));
      return { pct: pct, weightKg: Math.round((base * pct / 100) * 2) / 2, reps: estReps };
    });
  };
})(window.P = window.P || {});
