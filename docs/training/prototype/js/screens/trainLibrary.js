(function (P) {
  var libState = {
    query: '',
    muscles: [],
    equipment: [],
    levels: [],
    myGymOnly: true,
    selectedIds: [],
  };

  P.screens['train.library'] = {
    title: 'Exercise library',
    render: function (params) {
      var st = P.store.get();
      var mode = (params && params.mode) || 'browse'; // 'browse' | 'pick'
      if (params && params.muscles && params.muscles.length) {
        libState.muscles = params.muscles.slice();
        params.muscles = null; // consume once
      }
      var gym = (st.gyms || []).find(function (g) { return g.id === st.activeGymId; }) || st.gyms[0];
      var list = P.domain.searchExercises({
        query: libState.query,
        muscles: libState.muscles,
        equipment: libState.equipment,
        levels: libState.levels,
        myGymOnly: libState.myGymOnly,
        gym: gym,
      });

      var recents = !libState.query && !libState.muscles.length && !libState.equipment.length && !libState.levels.length
        ? (st.recentExercises || []).map(P.domain.getExercise).filter(Boolean)
        : [];

      var rightBtns =
        '<button type="button" class="icon-circle-btn" aria-label="Pick by body map" data-action="nav:push" data-screen="train.bodymap" data-mode="pick"><span class="icon-circle-inner">' + P.icon('body-outline', 18) + '</span></button>' +
        '<button type="button" class="icon-circle-btn" aria-label="Create custom exercise" data-action="nav:push" data-screen="train.customExercise"><span class="icon-circle-inner">' + P.icon('add', 20) + '</span></button>';

      function rowHtml(ex) {
        var checked = libState.selectedIds.indexOf(ex.id) !== -1;
        var act = mode === 'pick' ? 'lib:togglePick' : 'nav:openExercise';
        return (
          '<button type="button" class="card card-compact card-pressable row gap-12" style="width:100%;text-align:left;" data-action="' + act + '" data-id="' + P.esc(ex.id) + '">' +
          P.components.exerciseArt(ex, 52, { static: true }) +
          '<div style="flex:1;min-width:0;">' +
          '<div class="t-label-lg" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + P.esc(ex.name) + '</div>' +
          '<div class="t-body-sm muted">' + P.esc(ex.primaryMuscle) + ' · ' + P.esc(ex.equipment) + ' · ' + P.esc(ex.level) + '</div>' +
          '</div>' +
          (mode === 'pick'
            ? '<span style="width:24px;height:24px;border-radius:12px;border:2px solid ' + (checked ? 'var(--training)' : 'var(--border-medium)') + ';background:' + (checked ? 'var(--training)' : '#FFFFFF') + ';color:#FFFFFF;display:flex;align-items:center;justify-content:center;">' + (checked ? P.icon('checkmark', 14) : '') + '</span>'
            : P.icon('chevron-forward', 16)) +
          '</button>'
        );
      }

      return (
        P.ui.subHeader(mode === 'pick' ? 'Select exercises' : 'Exercise library', mode === 'pick' ? '' : rightBtns) +
        (mode === 'pick' ? '' : P.ui.trainNav('train.library')) +
        '<div class="px-16 stack-12 pb-24 mt-8">' +
        '<div class="search-wrap">' +
        '<span class="ion-left">' + P.icon('search-outline', 18) + '</span>' +
        '<input id="lib-search-input" class="input-field" type="text" placeholder="Search (e.g. bench, rdl, inc db)…" value="' + P.esc(libState.query) + '"/>' +
        (libState.query ? '<button type="button" class="search-clear" aria-label="Clear search" data-action="lib:clearQuery">' + P.icon('close-circle', 18) + '</button>' : '') +
        '</div>' +

        '<div class="chip-scroll">' +
        P.ui.chip({ label: 'My gym', active: libState.myGymOnly, action: 'lib:toggleMyGym', hit: true }) +
        P.ui.chip({ label: 'Muscle' + (libState.muscles.length ? ' (' + libState.muscles.length + ')' : ''), active: !!libState.muscles.length, action: 'lib:filterSheet', attrs: ' data-kind="muscle"', hit: true }) +
        P.ui.chip({ label: 'Equipment' + (libState.equipment.length ? ' (' + libState.equipment.length + ')' : ''), active: !!libState.equipment.length, action: 'lib:filterSheet', attrs: ' data-kind="equipment"', hit: true }) +
        P.ui.chip({ label: 'Level' + (libState.levels.length ? ' (' + libState.levels.length + ')' : ''), active: !!libState.levels.length, action: 'lib:filterSheet', attrs: ' data-kind="level"', hit: true }) +
        (libState.muscles.length || libState.equipment.length || libState.levels.length
          ? P.ui.chip({ label: 'Clear', icon: 'close', action: 'lib:clearFilters', hit: true })
          : '') +
        '</div>' +

        (list.length === 0
          ? P.ui.emptyState({
              icon: 'search-outline',
              title: libState.query ? 'No exercise called “' + libState.query + '”' : 'No exercises match filters',
              body: 'Try clearing equipment filters or create your own custom exercise.',
              actionsHtml:
                (libState.myGymOnly ? P.ui.button({ label: 'Show all equipment', variant: 'secondary', full: true, action: 'lib:toggleMyGym' }) : '') +
                P.ui.button({ label: 'Create custom exercise', variant: 'training', full: true, action: 'nav:push', attrs: ' data-screen="train.customExercise" data-name="' + P.esc(libState.query) + '"' }),
            })
          : (recents.length
              ? '<div class="t-label-sm muted" style="text-transform:uppercase;">Recent</div><div class="stack-12">' + recents.map(rowHtml).join('') + '</div><div class="t-label-sm muted mt-4" style="text-transform:uppercase;">All exercises (' + list.length + ')</div>'
              : '<div class="t-label-sm muted">' + list.length + ' exercises</div>') +
            '<div class="stack-12">' + list.map(rowHtml).join('') + '</div>') +
        '</div>' +

        (mode === 'pick' && libState.selectedIds.length
          ? '<div style="position:sticky;bottom:0;background:var(--card);border-top:1px solid var(--border);padding:12px 16px;">' +
            P.ui.button({ label: 'Add ' + libState.selectedIds.length + ' to workout', variant: 'training', full: true, action: 'lib:confirmPick' }) +
            '</div>'
          : '')
      );
    },
    mount: function (root) {
      var inp = root && root.querySelector('#lib-search-input');
      if (inp) {
        inp.addEventListener('input', function () {
          libState.query = inp.value;
          var pos = inp.selectionStart;
          P.router.render();
          var again = document.getElementById('lib-search-input');
          if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) {} }
        });
      }
    },
    _state: libState,
  };
})(window.P = window.P || {});
