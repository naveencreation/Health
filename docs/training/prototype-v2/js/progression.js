/*
 * Progression engine (pure). Implements the behavioural rules from the GymMane study A, 4.15 / 4.15b / 4.16,
 * written from the plain-English spec. Works in the browser (window.P2.progression) and in node (module.exports).
 *
 * History format passed in: most-recent-first array of
 *   { date: 'YYYY-MM-DD', light: false, sets: [ { reps, weight, kind: 'working'|'warmup'|..., rpe? } ] }
 * Rule format:
 *   { kind: 'linear'|'double'|'volume'|'amrap'|'manual', jump, repMin, repMax, baseSets, maxSets,
 *     deloadAfter, deloadPct, effortCap, repsOnly, assisted, target }
 */
(function (root) {
  'use strict';

  var DEFAULTS = {
    kind: 'linear', jump: 2.5, repMin: 8, repMax: 12, baseSets: 3, maxSets: 5,
    deloadAfter: 3, deloadPct: 10, effortCap: null, repsOnly: false, assisted: false, target: null,
  };

  function rule(r) {
    var o = {};
    var k;
    for (k in DEFAULTS) o[k] = DEFAULTS[k];
    for (k in (r || {})) if (r[k] !== undefined) o[k] = r[k];
    return o;
  }

  function r2(n) { return Math.round(n * 100) / 100; }
  function snap(w, step) { return r2(Math.round(w / step) * step); }

  function working(sets) {
    return (sets || []).filter(function (s) { return !s.kind || s.kind === 'working'; });
  }
  function topWeight(sets) {
    return sets.reduce(function (m, s) { return Math.max(m, s.weight || 0); }, 0);
  }
  function copySet(s, patch) {
    var o = { reps: s.reps, weight: s.weight || 0, kind: 'working' };
    for (var k in (patch || {})) o[k] = patch[k];
    return o;
  }

  /** Light / deload sessions and sessions with no working sets are ignored. */
  function usable(history) {
    return (history || []).map(function (h) {
      return { date: h.date, light: !!h.light, sets: working(h.sets) };
    }).filter(function (h) { return !h.light && h.sets.length > 0; });
  }

  /** Did this session hit the target for the rule? */
  function hitTarget(sets, R) {
    if (!sets.length) return false;
    var first = sets[0].reps;
    var i;
    if (R.repsOnly) {
      return sets.every(function (s) { return s.reps >= first; });
    }
    if (R.kind === 'double' || R.kind === 'volume') {
      return sets.every(function (s) { return s.reps >= R.repMax; });
    }
    if (R.kind === 'amrap') {
      var t = R.target || first;
      for (i = 0; i < sets.length; i++) if (sets[i].reps < t) return false;
      return true;
    }
    return sets.every(function (s) { return s.reps >= first; });
  }

  function totalReps(sets) { return sets.reduce(function (n, s) { return n + (s.reps || 0); }, 0); }

  /**
   * Consecutive most-recent sessions at the same load that did not hit the target.
   * For range rules (double / volume) a session that added reps over the older one at that load is progress, not a stall.
   */
  function stallCount(hist, R) {
    if (!hist.length) return 0;
    var load = topWeight(hist[0].sets);
    var ranged = R.kind === 'double' || R.kind === 'volume';
    var n = 0;
    for (var i = 0; i < hist.length; i++) {
      if (topWeight(hist[i].sets) !== load) break;
      if (hitTarget(hist[i].sets, R)) break;
      if (ranged) {
        var older = hist[i + 1];
        if (!older || topWeight(older.sets) !== load || totalReps(hist[i].sets) > totalReps(older.sets)) break;
      }
      n++;
    }
    return n;
  }

  function out(sets, dir, reason) {
    var top = sets.reduce(function (m, s) { return s.weight > m.weight || (s.weight === m.weight && s.reps > m.reps) ? s : m; }, sets[0]);
    return { sets: sets, dir: dir, reason: reason || null, weight: top.weight || 0, reps: sets[0].reps, topReps: top.reps, n: sets.length };
  }

  /**
   * Suggest the next target. Returns null when there is no history or the rule is manual.
   */
  function suggest(historyIn, ruleIn) {
    var R = rule(ruleIn);
    if (R.kind === 'manual') return null;
    var hist = usable(historyIn);
    if (!hist.length) return null;
    var last = hist[0].sets;
    var first = last[0];
    var top = topWeight(last);
    var step = R.jump || 2.5;
    var same = function (reason) { return out(last.map(function (s) { return copySet(s); }), 'same', reason); };
    var res;

    // Deload when stalled at the same load.
    var need = R.kind === 'amrap' ? 1 : R.deloadAfter;
    if (!R.repsOnly && top > 0 && need > 0) {
      var st = stallCount(hist, R);
      if (st >= need) {
        var dw = R.assisted ? snap(top * (1 + R.deloadPct / 100), step) : snap(top * (1 - R.deloadPct / 100), step);
        var lighter = last.map(function (s) { return copySet(s, { weight: dw }); });
        return out(lighter, 'down', (R.assisted ? 'more help' : 'lighter') + ': ' + st + ' workouts in a row without every rep');
      }
    }

    var hit = hitTarget(last, R);
    var sign = R.assisted ? -1 : 1;

    if (R.repsOnly) {
      if (hit) res = out(last.map(function (s) { return copySet(s, { reps: s.reps + 1 }); }), 'up', null);
      else res = same('same reps until you hit every set');
    } else if (R.kind === 'linear') {
      if (hit) {
        var w = Math.max(0, r2(top + sign * step));
        res = out(last.map(function (s) { return copySet(s, { reps: first.reps, weight: w }); }), 'up', null);
      } else res = out(last.map(function (s) { return copySet(s, { reps: first.reps }); }), 'same', 'same weight until you hit every rep');
    } else if (R.kind === 'double') {
      if (hit) {
        res = out(last.map(function (s) { return copySet(s, { reps: R.repMin, weight: Math.max(0, r2(top + sign * step)) }); }), 'up', null);
      } else {
        res = out(last.map(function (s) { return copySet(s, { reps: Math.min(R.repMax, s.reps + 1) }); }), 'up', 'same weight, one more rep');
      }
    } else if (R.kind === 'volume') {
      if (hit) {
        if (last.length < R.maxSets) {
          var added = last.map(function (s) { return copySet(s); });
          added.push(copySet(last[last.length - 1]));
          res = out(added, 'up', 'one more set');
        } else {
          var base = [];
          for (var b = 0; b < R.baseSets; b++) base.push({ reps: R.repMin, weight: Math.max(0, r2(top + sign * step)), kind: 'working' });
          res = out(base, 'up', null);
        }
      } else {
        res = out(last.map(function (s) { return copySet(s, { reps: Math.min(R.repMax, s.reps + 1) }); }), 'up', 'same weight, one more rep');
      }
    } else if (R.kind === 'amrap') {
      var target = R.target || first.reps;
      var lastSet = last[last.length - 1];
      var earlierOk = last.slice(0, -1).every(function (s) { return s.reps >= target; });
      var reason = 'last set: as many as you can';
      if (earlierOk && lastSet.reps >= target * 2) {
        res = out(last.map(function (s) { return copySet(s, { reps: target, weight: r2(top + sign * step * 2) }); }), 'up', reason);
      } else if (earlierOk && lastSet.reps >= target) {
        res = out(last.map(function (s) { return copySet(s, { reps: target, weight: r2(top + sign * step) }); }), 'up', reason);
      } else {
        res = out(last.map(function (s) { return copySet(s); }), 'same', reason);
      }
    } else {
      res = same(null);
    }

    // Effort cap: do not add load while grinding.
    if (R.effortCap && res.dir === 'up') {
      var over = last.some(function (s) { return s.rpe && s.rpe > R.effortCap; });
      if (over) res = out(last.map(function (s) { return copySet(s); }), 'same', 'same weight: last time went past RPE ' + R.effortCap);
    }
    return res;
  }

  function fitCount(sets, n) {
    if (!n || n === sets.length) return sets;
    var o = sets.slice(0, n);
    while (o.length < n) o.push(copySet(o[o.length - 1] || { reps: 10, weight: 0 }));
    return o;
  }

  /**
   * Opening sets when an exercise joins a session (study 4.16).
   * type: 'weight' | 'reps' | 'time'. opts: { autoProgress, count }
   */
  function openingSets(type, historyIn, ruleIn, opts) {
    opts = opts || {};
    var hist = usable(historyIn);
    var sets;
    if (!hist.length) {
      if (type === 'time') sets = [0, 1, 2].map(function () { return { reps: 30, weight: 0, kind: 'working' }; });
      else if (type === 'reps') sets = [0, 1, 2].map(function () { return { reps: 10, weight: 0, kind: 'working' }; });
      else sets = [0, 1, 2].map(function () { return { reps: 10, weight: 20, kind: 'working' }; });
      return fitCount(sets, opts.count);
    }
    var sug = opts.autoProgress ? suggest(historyIn, ruleIn) : null;
    sets = sug ? sug.sets : hist[0].sets.map(function (s) { return copySet(s); });
    return fitCount(sets, opts.count);
  }

  /** Warm-up ramp: 40% x10, 60% x5, 80% x3 of the top working weight, snapped to the step. */
  function warmupSets(topW, step) {
    step = step || 2.5;
    return [[0.4, 10], [0.6, 5], [0.8, 3]].map(function (p) {
      return { reps: p[1], weight: Math.max(step, snap(topW * p[0], step)), kind: 'warmup' };
    });
  }

  var api = { suggest: suggest, openingSets: openingSets, warmupSets: warmupSets, hitTarget: hitTarget, stallCount: stallCount, rule: rule, usable: usable, DEFAULTS: DEFAULTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.P2 = root.P2 || {}; root.P2.progression = api; }
})(typeof window !== 'undefined' ? window : null);
