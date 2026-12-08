/* builder:profile - Journal (study C section 5): list, calendar, folders, viewer, editor. Also the shared month calendar PF.calendar. */
(function () {
  'use strict';
  var P2 = window.P2, Dt = P2.data, D = P2.d, esc = P2.esc, ic = P2.icon, PF = P2.pf, W = P2.W;
  var K = Dt.NOTE_KINDS;

  /* ---- Shared month calendar ---- */
  PF.shiftMonth = function (mk, d) { var y = +mk.slice(0, 4), m = +mk.slice(5, 7) - 1 + d; var dt = new Date(y, m, 1, 12); return D.key(dt).slice(0, 7); };
  PF.calendar = function (mk, markFn, sel, dayAct, monthAct) {
    var y = +mk.slice(0, 4), m = +mk.slice(5, 7) - 1, first = mk + '-01', startIdx = { Monday: 0, Saturday: 5, Sunday: 6 }[Dt.cfg.weekStart] || 0;
    var lead = (D.dow(first) - startIdx + 7) % 7, days = new Date(y, m + 1, 0).getDate(), names = ['M', 'T', 'W', 'T', 'F', 'S', 'S'], head = '';
    for (var i = 0; i < 7; i++) head += '<span>' + names[(startIdx + i) % 7] + '</span>';
    var cells = ''; for (var l = 0; l < lead; l++) cells += '<i></i>';
    for (var d = 1; d <= days; d++) {
      var k = mk + '-' + (d < 10 ? '0' : '') + d, mk2 = markFn ? markFn(k) : '';
      cells += '<button class="pf-day' + (k === sel ? ' sel' : '') + (k === Dt.S.today ? ' today' : '') + '" data-a="' + dayAct + '" data-d="' + k + '" aria-label="' + D.long(k) + '"><b>' + d + '</b>' + (mk2 === 'dot' ? '<span class="pf-dots1"><i></i></span>' : mk2 || '') + '</button>';
    }
    return '<div class="pf-cal"><div class="pf-calh"><button class="round-btn sm" data-a="' + monthAct + '" data-d="-1" aria-label="Previous month">' + ic('chevron-back', 16) + '</button><b>' + D.MON[m] + ' ' + y + '</b>' +
      '<button class="round-btn sm" data-a="' + monthAct + '" data-d="1" aria-label="Next month">' + ic('chevron-forward', 16) + '</button></div><div class="pf-calw">' + head + '</div><div class="pf-calg">' + cells + '</div></div>';
  };

  /* ---- State ---- */
  var V = (PF.ui.nv = { mode: 'all', filter: 'all', month: '2026-11', sel: null });
  function title(n) { return (n.text || '').split('\n')[0]; }
  function body(n) { return (n.text || '').split('\n').slice(1).join(' ').trim(); }
  function scoped(p) {
    return Dt.notes.filter(function (n) { return (!p.ex || n.ex === p.ex) && (!p.folder || n.folder === p.folder); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts; });
  }
  function dayHead(date) {
    var t = Dt.S.today, n = D.diff(t, date);
    return (n === 0 ? 'TODAY' : n === 1 ? 'YESTERDAY' : D.md(date).toUpperCase());
  }
  function noteCard(n) {
    var k = K[n.kind], e = n.ex ? Dt.ex[n.ex] : null;
    return '<button class="card pf-note" style="--nk:' + k.color + ';--nt:' + k.tint + '" data-a="pf-note-view" data-id="' + n.id + '"><span class="pf-fold"></span>' +
      '<span class="pf-nh">' + (e && W ? W.art(e.id, 34, { static: true }) : '') + '<span class="pf-kind">' + ic(k.icon, 12) + k.label.toUpperCase() + '</span>' + (e ? '<span class="pf-nex">' + esc(e.name) + '</span>' : '') + (n.pin ? '<span class="pf-pin">' + ic('pin', 13) + '</span>' : '') + '</span>' +
      '<span class="pf-nt">' + esc(title(n)) + '</span>' + (body(n) ? '<span class="pf-nb">' + esc(body(n)) + '</span>' : '') +
      (n.media ? '<span class="pf-media">' + Array.apply(null, Array(Math.min(3, n.media))).map(function () { return '<i>' + ic('image-outline', 16) + '</i>'; }).join('') + '</span>' : '') +
      (n.links.length ? '<span class="pf-links">' + n.links.map(function (l) { return '<em>' + ic('link-outline', 11) + esc(l.name) + '</em>'; }).join('') + '</span>' : '') +
      '<span class="pf-nd">' + D.md(n.date) + '</span></button>';
  }
  function folderStrip() {
    if (!Dt.folders.length) return '<button class="pf-dashed slim" data-a="pf-folder-new">' + ic('folder-outline', 18) + '<b>New folder</b>' + ic('add', 16) + '</button>';
    return '<div class="hscroll pf-folders">' + Dt.folders.map(function (f) {
      var ns = Dt.notes.filter(function (n) { return n.folder === f.id; }).sort(function (a, b) { return b.ts - a.ts; });
      return '<button class="card pf-fold-card" style="--fc:' + f.color + '" data-a="pf-go" data-r="notes" data-p="' + esc(JSON.stringify({ folder: f.id })) + '"><span class="pf-ftab"></span><b>' + esc(f.name) + '</b><span>' + (ns[0] ? esc(title(ns[0])) : 'Empty') + '</span><em>' + ns.length + ' notes' + (ns[0] ? ' · ' + D.md(ns[0].date) : '') + '</em></button>';
    }).join('') + '<button class="card pf-fold-card new" data-a="pf-folder-new">' + ic('add', 20) + '<b>New folder</b></button></div>';
  }
  P2.routes.notes = {
    chrome: 'full',
    render: function (p) {
      var folder = p.folder && Dt.folders.filter(function (f) { return f.id === p.folder; })[0], ex = p.ex && Dt.ex[p.ex];
      var all = scoped(p), mon = all.filter(function (n) { return n.date.slice(0, 7) === V.month; });
      var name = ex ? ex.name.toUpperCase() : folder ? folder.name.toUpperCase() : 'JOURNAL';
      var sub = V.mode === 'cal' ? mon.length + ' notes this month' : all.length + ' notes';
      var right = '<button class="round-btn accent" data-a="pf-note-new" aria-label="Add note">' + ic('add', 22) + '</button>' + (folder ? '<button class="round-btn" data-a="pf-folder-menu" aria-label="More options">' + ic('ellipsis-horizontal', 20) + '</button>' :
        '<button class="round-btn' + (V.mode === 'cal' ? ' accent' : '') + '" data-a="pf-note-mode" aria-label="' + (V.mode === 'cal' ? 'All notes' : 'Calendar') + '">' + ic('calendar-outline', 20) + '</button>');
      var h = '<div class="pf-hdr"><button class="round-btn" data-a="pf-back" aria-label="Back">' + ic('chevron-back', 22) + '</button><div class="pf-ht"><div class="pf-t pf-caps">' + esc(name) + '</div><div class="pf-s">' + sub + '</div></div><span class="pf-acts">' + right + '</span></div>';
      var b = '';
      if (!folder && !ex) b += folderStrip();
      if (V.mode === 'cal' && !folder) {
        var kinds = {}; all.forEach(function (n) { (kinds[n.date] = kinds[n.date] || []).push(n.kind); });
        b += PF.calendar(V.month, function (k) { return kinds[k] ? '<span class="pf-dots1">' + kinds[k].slice(0, 3).map(function (x) { return '<i style="background:' + K[x].color + '"></i>'; }).join('') + '</span>' : ''; }, V.sel, 'pf-cal-day', 'pf-cal-month');
        var day = all.filter(function (n) { return n.date === V.sel; });
        if (V.sel) b += '<div class="pf-dayh"><b>' + D.long(V.sel) + '</b></div>' + (day.length ? day.map(noteCard).join('') : '<div class="empty">Nothing written on this day</div>') + '<button class="btn btn-ghost btn-block" data-a="pf-note-new" data-date="' + V.sel + '">Note on this day</button>';
        return h + '<div class="scroll pf-scroll">' + b + '</div>';
      }
      var chips = ['all', 'note', 'win', 'niggle', 'plan'].map(function (f) {
        var n = f === 'all' ? all.length : all.filter(function (x) { return x.kind === f; }).length;
        return '<button class="chip btnlike' + (V.filter === f ? ' on' : ' outline') + '" data-a="pf-note-filter" data-f="' + f + '">' + (f === 'all' ? 'All' : K[f].label) + (f === 'all' ? '' : ' ' + n) + '</button>';
      }).join('');
      var list = all.filter(function (n) { return V.filter === 'all' || n.kind === V.filter; });
      if (!all.length) b += '<div class="pf-empty">' + ic('journal-outline', 28) + '<b>' + (ex ? 'No notes on this exercise yet.' : 'Nothing written down yet') + '</b><span>Cues, plans for next time, how a session felt. With photos or video if you want.</span></div>';
      else {
        b += '<div class="hscroll pf-chips">' + chips + '</div>';
        var cur = null;
        list.forEach(function (n) {
          if (n.date !== cur) { cur = n.date; b += '<div class="pf-dayh"><b>' + dayHead(n.date) + '</b><span>' + D.long(n.date) + '</span></div>'; }
          b += noteCard(n);
        });
        if (!list.length) b += '<div class="empty">No notes of this kind.</div>';
      }
      return h + '<div class="scroll pf-scroll">' + b + '</div>';
    },
  };
  P2.A['pf-note-mode'] = function () { V.mode = V.mode === 'cal' ? 'all' : 'cal'; if (V.mode === 'cal' && !V.sel) V.sel = Dt.S.today; P2.render(); };
  P2.A['pf-note-filter'] = function (el) { V.filter = el.getAttribute('data-f'); P2.render(); };
  P2.A['pf-cal-day'] = function (el) { V.sel = el.getAttribute('data-d'); P2.render(); };
  P2.A['pf-cal-month'] = function (el) { V.month = PF.shiftMonth(V.month, +el.getAttribute('data-d')); P2.render(); };

  /* ---- Folders ---- */
  P2.A['pf-folder-new'] = function () { PF.ui.fo = { id: null, name: '', color: Dt.FOLDER_COLORS[Dt.folders.length % 5] }; P2.sheet.open('pf-folder', {}); };
  P2.sheetDefs['pf-folder'] = function () {
    var f = PF.ui.fo;
    return { title: f.id ? 'Edit folder' : 'New folder', body: '<input class="txt-input" data-i="pf-fname" maxlength="30" placeholder="Folder name" value="' + esc(f.name) + '" aria-label="Folder name"/>' + PF.lbl('COLOUR') + '<div class="pf-dots">' + Dt.FOLDER_COLORS.map(function (c) {
      return '<button class="pf-dot' + (f.color === c ? ' on' : '') + '" style="background:' + c + '" data-a="pf-set" data-b="ui.fo.color" data-v="' + esc(JSON.stringify(c)) + '" aria-label="Colour"></button>'; }).join('') + '</div>',
      foot: '<button class="btn btn-primary btn-block" data-a="pf-folder-save">Save</button>' };
  };
  P2.I['pf-fname'] = function (el) { PF.ui.fo.name = el.value; };
  P2.A['pf-folder-save'] = function () {
    var f = PF.ui.fo; if (!f.name.trim()) return PF.toast('Add a name first', '', 'alert-circle-outline');
    if (f.id) { var o = Dt.folders.filter(function (x) { return x.id === f.id; })[0]; o.name = f.name.trim(); o.color = f.color; } else Dt.folders.push({ id: 'f' + (Dt.noteSeq++), name: f.name.trim(), color: f.color });
    P2.sheet.close(); P2.render();
  };
  P2.A['pf-folder-menu'] = function () { P2.sheet.open('pf-foldermenu', { id: P2.view.params.folder }); };
  P2.sheetDefs['pf-foldermenu'] = function (p) {
    return { title: 'Folder', body: PF.group([PF.row({ act: 'pf-fm', attrs: 'data-k="edit" data-id="' + p.id + '"', icon: 'create-outline', label: 'Edit folder' }), PF.row({ act: 'pf-fm', attrs: 'data-k="del" data-id="' + p.id + '"', icon: 'trash-outline', label: 'Delete', tone: 'danger', cls: 'danger' })]) };
  };
  P2.A['pf-fm'] = function (el) {
    var id = el.getAttribute('data-id'), f = Dt.folders.filter(function (x) { return x.id === id; })[0]; P2.sheet.close();
    if (el.getAttribute('data-k') === 'edit') { PF.ui.fo = { id: f.id, name: f.name, color: f.color }; P2.sheet.open('pf-folder', {}); }
    else PF.confirm('Delete the folder?', 'Notes are kept: they just leave the folder.', 'Delete', function () {
      Dt.notes.forEach(function (n) { if (n.folder === id) n.folder = null; }); Dt.folders = Dt.folders.filter(function (x) { return x.id !== id; }); PF.back();
    });
  };

  /* ---- Viewer ---- */
  P2.A['pf-note-view'] = function (el) { P2.sheet.open('pf-noteview', { id: el.getAttribute('data-id') }); };
  P2.sheetDefs['pf-noteview'] = function (p) {
    var n = Dt.notes.filter(function (x) { return x.id === p.id; })[0]; if (!n) return { title: 'Note', body: '' };
    var k = K[n.kind], e = n.ex ? Dt.ex[n.ex] : null, f = n.folder ? Dt.folders.filter(function (x) { return x.id === n.folder; })[0] : null;
    return { title: esc(title(n)), sub: '<span class="pf-kind inline" style="--nk:' + k.color + '">' + ic(k.icon, 12) + k.label.toUpperCase() + '</span> ' + D.long(n.date) + (e ? ' · ' + esc(e.name) : '') + (f ? ' · ' + esc(f.name) : ''), cls: 'tall',
      body: '<p class="pf-p" style="white-space:pre-wrap">' + esc(body(n) || '(No more text)') + '</p>' +
        (n.media ? '<div class="pf-mgrid2">' + Array.apply(null, Array(n.media)).map(function () { return '<i>' + ic('image-outline', 26) + '</i>'; }).join('') + '</div>' : '') +
        (n.links.length ? n.links.map(function (l) { return '<div class="opt">' + ic('link-outline', 18) + '<span class="grow"><div class="ot">' + esc(l.name) + '</div><div class="os">' + esc(l.url) + '</div></span></div>'; }).join('') : '') + (n.pin ? '<div class="hint">' + ic('pin', 12) + ' Shown during workouts for this exercise</div>' : ''),
      foot: '<button class="btn btn-primary btn-block" data-a="pf-note-edit" data-id="' + n.id + '">' + ic('create-outline', 18) + 'Edit</button>' };
  };
  P2.A['pf-note-edit'] = function (el) { var id = el.getAttribute('data-id'); P2.sheet.closeAll(); openEditor(id); };
  P2.A['pf-note-new'] = function (el) { openEditor(null, el.getAttribute('data-date')); };

  /* ---- Editor ---- */
  function openEditor(id, date) {
    var n = id ? Dt.notes.filter(function (x) { return x.id === id; })[0] : null, p = P2.view.params || {};
    PF.ui.ne = n ? JSON.parse(JSON.stringify(n)) : { id: null, kind: 'note', text: '', date: date || V.sel || Dt.S.today, ex: p.ex || null, folder: p.folder || null, pin: false, links: [], media: 0 };
    PF.open('noteedit', {});
  }
  function folderName(id) { var f = Dt.folders.filter(function (x) { return x.id === id; })[0]; return f ? f.name : 'No folder'; }
  P2.routes.noteedit = {
    chrome: 'full',
    render: function () {
      var n = PF.ui.ne, ok = n.text.trim().length > 0;
      var del = n.id ? '<button class="round-btn" data-a="pf-note-del" aria-label="Delete note">' + ic('trash-outline', 20) + '</button>' : '';
      return PF.page(PF.hdr(n.id ? 'Edit note' : 'New note', '', del),
        PF.lbl('TYPE') + '<div class="pf-kinds">' + ['note', 'plan', 'win', 'niggle'].map(function (k) { var x = K[k]; return '<button class="pf-kindbtn' + (n.kind === k ? ' on' : '') + '" style="--nk:' + x.color + ';--nt:' + x.tint + '" data-a="pf-set" data-b="ui.ne.kind" data-v="' + k + '" aria-pressed="' + (n.kind === k) + '">' + ic(x.icon, 16) + x.label + '</button>'; }).join('') + '</div>' +
        PF.lbl('NOTE', '<span class="pf-count" id="pf-count">' + n.text.length + '/3000</span>') + '<textarea class="pf-ta" rows="6" maxlength="3000" data-i="pf-ntext" placeholder="Cues, setup, how it felt…" aria-label="Note text">' + esc(n.text) + '</textarea>' +
        PF.group([
          '<label class="pf-row"><span class="pf-rt"><span class="pf-rl">DATE</span></span><input class="pf-date" type="date" data-i="pf-ndate" value="' + n.date + '" aria-label="Date"/></label>',
          PF.row({ act: 'pf-note-ex', label: 'EXERCISE', value: esc(n.ex ? Dt.ex[n.ex].name : 'No exercise'), chev: true }),
          PF.row({ act: 'pf-pick', attrs: 'data-b="ui.ne.folder" data-t="Folder" data-o="' + esc(JSON.stringify([{ v: null, l: 'No folder' }].concat(Dt.folders.map(function (f) { return { v: f.id, l: f.name }; })))) + '"', label: 'FOLDER', value: esc(folderName(n.folder)), chev: true }),
        ].concat(n.ex ? [PF.toggle({ path: 'ui.ne.pin', label: 'Show during workouts', hint: 'Appears in the session for this exercise' })] : [])) +
        PF.lbl('PHOTOS & VIDEO') + '<div class="pf-attach">' + Array.apply(null, Array(n.media)).map(function (x, i) { return '<button class="pf-att" data-a="pf-att-rm" aria-label="Remove attachment">' + ic('image-outline', 22) + '<span>' + ic('close', 12) + '</span></button>'; }).join('') + '<button class="pf-att add" data-a="pf-att-add" aria-label="Attach">' + ic('add', 22) + '<small>Attach</small></button></div>' +
        PF.lbl('LINKS') + (n.links.length ? PF.group(n.links.map(function (l, i) { return '<div class="pf-row"><span class="pf-rt"><span class="pf-rl">' + esc(l.name) + '</span><span class="pf-rh">' + esc(l.url) + '</span></span><button class="round-btn sm" data-a="pf-link-rm" data-i="' + i + '" aria-label="Remove link">' + ic('close', 16) + '</button></div>'; })) : '') +
        '<button class="chip btnlike outline" data-a="pf-link-add">' + ic('add', 14) + 'Add link</button>' +
        '<button class="btn btn-primary btn-block' + (ok ? '' : ' is-off') + '" id="pf-nsave" style="margin-top:18px" data-a="pf-note-save"' + (ok ? '' : ' disabled') + '>Save</button>');
    },
  };
  P2.I['pf-ntext'] = function (el) {
    PF.ui.ne.text = el.value; var c = document.getElementById('pf-count'); if (c) c.textContent = el.value.length + '/3000';
    var b = document.getElementById('pf-nsave'); if (b) { var ok = el.value.trim().length > 0; b.disabled = !ok; b.classList.toggle('is-off', !ok); }
  };
  P2.I['pf-ndate'] = function (el) { if (el.value) PF.ui.ne.date = el.value; };
  P2.A['pf-note-ex'] = function () { PF.pickExercise('Pick an exercise', function (id) { PF.ui.ne.ex = id; if (!id) PF.ui.ne.pin = false; P2.render(); }, { none: 'No exercise', cur: PF.ui.ne.ex }); };
  P2.A['pf-att-add'] = function () { PF.ui.ne.media++; P2.render(); };
  P2.A['pf-att-rm'] = function () { PF.ui.ne.media = Math.max(0, PF.ui.ne.media - 1); P2.render(); };
  P2.A['pf-link-rm'] = function (el) { PF.ui.ne.links.splice(+el.getAttribute('data-i'), 1); P2.render(); };
  P2.A['pf-link-add'] = function () { PF.ui.lk = { name: '', url: '', err: false }; P2.sheet.open('pf-link', {}); };
  P2.sheetDefs['pf-link'] = function () {
    var l = PF.ui.lk;
    return { title: 'Add link', body: '<input class="txt-input" data-i="pf-lname" placeholder="Name" maxlength="40" value="' + esc(l.name) + '" aria-label="Link name"/><div style="height:8px"></div><input class="txt-input" data-i="pf-lurl" placeholder="https://" value="' + esc(l.url) + '" aria-label="Web address"/>' + (l.err ? '<div class="pf-err">That address doesn\'t look right</div>' : ''),
      foot: '<button class="btn btn-primary btn-block" data-a="pf-link-ok">Add link</button>' };
  };
  P2.I['pf-lname'] = function (el) { PF.ui.lk.name = el.value; }; P2.I['pf-lurl'] = function (el) { PF.ui.lk.url = el.value; };
  P2.A['pf-link-ok'] = function () {
    var l = PF.ui.lk;
    if (!/^https?:\/\/[^\s]+\.[^\s]+$/i.test(l.url.trim())) { l.err = true; return P2.sheet.render(); }
    PF.ui.ne.links.push({ name: l.name.trim() || l.url.trim(), url: l.url.trim() }); P2.sheet.close(); P2.render();
  };
  P2.A['pf-note-save'] = function () {
    var n = PF.ui.ne; if (!n.text.trim()) return;
    n.ts = Dt.noteSeq++; if (!n.ex) n.pin = false;
    if (n.id) { var i = Dt.notes.map(function (x) { return x.id; }).indexOf(n.id); Dt.notes[i] = n; } else { n.id = 'n' + Dt.noteSeq; Dt.notes.push(n); }
    V.sel = n.date; V.month = n.date.slice(0, 7);
    PF.back(); PF.toast('Note saved', '', 'checkmark-circle-outline');
  };
  P2.A['pf-note-del'] = function () {
    var id = PF.ui.ne.id; PF.confirm('Delete note', 'The note and anything attached to it go for good.', 'Delete', function () { Dt.notes = Dt.notes.filter(function (x) { return x.id !== id; }); PF.back(); });
  };

  /* ---- Registry ---- */
  P2.registerScreen({
    id: 'notes', group: 'profile', label: 'Notes / Journal',
    states: [{ id: 'all', label: 'All notes' }, { id: 'cal', label: 'Calendar' }, { id: 'folder', label: 'Inside a folder' }, { id: 'exercise', label: 'Scoped to an exercise' }, { id: 'empty', label: 'Empty' }, { id: 'edit', label: 'Note editor' }, { id: 'view', label: 'Note viewer' }],
    enter: function (st) {
      PF.enter(st === 'empty' ? 'first' : 'planned'); V.mode = st === 'cal' ? 'cal' : 'all'; V.filter = 'all'; V.month = '2026-11'; V.sel = st === 'cal' ? '2026-11-14' : null;
      PF.open('notes', st === 'folder' ? { folder: 'f1' } : st === 'exercise' ? { ex: 'bench-press' } : {}, { reset: true });
      if (st === 'edit') openEditor(null);
      if (st === 'view') P2.sheet.open('pf-noteview', { id: 'n2' });
    },
    ref: { imgs: [{ src: 'reference/09-notes.png', cap: 'Journal' }] },
    notes: {
      copied: ['Header JOURNAL with "{n} notes", add and calendar buttons; dashed New folder bar or folder strip; kind chips with counts (All, Note, Win, Niggle, Plan).', 'Notes grouped by day (TODAY / NOV 15 plus the full date), cards with a folded corner, kind label, linked exercise thumbnail, title, preview, media, links and date.', 'Calendar mode with kind dots, selected day list, "Note on this day". Folder open and menu (Edit folder, Delete with the same confirmation).', 'Editor fields in order: TYPE, NOTE with 3000 counter, DATE, EXERCISE, Folder, Show during workouts, PHOTOS & VIDEO, LINKS (validated), SAVE disabled when blank.'],
      changed: ['Light cards with kind tints and a hairline border instead of the dark gradient cards.', 'Attach adds a placeholder tile (no camera in a static prototype).', 'Pinned notes are stored but the session screen is not changed here.'],
    },
  });
})();
