(function (P) {
  /**
   * Renders a 52px live-session (or session-edit) set row.
   * Supports weight_reps, bodyweight_reps, assisted, duration, distance_duration.
   */
  P.components.setRow = function (opts) {
    var ex = opts.exercise;
    var set = opts.set;
    var idx = opts.index;
    var workNum = opts.workingNumber;
    var isActive = opts.isActive;
    var rpeMode = opts.rpeMode || 'off';
    var prHits = opts.prHits || [];
    var u = P.fmt.units();
    var type = ex.exerciseType || 'weight_reps';

    var badgeText = set.kind === 'N' ? String(workNum) : set.kind;
    var badgeCls = set.kind !== 'N' ? ' kind-' + set.kind : '';
    var rowCls = 'set-row' + (set.done ? ' done-row' : isActive ? ' active-row' : '');

    var prevLabel = '—';
    if (type === 'duration' && set.prevDurationSec) {
      prevLabel = P.fmt.mmss(set.prevDurationSec);
    } else if (set.prevWeightKg != null && set.prevReps != null) {
      prevLabel = P.fmt.wNum(set.prevWeightKg) + '×' + set.prevReps;
    } else if (set.prevReps != null) {
      prevLabel = set.prevReps + ' reps';
    }

    var col1Html = '';
    var col2Html = '';
    if (type === 'duration') {
      col1Html =
        '<button type="button" class="set-input-btn tnum" data-action="live:keypad" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '" data-field="durationSec">' +
        P.fmt.mmss(set.durationSec || 45) + '</button>';
      col2Html = '<span class="t-body-sm muted" style="text-align:center;">hold</span>';
    } else if (type === 'distance_duration') {
      col1Html =
        '<button type="button" class="set-input-btn tnum" data-action="live:keypad" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '" data-field="distanceKm">' +
        (set.distanceKm || 0.5) + ' km</button>';
      col2Html =
        '<button type="button" class="set-input-btn tnum" data-action="live:keypad" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '" data-field="durationSec">' +
        P.fmt.mmss(set.durationSec || 300) + '</button>';
    } else if (type === 'bodyweight_reps') {
      var addVal = set.weightKg ? '+' + P.fmt.wNum(set.weightKg) : '+0';
      col1Html =
        '<button type="button" class="set-input-btn tnum" data-action="live:keypad" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '" data-field="weightKg">' +
        addVal + ' ' + u + '</button>';
      col2Html =
        '<button type="button" class="set-input-btn tnum" data-action="live:keypad" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '" data-field="reps">' +
        (set.reps !== '' && set.reps != null ? set.reps : '—') + '</button>';
    } else {
      col1Html =
        '<button type="button" class="set-input-btn tnum" data-action="live:keypad" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '" data-field="weightKg">' +
        (set.weightKg !== '' && set.weightKg != null ? P.fmt.wNum(set.weightKg) : '—') + '</button>';
      col2Html =
        '<button type="button" class="set-input-btn tnum" data-action="live:keypad" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '" data-field="reps">' +
        (set.reps !== '' && set.reps != null ? set.reps : '—') + '</button>';
    }

    var prBadge = prHits.length
      ? '<span class="chip tone-warn" style="padding:2px 6px;min-height:22px;font-size:11px;">' + P.icon('trophy', 12) + ' PR</span>'
      : '';

    var rpePill = '';
    if (rpeMode !== 'off' && set.done) {
      var rpeTxt = set.rpe ? (rpeMode === 'rir' ? 'RIR ' + P.domain.rpeToRir(set.rpe) : 'RPE ' + set.rpe) : (rpeMode === 'rir' ? '+ RIR' : '+ RPE');
      rpePill =
        '<button type="button" class="chip' + (set.rpe ? ' tone-training' : ' tone-muted') + '" style="min-height:30px;padding:3px 9px;font-size:11px;" ' +
        'data-action="live:setKind" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '">' + rpeTxt + '</button>';
    }

    var delBtn =
      '<button type="button" style="width:26px;height:26px;color:var(--text-muted);display:inline-flex;align-items:center;justify-content:center;" aria-label="Delete set" ' +
      'data-action="live:delSet" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '">' + P.icon('trash-outline', 14) + '</button>';

    var hasMeta = prBadge || rpePill;
    return (
      '<div>' +
      '<div class="' + rowCls + '">' +
      '<button type="button" class="set-badge' + badgeCls + '" aria-label="Set kind" data-action="live:setKind" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '">' + P.esc(badgeText) + '</button>' +
      '<button type="button" class="set-prev tnum" data-action="live:copyPrev" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '" title="Tap to copy previous">' + P.esc(prevLabel) + '</button>' +
      col1Html +
      col2Html +
      '<button type="button" class="set-check-hit" role="checkbox" aria-checked="' + (!!set.done) + '" aria-label="Complete set ' + (idx + 1) + '" data-action="live:toggleSet" data-ex="' + P.esc(ex.uid) + '" data-set="' + P.esc(set.id) + '">' +
      '<span class="set-check-circle' + (set.done ? ' checked' : '') + '">' + P.icon('checkmark', 20) + '</span>' +
      '</button>' +
      '</div>' +
      (hasMeta
        ? '<div class="row-between" style="padding:2px 8px 2px 40px;">' +
          '<div class="row gap-6">' + prBadge + rpePill + (set.restOverrideSec ? '<span class="t-body-sm muted">Rest ' + set.restOverrideSec + 's</span>' : '') + '</div>' +
          delBtn +
          '</div>'
        : '') +
      '</div>'
    );
  };
})(window.P = window.P || {});
