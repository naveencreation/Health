(function (P) {
  var KEY = 'nomzoTrainingProto';
  var state = null;
  var listeners = [];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function defaultState() {
    var s = clone(P.SAMPLE);
    s.debug = {
      art: 'wg',
      forceState: null,
      offline: false,
      restSpeed: 1,
      reducedMotion: false,
    };
    return s;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.settings && parsed.debug) {
          // Migrate legacy prototype state to finalized Option B + C2 defaults
          delete parsed.debug.nav;
          delete parsed.debug.color;
          if (!parsed.profile.activityLevel) {
            parsed.profile.activityLevel = 'moderate';
            parsed.profile.activityMultiplier = 1.55;
          }
          if (typeof parsed.settings.addWorkoutKcalToBudget !== 'boolean') {
            parsed.settings.addWorkoutKcalToBudget = false;
          }
          if (!parsed.today.stepsSource) parsed.today.stepsSource = 'health_connect';
          if (parsed.today.cardioBurnKcal == null) parsed.today.cardioBurnKcal = 0;
          return parsed;
        }
      }
    } catch (e) {
      // fallback to sample
    }
    return defaultState();
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      // storage full or restricted
    }
  }

  P.store = {
    init: function () {
      state = load();
      return state;
    },
    get: function () {
      if (!state) state = load();
      return state;
    },
    set: function (mutator, opts) {
      if (!state) state = load();
      if (typeof mutator === 'function') {
        mutator(state);
      } else if (mutator && typeof mutator === 'object') {
        Object.assign(state, mutator);
      }
      persist();
      if (!opts || !opts.silent) {
        listeners.forEach(function (fn) { fn(state); });
        if (P.router && P.router.render) P.router.render();
      }
    },
    subscribe: function (fn) {
      listeners.push(fn);
    },
    reset: function () {
      state = defaultState();
      persist();
      if (P.router) {
        P.router.resetNavigation();
        P.router.render();
      }
    },
    newEmptyUser: function () {
      state = defaultState();
      state.routines = [];
      state.history = [];
      state.activeProgram = null;
      state.live = null;
      state.recentSearches = [];
      state.recentExercises = [];
      state.exerciseOverrides = {};
      state.today.cardioBurnKcal = 0;
      persist();
      if (P.router) {
        P.router.resetNavigation();
        P.router.render();
      }
    },
    simulateKill: function () {
      if (!state.live) {
        P.domain.startWorkoutFromRoutine(state.routines[0]?.id || null);
      }
      state.live.minimized = true;
      state.live.restEndsAt = Date.now() + 45000;
      state.live.restDuration = 90;
      state.live.restExerciseName = state.live.exercises[0]?.name || 'Bench Press';
      state.live.restSetLabel = 'Set 2 of 3';
      persist();
      location.reload();
    },
    simulateOldDraft: function () {
      if (!state.live) {
        P.domain.startWorkoutFromRoutine(state.routines[0]?.id || null);
      }
      var sevenHoursAgo = Date.now() - 7 * 3600 * 1000;
      state.live.startedAt = sevenHoursAgo;
      state.live.runningSince = sevenHoursAgo;
      state.live.lastDoneAt = sevenHoursAgo + 42 * 60000;
      state.live.exercises[0].sets[0].done = true;
      state.live.recoveryPromptOpen = true;
      state.live.minimized = false;
      persist();
      if (P.router) P.router.render();
    },
  };
})(window.P = window.P || {});
