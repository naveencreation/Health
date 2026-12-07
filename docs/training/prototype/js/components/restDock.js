(function (P) {
  P.components.startRest = function (durationSec, exName, setLabel) {
    var st = P.store.get();
    if (!st.live || st.live.backdated) return;
    var sec = Math.max(5, Math.min(600, Math.round(durationSec || 90)));
    var speed = (st.debug && st.debug.restSpeed) || 1;
    st.live.restDuration = sec;
    st.live.restEndsAt = Date.now() + Math.round((sec * 1000) / speed);
    st.live.restDoneAt = null;
    st.live.restExerciseName = exName || '';
    st.live.restSetLabel = setLabel || '';
  };

  P.components.adjustRest = function (deltaSec) {
    var st = P.store.get();
    if (!st.live || !st.live.restEndsAt) return;
    var speed = (st.debug && st.debug.restSpeed) || 1;
    var msLeft = Math.max(0, st.live.restEndsAt - Date.now());
    var curRealSec = Math.round((msLeft * speed) / 1000);
    var nextSec = Math.max(5, Math.min(600, curRealSec + deltaSec));
    st.live.restDuration = Math.max(st.live.restDuration || nextSec, nextSec);
    st.live.restEndsAt = Date.now() + Math.round((nextSec * 1000) / speed);
  };

  P.components.restDock = function (live) {
    if (!live || (!live.restEndsAt && !live.restDoneAt)) return '';
    var speed = (P.store.get().debug && P.store.get().debug.restSpeed) || 1;
    var now = Date.now();
    if (live.restDoneAt && now - live.restDoneAt < 5000) {
      return (
        '<div class="rest-dock done" role="status" aria-live="polite">' +
        '<div class="row-between">' +
        '<div class="row gap-8" style="color:var(--protein-dark);font-weight:700;">' +
        P.icon('checkmark-circle', 20) +
        '<span>Rest done · ' + P.esc(live.restSetLabel || 'Next set ready') + '</span>' +
        '</div>' +
        '<button type="button" class="chip" data-action="rest:skip">Dismiss</button>' +
        '</div></div>'
      );
    }
    if (!live.restEndsAt) return '';
    var msLeft = Math.max(0, live.restEndsAt - now);
    var remDisplaySec = Math.max(0, Math.ceil((msLeft * speed) / 1000));
    var total = Math.max(1, live.restDuration || 90);
    var pct = Math.max(0, Math.min(100, (remDisplaySec / total) * 100));

    return (
      '<div class="rest-dock">' +
      '<div class="rest-track"><div class="rest-fill" id="rest-fill" style="width:' + pct.toFixed(1) + '%;"></div></div>' +
      '<div class="row-between">' +
      '<button type="button" class="row gap-8" style="min-height:44px;" data-action="rest:openSheet">' +
      P.icon('timer-outline', 20) +
      '<span class="t-macro tnum" id="rest-clock">' + P.fmt.mmss(remDisplaySec) + '</span>' +
      (speed > 1 ? '<span class="chip tone-training" style="min-height:22px;padding:1px 6px;font-size:10px;">×' + speed + '</span>' : '') +
      '</button>' +
      '<div class="row gap-6">' +
      '<button type="button" class="btn btn-ghost btn-sm" style="min-width:52px;" data-action="rest:minus">−15</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" style="min-width:52px;" data-action="rest:plus">+15</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="rest:skip">Skip</button>' +
      '</div></div></div>'
    );
  };

  P.components.openRestSheet = function () {
    P.router.sheet(function () {
      var st = P.store.get();
      var live = st.live;
      if (!live || !live.restEndsAt) return { title: 'Rest Timer', html: '<div class="t-body muted">No active rest timer.</div>' };
      var speed = (st.debug && st.debug.restSpeed) || 1;
      var msLeft = Math.max(0, live.restEndsAt - Date.now());
      var rem = Math.max(0, Math.ceil((msLeft * speed) / 1000));
      var total = Math.max(1, live.restDuration || 90);
      var pct = Math.round((rem / total) * 100);
      return {
        title: 'Rest Timer',
        html:
          '<div style="display:flex;flex-direction:column;align-items:center;padding:12px 0;">' +
          P.components.ringChart(pct, 168, 12, 'var(--training)', '<div class="t-hero tnum" id="rest-sheet-clock">' + P.fmt.mmss(rem) + '</div><div class="t-body-sm muted">' + P.esc(live.restSetLabel || 'Resting') + '</div>') +
          '<div class="t-body muted mt-12">' + P.esc(live.restExerciseName || '') + '</div>' +
          '<div class="row gap-10 mt-16" style="width:100%;">' +
          '<button type="button" class="btn btn-ghost btn-md" style="flex:1;" data-action="rest:minus">−15 s</button>' +
          '<button type="button" class="btn btn-ghost btn-md" style="flex:1;" data-action="rest:plus">+15 s</button>' +
          '<button type="button" class="btn btn-training btn-md" style="flex:1;" data-action="rest:skip">Skip</button>' +
          '</div></div>',
      };
    });
  };
})(window.P = window.P || {});
