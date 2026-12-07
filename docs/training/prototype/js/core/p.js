(function (P) {
  P.esc = function (s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  P.icon = function (name, size, cls) {
    var code = (P.ICON && P.ICON[name]) || (P.ICON && P.ICON['help-circle-outline']) || 62354;
    var ch = String.fromCodePoint(code);
    var sz = size || 20;
    var extra = cls ? ' ' + cls : '';
    return '<i class="ion' + extra + '" style="font-size:' + sz + 'px" aria-hidden="true">' + ch + '</i>';
  };

  P.uid = function (prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  };

  P.fmt = {
    units: function () {
      try { return P.store.get().settings.units || 'kg'; } catch (e) { return 'kg'; }
    },
    wNum: function (kg, unitOverride) {
      var u = unitOverride || P.fmt.units();
      if (kg === null || kg === undefined || kg === '') return '—';
      var val = u === 'lb' ? Number(kg) * 2.20462 : Number(kg);
      var rounded = u === 'lb' ? Math.round(val * 2) / 2 : Math.round(val * 4) / 4;
      return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(/\.0$/, '');
    },
    w: function (kg, unitOverride) {
      var u = unitOverride || P.fmt.units();
      if (kg === null || kg === undefined || kg === '') return '—';
      return P.fmt.wNum(kg, u) + ' ' + u;
    },
    toKg: function (displayVal, unitOverride) {
      var u = unitOverride || P.fmt.units();
      var n = Number(displayVal) || 0;
      return u === 'lb' ? Math.round((n / 2.20462) * 100) / 100 : n;
    },
    vol: function (kg, unitOverride) {
      var u = unitOverride || P.fmt.units();
      var val = u === 'lb' ? kg * 2.20462 : kg;
      if (u === 'kg' && val >= 1000) return (val / 1000).toFixed(1) + ' t';
      return Math.round(val).toLocaleString() + ' ' + u;
    },
    mmss: function (sec) {
      var s = Math.max(0, Math.floor(sec || 0));
      var m = Math.floor(s / 60);
      var r = s % 60;
      return m + ':' + (r < 10 ? '0' : '') + r;
    },
    dur: function (sec) {
      var m = Math.max(1, Math.round((sec || 0) / 60));
      if (m < 60) return m + ' min';
      var h = Math.floor(m / 60);
      var rm = m % 60;
      return h + 'h ' + (rm ? rm + 'm' : '');
    },
    dateShort: function (isoOrDate) {
      var d = new Date(isoOrDate);
      if (isNaN(d.getTime())) return String(isoOrDate || '');
      var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return days[d.getDay()] + ' ' + d.getDate() + ' ' + months[d.getMonth()];
    },
    dayKey: function (d) {
      var dt = d ? new Date(d) : new Date();
      var y = dt.getFullYear();
      var m = dt.getMonth() + 1;
      var day = dt.getDate();
      return y + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
    },
  };

  P.screens = P.screens || {};
  P.components = P.components || {};
  P.domain = P.domain || {};
})(window.P = window.P || {});
