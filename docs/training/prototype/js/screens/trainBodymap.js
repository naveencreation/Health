(function (P) {
  var bmState = { side: 'front', viewMode: 'svg', selected: ['chest'], mode: 'pick' };

  P.screens['train.bodymap'] = {
    title: 'Body Map',
    render: function (params) {
      var st = P.store.get();
      if (params && params.mode) bmState.mode = params.mode;
      var sex = st.settings.bodySex || 'male';
      var matching = P.domain.searchExercises({ muscles: bmState.selected });
      var listToggleLabel = bmState.viewMode === 'svg' ? 'List' : 'Body';

      var rightBtn =
        '<button type="button" class="chip" data-action="bm:toggleView">' +
        P.icon(bmState.viewMode === 'svg' ? 'list-outline' : 'body-outline', 16) +
        '<span>' + listToggleLabel + '</span></button>';

      var bodyArea = '';
      if (bmState.viewMode === 'list') {
        bodyArea =
          '<div class="stack-12" style="gap:8px;">' +
          P.domain.MUSCLES.map(function (m) {
            var sel = bmState.selected.indexOf(m.id) !== -1;
            return (
              '<button type="button" role="checkbox" aria-checked="' + sel + '" class="card card-compact row-between" data-action="bm:tapMuscle" data-muscle="' + m.id + '">' +
              '<span class="t-label-lg">' + P.esc(m.label) + '</span>' +
              '<span class="chip' + (sel ? ' tone-training-solid' : '') + '" style="min-height:26px;padding:2px 8px;">' + (sel ? 'Selected' : 'Select') + '</span>' +
              '</button>'
            );
          }).join('') +
          '</div>';
      } else {
        bodyArea =
          '<div class="card" style="padding:12px;display:flex;justify-content:center;">' +
          P.components.bodyMap({
            sex: sex,
            side: bmState.side,
            mode: 'select',
            selected: bmState.selected,
            heightPx: 360,
            action: 'bm:tapMuscle',
          }) +
          '</div>';
      }

      return (
        P.ui.subHeader('Pick by muscle', rightBtn) +
        '<div class="px-16 stack-12 pb-24 mt-8">' +
        '<div class="row gap-10">' +
        '<div style="flex:1;">' +
        P.ui.segmented({ options: [{ label: 'Front', value: 'front' }, { label: 'Back', value: 'back' }], value: bmState.side, action: 'bm:side' }) +
        '</div>' +
        '<div style="width:110px;">' +
        P.ui.segmented({ options: [{ label: '♂', value: 'male' }, { label: '♀', value: 'female' }], value: sex, action: 'bm:sex' }) +
        '</div>' +
        '</div>' +

        bodyArea +

        (bmState.selected.length
          ? '<div class="chip-row">' +
            bmState.selected.map(function (slug) {
              return P.ui.chip({ label: P.domain.slugToLabel(slug), tone: 'training', removable: true, action: 'bm:tapMuscle', attrs: ' data-muscle="' + slug + '"' });
            }).join('') +
            '</div>'
          : '<div class="t-body-sm muted">Tap any muscle region to filter exercises.</div>') +

        '<div class="card row-between">' +
        '<div><div class="t-label-lg tnum">' + bmState.selected.length + ' muscle' + (bmState.selected.length === 1 ? '' : 's') + ' · ' + matching.length + ' exercises</div>' +
        '<div class="t-body-sm muted">Equipment-aware ranking</div></div>' +
        P.ui.button({ label: 'Show exercises', variant: 'training', size: 'sm', action: 'bm:showExercises', disabled: !bmState.selected.length }) +
        '</div>' +
        '</div>'
      );
    },
    _state: bmState,
  };
})(window.P = window.P || {});
