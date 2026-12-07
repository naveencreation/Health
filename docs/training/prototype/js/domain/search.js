(function (P) {
  function norm(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var TOKEN_EXPANSIONS = {
    db: 'dumbbell',
    bb: 'barbell',
    inc: 'incline',
    rdl: 'romanian deadlift',
    ohp: 'overhead press',
    bp: 'bench press',
    kb: 'kettlebell',
    bw: 'bodyweight',
    tri: 'tricep',
    bi: 'bicep',
  };

  P.domain.allExercises = function () {
    var st = P.store ? P.store.get() : {};
    var custom = st.customExercises || [];
    return (P.EXERCISES || []).concat(custom);
  };

  P.domain.getExercise = function (idOrSlug) {
    if (!idOrSlug) return null;
    var all = P.domain.allExercises();
    return all.find(function (e) { return e.id === idOrSlug || e.slug === idOrSlug; }) || null;
  };

  P.domain.searchExercises = function (opts) {
    var query = norm(opts && opts.query);
    var muscles = (opts && opts.muscles) || [];
    var equipment = (opts && opts.equipment) || [];
    var levels = (opts && opts.levels) || [];
    var myGymOnly = !!(opts && opts.myGymOnly);
    var gym = opts && opts.gym;
    var includeArchived = !!(opts && opts.includeArchived);

    var tokens = query
      ? query.split(' ').map(function (t) { return TOKEN_EXPANSIONS[t] || t; })
      : [];

    var list = P.domain.allExercises().filter(function (ex) {
      if (!includeArchived && ex.archived) return false;
      if (muscles.length) {
        var primSlug = P.domain.muscleToSlug(ex.primaryMuscle);
        var secSlugs = (ex.secondaryMuscles || []).map(P.domain.muscleToSlug);
        var matchesMuscle = muscles.some(function (m) {
          return m === primSlug || secSlugs.indexOf(m) !== -1 || ex.primaryMuscle.toLowerCase() === m.toLowerCase();
        });
        if (!matchesMuscle) return false;
      }
      if (equipment.length) {
        if (equipment.indexOf(ex.equipment) === -1) return false;
      }
      if (levels.length) {
        if (levels.indexOf(ex.level) === -1) return false;
      }
      if (myGymOnly && gym && Array.isArray(gym.equipment)) {
        if (ex.equipment !== 'Bodyweight' && ex.equipment !== 'Cardio' && gym.equipment.indexOf(ex.equipment) === -1) {
          return false;
        }
      }
      return true;
    });

    if (!query) return list;

    var scored = [];
    list.forEach(function (ex) {
      var nameN = norm(ex.name);
      var aliasN = (ex.aliases || []).map(norm).join(' ');
      var equipN = norm(ex.equipment);
      var musN = norm(ex.primaryMuscle);
      var hay = nameN + ' ' + aliasN + ' ' + equipN + ' ' + musN;
      var ok = tokens.every(function (tok) { return hay.indexOf(tok) !== -1; });
      if (!ok) return;
      var score = 1;
      if (nameN.indexOf(query) === 0) score = 100;
      else if (nameN.indexOf(tokens[0]) === 0) score = 60;
      else if (nameN.indexOf(tokens[0]) !== -1) score = 40;
      else score = 20;
      scored.push({ ex: ex, score: score });
    });

    scored.sort(function (a, b) {
      return b.score - a.score || a.ex.name.localeCompare(b.ex.name);
    });
    return scored.map(function (s) { return s.ex; });
  };
})(window.P = window.P || {});
