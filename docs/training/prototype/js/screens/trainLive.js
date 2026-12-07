(function (P) {
  function calcElapsedSec(live) {
    if (!live) return 0;
    if (live.backdated) return live.elapsedBeforeSec || 0;
    var base = live.elapsedBeforeSec || 0;
    if (live.paused || !live.runningSince) return base;
    return base + Math.max(0, Math.floor((Date.now() - live.runningSince) / 1000));
  }

  function findNextUnchecked(live) {
    for (var ei = 0; ei < live.exercises.length; ei++) {
      var ex = live.exercises[ei];
      for (var si = 0; si < ex.sets.length; si++) {
        if (!ex.sets[si].done) return { exIdx: ei, setIdx: si, ex: ex, set: ex.sets[si] };
      }
    }
    return null;
  }

  P.screens['train.live'] = {
    title: 'Live Workout',
    render: function () {
      var st = P.store.get();
      var live = st.live;
      if (!live) return '';
      var gym = (st.gyms || []).find(function (g) { return g.id === st.activeGymId; }) || st.gyms[0];

      var totalSets = 0;
      var doneSets = 0;
      live.exercises.forEach(function (ex) {
        ex.sets.forEach(function (s) { totalSets++; if (s.done) doneSets++; });
      });
      var overallPct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;
      var elapsed = calcElapsedSec(live);
      var nextUp = findNextUnchecked(live);

      // Recovery prompt if draft > 6h old
      var recoveryHtml = '';
      if (live.recoveryPromptOpen) {
        var lastTime = live.lastDoneAt ? new Date(live.lastDoneAt).toTimeString().slice(0, 5) : '18:42';
        recoveryHtml =
          '<div class="notice notice-info mx-16 mt-8" style="margin:8px 16px 0;flex-direction:column;align-items:stretch;">' +
          '<div class="t-label-lg">Session left open for over 6 hours</div>' +
          '<div class="t-body-sm muted">Finish at your last completed set (' + lastTime + '), keep going, or discard.</div>' +
          '<div class="row gap-8 mt-8">' +
          '<button type="button" class="btn btn-training btn-sm" style="flex:1;" data-action="live:finishAtLast">Finish at ' + lastTime + '</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-action="live:keepGoing">Keep going</button>' +
          '<button type="button" class="btn btn-danger btn-sm" data-action="live:discard">Discard</button>' +
          '</div></div>';
      }

      // Exercise strip
      var stripHtml =
        '<div class="chip-scroll px-16" style="padding-top:10px;padding-bottom:8px;flex-shrink:0;">' +
        live.exercises.map(function (ex, idx) {
          var d = ex.sets.filter(function (s) { return s.done; }).length;
          var act = idx === (live.activeExerciseIndex || 0);
          var ssTag = ex.supersetGroup ? '<span style="font-weight:800;color:var(--training-dark);">' + ex.supersetGroup + (idx + 1) + '</span> ' : '';
          return (
            '<button type="button" class="chip' + (act ? ' tone-training-solid' : '') + '" data-action="live:selectEx" data-idx="' + idx + '">' +
            ssTag +
            '<span>' + P.esc(ex.name.split(' ').slice(0, 2).join(' ')) + '</span>' +
            '<span class="tnum" style="opacity:0.8;">' + d + '/' + ex.sets.length + '</span>' +
            '</button>'
          );
        }).join('') +
        '</div>';

      // Exercise cards (active expanded, others compact summary)
      var cardsHtml = live.exercises.length === 0
        ? '<div class="px-16 mt-12">' + P.ui.emptyState({
            icon: 'barbell-outline',
            title: 'Empty workout ready',
            body: 'Add your first exercise to start logging sets and tracking rest.',
            actionsHtml: P.ui.button({ label: 'Add exercises', variant: 'training', full: true, action: 'live:addExercise' }),
          }) + '</div>'
        : '<div class="px-16 stack-12 pb-24 mt-4">' +
          live.exercises.map(function (ex, ei) {
            var isExpanded = ei === (live.activeExerciseIndex || 0);
            var doneC = ex.sets.filter(function (s) { return s.done; }).length;
            var def = P.domain.getExercise(ex.exerciseId) || {};
            var priorBests = P.domain.exerciseHistoryBests(ex.exerciseId, st.history);
            var running = JSON.parse(JSON.stringify(priorBests));

            if (!isExpanded) {
              return (
                '<button type="button" class="card card-compact card-pressable row-between" style="text-align:left;" data-action="live:selectEx" data-idx="' + ei + '">' +
                '<div class="row gap-10">' +
                P.components.exerciseArt(def, 44, { static: true }) +
                '<div><div class="t-label-lg">' + (ex.supersetGroup ? '[' + ex.supersetGroup + '] ' : '') + P.esc(ex.name) + '</div>' +
                '<div class="t-body-sm muted tnum">' + doneC + ' of ' + ex.sets.length + ' sets · Rest ' + ex.restSec + 's</div></div>' +
                '</div>' +
                P.icon('chevron-down', 18) +
                '</button>'
              );
            }

            var target = P.domain.suggestNextTarget(ex.exerciseId, { repMin: ex.repMin, repMax: ex.repMax });
            var firstPendingW = (ex.sets.find(function (s) { return !s.done && s.weightKg; }) || ex.sets[0] || {}).weightKg;
            var workCounter = 0;

            return (
              '<div class="card" style="padding:14px;border-color:var(--training-border);">' +
              '<div class="row-between" style="gap:8px;">' +
              '<button type="button" class="row gap-10" style="flex:1;min-width:0;text-align:left;" data-action="live:demo" data-id="' + P.esc(ex.exerciseId) + '">' +
              P.components.exerciseArt(def, 44) +
              '<div style="min-width:0;">' +
              '<div class="t-h3" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + P.esc(ex.name) + '</div>' +
              '<div class="t-body-sm muted">Rest ' + ex.restSec + 's · Tap for demo</div>' +
              '</div></button>' +
              '<button type="button" class="icon-circle-btn" aria-label="Exercise options" data-action="live:exMenu" data-ex="' + P.esc(ex.uid) + '"><span class="icon-circle-inner">' + P.icon('ellipsis-horizontal', 18) + '</span></button>' +
              '</div>' +

              // Target progression chip
              (target.weightKg
                ? '<div class="row-between mt-8" style="padding:7px 10px;border-radius:8px;background:var(--training-light);">' +
                  '<div class="t-body-sm" style="color:var(--training-dark);font-weight:600;">Target: ' + P.fmt.w(target.weightKg) + ' × ' + target.repsLabel + '</div>' +
                  '<button type="button" class="chip tone-training-solid" style="min-height:28px;padding:3px 9px;font-size:11px;" data-action="live:applyTarget" data-ex="' + P.esc(ex.uid) + '" data-w="' + target.weightKg + '" data-r="' + (parseInt(target.repsLabel, 10) || ex.repMin || 10) + '">' + P.icon('refresh', 12) + ' Apply</button>' +
                  '</div>'
                : '<div class="t-body-sm muted mt-8">' + P.esc(target.reason) + '</div>') +

              (ex.notes ? '<div class="t-body-sm muted mt-8">Note: ' + P.esc(ex.notes) + '</div>' : '') +

              // Barbell plate hint
              (def.equipment === 'Barbell' && firstPendingW
                ? '<button type="button" class="mt-8" style="text-align:left;width:100%;" data-action="tools:open" data-tool="plates" data-w="' + firstPendingW + '">' +
                  P.components.plateStrip(firstPendingW, gym) +
                  '</button>'
                : '') +

              // Column header
              '<div class="set-row mt-8" style="min-height:24px;padding-top:0;padding-bottom:0;color:var(--text-muted);font-size:11px;font-weight:700;">' +
              '<span>SET</span><span>PREV</span><span style="text-align:center;">' + (ex.exerciseType === 'duration' ? 'TIME' : ex.exerciseType === 'distance_duration' ? 'KM' : P.fmt.units().toUpperCase()) + '</span>' +
              '<span style="text-align:center;">' + (ex.exerciseType === 'duration' ? '' : ex.exerciseType === 'distance_duration' ? 'TIME' : 'REPS') + '</span>' +
              '<span style="text-align:center;">✓</span>' +
              '</div>' +

              '<div class="stack-12" style="gap:4px;">' +
              ex.sets.map(function (s, si) {
                if (s.kind !== 'W') workCounter++;
                var prHits = [];
                if (s.done && s.kind !== 'W') {
                  prHits = P.domain.detectSetPrs(ex.exerciseId, s, running);
                  if (Number(s.weightKg) > running.bestWeight) running.bestWeight = Number(s.weightKg);
                  var e1 = P.domain.e1rm(s.weightKg, s.reps, s.rpe);
                  if (e1 > running.bestE1rm) running.bestE1rm = e1;
                }
                var isAct = !!(nextUp && nextUp.ex.uid === ex.uid && nextUp.set.id === s.id);
                return P.components.setRow({
                  exercise: ex,
                  set: s,
                  index: si,
                  workingNumber: workCounter,
                  isActive: isAct,
                  rpeMode: st.settings.rpeMode,
                  prHits: prHits,
                });
              }).join('') +
              '</div>' +

              '<div class="row-between mt-8">' +
              '<button type="button" class="chip" data-action="live:addSet" data-ex="' + P.esc(ex.uid) + '">' + P.icon('add', 14) + ' Add set</button>' +
              (def.equipment === 'Barbell'
                ? '<button type="button" class="chip tone-muted" data-action="live:addWarmups" data-ex="' + P.esc(ex.uid) + '">+ Warm-up sets</button>'
                : '<button type="button" class="chip tone-muted" data-action="live:exRestSheet" data-ex="' + P.esc(ex.uid) + '">' + P.icon('timer-outline', 14) + ' Rest ' + ex.restSec + 's</button>') +
              '</div>' +
              '</div>'
            );
          }).join('') +
          '</div>';

      return (
        // Header
        '<div class="sub-header" style="background:var(--card);">' +
        '<button type="button" class="icon-circle-btn" aria-label="Minimise workout" data-action="live:minimise"><span class="icon-circle-inner">' + P.icon('chevron-down', 20) + '</span></button>' +
        '<div style="flex:1;min-width:0;">' +
        '<button type="button" class="t-h3" style="text-align:left;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" data-action="live:rename">' + P.esc(live.name) + '</button>' +
        '<div class="row gap-6 t-body-sm muted tnum">' +
        (live.backdated
          ? '<span>Past: ' + P.esc(live.backdatedDate) + ' · ' + P.esc(live.backdatedTime) + '</span>'
          : '<span id="live-elapsed" style="' + (live.paused ? 'opacity:0.5;' : '') + '">' + P.fmt.mmss(elapsed) + '</span>') +
        (live.paused ? '<span class="chip tone-warn" style="min-height:18px;padding:1px 6px;font-size:10px;">Paused</span>' : '') +
        '<span>· ' + doneSets + '/' + totalSets + ' sets</span>' +
        '</div></div>' +
        '<button type="button" class="icon-circle-btn" aria-label="Session menu" data-action="live:menu"><span class="icon-circle-inner">' + P.icon('ellipsis-horizontal', 18) + '</span></button>' +
        '<button type="button" class="btn btn-training btn-sm" data-action="live:finish">Finish</button>' +
        '</div>' +

        // Overall thin progress bar
        '<div style="height:3px;background:var(--training-track);flex-shrink:0;"><div style="height:100%;width:' + overallPct + '%;background:var(--training);transition:width 180ms ease;"></div></div>' +

        recoveryHtml +
        stripHtml +

        '<div class="tab-body" data-scroll-id="live_scroll" style="flex:1;">' + cardsHtml + '</div>' +

        P.components.restDock(live) +

        // Thumb-zone sticky action bar
        '<div style="background:var(--card);border-top:1px solid var(--border);padding:10px 14px 14px;display:flex;gap:10px;flex-shrink:0;">' +
        P.ui.button({ label: 'Add exercise', icon: 'add', variant: 'secondary', size: 'lg', action: 'live:addExercise', attrs: ' style="flex:1;font-size:14px;padding:0 10px;white-space:nowrap;"' }) +
        (nextUp
          ? P.ui.button({ label: 'Complete set', icon: 'checkmark', variant: 'training', size: 'lg', action: 'live:completeNext', attrs: ' style="flex:1.25;font-size:15px;padding:0 12px;white-space:nowrap;"' })
          : P.ui.button({ label: 'Finish workout', icon: 'flag-outline', variant: 'training', size: 'lg', action: 'live:finish', attrs: ' style="flex:1.25;font-size:15px;padding:0 12px;white-space:nowrap;"' })) +
        '</div>'
      );
    },
    mount: function () {
      var iv = setInterval(function () {
        var st = P.store.get();
        var live = st.live;
        if (!live || live.minimized) return;

        var el = document.getElementById('live-elapsed');
        if (el) el.textContent = P.fmt.mmss(calcElapsedSec(live));

        if (live.restEndsAt && !live.paused) {
          var speed = (st.debug && st.debug.restSpeed) || 1;
          var msLeft = live.restEndsAt - Date.now();
          if (msLeft <= 0) {
            live.restEndsAt = null;
            live.restDoneAt = Date.now();
            P.haptic('warning');
            P.store.set(function () {}); // persists and re-renders dock to "Rest done"
            return;
          }
          var rem = Math.ceil((msLeft * speed) / 1000);
          var clock = document.getElementById('rest-clock');
          if (clock) clock.textContent = P.fmt.mmss(rem);
          var sheetClock = document.getElementById('rest-sheet-clock');
          if (sheetClock) sheetClock.textContent = P.fmt.mmss(rem);
          var fill = document.getElementById('rest-fill');
          if (fill) {
            var pct = Math.max(0, Math.min(100, (rem / Math.max(1, live.restDuration || 90)) * 100));
            fill.style.width = pct.toFixed(1) + '%';
          }
        } else if (live.restDoneAt && Date.now() - live.restDoneAt >= 5000) {
          live.restDoneAt = null;
          P.store.set(function () {});
        }
      }, 400);
      return function () { clearInterval(iv); };
    },
  };
})(window.P = window.P || {});
