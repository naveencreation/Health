(function (P) {
  var SCHEME = [
    { pct: 0.4, reps: 10 },
    { pct: 0.6, reps: 5 },
    { pct: 0.8, reps: 3 },
    { pct: 0.9, reps: 1 },
  ];

  /** Generates 4 warm-up sets rounded to the gym's loadable plate weights. */
  P.domain.warmup = function (workingKg, gym) {
    var w = Number(workingKg) || 0;
    var bar = (gym && gym.barKg) || 20;
    if (w <= bar) {
      return [{ pct: 100, weightKg: bar, reps: 10 }];
    }
    return SCHEME.map(function (s) {
      var raw = Math.max(bar, w * s.pct);
      var solved = P.domain.plates(raw, gym);
      return {
        pct: Math.round(s.pct * 100),
        weightKg: solved.loadedKg,
        reps: s.reps,
      };
    });
  };
})(window.P = window.P || {});
