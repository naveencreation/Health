/* App glue: scenario switching and placeholder routes for screens in later passes. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data;

  /** Reset all in-memory state to a named scenario and land on a route. */
  P2.enterScenario = function (name, route) {
    P2.sheet.closeAll(true);
    Dt.scenario(name);
    P2.go(route || 'home', {}, { anim: 'fade' });
  };

  /** Placeholder page used by registry entries that are "coming next". */
  P2.routes.soonpage = {
    chrome: 'tab',
    render: function (p) {
      return '<div class="soon"><div class="ico">' + P2.icon(p.icon || 'time-outline', 30) + '</div><h2>' + P2.esc(p.title || 'Coming next') + '</h2>' +
        '<p>' + P2.esc(p.text || 'This screen is queued for the next build pass. The GymMane reference is on the left.') + '</p></div>';
    },
  };
})();
