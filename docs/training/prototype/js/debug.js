(function (P) {
  var collapsed = false;
  var mobileOpen = false;

  var ALL_SCREENS = [
    'today', 'train', 'train.start', 'train.library', 'train.exercise', 'train.bodymap',
    'train.live', 'train.complete', 'train.routines', 'train.routineEdit', 'train.program',
    'train.history', 'train.session', 'train.progress', 'train.exerciseProgress', 'train.muscles',
    'train.settings', 'train.gyms', 'train.gymEdit', 'train.tools', 'train.customExercise',
    'train.licences', 'nomzo', 'insights', 'profile', 'stepTracker',
  ];

  P.debug = {
    render: function () {
      var panel = document.getElementById('debug-panel');
      if (!panel) return;
      var st = P.store.get();
      var d = st.debug;
      var cur = P.router ? P.router.current().id : 'today';

      if (collapsed && window.innerWidth > 900) {
        panel.className = 'debug-panel collapsed';
        panel.innerHTML = '<button type="button" class="debug-pill active" data-action="debug:collapse">Open Debug</button>';
        return;
      }

      panel.className = 'debug-panel' + (mobileOpen ? ' mobile-open' : '');
      panel.innerHTML =
        '<div class="row-between">' +
        '<div><div class="t-label-lg">Prototype Inspector</div><div class="t-body-sm muted">Screen: ' + P.esc(cur) + ' · Option B · Indigo</div></div>' +
        '<button type="button" class="debug-pill" data-action="debug:collapse">Hide</button>' +
        '</div>' +

        '<div><div class="debug-group-title">Android Navigation &amp; Back</div><div class="debug-pills">' +
        '<button type="button" class="debug-pill" data-action="nav:back">Hardware Back (Esc)</button>' +
        '<button type="button" class="debug-pill" data-action="nav:openTrainHub">Open Training Hub</button>' +
        '</div></div>' +

        '<div><div class="debug-group-title">Calorie Model (Option C2)</div><div class="debug-pills">' +
        '<button type="button" class="debug-pill' + (st.profile.activityLevel === 'moderate' ? ' active' : '') + '" data-action="debug:activity" data-val="moderate">Moderate 1.55× (Add-back Off)</button>' +
        '<button type="button" class="debug-pill' + (st.profile.activityLevel === 'sedentary' ? ' active' : '') + '" data-action="debug:activity" data-val="sedentary">Sedentary 1.2× (Add-back On)</button>' +
        '<button type="button" class="debug-pill' + (st.today.stepsSource === 'health_connect' ? ' active' : '') + '" data-action="debug:stepsSource">Steps: ' + (st.today.stepsSource === 'health_connect' ? 'Health Connect' : 'Manual') + '</button>' +
        '</div></div>' +

        '<div><div class="debug-group-title">Exercise art &amp; motion</div><div class="debug-pills">' +
        '<button type="button" class="debug-pill' + (d.art === 'wg' ? ' active' : '') + '" data-action="debug:art" data-val="wg">Workout Guide</button>' +
        '<button type="button" class="debug-pill' + (d.art === 'glyph' ? ' active' : '') + '" data-action="debug:art" data-val="glyph">Glyph fallback</button>' +
        '<button type="button" class="debug-pill' + (d.reducedMotion ? ' active' : '') + '" data-action="debug:reducedMotion">Reduced motion</button>' +
        '</div></div>' +

        '<div><div class="debug-group-title">Force screen state &amp; rest speed</div><div class="debug-pills">' +
        [null, 'empty', 'loading', 'error'].map(function (fs) {
          return '<button type="button" class="debug-pill' + (d.forceState === fs ? ' active' : '') + '" data-action="debug:force" data-val="' + (fs || 'none') + '">' + (fs || 'normal') + '</button>';
        }).join('') +
        '<button type="button" class="debug-pill' + (d.offline ? ' active' : '') + '" data-action="debug:offline">Offline</button>' +
        '<button type="button" class="debug-pill' + (d.restSpeed === 10 ? ' active' : '') + '" data-action="debug:restSpeed">Rest ×' + d.restSpeed + '</button>' +
        '</div></div>' +

        '<div><div class="debug-group-title">Simulations</div><div class="debug-pills">' +
        '<button type="button" class="debug-pill" data-action="debug:kill">App kill &amp; relaunch</button>' +
        '<button type="button" class="debug-pill" data-action="debug:oldDraft">&gt;6h old draft</button>' +
        '<button type="button" class="debug-pill" data-action="debug:emptyUser">New user (empty)</button>' +
        '<button type="button" class="debug-pill" data-action="debug:reset">Reset sample data</button>' +
        '</div></div>' +

        '<div><div class="debug-group-title">Jump to screen</div>' +
        '<select id="debug-jump-sel" class="input-field" style="height:36px;font-size:12px;">' +
        ALL_SCREENS.map(function (s) {
          return '<option value="' + s + '"' + (cur === s ? ' selected' : '') + '>' + s + '</option>';
        }).join('') +
        '</select></div>';

      var sel = panel.querySelector('#debug-jump-sel');
      if (sel) {
        sel.onchange = function () {
          P.router.jumpTo(sel.value);
        };
      }
    },
    toggleCollapse: function () {
      if (window.innerWidth <= 900) {
        mobileOpen = !mobileOpen;
      } else {
        collapsed = !collapsed;
      }
      this.render();
    },
  };
})(window.P = window.P || {});
