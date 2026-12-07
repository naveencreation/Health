(function (P) {
  // Canonical 15-muscle taxonomy mapped to MIT body-highlighter slugs
  P.domain.MUSCLES = [
    { id: 'chest', label: 'Chest', side: 'front', slugs: ['chest'], target: 10 },
    { id: 'upper-back', label: 'Upper Back & Lats', side: 'back', slugs: ['upper-back'], target: 10 },
    { id: 'lower-back', label: 'Lower Back', side: 'back', slugs: ['lower-back'], target: 6 },
    { id: 'deltoids', label: 'Shoulders', side: 'both', slugs: ['deltoids'], target: 10 },
    { id: 'trapezius', label: 'Traps', side: 'both', slugs: ['trapezius'], target: 6 },
    { id: 'biceps', label: 'Biceps', side: 'front', slugs: ['biceps'], target: 8 },
    { id: 'triceps', label: 'Triceps', side: 'both', slugs: ['triceps'], target: 8 },
    { id: 'forearm', label: 'Forearms & Grip', side: 'both', slugs: ['forearm'], target: 6 },
    { id: 'abs', label: 'Abs', side: 'front', slugs: ['abs'], target: 8 },
    { id: 'obliques', label: 'Obliques', side: 'front', slugs: ['obliques'], target: 6 },
    { id: 'quadriceps', label: 'Quads', side: 'front', slugs: ['quadriceps'], target: 10 },
    { id: 'hamstring', label: 'Hamstrings', side: 'back', slugs: ['hamstring'], target: 8 },
    { id: 'gluteal', label: 'Glutes', side: 'back', slugs: ['gluteal'], target: 8 },
    { id: 'adductors', label: 'Adductors', side: 'both', slugs: ['adductors'], target: 6 },
    { id: 'calves', label: 'Calves', side: 'both', slugs: ['calves'], target: 8 },
  ];

  var NAME_TO_SLUG = {
    'Chest': 'chest',
    'Shoulders': 'deltoids',
    'Rear Delts': 'deltoids',
    'Upper Back': 'upper-back',
    'Back': 'upper-back',
    'Lats': 'upper-back',
    'Lower Back': 'lower-back',
    'Posterior Chain': 'hamstring',
    'Biceps': 'biceps',
    'Triceps': 'triceps',
    'Forearms': 'forearm',
    'Grip': 'forearm',
    'Core': 'abs',
    'Abs': 'abs',
    'Obliques': 'obliques',
    'Quads': 'quadriceps',
    'Legs': 'quadriceps',
    'Hamstrings': 'hamstring',
    'Glutes': 'gluteal',
    'Calves': 'calves',
    'Traps': 'trapezius',
    'Adductors': 'adductors',
    'Cardio': null,
  };

  P.domain.muscleToSlug = function (name) {
    if (!name) return null;
    if (NAME_TO_SLUG[name] !== undefined) return NAME_TO_SLUG[name];
    var low = String(name).toLowerCase();
    var found = P.domain.MUSCLES.find(function (m) {
      return m.id === low || m.label.toLowerCase() === low;
    });
    return found ? found.id : null;
  };

  P.domain.slugToLabel = function (slug) {
    var m = P.domain.MUSCLES.find(function (x) { return x.id === slug; });
    return m ? m.label : slug;
  };

  /** Computes weighted set counts (+1 primary, +0.5 secondary) and last-trained days over `days`. */
  P.domain.muscleStats = function (history, days) {
    var now = Date.now();
    var cutoff = now - (days || 7) * 86400000;
    var sets = {};
    var lastTrainedMs = {};
    var topEx = {};

    P.domain.MUSCLES.forEach(function (m) { sets[m.id] = 0; topEx[m.id] = {}; });

    (history || []).forEach(function (sess) {
      var ts = new Date(sess.startedAt).getTime();
      (sess.exercises || []).forEach(function (ex) {
        var doneCount = (ex.sets || []).filter(function (s) { return s.done && s.kind !== 'W'; }).length;
        if (!doneCount) return;
        var def = P.domain.getExercise(ex.exerciseId);
        var prim = P.domain.muscleToSlug((def && def.primaryMuscle) || ex.primaryMuscle);
        var secs = ((def && def.secondaryMuscles) || []).map(P.domain.muscleToSlug).filter(Boolean);

        function credit(slug, weight) {
          if (!slug || sets[slug] === undefined) return;
          if (!lastTrainedMs[slug] || ts > lastTrainedMs[slug]) lastTrainedMs[slug] = ts;
          if (ts >= cutoff) {
            sets[slug] += doneCount * weight;
            topEx[slug][ex.name] = (topEx[slug][ex.name] || 0) + doneCount;
          }
        }

        credit(prim, 1);
        var seen = {};
        if (prim) seen[prim] = true;
        secs.forEach(function (s) {
          if (!seen[s]) { seen[s] = true; credit(s, 0.5); }
        });
      });
    });

    return P.domain.MUSCLES.map(function (m) {
      var count = Math.round(sets[m.id] * 10) / 10;
      var lastDays = lastTrainedMs[m.id] ? Math.max(0, Math.floor((now - lastTrainedMs[m.id]) / 86400000)) : null;
      var topList = Object.keys(topEx[m.id])
        .sort(function (a, b) { return topEx[m.id][b] - topEx[m.id][a]; })
        .slice(0, 3);
      return {
        id: m.id,
        label: m.label,
        sets: count,
        target: Math.round(m.target * ((days || 7) / 7)),
        lastDays: lastDays,
        topExercises: topList,
      };
    });
  };
})(window.P = window.P || {});
