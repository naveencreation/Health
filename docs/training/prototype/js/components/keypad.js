(function (P) {
  var kpState = null;

  function formatDisplay(valStr, field, units) {
    if (field === 'durationSec') return P.fmt.mmss(Number(valStr) || 0);
    if (field === 'weightKg') return (valStr || '0') + ' ' + units;
    if (field === 'distanceKm') return (valStr || '0') + ' km';
    return (valStr || '0') + ' reps';
  }

  function recentValuesFor(exerciseId, field) {
    var st = P.store.get();
    var seen = {};
    var out = [];
    (st.history || []).forEach(function (sess) {
      var ex = (sess.exercises || []).find(function (e) { return e.exerciseId === exerciseId; });
      if (!ex) return;
      (ex.sets || []).forEach(function (s) {
        if (!s.done) return;
        var v = field === 'weightKg' ? s.weightKg : field === 'reps' ? s.reps : s.durationSec;
        if (v != null && v !== '' && !seen[v]) {
          seen[v] = true;
          out.push(v);
        }
      });
    });
    return out.slice(0, 3);
  }

  P.components.openKeypad = function (params) {
    var st = P.store.get();
    var ex = params.exercise;
    var set = params.set;
    var field = params.field || 'weightKg';
    var u = st.settings.units || 'kg';

    var initial = '';
    if (field === 'weightKg') {
      initial = set.weightKg !== '' && set.weightKg != null ? P.fmt.wNum(set.weightKg, u) : '0';
    } else if (field === 'reps') {
      initial = set.reps !== '' && set.reps != null ? String(set.reps) : '10';
    } else if (field === 'durationSec') {
      initial = String(set.durationSec || 45);
    } else if (field === 'distanceKm') {
      initial = String(set.distanceKm || 1.0);
    }

    kpState = {
      exUid: ex.uid,
      exerciseId: ex.exerciseId,
      exerciseName: ex.name,
      equipment: (P.domain.getExercise(ex.exerciseId) || {}).equipment || 'Barbell',
      setId: set.id,
      setNum: params.setNum || 1,
      field: field,
      valStr: initial,
      fresh: true,
      onCommit: params.onCommit,
    };

    P.router.sheet(function () {
      return renderKeypadSheet();
    });
  };

  function renderKeypadSheet() {
    var st = P.store.get();
    var u = st.settings.units || 'kg';
    var gym = (st.gyms || []).find(function (g) { return g.id === st.activeGymId; }) || st.gyms[0];
    var fieldLabel = kpState.field === 'weightKg' ? 'Weight' : kpState.field === 'reps' ? 'Reps' : kpState.field === 'durationSec' ? 'Seconds' : 'Distance (km)';

    var steps = kpState.field === 'weightKg'
      ? (u === 'lb' ? [-5, -2.5, 2.5, 5] : [-2.5, -1.25, 1.25, 2.5])
      : kpState.field === 'durationSec'
        ? [-30, -15, 15, 30]
        : [-2, -1, 1, 2];

    var recents = recentValuesFor(kpState.exerciseId, kpState.field);
    var recentsHtml = recents.length
      ? '<div class="row gap-8 mt-12" style="flex-wrap:wrap;"><span class="t-body-sm muted">Recent:</span>' +
        recents.map(function (v) {
          var disp = kpState.field === 'weightKg' ? P.fmt.w(v, u) : kpState.field === 'durationSec' ? P.fmt.mmss(v) : String(v);
          var rawDisp = kpState.field === 'weightKg' ? P.fmt.wNum(v, u) : String(v);
          return '<button type="button" class="chip" data-action="kp:preset" data-val="' + P.esc(rawDisp) + '">' + P.esc(disp) + '</button>';
        }).join('') +
        '</div>'
      : '';

    var plateHtml = '';
    if (kpState.field === 'weightKg' && kpState.equipment === 'Barbell') {
      var kgVal = P.fmt.toKg(kpState.valStr, u);
      plateHtml = '<div class="mt-12" style="padding:10px 12px;border-radius:10px;background:var(--surface-low);border:1px solid var(--border);">' +
        P.components.plateStrip(kgVal, gym) +
        '</div>';
    }

    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'];

    return {
      title: kpState.exerciseName + ' · Set ' + kpState.setNum + ' · ' + fieldLabel,
      html:
        '<div style="text-align:center;padding:6px 0 10px;">' +
        '<div class="t-hero tnum" id="kp-display">' + P.esc(formatDisplay(kpState.valStr, kpState.field, u)) + '<span style="color:var(--training);">|</span></div>' +
        '</div>' +
        '<div class="row gap-8 mt-8">' +
        steps.map(function (d) {
          var lbl = (d > 0 ? '+' : '') + d;
          return '<button type="button" class="btn btn-ghost btn-sm" style="flex:1;" data-action="kp:step" data-delta="' + d + '">' + lbl + '</button>';
        }).join('') +
        '</div>' +
        recentsHtml +
        plateHtml +
        '<div class="keypad-grid mt-12">' +
        keys.map(function (k) {
          var lbl = k === 'del' ? P.icon('backspace-outline', 22) : k;
          return '<button type="button" class="keypad-key tnum" data-action="kp:key" data-key="' + k + '">' + lbl + '</button>';
        }).join('') +
        '</div>' +
        '<div class="row gap-10 mt-16">' +
        (kpState.field === 'weightKg'
          ? P.ui.button({ label: 'Next → Reps', variant: 'secondary', size: 'md', action: 'kp:next', attrs: ' style="flex:1;"' })
          : '') +
        P.ui.button({ label: 'Done', variant: 'training', size: 'md', action: 'kp:done', attrs: ' style="flex:1;"' }) +
        '</div>',
    };
  }

  function applyValue(closeAfter) {
    if (!kpState) return;
    var u = P.store.get().settings.units || 'kg';
    var num = parseFloat(kpState.valStr);
    if (isNaN(num) || num < 0) num = 0;
    if (kpState.field === 'weightKg') {
      var kg = P.fmt.toKg(num, u);
      if (kg > 700) {
        kg = 700;
        P.haptic('error');
        P.router.toast('Capped at maximum 700 kg');
      }
      kpState.onCommit('weightKg', kg);
    } else if (kpState.field === 'reps') {
      var r = Math.round(num);
      if (r > 100) {
        r = 100;
        P.haptic('error');
        P.router.toast('Capped at 100 reps');
      }
      kpState.onCommit('reps', r);
    } else if (kpState.field === 'durationSec') {
      kpState.onCommit('durationSec', Math.round(num));
    } else if (kpState.field === 'distanceKm') {
      kpState.onCommit('distanceKm', Math.round(num * 100) / 100);
    }
    if (closeAfter) {
      kpState = null;
      P.router.closeSheet();
    }
  }

  P.components.keypadAction = function (action, el) {
    if (!kpState) return;
    if (action === 'kp:key') {
      var k = el.getAttribute('data-key');
      P.haptic('selection');
      if (k === 'del') {
        kpState.valStr = kpState.valStr.length > 1 ? kpState.valStr.slice(0, -1) : '0';
        kpState.fresh = false;
      } else if (k === '.') {
        if (kpState.fresh) { kpState.valStr = '0.'; kpState.fresh = false; }
        else if (kpState.valStr.indexOf('.') === -1) kpState.valStr += '.';
      } else {
        if (kpState.fresh || kpState.valStr === '0') kpState.valStr = k;
        else if (kpState.valStr.length < 6) kpState.valStr += k;
        kpState.fresh = false;
      }
      P.router.render();
    } else if (action === 'kp:step') {
      P.haptic('selection');
      var delta = parseFloat(el.getAttribute('data-delta'));
      var cur = parseFloat(kpState.valStr) || 0;
      var next = Math.max(0, Math.round((cur + delta) * 100) / 100);
      kpState.valStr = String(next);
      kpState.fresh = false;
      P.router.render();
    } else if (action === 'kp:preset') {
      P.haptic('selection');
      kpState.valStr = el.getAttribute('data-val');
      kpState.fresh = false;
      P.router.render();
    } else if (action === 'kp:next') {
      applyValue(false);
      var st = P.store.get();
      var ex = st.live && st.live.exercises.find(function (x) { return x.uid === kpState.exUid; });
      var s = ex && ex.sets.find(function (x) { return x.id === kpState.setId; });
      kpState.field = 'reps';
      kpState.valStr = s && s.reps != null && s.reps !== '' ? String(s.reps) : '10';
      kpState.fresh = true;
      P.router.render();
    } else if (action === 'kp:done') {
      applyValue(true);
    }
  };
})(window.P = window.P || {});
