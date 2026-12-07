(function (P) {
  var activeTab = 'today';
  var stacks = { today: [], nomzo: [], insights: [], profile: [] };
  var currentSheet = null;
  var currentDialog = null;
  var toastState = null;
  var toastTimer = null;
  var activeMountCleanups = [];
  var scrollCache = {};
  var lastSubKey = null;
  var lastLiveOpen = false;

  function saveScrollPositions() {
    var els = document.querySelectorAll('[data-scroll-id]');
    els.forEach(function (el) {
      scrollCache[el.getAttribute('data-scroll-id')] = el.scrollTop;
    });
  }

  function restoreScrollPositions() {
    var els = document.querySelectorAll('[data-scroll-id]');
    els.forEach(function (el) {
      var id = el.getAttribute('data-scroll-id');
      if (scrollCache[id] !== undefined) {
        el.scrollTop = scrollCache[id];
      }
    });
  }

  function cleanupMounts() {
    while (activeMountCleanups.length) {
      var fn = activeMountCleanups.pop();
      try { if (typeof fn === 'function') fn(); } catch (e) {}
    }
  }

  function runMount(screenId, root, params) {
    var scr = P.screens[screenId];
    if (scr && typeof scr.mount === 'function') {
      var cl = scr.mount(root, params || {});
      if (typeof cl === 'function') activeMountCleanups.push(cl);
    }
  }

  function getRootScreenForTab(tab) {
    if (tab === 'today') return 'today';
    if (tab === 'nomzo') return 'nomzo';
    if (tab === 'insights') return 'insights';
    if (tab === 'profile') return 'profile';
    return 'today';
  }

  function renderNavBar() {
    // Finalized Option B: preserved Calorify BottomNavBar (Today · Nomzo · [Scan FAB] · Insights · Profile)
    var tabs = [
      { id: 'today', label: 'Today', icon: 'home-outline', activeIcon: 'home' },
      { id: 'nomzo', label: 'Nomzo', icon: 'sparkles-outline', activeIcon: 'sparkles' },
      { fab: true },
      { id: 'insights', label: 'Insights', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
      { id: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
    ];

    return (
      '<nav class="bottom-nav" aria-label="Primary navigation">' +
      tabs
        .map(function (t) {
          if (t.fab) {
            return (
              '<div class="nav-fab-slot">' +
              '<button type="button" class="nav-fab" aria-label="Snap and analyze meal" data-action="nav:scan">' +
              P.icon('camera-outline', 24) +
              '</button></div>'
            );
          }
          var isAct = activeTab === t.id;
          return (
            '<button type="button" class="nav-tab' + (isAct ? ' active' : '') + '" ' +
            'data-action="nav:tab" data-tab="' + t.id + '" aria-selected="' + isAct + '">' +
            P.icon(isAct ? t.activeIcon : t.icon, 20) +
            '<span>' + t.label + '</span></button>'
          );
        })
        .join('') +
      '</nav>'
    );
  }

  function renderForceState(screenId, forceState) {
    if (forceState === 'loading') {
      return P.ui.subHeader('Loading…', '', 'nav:back') + P.ui.skeletonList(5);
    }
    if (forceState === 'error') {
      return (
        P.ui.subHeader('Error', '', 'nav:back') +
        '<div class="px-16 mt-16">' +
        P.ui.notice('error', 'Could not sync training data from cloud. Local data is safe.', 'Retry', 'debug:clearForce') +
        '</div>'
      );
    }
    if (forceState === 'empty') {
      return (
        '<div class="px-16 mt-16">' +
        P.ui.emptyState({
          icon: 'barbell-outline',
          title: 'Nothing here yet',
          body: 'This empty state preview shows how ' + screenId + ' guides a first-time user.',
          actionsHtml: P.ui.button({ label: 'Return to loaded view', variant: 'training', full: true, action: 'debug:clearForce' }),
        }) +
        '</div>'
      );
    }
    return null;
  }

  P.router = {
    tab: function (id) {
      if (id === 'train') {
        this.jumpTo('train');
        return;
      }
      activeTab = id;
      currentSheet = null;
      this.render();
    },
    hubSection: function (screenId, params) {
      // Internal Training navigation preserves Today underneath + 'train' as Training hub root
      activeTab = 'today';
      currentSheet = null;
      if (screenId === 'train') {
        stacks.today = [{ id: 'train', params: {} }];
      } else {
        stacks.today = [{ id: 'train', params: {} }, { id: screenId, params: params || {} }];
      }
      this.render();
    },
    push: function (screenId, params) {
      if (screenId === 'train.start') {
        this.sheet('train.start', params || {});
        return;
      }
      if (screenId === 'train.live') {
        this.openLive();
        return;
      }
      var list = stacks[activeTab] || (stacks[activeTab] = []);
      list.push({ id: screenId, params: params || {} });
      this.render();
    },
    replace: function (screenId, params) {
      var list = stacks[activeTab] || (stacks[activeTab] = []);
      if (list.length) list[list.length - 1] = { id: screenId, params: params || {} };
      else list.push({ id: screenId, params: params || {} });
      this.render();
    },
    back: function () {
      if (currentDialog) {
        currentDialog = null;
        this.render();
        return true;
      }
      if (currentSheet) {
        currentSheet = null;
        this.render();
        return true;
      }
      var st = P.store.get();
      if (st.live && !st.live.minimized) {
        this.minimiseLive();
        return true;
      }
      var list = stacks[activeTab] || [];
      if (list.length > 0) {
        list.pop();
        this.render();
        return true;
      }
      if (activeTab !== 'today') {
        activeTab = 'today';
        this.render();
        return true;
      }
      return false;
    },
    sheet: function (screenOrRender, params) {
      currentSheet = { target: screenOrRender, params: params || {} };
      this.render();
    },
    closeSheet: function () {
      currentSheet = null;
      this.render();
    },
    dialog: function (cfg) {
      currentDialog = cfg;
      this.render();
    },
    closeDialog: function () {
      currentDialog = null;
      this.render();
    },
    toast: function (message, actionLabel, onAction) {
      toastState = { message: message, actionLabel: actionLabel, onAction: onAction };
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastState = null;
        P.router.render();
      }, 4500);
      this.render();
    },
    dismissToast: function (triggerAction) {
      var fn = triggerAction && toastState && toastState.onAction;
      toastState = null;
      if (toastTimer) clearTimeout(toastTimer);
      if (typeof fn === 'function') fn();
      else this.render();
    },
    openLive: function () {
      P.store.set(function (st) {
        if (st.live) st.live.minimized = false;
      });
    },
    minimiseLive: function () {
      P.store.set(function (st) {
        if (st.live) st.live.minimized = true;
      });
    },
    jumpTo: function (screenId, params) {
      currentSheet = null;
      currentDialog = null;
      if (screenId === 'train.live') {
        if (!P.store.get().live) {
          P.domain.startWorkoutFromRoutine(P.store.get().routines[0]?.id || null);
        }
        this.openLive();
        return;
      }
      if (screenId === 'train.start') {
        this.sheet('train.start', params || {});
        return;
      }
      if (screenId === 'today' || screenId === 'nomzo' || screenId === 'insights' || screenId === 'profile') {
        activeTab = screenId;
        stacks[activeTab] = [];
        if (P.store.get().live) P.store.get().live.minimized = true;
        this.render();
        return;
      }
      if (screenId === 'stepTracker') {
        activeTab = 'today';
        stacks.today = [{ id: 'stepTracker', params: {} }];
        if (P.store.get().live) P.store.get().live.minimized = true;
        this.render();
        return;
      }
      // Option B Training hub slide-in anchored under Today
      activeTab = 'today';
      stacks.today = screenId === 'train'
        ? [{ id: 'train', params: {} }]
        : [{ id: 'train', params: {} }, { id: screenId, params: params || {} }];
      if (P.store.get().live) P.store.get().live.minimized = true;
      this.render();
    },
    current: function () {
      var st = P.store.get();
      if (st.live && !st.live.minimized) return { id: 'train.live', params: {} };
      var list = stacks[activeTab] || [];
      if (list.length) return list[list.length - 1];
      return { id: getRootScreenForTab(activeTab), params: {} };
    },
    resetNavigation: function () {
      activeTab = 'today';
      stacks = { today: [], nomzo: [], insights: [], profile: [] };
      currentSheet = null;
      currentDialog = null;
      lastSubKey = null;
      lastLiveOpen = false;
    },
    render: function () {
      saveScrollPositions();
      cleanupMounts();

      var st = P.store.get();
      var phone = document.getElementById('phone-screen');
      if (!phone) return;
      phone.setAttribute('data-reduced-motion', st.debug.reducedMotion ? 'true' : 'false');

      var viewport = document.getElementById('app-viewport');
      var rootId = getRootScreenForTab(activeTab);
      var stack = stacks[activeTab] || [];
      var topSub = stack.length ? stack[stack.length - 1] : null;
      var subKey = topSub ? (activeTab + ':' + stack.length + ':' + topSub.id) : null;
      var animateSub = !!(subKey && subKey !== lastSubKey);
      lastSubKey = subKey;

      var liveOpen = !!(st.live && !st.live.minimized && P.screens['train.live']);
      var animateLive = liveOpen && !lastLiveOpen;
      lastLiveOpen = liveOpen;
      var hasPill = !!(st.live && st.live.minimized);

      var offlineBanner = st.debug.offline
        ? '<div class="px-16 mt-8">' + P.ui.notice('offline', 'Offline · saved on this device') + '</div>'
        : '';

      var baseHtml = '';
      var forcedBase = !topSub && st.debug.forceState ? renderForceState(rootId, st.debug.forceState) : null;
      if (forcedBase) {
        baseHtml = forcedBase;
      } else if (P.screens[rootId]) {
        baseHtml = P.screens[rootId].render({});
      }

      var subHtml = '';
      if (topSub) {
        var forcedSub = st.debug.forceState ? renderForceState(topSub.id, st.debug.forceState) : null;
        var innerSub = forcedSub || (P.screens[topSub.id] ? P.screens[topSub.id].render(topSub.params) : '<div class="px-16 mt-16">Screen not found: ' + P.esc(topSub.id) + '</div>');
        subHtml =
          '<div class="subscreen-layer' + (animateSub ? ' anim-enter' : '') + '" id="subscreen-layer">' +
          offlineBanner +
          '<div class="tab-body' + (hasPill ? ' has-pill' : '') + '" data-scroll-id="sub_' + P.esc(topSub.id) + '">' +
          innerSub +
          '</div></div>';
      }

      var pillHtml = hasPill ? P.components.pill(st.live) : '';

      var liveHtml = '';
      if (liveOpen) {
        liveHtml = '<div class="live-layer' + (animateLive ? ' anim-enter' : '') + '" id="live-layer">' + P.screens['train.live'].render({}) + '</div>';
      }

      var sheetHtml = '';
      if (currentSheet) {
        var sheetInner = '';
        var sheetTitle = '';
        if (typeof currentSheet.target === 'function') {
          var res = currentSheet.target(currentSheet.params);
          sheetTitle = res.title || '';
          sheetInner = res.html || '';
        } else if (P.screens[currentSheet.target]) {
          sheetTitle = P.screens[currentSheet.target].title || '';
          sheetInner = P.screens[currentSheet.target].render(currentSheet.params);
        }
        sheetHtml =
          '<div class="sheet-backdrop" data-action="sheet:backdrop">' +
          '<div class="sheet-panel">' +
          '<div class="sheet-handle"></div>' +
          (sheetTitle
            ? '<div class="sheet-head"><div class="t-h3">' + P.esc(sheetTitle) + '</div>' +
              '<button type="button" class="icon-circle-btn" aria-label="Close" data-action="sheet:close"><span class="icon-circle-inner">' + P.icon('close', 18) + '</span></button></div>'
            : '') +
          '<div class="sheet-body" data-scroll-id="sheet_body">' + sheetInner + '</div>' +
          '</div></div>';
      }

      var dialogHtml = '';
      if (currentDialog) {
        dialogHtml =
          '<div class="dialog-backdrop">' +
          '<div class="dialog-card">' +
          '<div class="t-h3">' + P.esc(currentDialog.title) + '</div>' +
          '<div class="t-body muted mt-8">' + P.esc(currentDialog.body) + '</div>' +
          '<div class="stack-12 mt-16">' +
          (currentDialog.buttons || [])
            .map(function (b, idx) {
              return P.ui.button({
                label: b.label,
                variant: b.variant || 'secondary',
                full: true,
                action: 'dialog:btn',
                attrs: ' data-idx="' + idx + '"',
              });
            })
            .join('') +
          '</div></div></div>';
      }

      var toastHtml = '';
      if (toastState) {
        toastHtml =
          '<div class="toast" role="status">' +
          '<span>' + P.esc(toastState.message) + '</span>' +
          (toastState.actionLabel
            ? '<button type="button" class="toast-action" data-action="toast:action">' + P.esc(toastState.actionLabel) + '</button>'
            : '') +
          '</div>';
      }

      viewport.innerHTML =
        '<div class="tab-body' + (hasPill ? ' has-pill' : '') + '" data-scroll-id="tab_' + activeTab + '">' +
        (!topSub ? offlineBanner : '') +
        baseHtml +
        '</div>' +
        subHtml +
        pillHtml +
        renderNavBar() +
        liveHtml +
        sheetHtml +
        dialogHtml +
        toastHtml;

      // Mount active screens
      if (!topSub && !forcedBase) runMount(rootId, viewport, {});
      if (topSub && !st.debug.forceState) runMount(topSub.id, document.getElementById('subscreen-layer'), topSub.params);
      if (st.live && !st.live.minimized) runMount('train.live', document.getElementById('live-layer'), {});
      if (currentSheet && typeof currentSheet.target === 'string') {
        runMount(currentSheet.target, viewport.querySelector('.sheet-panel'), currentSheet.params);
      }
      if (hasPill && P.components.mountPill) {
        var cl = P.components.mountPill();
        if (typeof cl === 'function') activeMountCleanups.push(cl);
      }

      restoreScrollPositions();
      if (P.debug && P.debug.render) P.debug.render();
    },
    _handleDialogIdx: function (idx) {
      if (!currentDialog || !currentDialog.buttons[idx]) return;
      var fn = currentDialog.buttons[idx].onPress;
      currentDialog = null;
      if (typeof fn === 'function') fn();
      this.render();
    },
  };
})(window.P = window.P || {});
