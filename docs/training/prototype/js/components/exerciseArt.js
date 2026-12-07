(function (P) {
  var EQUIP_ICONS = {
    Barbell: 'barbell-outline',
    Dumbbell: 'barbell-outline',
    Cable: 'git-pull-request-outline',
    Machine: 'cog-outline',
    Kettlebell: 'fitness-outline',
    Bodyweight: 'body-outline',
    Cardio: 'walk-outline',
  };

  P.components.exerciseArt = function (exercise, size, opts) {
    var sz = size || 56;
    var st = P.store.get();
    var slug = typeof exercise === 'string' ? exercise : (exercise && (exercise.slug || exercise.id));
    var eq = typeof exercise === 'object' && exercise ? exercise.equipment : 'Barbell';
    var frames = P.ART && P.ART[slug];
    var useWg = st.debug.art !== 'glyph' && frames && frames.length >= 3;
    var animate = !(opts && opts.static) && !st.debug.reducedMotion;

    if (!useWg) {
      var ico = EQUIP_ICONS[eq] || 'barbell-outline';
      var glyphSz = sz >= 140 ? 48 : sz >= 80 ? 34 : 24;
      return (
        '<div class="ex-art-box fallback" style="width:' + sz + 'px;height:' + sz + 'px;" aria-label="' + P.esc(slug || 'exercise') + '">' +
        P.icon(ico, glyphSz) +
        '</div>'
      );
    }

    if (!animate) {
      return (
        '<div class="ex-art-box" style="width:' + sz + 'px;height:' + sz + 'px;">' +
        '<svg class="ex-art-svg" viewBox="0 0 512 512" aria-hidden="true"><path fill-rule="evenodd" d="' + frames[0] + '"/></svg>' +
        '</div>'
      );
    }

    return (
      '<div class="ex-art-box" style="width:' + sz + 'px;height:' + sz + 'px;">' +
      '<svg class="ex-art-svg ex-art-f1" viewBox="0 0 512 512" aria-hidden="true"><path fill-rule="evenodd" d="' + frames[0] + '"/></svg>' +
      '<svg class="ex-art-svg ex-art-f2" viewBox="0 0 512 512" aria-hidden="true"><path fill-rule="evenodd" d="' + frames[1] + '"/></svg>' +
      '<svg class="ex-art-svg ex-art-f3" viewBox="0 0 512 512" aria-hidden="true"><path fill-rule="evenodd" d="' + frames[2] + '"/></svg>' +
      '</div>'
    );
  };
})(window.P = window.P || {});
