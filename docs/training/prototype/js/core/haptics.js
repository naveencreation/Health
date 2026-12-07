(function (P) {
  var tickTimer = null;
  P.haptic = function (kind) {
    console.log('[Haptic]', kind);
    var el = document.getElementById('haptic-tick');
    if (!el) return;
    el.textContent = kind;
    el.classList.add('show');
    if (tickTimer) clearTimeout(tickTimer);
    tickTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 520);
  };
})(window.P = window.P || {});
