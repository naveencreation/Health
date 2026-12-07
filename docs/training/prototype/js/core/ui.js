(function (P) {
  var esc = P.esc;

  P.ui = {
    button: function (opts) {
      var v = opts.variant || 'training';
      var sz = opts.size === 'sm' ? 'btn-sm' : opts.size === 'md' ? 'btn-md' : 'btn-lg';
      var full = opts.full ? ' btn-full' : '';
      var dis = opts.disabled ? ' disabled' : '';
      var ico = opts.icon ? P.icon(opts.icon, opts.size === 'sm' ? 16 : 18) : '';
      var attrs = opts.attrs || '';
      var action = opts.action ? ' data-action="' + esc(opts.action) + '"' : '';
      return (
        '<button type="button" class="btn btn-' + v + ' ' + sz + full + '"' +
        action + attrs + dis + '>' + ico + '<span>' + esc(opts.label) + '</span></button>'
      );
    },

    chip: function (opts) {
      var tone = opts.tone ? ' tone-' + opts.tone : '';
      var active = opts.active ? ' active' : '';
      var hit = opts.hit ? ' chip-hit' : '';
      var ico = opts.icon ? P.icon(opts.icon, 16) : '';
      var rm = opts.removable ? ' ' + P.icon('close', 14) : '';
      var action = opts.action ? ' data-action="' + esc(opts.action) + '"' : '';
      var attrs = opts.attrs || '';
      if (opts.action) {
        return '<button type="button" class="chip' + tone + active + hit + '"' + action + attrs + '>' + ico + '<span>' + esc(opts.label) + '</span>' + rm + '</button>';
      }
      return '<span class="chip' + tone + active + '"' + attrs + '>' + ico + '<span>' + esc(opts.label) + '</span>' + rm + '</span>';
    },

    segmented: function (opts) {
      return (
        '<div class="seg-track" role="tablist">' +
        opts.options
          .map(function (o) {
            var active = o.value === opts.value ? ' active' : '';
            return (
              '<button type="button" role="tab" aria-selected="' + (o.value === opts.value) + '" ' +
              'class="seg-pill' + active + '" data-action="' + esc(opts.action) + '" data-val="' + esc(o.value) + '">' +
              (o.icon ? P.icon(o.icon, 16) : '') +
              '<span>' + esc(o.label) + '</span></button>'
            );
          })
          .join('') +
        '</div>'
      );
    },

    stepper: function (opts) {
      var lg = opts.lg ? ' lg' : '';
      return (
        '<div class="stepper">' +
        '<button type="button" class="stepper-btn' + lg + '" aria-label="Decrease ' + esc(opts.label || '') + '" data-action="' + esc(opts.decAction) + '" ' + (opts.attrs || '') + '>' + P.icon('remove', 18) + '</button>' +
        '<span class="stepper-val tnum">' + esc(opts.display) + '</span>' +
        '<button type="button" class="stepper-btn' + lg + '" aria-label="Increase ' + esc(opts.label || '') + '" data-action="' + esc(opts.incAction) + '" ' + (opts.attrs || '') + '>' + P.icon('add', 18) + '</button>' +
        '</div>'
      );
    },

    emptyState: function (opts) {
      return (
        '<div class="card" style="text-align:center;padding:28px 18px;">' +
        '<div style="width:52px;height:52px;border-radius:26px;background:var(--training-light);color:var(--training-dark);display:flex;align-items:center;justify-content:center;margin:0 auto 12px;">' +
        P.icon(opts.icon || 'barbell-outline', 24) +
        '</div>' +
        '<div class="t-h3">' + esc(opts.title) + '</div>' +
        '<div class="t-body muted mt-4">' + esc(opts.body) + '</div>' +
        (opts.actionsHtml ? '<div class="stack-12 mt-16">' + opts.actionsHtml + '</div>' : '') +
        '</div>'
      );
    },

    skeletonList: function (rows) {
      var html = '<div class="stack-12 px-16 mt-12">';
      for (var i = 0; i < (rows || 5); i++) {
        html +=
          '<div class="card row gap-12" style="padding:12px;">' +
          '<div class="skel" style="width:52px;height:52px;flex-shrink:0;"></div>' +
          '<div style="flex:1;" class="stack-12">' +
          '<div class="skel" style="height:14px;width:64%;"></div>' +
          '<div class="skel" style="height:12px;width:42%;"></div>' +
          '</div></div>';
      }
      return html + '</div>';
    },

    notice: function (kind, text, actionLabel, actionName) {
      var cls = kind === 'error' ? 'notice-error' : kind === 'offline' ? 'notice-offline' : 'notice-info';
      var ico = kind === 'error' ? 'alert-circle-outline' : kind === 'offline' ? 'cloud-offline-outline' : 'information-circle-outline';
      return (
        '<div class="notice ' + cls + '">' +
        '<div class="row gap-8">' + P.icon(ico, 18) + '<span>' + esc(text) + '</span></div>' +
        (actionLabel ? '<button type="button" class="btn btn-sm btn-secondary" data-action="' + esc(actionName) + '">' + esc(actionLabel) + '</button>' : '') +
        '</div>'
      );
    },

    subHeader: function (title, rightHtml, backAction) {
      return (
        '<div class="sub-header">' +
        '<button type="button" class="icon-circle-btn" aria-label="Back" data-action="' + esc(backAction || 'nav:back') + '">' +
        '<span class="icon-circle-inner">' + P.icon('chevron-back', 20) + '</span></button>' +
        '<div class="sub-header-title">' + esc(title) + '</div>' +
        (rightHtml || '') +
        '</div>'
      );
    },

    trainNav: function (activeId) {
      var items = [
        { id: 'train', label: 'Overview', icon: 'grid-outline' },
        { id: 'train.library', label: 'Library', icon: 'library-outline' },
        { id: 'train.routines', label: 'Routines', icon: 'clipboard-outline' },
        { id: 'train.history', label: 'History', icon: 'calendar-outline' },
        { id: 'train.progress', label: 'Progress', icon: 'stats-chart-outline' },
        { id: 'train.tools', label: 'Tools', icon: 'calculator-outline' },
      ];
      return (
        '<div class="train-hub-nav" role="navigation" aria-label="Training sections">' +
        items.map(function (it) {
          var act = it.id === activeId;
          return (
            '<button type="button" class="train-nav-pill' + (act ? ' active' : '') + '" data-action="train:hubNav" data-screen="' + it.id + '">' +
            P.icon(it.icon, 14) +
            '<span>' + esc(it.label) + '</span></button>'
          );
        }).join('') +
        '</div>'
      );
    },
  };
})(window.P = window.P || {});
