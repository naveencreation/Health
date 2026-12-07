(function (P) {
  // Compendium of Physical Activities (2024) strength & conditioning MET bands (gross)
  var MET_BY_TYPE = {
    weight_reps: 5.0,      // Resistance training, vigorous/moderate compound average
    bodyweight_reps: 4.8,
    assisted: 4.0,
    duration: 3.8,
    distance_duration: 7.0,
  };

  /** Estimates net session kcal + step-overlap deduction inside the session window. */
  P.domain.estimateSessionKcal = function (session, bodyWeightKg, stepEntriesInWindow) {
    var bw = Number(bodyWeightKg) || 72;
    var durMin = Math.max(1, Math.round((session.durationSec || 0) / 60));
    var completedSets = (session.exercises || []).reduce(function (sum, ex) {
      return sum + (ex.sets || []).filter(function (s) { return s.done; }).length;
    }, 0);
    if (completedSets === 0) {
      return { grossKcal: 0, netKcal: 0, overlapStepsKcal: 0, countedKcal: 0, avgMet: 0, durMin: durMin };
    }

    var totalMet = 0;
    (session.exercises || []).forEach(function (ex) {
      var def = P.domain.getExercise(ex.exerciseId);
      var t = (def && def.exerciseType) || 'weight_reps';
      totalMet += (def && def.met) || MET_BY_TYPE[t] || 5.0;
    });
    var avgMet = session.exercises && session.exercises.length ? totalMet / session.exercises.length : 5.0;
    // Net MET = gross MET - 1.0 (resting RMR already in daily budget)
    var netMet = Math.max(1.0, avgMet - 1.0);
    var hours = durMin / 60;
    // Strength sessions include rest pauses; duty factor 0.85 applied to net MET estimate
    var grossKcal = Math.round(avgMet * bw * hours * 0.85);
    var netKcal = Math.round(netMet * bw * hours * 0.85);

    // Step overlap: subtract step kcal recorded inside [startedAt, endedAt]
    var overlapStepsKcal = 0;
    if (Array.isArray(stepEntriesInWindow) && stepEntriesInWindow.length) {
      overlapStepsKcal = stepEntriesInWindow.reduce(function (s, e) { return s + (e.caloriesBurned || 0); }, 0);
    } else if (session.overlapStepsKcal != null) {
      overlapStepsKcal = session.overlapStepsKcal;
    } else {
      // Realistic small gym-floor walking overlap (~12 kcal per 45 min)
      overlapStepsKcal = Math.min(netKcal, Math.round(durMin * 0.25));
    }

    var countedKcal = Math.max(0, netKcal - overlapStepsKcal);
    return {
      grossKcal: grossKcal,
      netKcal: netKcal,
      overlapStepsKcal: overlapStepsKcal,
      countedKcal: countedKcal,
      avgMet: Math.round(avgMet * 10) / 10,
      durMin: durMin,
      isEstimated: true,
    };
  };

  /** Refined Option C2: default workout add-back is Off when TDEE multiplier already accounts for regular training. */
  P.domain.isWorkoutAddBackDefaultOn = function (activityLevel) {
    return activityLevel === 'sedentary' || activityLevel === 'light';
  };

  /** Unified daily calorie expenditure across Today, Insights, and Training sheets (Option C2). */
  P.domain.dailyBurnSummary = function (st) {
    var todayKey = P.fmt.dayKey();
    var stepsKcal = Math.round(((st.today && st.today.steps) || 0) * 0.04);
    var stepsMeasured = !!(st.today && st.today.stepsSource === 'health_connect');
    var todaySessions = (st.history || []).filter(function (h) {
      return P.fmt.dayKey(h.startedAt) === todayKey;
    });
    var workoutEstKcal = todaySessions.reduce(function (sum, s) {
      var k = s.kcal != null ? s.kcal : P.domain.estimateSessionKcal(s, st.today.weightKg).countedKcal;
      return sum + k;
    }, 0);
    var addBackOn = !!(st.settings && st.settings.addWorkoutKcalToBudget);
    var workoutAddedKcal = addBackOn ? workoutEstKcal : 0;
    var cardioKcal = (st.today && st.today.cardioBurnKcal) || 0;
    return {
      stepsKcal: stepsKcal,
      stepsMeasured: stepsMeasured,
      workoutEstKcal: workoutEstKcal,
      workoutAddedKcal: workoutAddedKcal,
      cardioKcal: cardioKcal,
      addBackOn: addBackOn,
      totalCountedBurnKcal: stepsKcal + workoutAddedKcal + cardioKcal,
    };
  };

  /** Rest resolution: set override > routine exercise rest > per-exercise user override > catalogue default > global compound/isolation setting. */
  P.domain.resolveRestSec = function (exerciseId, routineRestSec, setRestOverrideSec) {
    if (setRestOverrideSec != null) return setRestOverrideSec;
    if (routineRestSec != null) return routineRestSec;
    var st = P.store.get();
    var ov = st.exerciseOverrides && st.exerciseOverrides[exerciseId];
    if (ov && ov.restSec != null) return ov.restSec;
    var def = P.domain.getExercise(exerciseId);
    if (def && def.defaultRestSec != null) return def.defaultRestSec;
    var isComp = def ? def.isCompound !== false : true;
    return isComp ? (st.settings.defaultRestCompound || 120) : (st.settings.defaultRestIsolation || 90);
  };

  P.domain.buildSetsForExercise = function (exerciseId, count, routineSets) {
    var st = P.store.get();
    var prevSess = (st.history || []).find(function (sess) {
      return (sess.exercises || []).some(function (e) { return e.exerciseId === exerciseId; });
    });
    var prevEx = prevSess ? prevSess.exercises.find(function (e) { return e.exerciseId === exerciseId; }) : null;
    var prevWorking = prevEx ? (prevEx.sets || []).filter(function (s) { return s.kind !== 'W'; }) : [];
    var n = count || (routineSets && routineSets.length) || 3;
    var rows = [];
    for (var i = 0; i < n; i++) {
      var rs = routineSets && routineSets[i];
      var pv = prevWorking[i];
      rows.push({
        id: P.uid('set'),
        kind: (rs && rs.kind) || 'N',
        weightKg: rs && rs.weightKg != null ? rs.weightKg : (pv ? pv.weightKg : ''),
        reps: rs && rs.reps != null ? rs.reps : (pv ? pv.reps : 10),
        durationSec: rs && rs.durationSec != null ? rs.durationSec : (pv ? pv.durationSec : 45),
        distanceKm: rs && rs.distanceKm != null ? rs.distanceKm : (pv ? pv.distanceKm : 1.0),
        rpe: null,
        done: false,
        prevWeightKg: pv ? pv.weightKg : null,
        prevReps: pv ? pv.reps : null,
        prevDurationSec: pv ? pv.durationSec : null,
        restOverrideSec: null,
      });
    }
    return rows;
  };

  P.domain.startWorkoutFromRoutine = function (routineId, opts) {
    var st = P.store.get();
    var routine = (st.routines || []).find(function (r) { return r.id === routineId; });
    var exercises = [];
    if (routine) {
      exercises = (routine.exercises || []).map(function (re) {
        var def = P.domain.getExercise(re.exerciseId);
        return {
          uid: P.uid('lex'),
          exerciseId: re.exerciseId,
          name: (def && def.name) || re.name || re.exerciseId,
          primaryMuscle: (def && def.primaryMuscle) || 'Chest',
          exerciseType: (def && def.exerciseType) || 'weight_reps',
          restSec: P.domain.resolveRestSec(re.exerciseId, re.restSec, null),
          repMin: re.repMin || 8,
          repMax: re.repMax || 12,
          supersetGroup: re.supersetGroup || null,
          notes: (st.exerciseOverrides && st.exerciseOverrides[re.exerciseId]?.note) || '',
          sets: P.domain.buildSetsForExercise(re.exerciseId, re.sets || 3, re.plannedSets),
        };
      });
    }
    var now = Date.now();
    st.live = {
      id: P.uid('sess'),
      name: (opts && opts.name) || (routine ? routine.name : 'Quick Workout'),
      routineId: routine ? routine.id : null,
      startedAt: (opts && opts.startedAt) || now,
      runningSince: (opts && opts.backdated) ? null : now,
      elapsedBeforeSec: 0,
      paused: false,
      backdated: !!(opts && opts.backdated),
      backdatedDate: (opts && opts.backdatedDate) || P.fmt.dayKey(),
      backdatedTime: (opts && opts.backdatedTime) || '18:00',
      minimized: false,
      activeExerciseIndex: 0,
      exercises: exercises,
      restEndsAt: null,
      restDuration: 0,
      restDoneAt: null,
      restExerciseName: '',
      restSetLabel: '',
      sessionNote: '',
      lastDoneAt: null,
      recoveryPromptOpen: false,
    };
  };

  P.domain.startWorkoutWithExercises = function (name, exerciseIds, opts) {
    var st = P.store.get();
    P.domain.startWorkoutFromRoutine(null, Object.assign({ name: name || 'Custom Workout' }, opts || {}));
    st.live.exercises = (exerciseIds || []).map(function (id) {
      var def = P.domain.getExercise(id);
      return {
        uid: P.uid('lex'),
        exerciseId: id,
        name: (def && def.name) || id,
        primaryMuscle: (def && def.primaryMuscle) || 'Chest',
        exerciseType: (def && def.exerciseType) || 'weight_reps',
        restSec: P.domain.resolveRestSec(id, null, null),
        repMin: 8,
        repMax: 12,
        supersetGroup: null,
        notes: (st.exerciseOverrides && st.exerciseOverrides[id]?.note) || '',
        sets: P.domain.buildSetsForExercise(id, 3),
      };
    });
  };
})(window.P = window.P || {});
