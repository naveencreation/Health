(function (P) {
  var pickCallback = null;

  function finishLiveSession(customEndAtMs) {
    var st = P.store.get();
    var live = st.live;
    if (!live) return;
    var doneCount = P.domain.completedSetsCount(live);
    if (doneCount === 0) {
      P.router.dialog({
        title: 'Nothing logged',
        body: 'You have no completed sets yet. Discard this workout?',
        buttons: [
          { label: 'Keep going', variant: 'secondary' },
          { label: 'Discard workout', variant: 'danger', onPress: function () {
            P.store.set(function (s) { s.live = null; });
          }},
        ],
      });
      return;
    }

    var endMs = customEndAtMs || Date.now();
    var durSec = live.backdated
      ? (live.elapsedBeforeSec || 2700)
      : Math.max(60, live.elapsedBeforeSec + (live.paused || !live.runningSince ? 0 : Math.floor((endMs - live.runningSince) / 1000)));

    var startedIso = live.backdated
      ? new Date(live.backdatedDate + 'T' + (live.backdatedTime || '18:00') + ':00').toISOString()
      : new Date(live.startedAt).toISOString();

    var cleanedEx = live.exercises
      .map(function (ex) {
        return {
          exerciseId: ex.exerciseId,
          name: ex.name,
          primaryMuscle: ex.primaryMuscle,
          sets: ex.sets.filter(function (s) { return s.done; }),
        };
      })
      .filter(function (ex) { return ex.sets.length > 0; });

    var sessionObj = {
      id: live.id,
      name: live.name,
      routineId: live.routineId || null,
      startedAt: startedIso,
      durationSec: durSec,
      exercises: cleanedEx,
      note: live.sessionNote || '',
      feeling: 'okay',
    };
    var kcalRes = P.domain.estimateSessionKcal(sessionObj, st.today.weightKg);
    sessionObj.kcal = kcalRes.countedKcal;
    sessionObj.overlapStepsKcal = kcalRes.overlapStepsKcal;

    P.haptic('success');
    P.store.set(function (s) {
      // Idempotent by session id; dailyBurnSummary derives Today burn cleanly under Option C2
      if (!s.history.some(function (h) { return h.id === sessionObj.id; })) {
        s.history.unshift(sessionObj);
      }
      if (s.activeProgram) {
        s.activeProgram.rotationIndex = (s.activeProgram.rotationIndex || 0) + 1;
      }
      s.lastCompleted = sessionObj;
      s.live = null;
    });
    P.router.jumpTo('train.complete', { id: sessionObj.id });
  }

  function openScanMealSheet() {
    P.store.set(function (s) {
      if (s.live) s.live.minimized = true;
    });
    P.router.sheet(function () {
      return {
        title: 'Scan Meal (Existing Feature)',
        html:
          '<div class="stack-12">' +
          '<div class="notice notice-info">' + P.icon('camera-outline', 18) + '<span>Notice: your live workout auto-minimised to the bottom pill so it is never lost.</span></div>' +
          '<div class="card card-compact">' +
          '<div class="t-h3">Post-workout Whey + Banana Shake</div>' +
          '<div class="t-body-sm muted mt-4">245 kcal · 28 g Protein · 27 g Carbs · 2 g Fat</div>' +
          '</div>' +
          P.ui.button({ label: 'Log 28 g Protein Shake', variant: 'primary', full: true, action: 'scan:logShake' }) +
          '</div>',
      };
    });
  }

  function handleAction(action, el, ev) {
    var st = P.store.get();

    // Navigation & Global
    if (action === 'nav:tab') {
      P.haptic('selection');
      P.router.tab(el.getAttribute('data-tab'));
    } else if (action === 'nav:back') {
      P.router.back();
    } else if (action === 'nav:push') {
      var scr = el.getAttribute('data-screen');
      var params = {};
      if (el.getAttribute('data-id')) params.id = el.getAttribute('data-id');
      if (el.getAttribute('data-mode')) params.mode = el.getAttribute('data-mode');
      if (el.getAttribute('data-name')) params.name = el.getAttribute('data-name');
      P.router.push(scr, params);
    } else if (action === 'nav:openProfile') {
      P.router.tab('profile');
    } else if (action === 'nav:openTrainHub') {
      P.router.jumpTo('train');
    } else if (action === 'train:hubNav') {
      P.haptic('selection');
      P.router.hubSection(el.getAttribute('data-screen'));
    } else if (action === 'nav:openTrainSession') {
      P.router.jumpTo('train.session', { id: el.getAttribute('data-id') });
    } else if (action === 'nav:openPrograms') {
      P.screens['train.routines'].setTab('programs');
      P.router.jumpTo('train.routines');
    } else if (action === 'nav:openProgress') {
      P.router.jumpTo('train.progress');
    } else if (action === 'nav:openMuscles') {
      P.router.jumpTo('train.muscles');
    } else if (action === 'nav:openExercise') {
      var exId = el.getAttribute('data-id');
      P.store.set(function (s) {
        s.recentExercises = [exId].concat((s.recentExercises || []).filter(function (x) { return x !== exId; })).slice(0, 6);
      }, { silent: true });
      P.router.push('train.exercise', { id: exId });
    } else if (action === 'nav:scan') {
      P.haptic('impactMedium');
      openScanMealSheet();
    } else if (action === 'scan:logShake') {
      P.haptic('success');
      P.store.set(function (s) {
        s.today.eatenKcal += 245;
        s.today.proteinEatenG += 28;
        s.today.carbsEatenG += 27;
        s.today.fatEatenG += 2;
      });
      P.router.closeSheet();
      P.router.toast('Logged 28 g Protein Shake');
    } else if (action === 'sheet:close') {
      P.router.closeSheet();
    } else if (action === 'sheet:backdrop') {
      if (!ev || ev.target === el) P.router.closeSheet();
    } else if (action === 'dialog:btn') {
      P.router._handleDialogIdx(parseInt(el.getAttribute('data-idx'), 10));
    } else if (action === 'toast:action') {
      P.router.dismissToast(true);
    } else if (action === 'toast:avatar') {
      P.router.toast('Avatar picker (existing feature)');
    } else if (action === 'toast:notif') {
      P.router.toast('Notifications (existing feature)');
    }

    // Step Tracker quick workouts
    else if (action === 'step:quick') {
      var nm = el.getAttribute('data-name');
      var kc = parseInt(el.getAttribute('data-kcal'), 10) || 150;
      P.haptic('success');
      P.store.set(function (s) { s.today.cardioBurnKcal = (s.today.cardioBurnKcal || 0) + kc; });
      P.router.toast('Logged ' + nm + ' (+' + kc + ' kcal)');
    }

    // Nomzo AI Coach
    else if (action === 'nomzo:startProp') {
      var pid = el.getAttribute('data-id');
      var msg = (st.nomzoMessages || []).find(function (m) { return m.proposal && m.proposal.id === pid; });
      if (msg && msg.proposal) {
        P.store.set(function () {
          P.domain.startWorkoutWithExercises(msg.proposal.title, msg.proposal.exercises.map(function (e) { return e.exerciseId; }));
        });
      }
    } else if (action === 'nomzo:saveProp') {
      var pid2 = el.getAttribute('data-id');
      var msg2 = (st.nomzoMessages || []).find(function (m) { return m.proposal && m.proposal.id === pid2; });
      if (msg2 && msg2.proposal) {
        P.haptic('success');
        P.store.set(function (s) {
          s.routines.unshift({
            id: P.uid('rout'),
            name: msg2.proposal.title,
            archived: false,
            exercises: msg2.proposal.exercises.map(function (e) {
              return { exerciseId: e.exerciseId, sets: e.sets, repMin: 10, repMax: 12, restSec: e.restSec || 90 };
            }),
          });
        });
        P.router.toast('Saved "' + msg2.proposal.title + '" to My routines');
      }
    } else if (action === 'nomzo:ask') {
      var q = el.getAttribute('data-q');
      P.store.set(function (s) {
        if (q === 'post') {
          var left = Math.max(0, s.today.proteinGoalG - s.today.proteinEatenG);
          s.nomzoMessages.push({ role: 'user', text: 'What should I eat after training?' });
          s.nomzoMessages.push({
            role: 'assistant',
            text: 'After your Push session (~262 kcal burned), you have ' + left + ' g protein left today. Try 180 g grilled paneer or a whey + banana smoothie (32 g protein) within the next hour.',
          });
        } else {
          s.nomzoMessages.push({ role: 'user', text: 'Suggest an upper body session' });
          s.nomzoMessages.push({
            role: 'assistant',
            text: 'Here is a balanced upper-body session tailored to your gym profile:',
            proposal: {
              id: 'prop_upper_' + Date.now(),
              title: 'Upper Body Strength',
              estMinutes: 40,
              exercises: [
                { exerciseId: 'bench-press', name: 'Bench Press', sets: 3, reps: '8–10', restSec: 120 },
                { exerciseId: 'barbell-row', name: 'Barbell Row', sets: 3, reps: '8–10', restSec: 120 },
                { exerciseId: 'overhead-press', name: 'Overhead Press', sets: 3, reps: '8–10', restSec: 120 },
              ],
            },
          });
        }
      });
    }

    // Start Flow
    else if (action === 'train:openStart') {
      P.router.sheet('train.start');
    } else if (action === 'train:cycleGym') {
      P.store.set(function (s) {
        var idx = s.gyms.findIndex(function (g) { return g.id === s.activeGymId; });
        s.activeGymId = s.gyms[(idx + 1) % s.gyms.length].id;
      });
    } else if (action === 'train:startToday') {
      var prId = el.getAttribute('data-prog');
      var dayLbl = el.getAttribute('data-day');
      var pr = st.programs.find(function (p) { return p.id === prId; });
      var day = pr && pr.days.find(function (d) { return d.label === dayLbl; });
      P.router.closeSheet();
      P.store.set(function () {
        if (day && day.routineId) P.domain.startWorkoutFromRoutine(day.routineId, { name: day.label });
        else if (day) P.domain.startWorkoutWithExercises(day.label, day.exercises);
        else P.domain.startWorkoutFromRoutine(st.routines[0] && st.routines[0].id);
      });
    } else if (action === 'train:startRoutine') {
      var rid = el.getAttribute('data-id');
      P.router.closeSheet();
      P.store.set(function () { P.domain.startWorkoutFromRoutine(rid); });
    } else if (action === 'train:startEmpty') {
      P.router.closeSheet();
      P.store.set(function () { P.domain.startWorkoutWithExercises('Empty Workout', []); });
    } else if (action === 'train:startBackdated') {
      P.router.closeSheet();
      P.store.set(function () {
        P.domain.startWorkoutWithExercises('Past Workout', ['bench-press', 'barbell-row'], { backdated: true, elapsedBeforeSec: 2700 });
      });
    } else if (action === 'train:pickByMuscle') {
      P.router.closeSheet();
      P.router.push('train.bodymap', { mode: 'pick' });
    }

    // Exercise Library & Filters
    else if (action === 'lib:clearQuery') {
      P.screens['train.library']._state.query = '';
      P.router.render();
    } else if (action === 'lib:toggleMyGym') {
      P.screens['train.library']._state.myGymOnly = !P.screens['train.library']._state.myGymOnly;
      P.router.render();
    } else if (action === 'lib:clearFilters') {
      var ls = P.screens['train.library']._state;
      ls.muscles = []; ls.equipment = []; ls.levels = [];
      P.router.render();
    } else if (action === 'lib:filterSheet') {
      var kind = el.getAttribute('data-kind');
      var opts = kind === 'muscle'
        ? P.domain.MUSCLES.map(function (m) { return { label: m.label, val: m.id }; })
        : kind === 'equipment'
          ? ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Kettlebell', 'Bodyweight', 'Cardio'].map(function (x) { return { label: x, val: x }; })
          : ['Beginner', 'Intermediate', 'Advanced'].map(function (x) { return { label: x, val: x }; });
      P.router.sheet(function () {
        var cur = P.screens['train.library']._state[kind === 'muscle' ? 'muscles' : kind === 'equipment' ? 'equipment' : 'levels'];
        return {
          title: 'Filter by ' + kind,
          html: '<div class="chip-row">' + opts.map(function (o) {
            return P.ui.chip({ label: o.label, active: cur.indexOf(o.val) !== -1, action: 'lib:toggleFilterVal', attrs: ' data-kind="' + kind + '" data-val="' + o.val + '"', hit: true });
          }).join('') + '</div><div class="mt-16">' + P.ui.button({ label: 'Done', variant: 'training', full: true, action: 'sheet:close' }) + '</div>',
        };
      });
    } else if (action === 'lib:toggleFilterVal') {
      var fk = el.getAttribute('data-kind');
      var fv = el.getAttribute('data-val');
      var arrKey = fk === 'muscle' ? 'muscles' : fk === 'equipment' ? 'equipment' : 'levels';
      var arr = P.screens['train.library']._state[arrKey];
      var i = arr.indexOf(fv);
      if (i === -1) arr.push(fv); else arr.splice(i, 1);
      P.router.render();
    } else if (action === 'lib:togglePick') {
      var idPick = el.getAttribute('data-id');
      var sel = P.screens['train.library']._state.selectedIds;
      var idxP = sel.indexOf(idPick);
      if (idxP === -1) sel.push(idPick); else sel.splice(idxP, 1);
      P.haptic('selection');
      P.router.render();
    } else if (action === 'lib:confirmPick') {
      var picked = P.screens['train.library']._state.selectedIds.slice();
      P.screens['train.library']._state.selectedIds = [];
      if (typeof pickCallback === 'function') {
        var cb = pickCallback;
        pickCallback = null;
        cb(picked);
      } else {
        P.store.set(function (s) {
          if (!s.live) {
            P.domain.startWorkoutWithExercises('Custom Workout', picked);
          } else {
            picked.forEach(function (eid) {
              var def = P.domain.getExercise(eid) || { name: eid, primaryMuscle: 'Chest', exerciseType: 'weight_reps' };
              s.live.exercises.push({
                uid: P.uid('lex'),
                exerciseId: eid,
                name: def.name,
                primaryMuscle: def.primaryMuscle,
                exerciseType: def.exerciseType || 'weight_reps',
                restSec: P.domain.resolveRestSec(eid, null, null),
                repMin: 8,
                repMax: 12,
                supersetGroup: null,
                notes: '',
                sets: P.domain.buildSetsForExercise(eid, 3),
              });
            });
            s.live.activeExerciseIndex = Math.max(0, s.live.exercises.length - 1);
            s.live.minimized = false;
          }
        });
        P.router.back();
      }
    }

    // Exercise Detail
    else if (action === 'ex:tab') {
      P.screens['train.exercise'].setTab(el.getAttribute('data-val'));
      P.router.render();
    } else if (action === 'ex:restDec' || action === 'ex:restInc') {
      var eidRest = el.getAttribute('data-id');
      var deltaR = action === 'ex:restInc' ? 15 : -15;
      P.haptic('selection');
      P.store.set(function (s) {
        s.exerciseOverrides = s.exerciseOverrides || {};
        var cur = P.domain.resolveRestSec(eidRest, null, null);
        s.exerciseOverrides[eidRest] = Object.assign({}, s.exerciseOverrides[eidRest], {
          restSec: Math.max(15, Math.min(600, cur + deltaR)),
        });
      });
    } else if (action === 'ex:editNote') {
      var eidNote = el.getAttribute('data-id');
      P.router.sheet(function () {
        var curNote = (st.exerciseOverrides && st.exerciseOverrides[eidNote] && st.exerciseOverrides[eidNote].note) || '';
        return {
          title: 'Exercise note',
          html: '<input id="ex-note-inp" class="input-field" value="' + P.esc(curNote) + '" placeholder="e.g. Seat height 4, pause at bottom"/>' +
            '<div class="mt-12">' + P.ui.button({ label: 'Save note', variant: 'training', full: true, action: 'ex:saveNote', attrs: ' data-id="' + P.esc(eidNote) + '"' }) + '</div>',
        };
      });
    } else if (action === 'ex:saveNote') {
      var eidN = el.getAttribute('data-id');
      var valN = (document.getElementById('ex-note-inp') || {}).value || '';
      P.store.set(function (s) {
        s.exerciseOverrides = s.exerciseOverrides || {};
        s.exerciseOverrides[eidN] = Object.assign({}, s.exerciseOverrides[eidN], { note: valN });
      });
      P.router.closeSheet();
    } else if (action === 'ex:addToWorkout') {
      var eidW = el.getAttribute('data-id');
      var defW = P.domain.getExercise(eidW);
      P.haptic('success');
      P.store.set(function (s) {
        if (!s.live) {
          P.domain.startWorkoutWithExercises(defW.name, [eidW]);
        } else {
          s.live.exercises.push({
            uid: P.uid('lex'),
            exerciseId: eidW,
            name: defW.name,
            primaryMuscle: defW.primaryMuscle,
            exerciseType: defW.exerciseType || 'weight_reps',
            restSec: P.domain.resolveRestSec(eidW, null, null),
            repMin: 8, repMax: 12, supersetGroup: null, notes: '',
            sets: P.domain.buildSetsForExercise(eidW, 3),
          });
          s.live.activeExerciseIndex = s.live.exercises.length - 1;
          s.live.minimized = false;
        }
      });
    } else if (action === 'ex:addToRoutine') {
      var eidR = el.getAttribute('data-id');
      P.router.sheet(function () {
        return {
          title: 'Add to routine',
          html: '<div class="stack-12">' + (st.routines || []).map(function (r) {
            return '<button type="button" class="card card-compact row-between" data-action="ex:pickRoutineAdd" data-rid="' + P.esc(r.id) + '" data-eid="' + P.esc(eidR) + '"><span class="t-label-lg">' + P.esc(r.name) + '</span>' + P.icon('add-circle-outline', 20) + '</button>';
          }).join('') + '</div>',
        };
      });
    } else if (action === 'ex:pickRoutineAdd') {
      var rIdA = el.getAttribute('data-rid');
      var eIdA = el.getAttribute('data-eid');
      var defA = P.domain.getExercise(eIdA);
      P.store.set(function (s) {
        var r = s.routines.find(function (x) { return x.id === rIdA; });
        if (r) r.exercises.push({ exerciseId: eIdA, sets: 3, repMin: 8, repMax: 12, restSec: P.domain.resolveRestSec(eIdA, null, null) });
      });
      P.router.closeSheet();
      P.router.toast('Added ' + (defA ? defA.name : eIdA) + ' to routine');
    }

    // Body Map
    else if (action === 'bm:toggleView') {
      var bm = P.screens['train.bodymap']._state;
      bm.viewMode = bm.viewMode === 'svg' ? 'list' : 'svg';
      P.router.render();
    } else if (action === 'bm:side') {
      P.screens['train.bodymap']._state.side = el.getAttribute('data-val');
      P.router.render();
    } else if (action === 'bm:sex') {
      P.store.set(function (s) { s.settings.bodySex = el.getAttribute('data-val'); });
    } else if (action === 'bm:tapMuscle') {
      var mSlug = el.getAttribute('data-muscle');
      var selM = P.screens['train.bodymap']._state.selected;
      var mIdx = selM.indexOf(mSlug);
      if (mIdx === -1) selM.push(mSlug); else selM.splice(mIdx, 1);
      P.haptic('selection');
      P.router.render();
    } else if (action === 'bm:showExercises') {
      var pickedMuscles = P.screens['train.bodymap']._state.selected.slice();
      P.screens['train.library']._state.selectedIds = [];
      P.router.push('train.library', { mode: 'pick', muscles: pickedMuscles });
    }

    // Live Session
    else if (action === 'live:expand') {
      P.router.openLive();
    } else if (action === 'live:minimise') {
      P.router.minimiseLive();
    } else if (action === 'live:selectEx') {
      var exIdx = parseInt(el.getAttribute('data-idx'), 10);
      P.store.set(function (s) { if (s.live) s.live.activeExerciseIndex = exIdx; });
    } else if (action === 'live:demo') {
      var dId = el.getAttribute('data-id');
      var exObj = P.domain.getExercise(dId);
      if (exObj) {
        P.router.sheet(function () {
          return {
            title: exObj.name,
            html:
              '<div class="stack-12">' +
              '<div style="display:flex;justify-content:center;">' + P.components.exerciseArt(exObj, 160) + '</div>' +
              '<ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;">' +
              exObj.steps.map(function (s) { return '<li class="t-body">' + P.esc(s) + '</li>'; }).join('') +
              '</ol></div>',
          };
        });
      }
    } else if (action === 'live:keypad') {
      var exUidK = el.getAttribute('data-ex');
      var setIdK = el.getAttribute('data-set');
      var fieldK = el.getAttribute('data-field');
      var exK = st.live.exercises.find(function (x) { return x.uid === exUidK; });
      var sIdxK = exK.sets.findIndex(function (x) { return x.id === setIdK; });
      P.components.openKeypad({
        exercise: exK,
        set: exK.sets[sIdxK],
        setNum: sIdxK + 1,
        field: fieldK,
        onCommit: function (f, v) {
          P.store.set(function (s) {
            var exRef = s.live && s.live.exercises.find(function (x) { return x.uid === exUidK; });
            var setRef = exRef && exRef.sets.find(function (x) { return x.id === setIdK; });
            if (setRef) setRef[f] = v;
          });
        },
      });
    } else if (action === 'kp:key' || action === 'kp:step' || action === 'kp:preset' || action === 'kp:next' || action === 'kp:done') {
      P.components.keypadAction(action, el);
    } else if (action === 'live:copyPrev') {
      var exUidP = el.getAttribute('data-ex');
      var setIdP = el.getAttribute('data-set');
      P.haptic('selection');
      P.store.set(function (s) {
        var exRef = s.live.exercises.find(function (x) { return x.uid === exUidP; });
        var setRef = exRef.sets.find(function (x) { return x.id === setIdP; });
        if (setRef.prevWeightKg != null) setRef.weightKg = setRef.prevWeightKg;
        if (setRef.prevReps != null) setRef.reps = setRef.prevReps;
        if (setRef.prevDurationSec != null) setRef.durationSec = setRef.prevDurationSec;
      });
    } else if (action === 'live:toggleSet') {
      var exUidT = el.getAttribute('data-ex');
      var setIdT = el.getAttribute('data-set');
      P.store.set(function (s) {
        var exIdxT = s.live.exercises.findIndex(function (x) { return x.uid === exUidT; });
        var exRef = s.live.exercises[exIdxT];
        var sIdx = exRef.sets.findIndex(function (x) { return x.id === setIdT; });
        var setRef = exRef.sets[sIdx];
        setRef.done = !setRef.done;
        if (setRef.done) {
          if (setRef.weightKg === '' || setRef.weightKg == null) setRef.weightKg = setRef.prevWeightKg || 20;
          if (setRef.reps === '' || setRef.reps == null) setRef.reps = setRef.prevReps || 10;
          s.live.lastDoneAt = Date.now();
          P.haptic('success');

          // Superset check: rest only after last exercise in superset round
          var shouldRest = true;
          if (exRef.supersetGroup && s.live.exercises[exIdxT + 1] && s.live.exercises[exIdxT + 1].supersetGroup === exRef.supersetGroup) {
            shouldRest = false;
            s.live.activeExerciseIndex = exIdxT + 1;
          }
          if (shouldRest && !s.live.backdated) {
            var restSec = P.domain.resolveRestSec(exRef.exerciseId, exRef.restSec, setRef.restOverrideSec);
            P.components.startRest(restSec, exRef.name, 'Set ' + (sIdx + 2) + ' ready');
          }
        } else {
          P.haptic('impactLight');
        }
      });
    } else if (action === 'live:completeNext') {
      var nextBtnTarget = null;
      for (var ei = 0; ei < st.live.exercises.length; ei++) {
        var exC = st.live.exercises[ei];
        var sc = exC.sets.find(function (x) { return !x.done; });
        if (sc) { nextBtnTarget = { uid: exC.uid, sid: sc.id }; break; }
      }
      if (nextBtnTarget) {
        var fake = document.createElement('span');
        fake.setAttribute('data-ex', nextBtnTarget.uid);
        fake.setAttribute('data-set', nextBtnTarget.sid);
        handleAction('live:toggleSet', fake);
      }
    } else if (action === 'live:addSet') {
      var exUidA = el.getAttribute('data-ex');
      P.haptic('selection');
      P.store.set(function (s) {
        var exRef = s.live.exercises.find(function (x) { return x.uid === exUidA; });
        var last = exRef.sets[exRef.sets.length - 1] || {};
        exRef.sets.push({
          id: P.uid('set'),
          kind: 'N',
          weightKg: last.weightKg != null ? last.weightKg : 20,
          reps: last.reps != null ? last.reps : 10,
          durationSec: last.durationSec || 45,
          rpe: null,
          done: false,
          prevWeightKg: last.prevWeightKg || null,
          prevReps: last.prevReps || null,
          restOverrideSec: null,
        });
      });
    } else if (action === 'live:delSet' || action === 'live:delSetSheet') {
      if (action === 'live:delSetSheet') P.router.closeSheet();
      var exUidD = el.getAttribute('data-ex');
      var setIdD = el.getAttribute('data-set');
      var removedCopy = null;
      var removedIdx = 0;
      P.haptic('impactLight');
      P.store.set(function (s) {
        var exRef = s.live.exercises.find(function (x) { return x.uid === exUidD; });
        removedIdx = exRef.sets.findIndex(function (x) { return x.id === setIdD; });
        if (removedIdx !== -1) removedCopy = exRef.sets.splice(removedIdx, 1)[0];
      });
      if (removedCopy) {
        P.router.toast('Set deleted', 'Undo', function () {
          P.store.set(function (s) {
            var exRef = s.live && s.live.exercises.find(function (x) { return x.uid === exUidD; });
            if (exRef) exRef.sets.splice(removedIdx, 0, removedCopy);
          });
        });
      }
    } else if (action === 'live:addWarmups') {
      var exUidW = el.getAttribute('data-ex');
      var gymW = st.gyms.find(function (g) { return g.id === st.activeGymId; }) || st.gyms[0];
      P.store.set(function (s) {
        var exRef = s.live.exercises.find(function (x) { return x.uid === exUidW; });
        var workW = Number((exRef.sets.find(function (x) { return x.kind !== 'W' && x.weightKg; }) || {}).weightKg) || 60;
        var wu = P.domain.warmup(workW, gymW).map(function (row) {
          return { id: P.uid('wu'), kind: 'W', weightKg: row.weightKg, reps: row.reps, done: false };
        });
        exRef.sets = wu.concat(exRef.sets);
      });
      P.router.toast('Added 4 warm-up sets');
    } else if (action === 'live:applyTarget') {
      var exUidAp = el.getAttribute('data-ex');
      var tw = Number(el.getAttribute('data-w'));
      var tr = Number(el.getAttribute('data-r'));
      P.haptic('selection');
      P.store.set(function (s) {
        var exRef = s.live.exercises.find(function (x) { return x.uid === exUidAp; });
        exRef.sets.forEach(function (row) {
          if (!row.done && row.kind !== 'W') { row.weightKg = tw; row.reps = tr; }
        });
      });
    } else if (action === 'live:setKind') {
      var exUidSK = el.getAttribute('data-ex');
      var setIdSK = el.getAttribute('data-set');
      P.router.sheet(function () {
        var curEx = P.store.get().live.exercises.find(function (x) { return x.uid === exUidSK; });
        var curSet = curEx.sets.find(function (x) { return x.id === setIdSK; });
        var kinds = [
          { k: 'N', label: 'Working set' },
          { k: 'W', label: 'Warm-up (W)' },
          { k: 'D', label: 'Drop set (D)' },
          { k: 'F', label: 'Failure (F)' },
        ];
        return {
          title: 'Set type & RPE',
          html:
            '<div class="stack-12">' +
            '<div class="chip-row">' + kinds.map(function (o) {
              return P.ui.chip({ label: o.label, active: curSet.kind === o.k, action: 'live:pickSetKind', attrs: ' data-ex="' + exUidSK + '" data-set="' + setIdSK + '" data-k="' + o.k + '"', hit: true });
            }).join('') + '</div>' +
            '<div class="t-label mt-4">RPE (6–10)</div>' +
            '<div class="chip-row">' + [6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(function (r) {
              return P.ui.chip({ label: String(r), active: curSet.rpe === r, action: 'live:pickRpe', attrs: ' data-ex="' + exUidSK + '" data-set="' + setIdSK + '" data-rpe="' + r + '"', hit: true });
            }).join('') + '</div>' +
            '<div style="height:1px;background:var(--border);margin:4px 0;"></div>' +
            P.ui.button({ label: 'Delete set', icon: 'trash-outline', variant: 'danger', size: 'md', full: true, action: 'live:delSetSheet', attrs: ' data-ex="' + exUidSK + '" data-set="' + setIdSK + '"' }) +
            '</div>',
        };
      });
    } else if (action === 'live:pickSetKind') {
      var kEx = el.getAttribute('data-ex'), kSid = el.getAttribute('data-set'), kVal = el.getAttribute('data-k');
      P.store.set(function (s) {
        var row = s.live.exercises.find(function (x) { return x.uid === kEx; }).sets.find(function (y) { return y.id === kSid; });
        if (row) row.kind = kVal;
      });
      P.router.closeSheet();
    } else if (action === 'live:pickRpe') {
      var rEx = el.getAttribute('data-ex'), rSid = el.getAttribute('data-set'), rVal = parseFloat(el.getAttribute('data-rpe'));
      P.store.set(function (s) {
        var row = s.live.exercises.find(function (x) { return x.uid === rEx; }).sets.find(function (y) { return y.id === rSid; });
        if (row) row.rpe = rVal;
      });
      P.router.closeSheet();
    } else if (action === 'live:exRestSheet') {
      var exUidRs = el.getAttribute('data-ex');
      P.router.sheet(function () {
        var exR = P.store.get().live.exercises.find(function (x) { return x.uid === exUidRs; });
        return {
          title: 'Rest for ' + exR.name,
          html:
            '<div class="row-between">' +
            '<span class="t-body">Default rest duration</span>' +
            P.ui.stepper({ label: 'Rest duration', display: exR.restSec + ' s', decAction: 'live:exRestDelta', incAction: 'live:exRestDelta', attrs: ' data-ex="' + exUidRs + '" data-dec="-15" data-inc="15"' }) +
            '</div>' +
            '<div class="chip-row mt-12">' +
            [60, 90, 120, 150, 180].map(function (sec) {
              return P.ui.chip({ label: sec + ' s', active: exR.restSec === sec, action: 'live:exRestDelta', attrs: ' data-ex="' + exUidRs + '" data-abs="' + sec + '"', hit: true });
            }).join('') +
            '</div>' +
            '<div class="mt-16">' + P.ui.button({ label: 'Done', variant: 'training', full: true, action: 'sheet:close' }) + '</div>',
        };
      });
    } else if (action === 'live:exRestDelta') {
      var exUidRd = el.getAttribute('data-ex');
      var abs = el.getAttribute('data-abs');
      var isInc = el.getAttribute('aria-label') && el.getAttribute('aria-label').indexOf('Increase') !== -1;
      P.haptic('selection');
      P.store.set(function (s) {
        var exRef = s.live.exercises.find(function (x) { return x.uid === exUidRd; });
        if (abs) exRef.restSec = parseInt(abs, 10);
        else exRef.restSec = Math.max(15, Math.min(600, exRef.restSec + (isInc ? 15 : -15)));
      });
    } else if (action === 'live:exMenu') {
      var exUidM = el.getAttribute('data-ex');
      P.router.sheet(function () {
        return {
          title: 'Exercise options',
          html: '<div class="stack-12">' +
            P.ui.button({ label: 'Customise rest duration', icon: 'timer-outline', variant: 'secondary', full: true, action: 'live:exRestSheet', attrs: ' data-ex="' + exUidM + '"' }) +
            P.ui.button({ label: 'Swap exercise', icon: 'swap-horizontal-outline', variant: 'secondary', full: true, action: 'live:swapSheet', attrs: ' data-ex="' + exUidM + '"' }) +
            P.ui.button({ label: 'Reorder exercises', icon: 'reorder-three-outline', variant: 'secondary', full: true, action: 'live:reorderSheet' }) +
            P.ui.button({ label: 'Remove exercise', icon: 'trash-outline', variant: 'danger', full: true, action: 'live:removeEx', attrs: ' data-ex="' + exUidM + '"' }) +
            '</div>',
        };
      });
    } else if (action === 'live:swapSheet') {
      var exUidSw = el.getAttribute('data-ex');
      var exSw = st.live.exercises.find(function (x) { return x.uid === exUidSw; });
      var defSw = P.domain.getExercise(exSw.exerciseId);
      var alts = P.domain.searchExercises({ muscles: [P.domain.muscleToSlug(defSw.primaryMuscle)] }).filter(function (a) { return a.id !== exSw.exerciseId; });
      P.router.sheet(function () {
        return {
          title: 'Swap ' + exSw.name,
          html: '<div class="stack-12">' + alts.slice(0, 6).map(function (a) {
            return '<button type="button" class="card card-compact row gap-12" style="text-align:left;" data-action="live:doSwap" data-ex="' + exUidSw + '" data-new="' + a.id + '">' +
              P.components.exerciseArt(a, 44, { static: true }) +
              '<div><div class="t-label-lg">' + P.esc(a.name) + '</div><div class="t-body-sm muted">' + P.esc(a.equipment) + '</div></div></button>';
          }).join('') + '</div>',
        };
      });
    } else if (action === 'live:doSwap') {
      var oldUid = el.getAttribute('data-ex'), newId = el.getAttribute('data-new');
      var defNew = P.domain.getExercise(newId);
      P.store.set(function (s) {
        var idx = s.live.exercises.findIndex(function (x) { return x.uid === oldUid; });
        var cur = s.live.exercises[idx];
        var doneSets = cur.sets.filter(function (x) { return x.done; });
        var remCount = Math.max(1, cur.sets.length - doneSets.length);
        if (doneSets.length) cur.sets = doneSets;
        var newEntry = {
          uid: P.uid('lex'),
          exerciseId: newId,
          name: defNew.name,
          primaryMuscle: defNew.primaryMuscle,
          exerciseType: defNew.exerciseType,
          restSec: P.domain.resolveRestSec(newId, null, null),
          repMin: 8, repMax: 12, supersetGroup: cur.supersetGroup, notes: '',
          sets: P.domain.buildSetsForExercise(newId, remCount),
        };
        if (doneSets.length) s.live.exercises.splice(idx + 1, 0, newEntry);
        else s.live.exercises[idx] = newEntry;
      });
      P.router.closeSheet();
    } else if (action === 'live:removeEx') {
      var exUidRm = el.getAttribute('data-ex');
      P.router.closeSheet();
      P.store.set(function (s) {
        s.live.exercises = s.live.exercises.filter(function (x) { return x.uid !== exUidRm; });
        s.live.activeExerciseIndex = Math.max(0, Math.min(s.live.activeExerciseIndex, s.live.exercises.length - 1));
      });
    } else if (action === 'live:reorderSheet') {
      P.router.sheet(function () {
        var exs = P.store.get().live.exercises;
        return {
          title: 'Reorder exercises',
          html: '<div class="stack-12">' + exs.map(function (x, i) {
            return '<div class="card card-compact row-between"><span class="t-label-lg">' + (i + 1) + '. ' + P.esc(x.name) + '</span>' +
              '<div class="row gap-6">' +
              (i > 0 ? '<button type="button" class="chip" data-action="live:moveEx" data-idx="' + i + '" data-dir="-1">' + P.icon('arrow-up', 14) + '</button>' : '') +
              (i < exs.length - 1 ? '<button type="button" class="chip" data-action="live:moveEx" data-idx="' + i + '" data-dir="1">' + P.icon('arrow-down', 14) + '</button>' : '') +
              '</div></div>';
          }).join('') + '</div>',
        };
      });
    } else if (action === 'live:moveEx') {
      var mIdx2 = parseInt(el.getAttribute('data-idx'), 10);
      var dir = parseInt(el.getAttribute('data-dir'), 10);
      P.store.set(function (s) {
        var arr = s.live.exercises;
        var tmp = arr[mIdx2];
        arr[mIdx2] = arr[mIdx2 + dir];
        arr[mIdx2 + dir] = tmp;
      });
    } else if (action === 'live:addExercise') {
      P.screens['train.library']._state.selectedIds = [];
      pickCallback = function (ids) {
        P.store.set(function (s) {
          ids.forEach(function (eid) {
            var def = P.domain.getExercise(eid);
            s.live.exercises.push({
              uid: P.uid('lex'), exerciseId: eid, name: def.name, primaryMuscle: def.primaryMuscle,
              exerciseType: def.exerciseType, restSec: P.domain.resolveRestSec(eid, null, null),
              repMin: 8, repMax: 12, supersetGroup: null, notes: '', sets: P.domain.buildSetsForExercise(eid, 3),
            });
          });
          if (ids.length) s.live.activeExerciseIndex = s.live.exercises.length - 1;
          s.live.minimized = false;
        });
        P.router.back();
      };
      P.store.set(function (s) { s.live.minimized = true; });
      P.router.push('train.library', { mode: 'pick' });
    } else if (action === 'live:menu') {
      P.router.sheet(function () {
        var live = P.store.get().live;
        return {
          title: 'Session menu',
          html: '<div class="stack-12">' +
            P.ui.button({ label: live.paused ? 'Resume workout' : 'Pause workout', icon: live.paused ? 'play' : 'pause', variant: 'secondary', full: true, action: 'live:togglePause' }) +
            P.ui.button({ label: 'Reorder exercises', icon: 'reorder-three-outline', variant: 'secondary', full: true, action: 'live:reorderSheet' }) +
            P.ui.button({ label: 'Add session note', icon: 'create-outline', variant: 'secondary', full: true, action: 'live:addNote' }) +
            P.ui.button({ label: 'Finish workout', icon: 'checkmark-circle-outline', variant: 'training', full: true, action: 'live:finish' }) +
            P.ui.button({ label: 'Discard workout', icon: 'trash-outline', variant: 'danger', full: true, action: 'live:discard' }) +
            '</div>',
        };
      });
    } else if (action === 'live:togglePause') {
      P.router.closeSheet();
      P.store.set(function (s) {
        var l = s.live;
        if (!l.paused) {
          l.elapsedBeforeSec += Math.floor((Date.now() - l.runningSince) / 1000);
          l.runningSince = null;
          l.paused = true;
        } else {
          l.runningSince = Date.now();
          l.paused = false;
        }
      });
    } else if (action === 'live:rename') {
      P.router.sheet(function () {
        return {
          title: 'Rename workout',
          html: '<input id="live-rename-inp" class="input-field" value="' + P.esc(st.live.name) + '"/>' +
            '<div class="mt-12">' + P.ui.button({ label: 'Save', variant: 'training', full: true, action: 'live:saveRename' }) + '</div>',
        };
      });
    } else if (action === 'live:saveRename') {
      var nmR = (document.getElementById('live-rename-inp') || {}).value || 'Workout';
      P.store.set(function (s) { if (s.live) s.live.name = nmR; });
      P.router.closeSheet();
    } else if (action === 'live:addNote') {
      P.router.sheet(function () {
        return {
          title: 'Session note',
          html: '<input id="live-note-inp" class="input-field" value="' + P.esc(st.live.sessionNote || '') + '" placeholder="How did energy & form feel?"/>' +
            '<div class="mt-12">' + P.ui.button({ label: 'Save', variant: 'training', full: true, action: 'live:saveNote' }) + '</div>',
        };
      });
    } else if (action === 'live:saveNote') {
      var sn = (document.getElementById('live-note-inp') || {}).value || '';
      P.store.set(function (s) { if (s.live) s.live.sessionNote = sn; });
      P.router.closeSheet();
    } else if (action === 'live:finish') {
      P.router.closeSheet();
      var unchecked = 0;
      st.live.exercises.forEach(function (ex) { ex.sets.forEach(function (s) { if (!s.done) unchecked++; }); });
      var doneC = P.domain.completedSetsCount(st.live);
      if (doneC > 0 && unchecked > 0) {
        P.router.dialog({
          title: unchecked + ' set' + (unchecked === 1 ? '' : 's') + ' not completed',
          body: 'Only completed sets are saved to your workout history.',
          buttons: [
            { label: 'Finish anyway', variant: 'training', onPress: function () { finishLiveSession(); } },
            { label: 'Keep going', variant: 'secondary' },
          ],
        });
      } else {
        finishLiveSession();
      }
    } else if (action === 'live:discard') {
      P.router.closeSheet();
      P.router.dialog({
        title: 'Discard workout?',
        body: 'All sets logged in this active session will be removed.',
        buttons: [
          { label: 'Discard workout', variant: 'danger', onPress: function () { P.store.set(function (s) { s.live = null; }); } },
          { label: 'Cancel', variant: 'secondary' },
        ],
      });
    } else if (action === 'live:finishAtLast') {
      finishLiveSession(st.live.lastDoneAt || Date.now());
    } else if (action === 'live:keepGoing') {
      P.store.set(function (s) { if (s.live) s.live.recoveryPromptOpen = false; });
    }

    // Rest Dock
    else if (action === 'rest:openSheet') {
      P.components.openRestSheet();
    } else if (action === 'rest:minus') {
      P.haptic('selection');
      P.store.set(function () { P.components.adjustRest(-15); });
    } else if (action === 'rest:plus') {
      P.haptic('selection');
      P.store.set(function () { P.components.adjustRest(15); });
    } else if (action === 'rest:skip') {
      P.haptic('impactLight');
      P.router.closeSheet();
      P.store.set(function (s) { if (s.live) { s.live.restEndsAt = null; s.live.restDoneAt = null; } });
    }

    // Complete Screen
    else if (action === 'complete:done') {
      P.router.jumpTo('train');
    } else if (action === 'complete:kcalInfo') {
      var sidInfo = el.getAttribute('data-id');
      var sObj = st.history.find(function (h) { return h.id === sidInfo; }) || st.lastCompleted;
      var kInfo = P.domain.estimateSessionKcal(sObj, st.today.weightKg);
      var countedDisplay = sObj.kcal != null ? sObj.kcal : kInfo.countedKcal;
      var addedToBudget = st.settings.addWorkoutKcalToBudget ? countedDisplay : 0;
      P.router.sheet(function () {
        return {
          title: 'How we handle kcal (Option C2)',
          html:
            '<div class="stack-12">' +
            '<div class="t-body muted">Strength calories are <strong>estimated</strong> using 2024 Compendium net METs (MET − 1.0) × body weight (' + P.fmt.w(st.today.weightKg) + ') × active time, minus <strong>measured</strong> Health Connect steps inside the same window.</div>' +
            '<div class="card card-compact stack-12" style="gap:6px;">' +
            '<div class="row-between t-body"><span>Average MET (Compendium)</span><span class="tnum">' + kInfo.avgMet + ' (est.)</span></div>' +
            '<div class="row-between t-body"><span>Net workout expenditure</span><span class="tnum">~' + kInfo.netKcal + ' kcal</span></div>' +
            '<div class="row-between t-body"><span>Overlap steps deducted (' + (st.today.stepsSource === 'health_connect' ? 'measured HC' : 'est.') + ')</span><span class="tnum">−' + kInfo.overlapStepsKcal + ' kcal</span></div>' +
            '<div class="row-between t-body"><span>Net session estimate</span><span class="tnum">~' + countedDisplay + ' kcal</span></div>' +
            '<div style="height:1px;background:var(--border);margin:2px 0;"></div>' +
            '<div class="row-between t-label-lg" style="color:var(--primary);"><span>Added to Today’s food budget</span><span class="tnum">' + (st.settings.addWorkoutKcalToBudget ? ('+' + addedToBudget + ' kcal') : '0 kcal (Off)') + '</span></div>' +
            '</div>' +
            (!st.settings.addWorkoutKcalToBudget
              ? '<div class="notice notice-info">' + P.icon('shield-checkmark-outline', 18) + '<span>Protected from TDEE double-counting (' + st.profile.activityMultiplier + '× multiplier already covers regular exercise).</span></div>'
              : '') +
            '</div>',
        };
      });
    } else if (action === 'complete:rate') {
      var rSid2 = el.getAttribute('data-id');
      var rVal2 = el.getAttribute('data-val');
      P.haptic('selection');
      P.store.set(function (s) {
        var h = s.history.find(function (x) { return x.id === rSid2; });
        if (h) h.feeling = rVal2;
        if (s.lastCompleted && s.lastCompleted.id === rSid2) s.lastCompleted.feeling = rVal2;
      });
    } else if (action === 'complete:editTimes') {
      var etId = el.getAttribute('data-id');
      var etObj = st.history.find(function (h) { return h.id === etId; });
      P.router.sheet(function () {
        return {
          title: 'Edit duration',
          html: '<label class="t-label">Duration (minutes)</label>' +
            '<input id="edit-dur-inp" class="input-field mt-8" type="number" value="' + Math.round((etObj.durationSec || 2700) / 60) + '"/>' +
            '<div class="mt-12">' + P.ui.button({ label: 'Update duration', variant: 'training', full: true, action: 'complete:saveTimes', attrs: ' data-id="' + etId + '"' }) + '</div>',
        };
      });
    } else if (action === 'complete:saveTimes') {
      var stId = el.getAttribute('data-id');
      var mins = Math.max(5, parseInt((document.getElementById('edit-dur-inp') || {}).value, 10) || 45);
      P.store.set(function (s) {
        var h = s.history.find(function (x) { return x.id === stId; });
        if (h) {
          h.durationSec = mins * 60;
          h.kcal = P.domain.estimateSessionKcal(h, s.today.weightKg).countedKcal;
        }
      });
      P.router.closeSheet();
    }

    // Routines & Programs
    else if (action === 'routines:tab') {
      P.screens['train.routines'].setTab(el.getAttribute('data-val'));
      P.router.render();
    } else if (action === 'routine:new') {
      P.screens['train.routineEdit'].setDraft(null);
      P.router.push('train.routineEdit', { initId: 'new_' + Date.now() });
    } else if (action === 'routine:edit') {
      P.screens['train.routineEdit'].setDraft(null);
      P.router.push('train.routineEdit', { id: el.getAttribute('data-id'), initId: el.getAttribute('data-id') });
    } else if (action === 'routine:menu') {
      var rmId = el.getAttribute('data-id');
      P.router.sheet(function () {
        return {
          title: 'Routine options',
          html: '<div class="stack-12">' +
            P.ui.button({ label: 'Edit routine', variant: 'secondary', full: true, action: 'routine:edit', attrs: ' data-id="' + rmId + '"' }) +
            P.ui.button({ label: 'Duplicate', variant: 'secondary', full: true, action: 'routine:dup', attrs: ' data-id="' + rmId + '"' }) +
            P.ui.button({ label: 'Archive', variant: 'ghost', full: true, action: 'routine:archive', attrs: ' data-id="' + rmId + '"' }) +
            P.ui.button({ label: 'Delete', variant: 'danger', full: true, action: 'routine:del', attrs: ' data-id="' + rmId + '"' }) +
            '</div>',
        };
      });
    } else if (action === 'routine:dup') {
      var dId2 = el.getAttribute('data-id');
      P.router.closeSheet();
      P.store.set(function (s) {
        var r = s.routines.find(function (x) { return x.id === dId2; });
        if (r) {
          var cp = JSON.parse(JSON.stringify(r));
          cp.id = P.uid('rout');
          cp.name = r.name + ' (Copy)';
          s.routines.push(cp);
        }
      });
    } else if (action === 'routine:archive') {
      var aId2 = el.getAttribute('data-id');
      P.router.closeSheet();
      P.store.set(function (s) {
        var r = s.routines.find(function (x) { return x.id === aId2; });
        if (r) r.archived = true;
      });
      P.router.toast('Routine archived');
    } else if (action === 'routine:del') {
      var dlId = el.getAttribute('data-id');
      P.router.closeSheet();
      P.store.set(function (s) { s.routines = s.routines.filter(function (x) { return x.id !== dlId; }); });
      P.router.toast('Routine deleted');
    } else if (action.indexOf('re:') === 0) {
      var draft = P.screens['train.routineEdit'].getDraft();
      var rIdx = parseInt(el.getAttribute('data-idx'), 10);
      if (action === 're:setsDec') draft.exercises[rIdx].sets = Math.max(1, draft.exercises[rIdx].sets - 1);
      else if (action === 're:setsInc') draft.exercises[rIdx].sets = Math.min(10, draft.exercises[rIdx].sets + 1);
      else if (action === 're:repDec') draft.exercises[rIdx].repMax = Math.max(draft.exercises[rIdx].repMin, draft.exercises[rIdx].repMax - 1);
      else if (action === 're:repInc') draft.exercises[rIdx].repMax = Math.min(30, draft.exercises[rIdx].repMax + 1);
      else if (action === 're:restDec') draft.exercises[rIdx].restSec = Math.max(15, (draft.exercises[rIdx].restSec || 90) - 15);
      else if (action === 're:restInc') draft.exercises[rIdx].restSec = Math.min(600, (draft.exercises[rIdx].restSec || 90) + 15);
      else if (action === 're:moveUp' && rIdx > 0) {
        var t = draft.exercises[rIdx]; draft.exercises[rIdx] = draft.exercises[rIdx - 1]; draft.exercises[rIdx - 1] = t;
      } else if (action === 're:toggleSuperset') {
        var next = draft.exercises[rIdx + 1];
        if (draft.exercises[rIdx].supersetGroup && next.supersetGroup === draft.exercises[rIdx].supersetGroup) {
          next.supersetGroup = null;
          draft.exercises[rIdx].supersetGroup = null;
        } else {
          draft.exercises[rIdx].supersetGroup = 'A';
          next.supersetGroup = 'A';
        }
      } else if (action === 're:exMenu') {
        draft.exercises.splice(rIdx, 1);
      } else if (action === 're:addExercises') {
        P.screens['train.library']._state.selectedIds = [];
        pickCallback = function (ids) {
          ids.forEach(function (eid) {
            draft.exercises.push({ exerciseId: eid, sets: 3, repMin: 8, repMax: 12, restSec: P.domain.resolveRestSec(eid, null, null), supersetGroup: null });
          });
          P.router.back();
        };
        P.router.push('train.library', { mode: 'pick' });
        return;
      } else if (action === 're:save') {
        P.haptic('success');
        P.store.set(function (s) {
          var existingIdx = s.routines.findIndex(function (x) { return x.id === draft.id; });
          if (existingIdx !== -1) s.routines[existingIdx] = draft;
          else s.routines.unshift(draft);
        });
        P.screens['train.routineEdit'].setDraft(null);
        P.router.back();
        return;
      }
      P.router.render();
    } else if (action === 'prog:expandDay') {
      P.screens['train.program'].setExpandedDay(parseInt(el.getAttribute('data-idx'), 10));
      P.router.render();
    } else if (action === 'prog:customise') {
      var pcId = el.getAttribute('data-id');
      var progObj = st.programs.find(function (p) { return p.id === pcId; });
      P.haptic('success');
      P.store.set(function (s) {
        progObj.days.forEach(function (d) {
          s.routines.unshift({
            id: P.uid('rout'),
            name: progObj.name + ' · ' + d.label,
            archived: false,
            exercises: d.exercises.map(function (eid) {
              return { exerciseId: eid, sets: progObj.mode === 'linear' ? 5 : 3, repMin: progObj.mode === 'linear' ? 5 : 8, repMax: progObj.mode === 'linear' ? 5 : 12, restSec: P.domain.resolveRestSec(eid, null, null) };
            }),
          });
        });
      });
      P.screens['train.routines'].setTab('routines');
      P.router.jumpTo('train.routines');
      P.router.toast('Copied program days into My routines');
    } else if (action === 'prog:scheduleSheet') {
      var psId = el.getAttribute('data-id');
      P.router.sheet(function () {
        var ap = P.store.get().activeProgram || { scheduleKind: 'weekdays', weekdays: [1, 3, 5] };
        var dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        return {
          title: 'Schedule program',
          html:
            '<div class="stack-12">' +
            P.ui.segmented({ options: [{ label: 'Weekdays', value: 'weekdays' }, { label: 'Rotation', value: 'rotation' }], value: ap.scheduleKind, action: 'prog:schedKind' }) +
            (ap.scheduleKind === 'weekdays'
              ? '<div class="chip-row">' + dayLabels.map(function (dl, di) {
                  return P.ui.chip({ label: dl, active: (ap.weekdays || []).indexOf(di) !== -1, action: 'prog:toggleWeekday', attrs: ' data-day="' + di + '"', hit: true });
                }).join('') + '</div>'
              : '<div class="t-body-sm muted">Advances through program days in order whenever you train.</div>') +
            P.ui.button({ label: 'Start program', variant: 'training', full: true, action: 'prog:start', attrs: ' data-id="' + psId + '"' }) +
            '</div>',
        };
      });
    } else if (action === 'prog:schedKind') {
      P.store.set(function (s) {
        if (!s.activeProgram) s.activeProgram = { programId: 'prog_fb_beg', scheduleKind: 'weekdays', weekdays: [1, 3, 5], rotationIndex: 0, weekNumber: 1 };
        s.activeProgram.scheduleKind = el.getAttribute('data-val');
      });
    } else if (action === 'prog:toggleWeekday') {
      var wd = parseInt(el.getAttribute('data-day'), 10);
      P.store.set(function (s) {
        if (!s.activeProgram) s.activeProgram = { programId: 'prog_fb_beg', scheduleKind: 'weekdays', weekdays: [1, 3, 5], rotationIndex: 0, weekNumber: 1 };
        var idxW = s.activeProgram.weekdays.indexOf(wd);
        if (idxW === -1) s.activeProgram.weekdays.push(wd);
        else if (s.activeProgram.weekdays.length > 1) s.activeProgram.weekdays.splice(idxW, 1);
      });
    } else if (action === 'prog:start') {
      var pStartId = el.getAttribute('data-id');
      P.haptic('success');
      P.store.set(function (s) {
        var prevKind = (s.activeProgram && s.activeProgram.scheduleKind) || 'weekdays';
        var prevDays = (s.activeProgram && s.activeProgram.weekdays) || [1, 3, 5];
        s.activeProgram = { programId: pStartId, scheduleKind: prevKind, weekdays: prevDays, rotationIndex: 0, weekNumber: 1 };
      });
      P.router.closeSheet();
      P.router.jumpTo('train');
      P.router.toast('Program activated');
    }

    // History & Session Detail
    else if (action === 'hist:filter') {
      P.screens['train.history'].setFilter(el.getAttribute('data-val'));
      P.router.render();
    } else if (action === 'session:menu') {
      var smId = el.getAttribute('data-id');
      P.router.sheet(function () {
        return {
          title: 'Session actions',
          html: '<div class="stack-12">' +
            P.ui.button({ label: 'Edit sets', variant: 'secondary', full: true, action: 'session:enterEdit', attrs: ' data-id="' + smId + '"' }) +
            P.ui.button({ label: 'Save as routine', variant: 'secondary', full: true, action: 'session:saveAsRoutine', attrs: ' data-id="' + smId + '"' }) +
            P.ui.button({ label: 'Delete workout', variant: 'danger', full: true, action: 'session:del', attrs: ' data-id="' + smId + '"' }) +
            '</div>',
        };
      });
    } else if (action === 'session:enterEdit') {
      P.screens['train.session'].setEditing(el.getAttribute('data-id'));
      P.router.closeSheet();
    } else if (action === 'session:editVal') {
      var seId = el.getAttribute('data-id'), seEx = el.getAttribute('data-ex'), seSi = parseInt(el.getAttribute('data-si'), 10), seField = el.getAttribute('data-field');
      var seObj = st.history.find(function (h) { return h.id === seId; });
      var seExObj = seObj.exercises.find(function (x) { return x.exerciseId === seEx; });
      P.components.openKeypad({
        exercise: seExObj,
        set: seExObj.sets[seSi],
        setNum: seSi + 1,
        field: seField,
        onCommit: function (f, v) {
          P.store.set(function (s) {
            var h = s.history.find(function (x) { return x.id === seId; });
            var exR = h.exercises.find(function (x) { return x.exerciseId === seEx; });
            exR.sets[seSi][f] = v;
          });
        },
      });
    } else if (action === 'session:saveEdit') {
      var svId = el.getAttribute('data-id');
      P.screens['train.session'].setEditing(null);
      P.store.set(function (s) {
        var h = s.history.find(function (x) { return x.id === svId; });
        if (h) h.kcal = P.domain.estimateSessionKcal(h, s.today.weightKg).countedKcal;
      });
      P.router.toast('Session updated & PRs recalculated');
    } else if (action === 'session:repeat') {
      var rpId = el.getAttribute('data-id');
      var rpObj = st.history.find(function (h) { return h.id === rpId; });
      if (rpObj) {
        P.store.set(function () {
          P.domain.startWorkoutWithExercises(rpObj.name, rpObj.exercises.map(function (e) { return e.exerciseId; }));
        });
      }
    } else if (action === 'session:saveAsRoutine') {
      var srId = el.getAttribute('data-id');
      var srObj = st.history.find(function (h) { return h.id === srId; });
      if (srObj) {
        P.haptic('success');
        P.store.set(function (s) {
          s.routines.unshift({
            id: P.uid('rout'),
            name: srObj.name,
            archived: false,
            exercises: srObj.exercises.map(function (e) {
              return { exerciseId: e.exerciseId, sets: e.sets.length, repMin: 8, repMax: 12, restSec: P.domain.resolveRestSec(e.exerciseId, null, null) };
            }),
          });
        });
        P.router.closeSheet();
        P.router.toast('Saved "' + srObj.name + '" to routines');
      }
    } else if (action === 'session:del') {
      var delSid = el.getAttribute('data-id');
      var removedSess = null;
      P.router.closeSheet();
      P.store.set(function (s) {
        var idx = s.history.findIndex(function (h) { return h.id === delSid; });
        if (idx !== -1) {
          removedSess = s.history.splice(idx, 1)[0];
        }
      });
      P.router.back();
      if (removedSess) {
        P.router.toast('Workout deleted', 'Undo', function () {
          P.store.set(function (s) { s.history.unshift(removedSess); });
        });
      }
    }

    // Progress & Muscles
    else if (action === 'prog:range') {
      P.screens['train.progress'].setRange(el.getAttribute('data-val'));
      P.router.render();
    } else if (action === 'ep:metric') {
      P.screens['train.exerciseProgress'].setMetric(el.getAttribute('data-val'));
      P.router.render();
    } else if (action === 'muscles:days') {
      P.screens['train.muscles'].setDays(parseInt(el.getAttribute('data-val'), 10));
      P.router.render();
    } else if (action === 'muscles:side') {
      P.screens['train.muscles'].setSide(el.getAttribute('data-val'));
      P.router.render();
    } else if (action === 'muscles:info') {
      var ms = el.getAttribute('data-muscle');
      var info = P.domain.muscleStats(st.history, 7).find(function (m) { return m.id === ms; });
      if (info) {
        P.router.sheet(function () {
          return {
            title: info.label,
            html: '<div class="stack-12">' +
              '<div class="row-between"><span class="t-body">Sets this week</span><span class="t-h3 tnum">' + info.sets + ' / ' + info.target + '</span></div>' +
              '<div class="row-between"><span class="t-body">Last trained</span><span class="t-label">' + (info.lastDays == null ? 'Not yet' : info.lastDays === 0 ? 'Today' : info.lastDays + ' days ago') + '</span></div>' +
              (info.topExercises.length ? '<div class="t-label mt-4">Top exercises</div><div class="t-body-sm muted">' + info.topExercises.join(', ') + '</div>' : '') +
              P.ui.button({ label: 'Browse ' + info.label + ' exercises', variant: 'training', full: true, action: 'muscles:browse', attrs: ' data-muscle="' + ms + '"' }) +
              '</div>',
          };
        });
      }
    } else if (action === 'muscles:browse') {
      var mb = el.getAttribute('data-muscle');
      P.router.closeSheet();
      P.router.push('train.library', { muscles: [mb] });
    }

    // Settings, Gyms, Tools, Custom Exercise, Licences
    else if (action === 'settings:units') {
      P.store.set(function (s) { s.settings.units = el.getAttribute('data-val'); });
    } else if (action === 'set:compRestDec') {
      P.store.set(function (s) { s.settings.defaultRestCompound = Math.max(30, s.settings.defaultRestCompound - 15); });
    } else if (action === 'set:compRestInc') {
      P.store.set(function (s) { s.settings.defaultRestCompound = Math.min(300, s.settings.defaultRestCompound + 15); });
    } else if (action === 'set:isoRestDec') {
      P.store.set(function (s) { s.settings.defaultRestIsolation = Math.max(30, s.settings.defaultRestIsolation - 15); });
    } else if (action === 'set:isoRestInc') {
      P.store.set(function (s) { s.settings.defaultRestIsolation = Math.min(300, s.settings.defaultRestIsolation + 15); });
    } else if (action === 'set:stepDec') {
      P.store.set(function (s) { s.settings.weightStepKg = Math.max(0.5, s.settings.weightStepKg - 0.5); });
    } else if (action === 'set:stepInc') {
      P.store.set(function (s) { s.settings.weightStepKg = Math.min(5, s.settings.weightStepKg + 0.5); });
    } else if (action === 'set:goalDec') {
      P.store.set(function (s) { s.settings.weeklyGoal = Math.max(1, s.settings.weeklyGoal - 1); });
    } else if (action === 'set:goalInc') {
      P.store.set(function (s) { s.settings.weeklyGoal = Math.min(7, s.settings.weeklyGoal + 1); });
    } else if (action === 'set:rpeMode') {
      P.store.set(function (s) { s.settings.rpeMode = el.getAttribute('data-val'); });
    } else if (action === 'set:toggle') {
      var tk = el.getAttribute('data-key');
      P.store.set(function (s) { s.settings[tk] = !s.settings[tk]; });
    } else if (action === 'gym:activate') {
      P.haptic('selection');
      P.store.set(function (s) { s.activeGymId = el.getAttribute('data-id'); });
    } else if (action === 'gym:edit') {
      P.screens['train.gymEdit'].setDraft(null);
      P.router.push('train.gymEdit', { id: el.getAttribute('data-id') });
    } else if (action === 'gym:newSheet') {
      P.router.sheet(function () {
        return {
          title: 'Choose gym preset',
          html: '<div class="stack-12">' +
            ['Commercial gym', 'Home: dumbbells', 'Bodyweight only', 'Custom'].map(function (p) {
              return P.ui.button({ label: p, variant: 'secondary', full: true, action: 'gym:createPreset', attrs: ' data-preset="' + p + '"' });
            }).join('') +
            '</div>',
        };
      });
    } else if (action === 'gym:createPreset') {
      var prName = el.getAttribute('data-preset');
      var eqs = prName === 'Commercial gym'
        ? ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Kettlebell', 'Bodyweight', 'Cardio']
        : prName === 'Home: dumbbells'
          ? ['Dumbbell', 'Bodyweight']
          : ['Bodyweight'];
      var newG = {
        id: P.uid('gym'), name: prName, preset: prName, equipment: eqs, barKg: 20,
        plates: { '25': 2, '20': 4, '15': 2, '10': 4, '5': 4, '2.5': 4, '1.25': 4 },
      };
      P.store.set(function (s) { s.gyms.push(newG); s.activeGymId = newG.id; });
      P.router.closeSheet();
      P.screens['train.gymEdit'].setDraft(null);
      P.router.push('train.gymEdit', { id: newG.id });
    } else if (action.indexOf('ge:') === 0) {
      var gd = P.screens['train.gymEdit'].getDraft();
      if (action === 'ge:toggleEq') {
        var eqV = el.getAttribute('data-eq');
        var ei2 = gd.equipment.indexOf(eqV);
        if (ei2 === -1) gd.equipment.push(eqV); else gd.equipment.splice(ei2, 1);
      } else if (action === 'ge:bar') {
        gd.barKg = parseInt(el.getAttribute('data-bar'), 10);
      } else if (action === 'ge:plateDec' || action === 'ge:plateInc') {
        var szK = el.getAttribute('data-sz');
        gd.plates = gd.plates || {};
        var curP = gd.plates[szK] || 0;
        gd.plates[szK] = action === 'ge:plateInc' ? Math.min(12, curP + 1) : Math.max(0, curP - 1);
      } else if (action === 'ge:save') {
        P.haptic('success');
        P.store.set(function (s) {
          var idxG = s.gyms.findIndex(function (g) { return g.id === gd.id; });
          if (idxG !== -1) s.gyms[idxG] = gd;
        });
        P.screens['train.gymEdit'].setDraft(null);
        P.router.back();
        return;
      }
      P.router.render();
    } else if (action === 'tools:open') {
      P.router.closeSheet();
      P.router.push('train.tools', { tool: el.getAttribute('data-tool'), w: el.getAttribute('data-w') });
    } else if (action === 'tools:tab') {
      P.screens['train.tools'].setTool(el.getAttribute('data-tool'));
      P.router.render();
    } else if (action.indexOf('tool:') === 0) {
      var ts = P.screens['train.tools']._state;
      if (action === 'tool:plateDec') ts.plateTargetKg = Math.max(20, ts.plateTargetKg - 2.5);
      else if (action === 'tool:plateInc') ts.plateTargetKg += 2.5;
      else if (action === 'tool:wuDec') ts.warmupWorkingKg = Math.max(20, ts.warmupWorkingKg - 5);
      else if (action === 'tool:wuInc') ts.warmupWorkingKg += 5;
      else if (action === 'tool:1rmWDec') ts.oneRmWeightKg = Math.max(10, ts.oneRmWeightKg - 2.5);
      else if (action === 'tool:1rmWInc') ts.oneRmWeightKg += 2.5;
      else if (action === 'tool:1rmRDec') ts.oneRmReps = Math.max(1, ts.oneRmReps - 1);
      else if (action === 'tool:1rmRInc') ts.oneRmReps = Math.min(12, ts.oneRmReps + 1);
      else if (action === 'tool:1rmRpeDec') ts.oneRmRpe = Math.max(6.5, ts.oneRmRpe - 0.5);
      else if (action === 'tool:1rmRpeInc') ts.oneRmRpe = Math.min(10, ts.oneRmRpe + 0.5);
      else if (action === 'tool:rpeE1Dec') ts.rpeE1rmKg = Math.max(20, ts.rpeE1rmKg - 5);
      else if (action === 'tool:rpeE1Inc') ts.rpeE1rmKg += 5;
      else if (action === 'tool:rpeRepDec') ts.rpeReps = Math.max(1, ts.rpeReps - 1);
      else if (action === 'tool:rpeRepInc') ts.rpeReps = Math.min(12, ts.rpeReps + 1);
      else if (action === 'tool:rpeValDec') ts.rpeVal = Math.max(6.5, ts.rpeVal - 0.5);
      else if (action === 'tool:rpeValInc') ts.rpeVal = Math.min(10, ts.rpeVal + 0.5);
      else if (action === 'tool:addWarmupsToLive') {
        var gymT = st.gyms.find(function (g) { return g.id === st.activeGymId; }) || st.gyms[0];
        var wuRows = P.domain.warmup(ts.warmupWorkingKg, gymT).map(function (r) {
          return { id: P.uid('wu'), kind: 'W', weightKg: r.weightKg, reps: r.reps, done: false };
        });
        P.store.set(function (s) {
          var activeEx = s.live.exercises[s.live.activeExerciseIndex || 0];
          if (activeEx) activeEx.sets = wuRows.concat(activeEx.sets);
        });
        P.router.toast('Added warm-up sets to workout');
        return;
      }
      P.haptic('selection');
      P.router.render();
    } else if (action.indexOf('cex:') === 0) {
      var cd = P.screens['train.customExercise']._draft;
      if (action === 'cex:type') cd.type = el.getAttribute('data-val');
      else if (action === 'cex:muscle') cd.primary = el.getAttribute('data-m');
      else if (action === 'cex:eq') cd.equipment = el.getAttribute('data-eq');
      else if (action === 'cex:save') {
        if (!cd.name.trim()) return;
        P.haptic('success');
        var newEx = {
          id: P.uid('cex'), slug: 'custom', name: cd.name.trim(), exerciseType: cd.type,
          equipment: cd.equipment, primaryMuscle: cd.primary, secondaryMuscles: [],
          level: 'Beginner', isCompound: true, defaultRestSec: 120, met: 5.0,
          aliases: [], steps: ['Perform with controlled tempo and full range of motion.'], cues: [],
        };
        P.store.set(function (s) { s.customExercises.unshift(newEx); });
        cd.name = '';
        P.router.back();
        P.router.toast('Created custom exercise');
        return;
      }
      P.router.render();
    } else if (action === 'lic:toggle') {
      P.screens['train.licences'].toggleCredits();
      P.router.render();
    }

    // Debug panel
    else if (action === 'debug:collapse') {
      P.debug.toggleCollapse();
    } else if (action === 'debug:activity') {
      var actLvl = el.getAttribute('data-val');
      P.store.set(function (s) {
        s.profile.activityLevel = actLvl;
        s.profile.activityMultiplier = actLvl === 'sedentary' ? 1.2 : 1.55;
        s.settings.addWorkoutKcalToBudget = P.domain.isWorkoutAddBackDefaultOn(actLvl);
      });
    } else if (action === 'debug:stepsSource') {
      P.store.set(function (s) {
        s.today.stepsSource = s.today.stepsSource === 'health_connect' ? 'manual' : 'health_connect';
      });
    } else if (action === 'debug:art') {
      P.store.set(function (s) { s.debug.art = el.getAttribute('data-val'); });
    } else if (action === 'debug:reducedMotion') {
      P.store.set(function (s) { s.debug.reducedMotion = !s.debug.reducedMotion; });
    } else if (action === 'debug:force') {
      var fVal = el.getAttribute('data-val');
      P.store.set(function (s) { s.debug.forceState = fVal === 'none' ? null : fVal; });
    } else if (action === 'debug:clearForce') {
      P.store.set(function (s) { s.debug.forceState = null; });
    } else if (action === 'debug:offline') {
      P.store.set(function (s) { s.debug.offline = !s.debug.offline; });
    } else if (action === 'debug:restSpeed') {
      P.store.set(function (s) { s.debug.restSpeed = s.debug.restSpeed === 10 ? 1 : 10; });
    } else if (action === 'debug:kill') {
      P.store.simulateKill();
    } else if (action === 'debug:oldDraft') {
      P.store.simulateOldDraft();
    } else if (action === 'debug:emptyUser') {
      P.store.newEmptyUser();
    } else if (action === 'debug:reset') {
      P.store.reset();
    }
  }

  document.addEventListener('click', function (ev) {
    var target = ev.target && ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!target) return;
    var action = target.getAttribute('data-action');
    if (action) handleAction(action, target, ev);
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && P.router) P.router.back();
  });

  window.addEventListener('DOMContentLoaded', function () {
    P.store.init();
    var sb = document.getElementById('sb-icons');
    if (sb) sb.innerHTML = P.icon('wifi', 13) + P.icon('battery-full', 15);
    P.router.render();
  });
})(window.P = window.P || {});
