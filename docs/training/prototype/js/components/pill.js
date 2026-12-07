(function (P) {
  function calcElapsedSec(live) {
    if (!live) return 0;
    if (live.backdated) return live.elapsedBeforeSec || 0;
    var base = live.elapsedBeforeSec || 0;
    if (live.paused || !live.runningSince) return base;
    return base + Math.max(0, Math.floor((Date.now() - live.runningSince) / 1000));
  }

  function calcRestRem(live) {
    if (!live || !live.restEndsAt) return 0;
    var speed = (P.store.get().debug && P.store.get().debug.restSpeed) || 1;
    var msLeft = live.restEndsAt - Date.now();
    return Math.max(0, Math.ceil((msLeft * speed) / 1000));
  }

  P.components.pill = function (live) {
    if (!live) return '';
    var st = P.store.get();
    var ageHours = (Date.now() - (live.startedAt || Date.now())) / 3600000;
    var elapsed = calcElapsedSec(live);
    var rem = calcRestRem(live);
    var label = ageHours > 6 ? 'Resume workout?' : live.name;
    return (
      '<button type="button" class="active-pill" data-action="live:expand" aria-label="Resume active workout">' +
      '<div class="row gap-10" style="min-width:0;">' +
      '<span class="pulse-dot"></span>' +
      '<span class="t-label" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + P.esc(label) + '</span>' +
      '</div>' +
      '<div class="row gap-6 tnum t-label" style="flex-shrink:0;">' +
      '<span id="pill-elapsed">' + P.fmt.mmss(elapsed) + '</span>' +
      (rem > 0 ? '<span id="pill-rest" style="color:var(--training-light);">· Rest ' + P.fmt.mmss(rem) + '</span>' : '') +
      '</div>' +
      '</button>'
    );
  };

  P.components.mountPill = function () {
    var iv = setInterval(function () {
      var st = P.store.get();
      if (!st.live || !st.live.minimized) return;
      var el = document.getElementById('pill-elapsed');
      if (el) el.textContent = P.fmt.mmss(calcElapsedSec(st.live));
      var rl = document.getElementById('pill-rest');
      if (rl && st.live.restEndsAt) {
        var speed = st.debug.restSpeed || 1;
        var msLeft = st.live.restEndsAt - Date.now();
        var sec = Math.max(0, Math.ceil((msLeft * speed) / 1000));
        rl.textContent = sec > 0 ? '· Rest ' + P.fmt.mmss(sec) : '· Rest done';
      }
    }, 500);
    return function () { clearInterval(iv); };
  };
})(window.P = window.P || {});
