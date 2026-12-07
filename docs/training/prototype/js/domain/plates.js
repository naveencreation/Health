(function (P) {
  var PLATE_COLORS = {
    25: '#DC2626',
    20: '#2563EB',
    15: '#D97706',
    10: '#16A34A',
    5: '#334155',
    2.5: '#475569',
    1.25: '#94A3B8',
    0.5: '#CBD5E1',
  };

  function solvePerSide(perSideTarget, sizes, platePairs) {
    var rem = Math.round(perSideTarget * 100) / 100;
    var used = [];
    for (var i = 0; i < sizes.length; i++) {
      var sz = sizes[i];
      var avail = platePairs[String(sz)] != null ? platePairs[String(sz)] : 8;
      var count = 0;
      while (rem + 0.001 >= sz && count < avail) {
        used.push(sz);
        rem = Math.round((rem - sz) * 100) / 100;
        count++;
      }
    }
    var loadedSide = used.reduce(function (a, b) { return a + b; }, 0);
    return { used: used, loadedSide: Math.round(loadedSide * 100) / 100, rem: rem };
  }

  /** Greedy plate loader constrained by gym plate pairs. */
  P.domain.plates = function (targetKg, gym) {
    var bar = (gym && gym.barKg) || 20;
    var platePairs = (gym && gym.plates) || { '25': 4, '20': 4, '15': 2, '10': 4, '5': 4, '2.5': 4, '1.25': 4 };
    var sizes = Object.keys(platePairs).map(Number).filter(function (n) { return n > 0; }).sort(function (a, b) { return b - a; });
    var t = Number(targetKg) || 0;

    if (t <= bar) {
      return {
        barKg: bar,
        targetKg: t,
        loadedKg: bar,
        exact: t === bar,
        perSide: [],
        nearestLowerKg: bar,
        nearestHigherKg: bar + (sizes.length ? sizes[sizes.length - 1] * 2 : 2.5),
      };
    }

    var perSideTarget = (t - bar) / 2;
    var res = solvePerSide(perSideTarget, sizes, platePairs);
    var loadedKg = Math.round((bar + res.loadedSide * 2) * 100) / 100;
    var exact = Math.abs(loadedKg - t) < 0.01;

    var nearestLowerKg = loadedKg;
    var nearestHigherKg = loadedKg;
    if (!exact) {
      var minStep = sizes.length ? sizes[sizes.length - 1] * 2 : 2.5;
      var probe = loadedKg + minStep;
      var hi = solvePerSide((probe - bar) / 2, sizes, platePairs);
      nearestHigherKg = Math.round((bar + hi.loadedSide * 2) * 100) / 100;
      if (nearestHigherKg <= loadedKg) nearestHigherKg = loadedKg + minStep;
    }

    return {
      barKg: bar,
      targetKg: t,
      loadedKg: loadedKg,
      exact: exact,
      perSide: res.used.map(function (kg) {
        return { kg: kg, color: PLATE_COLORS[kg] || '#64748B' };
      }),
      nearestLowerKg: nearestLowerKg,
      nearestHigherKg: nearestHigherKg,
    };
  };

  P.domain.plateColor = function (kg) {
    return PLATE_COLORS[kg] || '#64748B';
  };
})(window.P = window.P || {});
