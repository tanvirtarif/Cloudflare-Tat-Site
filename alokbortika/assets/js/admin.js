/* =====================================================================
 * EduSheet — এডমিন প্যানেল (CMS)
 * শিটের কাঠামো (core.js এর TABLES) দেখে নিজে নিজে ফর্ম ও তালিকা তৈরি হয়।
 * ===================================================================== */
(function () {
  'use strict';
  var A = window.EduApp;
  var C = window.EduCore;
  var T = A.T, h = A.h, n = A.n, icon = A.icon, toast = A.toast, api = A.api;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var str = A.str;
  var PAGE = 50;

  var cache = { lookups: null, rows: {}, students: null };

  function L(o) { return A.L(o); }
  function isAdmin(u) { return u.role === 'admin'; }

  /* ---------- মানগুলোর বাংলা নাম ---------- */
  var OPT = {
    published: ['প্রকাশিত', 'Published'], draft: ['খসড়া', 'Draft'],
    news: ['খবর', 'News'], blog: ['ব্লগ', 'Blog'], event: ['ইভেন্ট', 'Event'],
    new: ['নতুন', 'New'], read: ['পড়া হয়েছে', 'Read'], replied: ['উত্তর দেওয়া হয়েছে', 'Replied'],
    active: ['সক্রিয়', 'Active'], inactive: ['নিষ্ক্রিয়', 'Inactive'], passed: ['পাস করে গেছে', 'Graduated'], left: ['চলে গেছে', 'Left'],
    male: ['ছেলে', 'Male'], female: ['মেয়ে', 'Female'],
    admin: ['এডমিন (সব ক্ষমতা)', 'Admin (full access)'], editor: ['এডিটর (শুধু কনটেন্ট)', 'Editor (content only)'],
    P: ['উপস্থিত', 'Present'], A: ['অনুপস্থিত', 'Absent'], L: ['দেরি', 'Late'],
    Saturday: ['শনিবার', 'Saturday'], Sunday: ['রবিবার', 'Sunday'], Monday: ['সোমবার', 'Monday'], Tuesday: ['মঙ্গলবার', 'Tuesday'], Wednesday: ['বুধবার', 'Wednesday'], Thursday: ['বৃহস্পতিবার', 'Thursday'], Friday: ['শুক্রবার', 'Friday'],
    school: ['স্কুল', 'School'], college: ['কলেজ', 'College'], madrasa: ['মাদ্রাসা', 'Madrasa'], coaching: ['কোচিং', 'Coaching'], university: ['বিশ্ববিদ্যালয়', 'University'], other: ['অন্যান্য', 'Other'],
    none: ['কিছু না (শুধু রোল/আইডি)', 'None (roll/ID only)'], dob: ['জন্ম তারিখ', 'Date of birth'], phone: ['অভিভাবকের মোবাইলের শেষ ৪ সংখ্যা', 'Last 4 digits of guardian phone'],
    class: ['পুরো শ্রেণিতে', 'Whole class'], section: ['শাখা অনুযায়ী', 'Within section'],
    bn: ['বাংলা', 'Bangla'], en: ['English', 'English']
  };
  function optLabel(v) { var o = OPT[v]; return o ? T(o[0], o[1]) : v; }
  var TONE = { published: 'badge-green', draft: 'badge-amber', active: 'badge-green', inactive: 'badge-red', left: 'badge-red', passed: '', new: 'badge-red', read: '', replied: 'badge-green', admin: 'badge-blue', editor: '' };

  function lookups(force) {
    if (cache.lookups && !force) return Promise.resolve(cache.lookups);
    return api('lookups', {}).then(function (r) { if (r.ok) cache.lookups = r; return r; });
  }
  function studentsList(force) {
    if (cache.students && !force) return Promise.resolve(cache.students);
    return api('list', { table: 'Students' }).then(function (r) { if (r.ok) cache.students = r.rows; return r.rows || []; });
  }
  function teacherName(id) {
    var t = cache.lookups && cache.lookups.teachers.filter(function (x) { return String(x.id).toLowerCase() === String(id).toLowerCase(); })[0];
    return t ? t.name : id;
  }
  function audienceLabel(v) {
    v = str(v) || 'all';
    if (v === 'all') return T('সবাই (ওয়েবসাইটে)', 'Everyone (website)');
    if (v === 'students') return T('সব শিক্ষার্থী', 'All students');
    if (v === 'teachers') return T('শিক্ষকরা', 'Teachers');
    if (v.indexOf('class:') === 0) return v.slice(6) + T(' (শ্রেণি)', ' (class)');
    return v;
  }

  /* ============================ NAV ============================ */
  function nav(user) {
    var admin = isAdmin(user);
    var items = [{ key: 'home', icon: 'grid', label: T('ড্যাশবোর্ড', 'Dashboard'), render: overview }];
    var gC = T('ওয়েবসাইট', 'Website'), gA = T('একাডেমিক', 'Academic'), gR = T('পরীক্ষা ও ফলাফল', 'Exams & results'), gS = T('সিস্টেম', 'System');
    function tbl(name, group) { var t = C.TABLES[name]; return { key: name.toLowerCase(), icon: t.icon, label: L(t.label), group: group, render: function (el, r) { tableView(el, r, name); } }; }
    items.push(tbl('Notices', gC), tbl('Posts', gC), tbl('Pages', gC), tbl('Gallery', gC), tbl('Downloads', gC));
    var msg = tbl('Messages', gC); msg.badge = A.state.adminNew || 0; items.push(msg);
    if (admin) {
      items.push(tbl('Students', gA), tbl('Teachers', gA), tbl('Classes', gA), tbl('Subjects', gA), tbl('Routine', gA));
      if (A.settings().showAttendance !== false) items.push({ key: 'attendance', icon: 'clipboard', label: T('হাজিরা', 'Attendance'), group: gA, render: function (el, r) { lookups().then(function (lk) { if (!el.isConnected) return; A.attendanceView(el, r, { classes: lk.classes, base: 'admin/attendance' }); }); } });
      items.push(tbl('Fees', gA));
      items.push({ key: 'exams', icon: 'award', label: T('পরীক্ষা ও প্রকাশ', 'Exams & publishing'), group: gR, render: examsView });
      items.push({ key: 'marks', icon: 'edit', label: T('নম্বর এন্ট্রি', 'Marks entry'), group: gR, render: function (el, r) { lookups().then(function (lk) { if (!el.isConnected) return; A.marksEntryView(el, r, { exams: lk.exams, subjects: lk.subjects, base: 'admin/marks' }); }); } });
      items.push({ key: 'results', icon: 'chart', label: T('ফলাফল ও মেধাতালিকা', 'Results & merit list'), group: gR, render: function (el, r) { lookups().then(function (lk) { if (!el.isConnected) return; A.classResultsView(el, r, { exams: lk.exams, classes: lk.classes.map(function (c) { return c.name; }), base: 'admin/results' }); }); } });
      items.push(tbl('Grades', gR));
      items.push({ key: 'settings', icon: 'settings', label: T('সেটিংস ও ব্র্যান্ডিং', 'Settings & branding'), group: gS, render: settingsView });
      items.push({ key: 'passwords', icon: 'key', label: T('লগইন পাসওয়ার্ড', 'Login passwords'), group: gS, render: passwordsView });
      items.push(tbl('Admins', gS));
      items.push(tbl('AuditLog', gS));
    }
    items.push({ key: 'account', icon: 'user', label: T('আমার পাসওয়ার্ড', 'My password'), group: gS, render: myAccount });
    items.push({ key: 'help', icon: 'help', label: T('সাহায্য', 'Help'), group: gS, render: helpView });
    return items;
  }

  /* ============================ OVERVIEW ============================ */
  function overview(el, r, user) {
    api('adminStats', {}).then(function (d) {
      if (!d.ok) return A.errBox(el, d);
      var c = d.counts;
      A.state.adminNew = c.newMessages;
      var admin = isAdmin(user);
      var classes = Object.keys(d.byClass);
      var maxC = Math.max.apply(null, classes.map(function (k) { return d.byClass[k]; }).concat([1]));
      var todo = [];
      if (admin && c.noPassword) todo.push(['key', n(c.noPassword) + T(' জন শিক্ষার্থীর পাসওয়ার্ড দেওয়া হয়নি', ' students have no password yet'), 'admin/passwords']);
      if (c.newMessages) todo.push(['mail', n(c.newMessages) + T('টি নতুন বার্তা এসেছে', ' new messages'), 'admin/messages']);
      if (admin) d.exams.filter(function (e) { return !e.published; }).slice(0, 2).forEach(function (e) { todo.push(['award', h(e.name) + T(' — ফল এখনো প্রকাশ হয়নি', ' — result not published yet'), 'admin/exams']); });
      if (A.DEMO) todo.push(['sparkle', T('এটি ডেমো। এখানে যা বদলাবেন তা শুধু এই ব্রাউজারে থাকবে।', 'This is a demo. Changes stay in this browser only.'), '']);
      el.innerHTML = '<div class="kpis">' +
        (admin ? A.kpi('users', T('সক্রিয় শিক্ষার্থী', 'Active students'), n(c.students), '', 'blue') + A.kpi('teacher', T('শিক্ষক', 'Teachers'), n(c.teachers), '', 'green') + A.kpi('award', T('পরীক্ষা', 'Exams'), n(c.exams), n(c.publishedExams) + T('টির ফল প্রকাশিত', ' published'), 'amber') : '') +
        A.kpi('bell', T('নোটিস', 'Notices'), n(c.notices), '', admin ? 'red' : 'blue') + (admin ? '' : A.kpi('news', T('পোস্ট', 'Posts'), n(c.posts), '', 'green') + A.kpi('mail', T('নতুন বার্তা', 'New messages'), n(c.newMessages), '', 'amber')) + '</div>' +
        '<div class="grid-2 dash-grid">' +
        '<div class="card"><div class="card-head"><h3>' + icon('sparkle') + T('এখন যা করার আছে', 'To do') + '</h3></div><div class="list">' + (todo.length ? todo.map(function (x) { return (x[2] ? '<a class="list-row link" href="#/' + x[2] + '">' : '<div class="list-row">') + '<span class="row-ic">' + icon(x[0]) + '</span><span class="grow">' + x[1] + '</span>' + (x[2] ? icon('right') + '</a>' : '</div>'); }).join('') : A.empty(T('সব ঠিক আছে 🎉', 'All caught up'), 'check')) + '</div></div>' +
        '<div class="card"><div class="card-head"><h3>' + icon('plus') + T('দ্রুত কাজ', 'Quick actions') + '</h3></div><div class="quick-grid">' +
        quickBtn('admin/notices?new=1', 'bell', T('নোটিস দিন', 'Post a notice')) + quickBtn('admin/posts?new=1', 'news', T('খবর/ব্লগ লিখুন', 'Write a post')) +
        (admin ? quickBtn('admin/students?new=1', 'users', T('শিক্ষার্থী যোগ', 'Add student')) + quickBtn('admin/marks', 'edit', T('নম্বর এন্ট্রি', 'Enter marks')) + quickBtn('admin/exams', 'award', T('ফল প্রকাশ', 'Publish results')) + quickBtn('admin/settings', 'settings', T('নাম, লোগো, রং', 'Name, logo, colours')) : quickBtn('admin/gallery?new=1', 'image', T('ছবি যোগ', 'Add photo')) + quickBtn('admin/messages', 'mail', T('বার্তা দেখুন', 'Messages'))) +
        '</div></div></div>' +
        (admin && classes.length ? '<div class="card card-pad"><h3>' + icon('chart') + T('শ্রেণিভিত্তিক শিক্ষার্থী', 'Students by class') + '</h3><div class="hbars">' + classes.map(function (k) { return '<div class="hbar"><span class="hb-l">' + h(k) + '</span><span class="hb-t"><span style="width:' + (d.byClass[k] / maxC * 100) + '%"></span></span><b>' + n(d.byClass[k]) + '</b></div>'; }).join('') + '</div></div>' : '') +
        (d.recentMessages.length ? '<div class="card"><div class="card-head"><h3>' + icon('mail') + T('সাম্প্রতিক বার্তা', 'Recent messages') + '</h3><a class="link-more" href="#/admin/messages">' + T('সব', 'All') + icon('right') + '</a></div><div class="list">' + d.recentMessages.map(function (m) { return '<div class="list-row"><span class="grow"><strong>' + h(m.name) + '</strong><small>' + h(m.subject) + ' · ' + A.fmtDateTime(m.createdAt) + '</small></span>' + (m.status === 'new' || !m.status ? '<span class="badge badge-red">' + T('নতুন', 'New') + '</span>' : '') + '</div>'; }).join('') + '</div></div>' : '');
    });
  }
  function quickBtn(href, ic, label) { return '<a class="quick-btn" href="#/' + href + '">' + icon(ic) + '<span>' + h(label) + '</span></a>'; }

  /* ============================ GENERIC TABLE ============================ */
  function listFields(t) { return t.fields.filter(function (f) { return f.list; }); }

  function cellHtml(f, v, row) {
    if (v === undefined || v === null || v === '') return '<span class="muted">—</span>';
    switch (f.type) {
      case 'bool': return C.util.bool(v) ? '<span class="tick">' + icon('check') + '</span>' : '<span class="muted">—</span>';
      case 'date': return h(A.fmtDate(v, { day: 'numeric', month: 'short', year: 'numeric' }));
      case 'meta': return /T\d/.test(v) ? h(A.fmtDateTime(v)) : h(v);
      case 'image': var u = A.imgUrl(v); return u ? '<img class="thumb" src="' + h(u) + '" alt="" loading="lazy">' : h(v);
      case 'teacher': return h(teacherName(v));
      case 'audience': return '<span class="badge">' + h(audienceLabel(v)) + '</span>';
      case 'select': return '<span class="badge ' + (TONE[v] || '') + '">' + h(optLabel(v)) + '</span>';
      case 'number': return n(v);
      case 'color': return '<span class="swatch" style="background:' + h(v) + '"></span>' + h(v);
      default: var s = String(v); return h(s.length > 70 ? s.slice(0, 68) + '…' : s);
    }
  }

  function tableView(el, r, name) {
    var t = C.TABLES[name];
    var user = A.state.session.user;
    el.innerHTML = '<div class="boot"><span class="spin lg"></span></div>';
    Promise.all([api('list', { table: name }), lookups()]).then(function (res) {
      var d = res[0];
      if (!d.ok) return A.errBox(el, d);
      cache.rows[name] = d.rows;
      var rows = d.rows;
      var hasClass = t.fields.some(function (f) { return f.name === 'class'; });
      var statusF = t.fields.filter(function (f) { return f.name === 'status' || (name === 'Posts' && f.name === 'type'); });
      var filters = { q: r.params.q || '', class: r.params.class || '', status: r.params.status || '', type: r.params.type || '' };
      var page = 0;
      var cols = listFields(t);
      var intro = INTRO[name] ? '<p class="muted small intro">' + INTRO[name]() + '</p>' : '';
      el.innerHTML = intro + '<div class="card"><div class="tbl-tools"><div class="search">' + icon('search') + '<input type="search" id="tq" placeholder="' + T('খুঁজুন…', 'Search…') + '" value="' + h(filters.q) + '"></div>' +
        (hasClass ? '<select id="tclass"><option value="">' + T('সব শ্রেণি', 'All classes') + '</option>' + cache.lookups.classes.map(function (c) { return '<option' + (c.name === filters.class ? ' selected' : '') + '>' + h(c.name) + '</option>'; }).join('') + '</select>' : '') +
        statusF.map(function (f) { return '<select data-filter="' + f.name + '"><option value="">' + h(L(f.label)) + ': ' + T('সব', 'All') + '</option>' + f.options.map(function (o) { return '<option value="' + h(o) + '"' + (filters[f.name] === o ? ' selected' : '') + '>' + h(optLabel(o)) + '</option>'; }).join('') + '</select>'; }).join('') +
        '<span class="grow"></span>' +
        '<button class="btn btn-ghost btn-sm" id="texp" title="CSV">' + icon('download') + '<span class="hide-sm">' + T('এক্সপোর্ট', 'Export') + '</span></button>' +
        (t.noCreate ? '' : '<button class="btn btn-ghost btn-sm" id="timp">' + icon('upload') + '<span class="hide-sm">' + T('ইমপোর্ট', 'Import') + '</span></button><button class="btn btn-primary btn-sm" id="tnew">' + icon('plus') + T('নতুন', 'New') + '</button>') +
        '</div><div id="tbody"></div></div>';
      function filtered() {
        var q = str($('#tq', el).value).toLowerCase();
        return rows.filter(function (x) {
          if (filters.class && String(x.class) !== filters.class) return false;
          if (filters.status && String(x.status || '') !== filters.status) return false;
          if (filters.type && String(x.type || '') !== filters.type) return false;
          if (!q) return true;
          return t.fields.some(function (f) { var v = x[f.name]; return v != null && f.type !== 'password' && String(v).toLowerCase().indexOf(q) >= 0; }) || (q.length > 0 && C.util.toAsciiDigits(q) !== q && t.fields.some(function (f) { return String(x[f.name] || '').toLowerCase().indexOf(C.util.toAsciiDigits(q)) >= 0; }));
        });
      }
      function draw() {
        var list = filtered();
        var pages = Math.max(1, Math.ceil(list.length / PAGE));
        if (page >= pages) page = pages - 1;
        var slice = list.slice(page * PAGE, page * PAGE + PAGE);
        var body = $('#tbody', el);
        if (!list.length) { body.innerHTML = A.empty(rows.length ? T('এই খোঁজে কিছু পাওয়া যায়নি', 'Nothing matches') : T('এখনো কিছু যোগ করা হয়নি', 'Nothing added yet'), t.icon); return; }
        body.innerHTML = '<div class="table-wrap"><table class="tbl data-tbl"><thead><tr>' + cols.map(function (f) { return '<th class="' + (f.type === 'number' || f.type === 'bool' ? '' : 'l') + '">' + h(L(f.label).replace(/\s*\(.*\)$/, '')) + '</th>'; }).join('') + (t.fields.some(function (f) { return f.type === 'password'; }) ? '<th>' + T('পাসওয়ার্ড', 'Password') + '</th>' : '') + '<th></th></tr></thead><tbody>' +
          slice.map(function (x, i) {
            return '<tr data-k="' + h(x[t.key]) + '"' + (t.readonly ? '' : ' class="clickable"') + '>' + cols.map(function (f) { return '<td class="' + (f.type === 'number' || f.type === 'bool' ? '' : 'l') + '">' + cellHtml(f, x[f.name], x) + '</td>'; }).join('') +
              (t.fields.some(function (f) { return f.type === 'password'; }) ? '<td>' + (x._hasPassword ? '<span class="tick">' + icon('check') + '</span>' : '<span class="badge badge-amber">' + T('নেই', 'None') + '</span>') + '</td>' : '') +
              '<td class="row-act">' + (t.readonly ? '' : icon('edit')) + '</td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<div class="pager"><span class="muted small">' + T('মোট ', 'Total ') + n(list.length) + (list.length !== rows.length ? ' / ' + n(rows.length) : '') + '</span>' + (pages > 1 ? '<span><button class="btn btn-ghost btn-sm" data-pg="-1"' + (page ? '' : ' disabled') + '>‹</button> ' + n(page + 1) + '/' + n(pages) + ' <button class="btn btn-ghost btn-sm" data-pg="1"' + (page < pages - 1 ? '' : ' disabled') + '>›</button></span>' : '') + '</div>';
        if (!t.readonly) $$('tr[data-k]', body).forEach(function (tr) {
          tr.addEventListener('click', function () {
            var row = rows.filter(function (x) { return String(x[t.key]) === tr.dataset.k; })[0];
            openForm(name, row, reload);
          });
        });
        $$('[data-pg]', body).forEach(function (b) { b.addEventListener('click', function () { page += +b.dataset.pg; draw(); el.scrollIntoView(); }); });
      }
      function reload() { tableView(el, A_route(), name); }
      $('#tq', el).addEventListener('input', function () { page = 0; draw(); });
      if ($('#tclass', el)) $('#tclass', el).addEventListener('change', function () { filters.class = this.value; page = 0; draw(); });
      $$('[data-filter]', el).forEach(function (s) { s.addEventListener('change', function () { filters[s.dataset.filter] = s.value; page = 0; draw(); }); });
      $('#texp', el).addEventListener('click', function () { exportCSV(name, filtered()); });
      if ($('#tnew', el)) $('#tnew', el).addEventListener('click', function () { openForm(name, null, reload, { class: filters.class }); });
      if ($('#timp', el)) $('#timp', el).addEventListener('click', function () { importDialog(name, reload); });
      draw();
      if (r.params.new || r.params.edit) {
        // ?new=1 / ?edit= একবারই কাজ করবে; সেভের পর আবার যেন ফর্ম না খোলে
        try { history.replaceState(null, '', location.pathname + location.search + '#/' + r.parts.join('/')); } catch (e) { }
      }
      if (r.params.new && !t.noCreate) openForm(name, null, reload, { class: filters.class });
      if (r.params.edit) { var row = rows.filter(function (x) { return String(x[t.key]) === r.params.edit; })[0]; if (row) openForm(name, row, reload); }
    });
  }
  function A_route() {
    var raw = decodeURIComponent((location.hash || '').replace(/^#\/?/, ''));
    var q = raw.split('?');
    var params = {};
    (q[1] || '').split('&').forEach(function (kv) { if (!kv) return; var x = kv.split('='); if (x[0] !== 'new' && x[0] !== 'edit') params[x[0]] = decodeURIComponent(x[1] || ''); });
    return { parts: q[0].split('/'), params: params };
  }

  var INTRO = {
    Students: function () { return T('শিক্ষার্থীর আইডি খালি রাখলে নিজে তৈরি হবে (যেমন S2026001)। অনেক শিক্ষার্থী একসাথে যোগ করতে "ইমপোর্ট" ব্যবহার করুন বা সরাসরি Google Sheet-এ লিখুন।', 'Leave Student ID blank to auto-generate. Use Import, or type directly in the Google Sheet, to add many at once.'); },
    Subjects: function () { return T('প্রতিটি শ্রেণির জন্য আলাদা বিষয় যোগ করুন। MCQ/ব্যবহারিক থাকলে পূর্ণমানের মধ্যে কত তা লিখুন। বিষয় শিক্ষক এই বিষয়ের নম্বর দিতে পারবেন।', 'Add subjects for each class. The subject teacher can enter its marks.'); },
    Classes: function () { return T('শ্রেণি শিক্ষক ঐ শ্রেণির সব বিষয়ের নম্বর ও হাজিরা দিতে পারবেন।', 'The class teacher can enter marks and attendance for the whole class.'); },
    Grades: function () { return T('বাংলাদেশের প্রচলিত গ্রেডিং দেওয়া আছে। প্রতিষ্ঠানের নিয়ম অনুযায়ী বদলাতে পারেন।', 'The standard Bangladesh grading is preset. Change it to suit your institution.'); },
    Admins: function () { return T('এডিটর শুধু নোটিস, খবর, পেইজ, গ্যালারি ও ডাউনলোড বদলাতে পারে। শিক্ষার্থীর তথ্য বা ফল দেখতে পারে না।', 'Editors can manage notices, posts, pages, gallery and downloads only.'); },
    Fees: function () { return T('প্রতিটি শিক্ষার্থীর প্রতিটি ফি-র জন্য একটি সারি। টাকা পরিশোধ হলে "পরিশোধ" ঘরে লিখুন; শিক্ষার্থী নিজের ড্যাশবোর্ডে দেখবে।', 'One row per fee per student. Update "Paid" when money is received.'); },
    AuditLog: function () { return T('কে কখন কী বদলেছে, কে লগইন করেছে আর কোন লগইনের চেষ্টা ব্যর্থ হয়েছে, সব এখানে থাকে। এই তালিকা কেউ বদলাতে বা মুছতে পারে না।', 'Who changed what and when, every login and every failed admin login. Nobody can edit or delete these rows.'); },
    Notices: function () { return T('"কারা দেখবে" থেকে ঠিক করুন নোটিসটি ওয়েবসাইটে সবাই দেখবে নাকি শুধু শিক্ষার্থী/শিক্ষক/নির্দিষ্ট শ্রেণি তাদের ড্যাশবোর্ডে দেখবে।', 'Choose who sees a notice: everyone on the website, or only students/teachers/one class on their dashboard.'); }
  };

  /* ---------- ফর্ম ---------- */
  function fieldHtml(f, v, isNew, t) {
    var id = 'f_' + f.name;
    var label = h(L(f.label || { bn: f.name }));
    var req = f.required ? ' <b class="req">*</b>' : '';
    var val = v == null ? '' : v;
    var input;
    switch (f.type) {
      case 'id':
        if (!f.editable) return '';
        input = '<input id="' + id + '" name="' + f.name + '" value="' + h(val) + '"' + (isNew ? '' : ' disabled') + ' autocomplete="off">';
        break;
      case 'meta': return '';
      case 'textarea': input = '<textarea id="' + id + '" name="' + f.name + '" rows="3">' + h(val) + '</textarea>'; break;
      case 'markdown':
        input = '<div class="md-wrap"><div class="md-bar"><button type="button" data-md="**" title="Bold"><b>B</b></button><button type="button" data-md="*" title="Italic"><i>I</i></button><button type="button" data-md="## " title="Heading">H</button><button type="button" data-md="- " title="List">•</button><button type="button" data-md="link" title="Link">' + icon('ext') + '</button><span class="grow"></span><button type="button" data-md="preview">' + icon('eye') + T('প্রিভিউ', 'Preview') + '</button></div><textarea id="' + id + '" name="' + f.name + '" rows="8">' + h(val) + '</textarea><div class="md-preview prose" hidden></div></div>';
        break;
      case 'number': input = '<input id="' + id + '" name="' + f.name + '" inputmode="decimal" value="' + h(val) + '">'; break;
      case 'date': input = '<input id="' + id + '" name="' + f.name + '" type="date" value="' + h(C.util.normDate(val) || '') + '">'; break;
      case 'time': input = '<input id="' + id + '" name="' + f.name + '" type="time" value="' + h(val) + '">'; break;
      case 'email': input = '<input id="' + id + '" name="' + f.name + '" type="email" value="' + h(val) + '">'; break;
      case 'tel': input = '<input id="' + id + '" name="' + f.name + '" inputmode="tel" value="' + h(val) + '">'; break;
      case 'url': input = '<input id="' + id + '" name="' + f.name + '" value="' + h(val) + '" placeholder="https://…">' + (f.name === 'attachment' || f.name === 'file' ? '<div class="up-row"><label class="btn btn-ghost btn-sm">' + icon('upload') + T('ফাইল আপলোড', 'Upload file') + '<input type="file" data-upload="' + f.name + '" accept="application/pdf,image/*" hidden></label><small class="muted">' + T('বা Google Drive-এর শেয়ার লিংক দিন', 'or paste a Google Drive share link') + '</small></div>' : ''); break;
      case 'color': input = '<div class="color-row"><input type="color" id="' + id + '" name="' + f.name + '" value="' + h(val || '#0f6b5c') + '"><code>' + h(val) + '</code></div>'; break;
      case 'password':
        input = '<input id="' + id + '" name="' + f.name + '" autocomplete="new-password" placeholder="' + (isNew ? T('খালি রাখলে পরে তৈরি করা যাবে', 'Can be generated later') : T('খালি রাখলে আগেরটাই থাকবে', 'Leave blank to keep current')) + '">';
        break;
      case 'bool': return '<label class="switch-row"><span>' + label + '</span><span class="switch"><input type="checkbox" name="' + f.name + '"' + (C.util.bool(val) ? ' checked' : '') + '><i></i></span></label>';
      case 'image':
        var u = A.imgUrl(val);
        input = '<div class="img-field"><div class="img-prev">' + (u ? '<img src="' + h(u) + '" alt="">' : icon('image')) + '</div><div class="grow"><input id="' + id + '" name="' + f.name + '" value="' + h(val) + '" placeholder="' + T('ছবির লিংক (Google Drive লিংকও চলবে)', 'Image link (Google Drive links work)') + '"><label class="btn btn-ghost btn-sm">' + icon('upload') + T('ছবি আপলোড', 'Upload image') + '<input type="file" data-upload="' + f.name + '" accept="image/*" hidden></label></div></div>';
        break;
      case 'select':
        var opts = f.options || [];
        if (f.optionsFrom) opts = str(A.settings()[f.optionsFrom]).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        if (val && opts.indexOf(val) < 0) opts = opts.concat([val]);
        input = '<select id="' + id + '" name="' + f.name + '">' + (f.required || f.def ? '' : '<option value="">—</option>') + opts.map(function (o) { return '<option value="' + h(o) + '"' + (String(o) === String(val) ? ' selected' : '') + '>' + h(optLabel(o)) + '</option>'; }).join('') + '</select>';
        break;
      case 'class':
        var cl = cache.lookups.classes.map(function (c) { return c.name; });
        if (val && cl.indexOf(val) < 0) cl.push(val);
        input = '<select id="' + id + '" name="' + f.name + '">' + (f.allowAll ? '<option value="">' + T('সব শ্রেণি', 'All classes') + '</option>' : (f.required ? '' : '<option value="">—</option>')) + cl.map(function (c) { return '<option' + (c === val ? ' selected' : '') + '>' + h(c) + '</option>'; }).join('') + '</select>' + (cl.length ? '' : '<small class="muted">' + T('আগে "শ্রেণি" পাতায় শ্রেণি যোগ করুন', 'Add classes first') + '</small>');
        break;
      case 'teacher':
        input = '<select id="' + id + '" name="' + f.name + '"><option value="">—</option>' + cache.lookups.teachers.map(function (x) { return '<option value="' + h(x.id) + '"' + (String(x.id) === String(val) ? ' selected' : '') + '>' + h(x.name) + ' (' + h(x.id) + ')</option>'; }).join('') + '</select>';
        break;
      case 'student':
        input = '<input id="' + id + '" name="' + f.name + '" value="' + h(val) + '" list="dl_students" autocomplete="off" placeholder="S2026001"><datalist id="dl_students"></datalist>';
        break;
      case 'audience':
        var au = ['all', 'students', 'teachers'].concat(cache.lookups.classes.map(function (c) { return 'class:' + c.name; }));
        if (val && au.indexOf(val) < 0) au.push(val);
        input = '<select id="' + id + '" name="' + f.name + '">' + au.map(function (o) { return '<option value="' + h(o) + '"' + (o === (val || 'all') ? ' selected' : '') + '>' + h(audienceLabel(o)) + '</option>'; }).join('') + '</select>';
        break;
      default: input = '<input id="' + id + '" name="' + f.name + '" value="' + h(val) + '">';
    }
    var wide = ['textarea', 'markdown', 'image', 'url'].indexOf(f.type) >= 0 || (f.type === 'text' && f.name === 'title');
    return '<label class="field' + (wide ? ' wide' : '') + '" for="' + id + '"><span>' + label + req + '</span>' + input + '</label>';
  }

  function openForm(name, row, done, preset) {
    var t = C.TABLES[name];
    var isNew = !row;
    var user = A.state.session.user;
    var data = row || {};
    if (isNew) {
      data = {};
      t.fields.forEach(function (f) { if (f.def !== undefined) data[f.name] = f.def === 'today' ? A.todayISO() : f.def; });
      if (preset && preset.class && t.fields.some(function (f) { return f.name === 'class'; })) data.class = preset.class;
    }
    var title = isNew ? T('নতুন — ', 'New — ') + L(t.label) : (str(data[t.titleField]) || data[t.key]);
    var metaInfo = !isNew ? t.fields.filter(function (f) { return f.type === 'meta' && data[f.name]; }).map(function (f) { return /At$/.test(f.name) ? T('হালনাগাদ', 'Updated') + ': ' + A.fmtDateTime(data[f.name]) : T('লিখেছেন', 'By') + ': ' + data[f.name]; }).join(' · ') : '';
    var keyInfo = !isNew && !(t.fields[0].editable) ? '<span class="badge">' + h(data[t.key]) + '</span> ' : '';
    var extra = '';
    if (name === 'Messages' && !isNew) {
      extra = '<div class="msg-view"><dl class="dl"><dt>' + T('নাম', 'Name') + '</dt><dd>' + h(data.name) + '</dd>' + (data.phone ? '<dt>' + T('মোবাইল', 'Phone') + '</dt><dd><a href="tel:' + h(data.phone) + '">' + h(data.phone) + '</a></dd>' : '') + (data.email ? '<dt>' + T('ইমেইল', 'Email') + '</dt><dd><a href="mailto:' + h(data.email) + '">' + h(data.email) + '</a></dd>' : '') + '<dt>' + T('সময়', 'Received') + '</dt><dd>' + A.fmtDateTime(data.createdAt) + '</dd></dl><h4>' + h(data.subject) + '</h4><p class="pre">' + h(data.message) + '</p></div>';
    }
    var fields = name === 'Messages' ? t.fields.filter(function (f) { return f.name === 'status'; }) : t.fields;
    var m = A.modal({
      title: title, size: 'lg', sticky: true,
      body: extra + '<form class="form grid-form" id="rowform" autocomplete="off">' + fields.map(function (f) { return fieldHtml(f, data[f.name], isNew, t); }).join('') + '</form>' + (metaInfo || keyInfo ? '<p class="muted small">' + keyInfo + h(metaInfo) + '</p>' : ''),
      foot: (!isNew ? '<button class="btn btn-ghost danger" id="fdel">' + icon('trash') + T('মুছুন', 'Delete') + '</button>' : '') + '<span class="grow"></span><button class="btn btn-ghost" data-close>' + T('বাতিল', 'Cancel') + '</button><button class="btn btn-primary" id="fsave">' + icon('check') + T('সেভ করুন', 'Save') + '</button>'
    });
    var form = $('#rowform', m.el);
    // স্টুডেন্ট ডাটালিস্ট
    var dl = $('#dl_students', m.el);
    if (dl) studentsList().then(function (list) { dl.innerHTML = list.slice(0, 3000).map(function (s) { return '<option value="' + h(s.studentId) + '">' + h(s.name) + ' · ' + h(s.class) + ' · ' + T('রোল ', 'Roll ') + h(s.roll) + '</option>'; }).join(''); });
    bindFieldHelpers(m.el);
    var dirty = false;
    form.addEventListener('input', function () { dirty = true; });
    m.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]') && dirty) {
        // মডাল বন্ধ হয়ে গেছে; শুধু জানাই
      }
    });
    $('#fsave', m.el).addEventListener('click', function () {
      var out = collect(form, fields);
      if (!isNew) out._originalKey = data[t.key];
      if (!isNew && !t.fields[0].editable) out[t.key] = data[t.key];
      var btn = this;
      A.busy(btn, true);
      api('save', { table: name, row: out }).then(function (res) {
        A.busy(btn, false);
        if (!res.ok) return toast(res.error, 'error');
        m.close();
        toast(T('সেভ হয়েছে', 'Saved'), 'success');
        afterChange(name);
        if (done) done(res.row);
      });
    });
    var del = $('#fdel', m.el);
    if (del) del.addEventListener('click', function () {
      A.confirmBox(T('"', '"') + title + T('" মুছে ফেলবেন? এটা আর ফেরত আনা যাবে না।', '" will be deleted permanently.'), T('মুছুন', 'Delete'), true).then(function (ok) {
        if (!ok) return;
        api('remove', { table: name, key: data[t.key] }).then(function (res) {
          if (!res.ok) return toast(res.error, 'error');
          m.close(); toast(T('মুছে ফেলা হয়েছে', 'Deleted'), 'success');
          afterChange(name);
          if (done) done();
        });
      });
    });
  }
  function afterChange(name) {
    if (['Classes', 'Teachers', 'Subjects', 'Exams'].indexOf(name) >= 0) cache.lookups = null;
    if (name === 'Students') cache.students = null;
    if (['Notices', 'Posts', 'Pages', 'Gallery', 'Downloads', 'Teachers', 'Classes', 'Exams', 'Students'].indexOf(name) >= 0) A.loadPublic();
    if (name === 'Messages') api('adminStats', {}).then(function (d) { if (d.ok) A.state.adminNew = d.counts.newMessages; });
  }
  function collect(form, fields) {
    var out = {};
    fields.forEach(function (f) {
      if (f.type === 'meta' || (f.type === 'id' && !f.editable)) return;
      var el = form.elements[f.name];
      if (!el) return;
      if (el.disabled && f.type === 'id') { out[f.name] = el.value; return; }
      out[f.name] = f.type === 'bool' ? el.checked : el.value;
    });
    return out;
  }

  /* ---------- ছবি/ফাইল আপলোড ও মার্কডাউন টুলবার ---------- */
  function bindFieldHelpers(root) {
    $$('input[type=file][data-upload]', root).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var file = inp.files[0]; if (!file) return;
        var target = root.querySelector('[name="' + inp.dataset.upload + '"]');
        var lab = inp.closest('label');
        lab.classList.add('loading');
        uploadFile(file).then(function (url) {
          lab.classList.remove('loading');
          if (!url) return;
          target.value = url;
          target.dispatchEvent(new Event('input', { bubbles: true }));
          var prev = target.closest('.img-field');
          if (prev) $('.img-prev', prev).innerHTML = '<img src="' + h(A.imgUrl(url) || url) + '" alt="">';
          toast(T('আপলোড হয়েছে', 'Uploaded'), 'success');
        });
        inp.value = '';
      });
    });
    $$('.img-field input[name]', root).forEach(function (inp) {
      inp.addEventListener('change', function () { var u = A.imgUrl(inp.value); $('.img-prev', inp.closest('.img-field')).innerHTML = u ? '<img src="' + h(u) + '" alt="">' : icon('image'); });
    });
    $$('input[type=color]', root).forEach(function (inp) { inp.addEventListener('input', function () { var c = inp.parentNode.querySelector('code'); if (c) c.textContent = inp.value; }); });
    $$('.md-wrap', root).forEach(function (w) {
      var ta = $('textarea', w), pv = $('.md-preview', w);
      $$('[data-md]', w).forEach(function (b) {
        b.addEventListener('click', function () {
          var k = b.dataset.md;
          if (k === 'preview') { var on = pv.hidden; pv.hidden = !on; ta.hidden = on; if (on) pv.innerHTML = A.md(ta.value) || '<p class="muted">—</p>'; b.classList.toggle('active', on); return; }
          var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e);
          var ins;
          if (k === 'link') { var url = window.prompt(T('লিংক (https://…)', 'Link (https://…)'), 'https://'); if (!url) return; ins = '[' + (sel || T('লিংক', 'link')) + '](' + url + ')'; }
          else if (k === '## ' || k === '- ') ins = k + (sel || '');
          else ins = k + (sel || T('লেখা', 'text')) + k;
          ta.setRangeText(ins, s, e, 'end'); ta.focus();
          ta.dispatchEvent(new Event('input', { bubbles: true }));
        });
      });
    });
  }
  function uploadFile(file) {
    var isImg = /^image\//.test(file.type) && file.type !== 'image/svg+xml' && file.type !== 'image/gif';
    var max = A.DEMO ? 900 : 1600;
    var p = isImg ? resizeImage(file, max) : readAsDataURL(file).then(function (d) { return { data: d, mime: file.type }; });
    return p.then(function (o) {
      var b64 = o.data.split(',')[1];
      if (b64.length > 5.5 * 1024 * 1024) { toast(T('ফাইল অনেক বড় (সর্বোচ্চ ৪ MB)', 'File too large (max 4 MB)'), 'error'); return null; }
      return api('upload', { name: file.name, mime: o.mime, data: b64 }).then(function (res) {
        if (!res.ok) { toast(res.error, 'error'); return null; }
        return res.url;
      });
    });
  }
  function readAsDataURL(file) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(file); }); }
  function resizeImage(file, max) {
    return readAsDataURL(file).then(function (url) {
      return new Promise(function (res) {
        var img = new Image();
        img.onload = function () {
          var w = img.width, hh = img.height, sc = Math.min(1, max / Math.max(w, hh));
          var c = document.createElement('canvas');
          c.width = Math.round(w * sc); c.height = Math.round(hh * sc);
          var cx = c.getContext('2d');
          cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
          cx.drawImage(img, 0, 0, c.width, c.height);
          var keepPng = file.type === 'image/png' && sc === 1 && file.size < 300000;
          res(keepPng ? { data: url, mime: 'image/png' } : { data: c.toDataURL('image/jpeg', 0.85), mime: 'image/jpeg' });
        };
        img.onerror = function () { res({ data: url, mime: file.type }); };
        img.src = url;
      });
    });
  }

  /* ---------- CSV ---------- */
  function csvFields(t) { return t.fields.filter(function (f) { return f.type !== 'meta'; }); }
  function exportCSV(name, rows) {
    var t = C.TABLES[name];
    var fs = csvFields(t).filter(function (f) { return f.type !== 'password'; });
    var out = [fs.map(function (f) { return f.name; })];
    rows.forEach(function (r) { out.push(fs.map(function (f) { return r[f.name]; })); });
    A.downloadCSV(out, name + '-' + A.todayISO() + '.csv');
  }
  function parseCSV(text) {
    text = text.replace(/^\ufeff/, '');
    var delim = text.split('\n')[0].indexOf('\t') >= 0 ? '\t' : ',';
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }
  function importDialog(name, done) {
    var t = C.TABLES[name];
    var fs = csvFields(t);
    var m = A.modal({
      title: T('ইমপোর্ট — ', 'Import — ') + L(t.label), size: 'lg',
      body: '<ol class="steps"><li>' + T('নমুনা ফাইলটি ডাউনলোড করে Excel/Google Sheet-এ খুলুন, অথবা আপনার তালিকার প্রথম সারিতে নিচের কলামের নামগুলো দিন।', 'Download the template, or make sure the first row has these column names.') + ' <button class="btn btn-ghost btn-sm" id="itpl">' + icon('download') + T('নমুনা ফাইল', 'Template') + '</button></li><li>' + T('CSV হিসেবে সেভ করে নিচে বেছে নিন, অথবা Excel থেকে কপি করে বক্সে পেস্ট করুন।', 'Save as CSV and choose it below, or copy from Excel and paste into the box.') + '</li><li>' + T('যে সারিতে আইডি আগে থেকে আছে সেটা হালনাগাদ হবে, বাকিগুলো নতুন যোগ হবে।', 'Rows with an existing ID are updated; others are added.') + '</li></ol>' +
        '<p class="small"><b>' + T('কলাম', 'Columns') + ':</b> <code class="wrap">' + fs.map(function (f) { return f.name + (f.required ? '*' : ''); }).join(', ') + '</code></p>' +
        '<label class="btn btn-ghost">' + icon('upload') + T('CSV ফাইল বেছে নিন', 'Choose CSV file') + '<input type="file" id="ifile" accept=".csv,text/csv,.tsv,.txt" hidden></label>' +
        '<textarea id="itext" rows="7" class="mono" placeholder="' + fs.map(function (f) { return f.name; }).slice(0, 5).join(',') + '…"></textarea><div id="iprev" class="small"></div>' +
        '<label class="switch-row"><span>' + T('ভুল সারি বাদ দিয়ে বাকিগুলো সেভ করুন', 'Skip rows with errors and save the rest') + '</span><span class="switch"><input type="checkbox" id="iskip"><i></i></span></label>',
      foot: '<button class="btn btn-ghost" data-close>' + T('বাতিল', 'Cancel') + '</button><button class="btn btn-primary" id="igo" disabled>' + icon('upload') + T('ইমপোর্ট করুন', 'Import') + '</button>'
    });
    var parsed = null;
    $('#itpl', m.el).addEventListener('click', function () { A.downloadCSV([fs.map(function (f) { return f.name; })], name + '-template.csv'); });
    function analyse() {
      var rows = parseCSV($('#itext', m.el).value);
      var prev = $('#iprev', m.el);
      parsed = null; $('#igo', m.el).disabled = true;
      if (rows.length < 2) { prev.innerHTML = rows.length ? '<span class="text-red">' + T('শুধু শিরোনামের সারি আছে, কোনো ডাটা নেই।', 'Only a header row found.') + '</span>' : ''; return; }
      var head = rows[0].map(function (x) { return String(x).trim(); });
      var map = head.map(function (hd) {
        var low = hd.toLowerCase();
        var f = fs.filter(function (f) { return f.name.toLowerCase() === low || (f.label && (f.label.bn === hd || String(f.label.en).toLowerCase() === low)); })[0];
        return f ? f.name : null;
      });
      var known = map.filter(Boolean);
      if (!known.length) { prev.innerHTML = '<span class="text-red">' + T('কলামের নাম চেনা যায়নি। নমুনা ফাইলের মতো নাম দিন।', 'Column names not recognised. Use the template names.') + '</span>'; return; }
      parsed = rows.slice(1).map(function (r) { var o = {}; map.forEach(function (k, i) { if (k) o[k] = r[i] == null ? '' : String(r[i]).trim(); }); return o; });
      var unknown = head.filter(function (x, i) { return !map[i]; });
      prev.innerHTML = '<span class="text-green">' + icon('check') + n(parsed.length) + T('টি সারি পাওয়া গেছে', ' rows found') + '</span> · ' + T('চেনা কলাম: ', 'Matched: ') + h(known.join(', ')) + (unknown.length ? '<br><span class="muted">' + T('বাদ যাবে: ', 'Ignored: ') + h(unknown.join(', ')) + '</span>' : '');
      $('#igo', m.el).disabled = false;
    }
    $('#itext', m.el).addEventListener('input', analyse);
    $('#ifile', m.el).addEventListener('change', function () {
      var f = this.files[0]; if (!f) return;
      var fr = new FileReader(); fr.onload = function () { $('#itext', m.el).value = fr.result; analyse(); }; fr.readAsText(f, 'utf-8');
    });
    $('#igo', m.el).addEventListener('click', function () {
      if (!parsed) return;
      var btn = this; A.busy(btn, true);
      api('bulkImport', { table: name, rows: parsed, skipErrors: $('#iskip', m.el).checked }).then(function (res) {
        A.busy(btn, false);
        var prev = $('#iprev', m.el);
        if (!res.ok) { prev.innerHTML = '<div class="note err"><b>' + h(res.error) + '</b>' + (res.errors ? '<ul>' + res.errors.map(function (e) { return '<li>' + h(e) + '</li>'; }).join('') + '</ul>' : '') + '</div>'; return; }
        m.close();
        toast(T('নতুন ', 'Added ') + n(res.created) + T(', হালনাগাদ ', ', updated ') + n(res.updated) + (res.errors && res.errors.length ? T(', বাদ গেছে ', ', skipped ') + n(res.errors.length) : ''), 'success');
        afterChange(name);
        if (done) done();
      });
    });
  }

  /* ============================ EXAMS ============================ */
  function examsView(el, r) {
    el.innerHTML = '<div class="boot"><span class="spin lg"></span></div>';
    api('list', { table: 'Exams' }).then(function (d) {
      if (!d.ok) return A.errBox(el, d);
      el.innerHTML = '<p class="muted small intro">' + T('ধাপ: ১) পরীক্ষা তৈরি → ২) শিক্ষকরা নম্বর দেবেন → ৩) অগ্রগতি দেখে "এন্ট্রি বন্ধ" → ৪) "ফল প্রকাশ" চাপলেই ওয়েবসাইট ও ড্যাশবোর্ডে ফল দেখা যাবে।', 'Steps: 1) create exam → 2) teachers enter marks → 3) lock entry → 4) publish — results appear on the website and dashboards.') + '</p>' +
        '<div class="row-between mb"><span></span><button class="btn btn-primary btn-sm" id="enew">' + icon('plus') + T('নতুন পরীক্ষা', 'New exam') + '</button></div>' +
        (d.rows.length ? '<div class="exam-cards">' + d.rows.map(function (e) {
          var pub = C.util.bool(e.published), lock = C.util.bool(e.locked);
          return '<div class="card exam-card" data-id="' + h(e.id) + '"><div class="ec-top"><div><h3>' + h(e.name) + '</h3><small class="muted">' + (e.class ? h(e.class) : T('সব শ্রেণি', 'All classes')) + (e.startDate ? ' · ' + A.fmtDate(e.startDate) : '') + '</small></div><button class="btn-icon" data-edit title="' + T('এডিট', 'Edit') + '">' + icon('edit') + '</button></div>' +
            '<div class="ec-status"><span class="badge ' + (pub ? 'badge-green' : 'badge-amber') + '">' + (pub ? T('ফল প্রকাশিত', 'Published') : T('অপ্রকাশিত', 'Not published')) + '</span><span class="badge ' + (lock ? 'badge-red' : '') + '">' + (lock ? icon('lock') + T('এন্ট্রি বন্ধ', 'Entry locked') : icon('unlock') + T('এন্ট্রি চালু', 'Entry open')) + '</span></div>' +
            '<div class="ec-actions"><button class="btn btn-ghost btn-sm" data-ov>' + icon('chart') + T('অগ্রগতি', 'Progress') + '</button><button class="btn btn-ghost btn-sm" data-lock>' + icon(lock ? 'unlock' : 'lock') + (lock ? T('এন্ট্রি চালু', 'Unlock') : T('এন্ট্রি বন্ধ', 'Lock')) + '</button><a class="btn btn-ghost btn-sm" href="#/admin/results?exam=' + encodeURIComponent(e.id) + '">' + icon('award') + T('ফলাফল', 'Results') + '</a><button class="btn btn-sm ' + (pub ? 'btn-ghost' : 'btn-primary') + '" data-pub>' + icon(pub ? 'eye' : 'check') + (pub ? T('প্রকাশ বাতিল', 'Unpublish') : T('ফল প্রকাশ করুন', 'Publish result')) + '</button></div></div>';
        }).join('') + '</div>' : '<div class="card card-pad">' + A.empty(T('এখনো কোনো পরীক্ষা নেই', 'No exams yet'), 'award') + '</div>');
      function reload() { cache.lookups = null; examsView(el, r); }
      lookups().then(function () {
        $('#enew', el).addEventListener('click', function () { openForm('Exams', null, reload); });
        $$('.exam-card', el).forEach(function (card) {
          var e = d.rows.filter(function (x) { return x.id === card.dataset.id; })[0];
          $('[data-edit]', card).addEventListener('click', function () { openForm('Exams', e, reload); });
          $('[data-lock]', card).addEventListener('click', function () {
            api('publishExam', { examId: e.id, locked: !C.util.bool(e.locked) }).then(function (res) { if (!res.ok) return toast(res.error, 'error'); toast(res.exam.locked ? T('নম্বর এন্ট্রি বন্ধ করা হলো', 'Marks entry locked') : T('নম্বর এন্ট্রি চালু হলো', 'Marks entry opened'), 'success'); reload(); });
          });
          $('[data-pub]', card).addEventListener('click', function () {
            var to = !C.util.bool(e.published);
            A.confirmBox(to ? T('"' + e.name + '" এর ফল প্রকাশ করবেন? শিক্ষার্থী, অভিভাবক ও ওয়েবসাইটে সবাই দেখতে পাবে।', 'Publish results of "' + e.name + '"? Students, parents and website visitors will see them.') : T('ফল প্রকাশ বাতিল করবেন? ওয়েবসাইট ও ড্যাশবোর্ড থেকে লুকিয়ে যাবে।', 'Unpublish? Results will be hidden.'), to ? T('প্রকাশ করুন', 'Publish') : T('বাতিল করুন', 'Unpublish'), !to).then(function (ok) {
              if (!ok) return;
              api('publishExam', { examId: e.id, published: to }).then(function (res) { if (!res.ok) return toast(res.error, 'error'); toast(to ? T('ফল প্রকাশিত হয়েছে 🎉', 'Results published') : T('প্রকাশ বাতিল হয়েছে', 'Unpublished'), 'success'); A.loadPublic(); reload(); });
            });
          });
          $('[data-ov]', card).addEventListener('click', function () { examOverview(e); });
        });
      });
    });
  }
  function examOverview(e) {
    var m = A.modal({ title: T('নম্বর এন্ট্রির অগ্রগতি — ', 'Marks entry progress — ') + e.name, size: 'lg', body: '<div class="boot"><span class="spin lg"></span></div>', focus: false });
    api('examOverview', { examId: e.id }).then(function (d) {
      if (!d.ok) return A.errBox(m.body, d);
      m.body.innerHTML = d.classes.length ? d.classes.map(function (c) {
        return '<div class="ov-class"><h4>' + h(c.name) + ' <small class="muted">' + n(c.students) + T(' জন', ' students') + '</small></h4>' + (c.subjects.length ? '<div class="ov-list">' + c.subjects.map(function (s) {
          var pct = c.students ? Math.round(s.entered / c.students * 100) : 0;
          return '<a class="ov-row" href="#/admin/marks?exam=' + encodeURIComponent(e.id) + '&subject=' + encodeURIComponent(s.id) + '" data-close><span class="ov-name">' + h(s.name) + '<small>' + h(s.teacher || T('শিক্ষক দেওয়া হয়নি', 'No teacher')) + '</small></span><span class="ov-bar"><span style="width:' + pct + '%" class="' + (pct >= 100 ? 'done' : '') + '"></span></span><b>' + n(s.entered) + '/' + n(c.students) + '</b></a>';
        }).join('') + '</div>' : '<p class="muted small">' + T('এই শ্রেণিতে কোনো বিষয় নেই', 'No subjects') + '</p>') + '</div>';
      }).join('') : A.empty(T('কোনো শ্রেণি নেই', 'No classes'), 'layers');
    });
  }

  /* ============================ SETTINGS ============================ */
  function settingsView(el) {
    var st = A.settings();
    var groups = C.SETTINGS_GROUPS;
    var gkeys = Object.keys(groups);
    el.innerHTML = '<p class="muted small intro">' + T('এখান থেকে প্রতিষ্ঠানের নাম, লোগো, রং, যোগাযোগ, হোমপেইজের লেখা আর কোন ফিচার চালু থাকবে সব বদলানো যায়। সেভ করার সাথে সাথে ওয়েবসাইটে দেখা যাবে।', 'Change the name, logo, colours, contact details, home page text and features here. Changes go live as soon as you save.') + '</p>' +
      '<div class="tabs" id="stabs">' + gkeys.map(function (g, i) { return '<button type="button" data-g="' + g + '" class="' + (i ? '' : 'active') + '">' + h(L(groups[g])) + '</button>'; }).join('') + '</div>' +
      '<form class="card card-pad form grid-form" id="sform">' + C.SETTINGS.map(function (s) {
        var f = { name: s.key, type: s.type, label: s.label, options: s.options };
        return '<div class="sgroup" data-sg="' + s.group + '"' + (s.group === gkeys[0] ? '' : ' hidden') + '>' + fieldHtml(f, st[s.key], true) + '</div>';
      }).join('') + '<div class="theme-preview wide sgroup" data-sg="theme" hidden><span class="muted small">' + T('প্রিভিউ', 'Preview') + '</span><div class="tp-box"><span class="btn btn-primary btn-sm">' + T('প্রধান বাটন', 'Primary button') + '</span><span class="badge badge-accent">' + T('দ্বিতীয় রং', 'Accent') + '</span></div></div></form>' +
      '<div class="sticky-save card"><span class="muted small" id="sstate"></span><button class="btn btn-primary" id="ssave">' + icon('check') + T('সব সেভ করুন', 'Save all') + '</button></div>';
    bindFieldHelpers(el);
    $$('#stabs button', el).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#stabs button', el).forEach(function (x) { x.classList.toggle('active', x === b); });
        $$('.sgroup', el).forEach(function (s) { s.hidden = s.dataset.sg !== b.dataset.g; });
      });
    });
    var form = $('#sform', el);
    form.addEventListener('input', function (e) {
      A.state.dirty = true;
      $('#sstate', el).textContent = T('সেভ করা হয়নি', 'Unsaved changes');
      if (e.target.type === 'color') A.applyTheme({ primaryColor: form.elements.primaryColor.value, accentColor: form.elements.accentColor.value });
    });
    $('#ssave', el).addEventListener('click', function () {
      var out = {};
      C.SETTINGS.forEach(function (s) { var i = form.elements[s.key]; if (!i) return; out[s.key] = s.type === 'bool' ? i.checked : i.value; });
      var btn = this; A.busy(btn, true);
      api('saveSettings', { settings: out }).then(function (res) {
        A.busy(btn, false);
        if (!res.ok) return toast(res.error, 'error');
        A.state.dirty = false;
        $('#sstate', el).textContent = T('সেভ হয়েছে ✓', 'Saved ✓');
        toast(T('সেটিংস সেভ হয়েছে', 'Settings saved'), 'success');
        A.loadPublic(true);
      });
    });
  }

  /* ============================ PASSWORDS ============================ */
  function passwordsView(el) {
    lookups().then(function (lk) {
      el.innerHTML = '<div class="grid-2 dash-grid"><form class="card card-pad form" id="pgf"><h3>' + icon('key') + T('পাসওয়ার্ড তৈরি', 'Generate passwords') + '</h3>' +
        '<p class="muted small">' + T('প্রত্যেকের জন্য ৬ সংখ্যার নতুন পাসওয়ার্ড তৈরি হবে। পরে প্রিন্ট করে স্লিপ কেটে দিতে পারবেন। শিক্ষার্থী চাইলে লগইন করে নিজে বদলাতে পারবে।', 'Creates a new 6-digit password for each person, ready to print as slips. Users can change it after logging in.') + '</p>' +
        '<div class="seg full" id="pgt"><button type="button" class="active" data-t="students">' + T('শিক্ষার্থী', 'Students') + '</button><button type="button" data-t="teachers">' + T('শিক্ষক', 'Teachers') + '</button></div>' +
        '<label class="field" id="pgc"><span>' + T('শ্রেণি', 'Class') + '</span><select name="class"><option value="">' + T('সব শ্রেণি', 'All classes') + '</option>' + lk.classes.map(function (c) { return '<option>' + h(c.name) + '</option>'; }).join('') + '</select></label>' +
        '<label class="switch-row"><span>' + T('শুধু যাদের পাসওয়ার্ড নেই', 'Only those without a password') + '</span><span class="switch"><input type="checkbox" name="onlyMissing" checked><i></i></span></label>' +
        '<label class="field"><span>' + T('নির্দিষ্ট আইডি (ঐচ্ছিক, কমা দিয়ে)', 'Specific IDs (optional, comma separated)') + '</span><input name="ids" placeholder="S2026001, S2026002"></label>' +
        '<button class="btn btn-primary" type="submit">' + icon('key') + T('তৈরি করুন', 'Generate') + '</button></form>' +
        '<div class="card card-pad"><h3>' + icon('help') + T('কীভাবে কাজ করে', 'How it works') + '</h3><ul class="plain-list"><li>' + T('শিক্ষার্থী লগইন করবে শিক্ষার্থী আইডি + পাসওয়ার্ড দিয়ে।', 'Students sign in with Student ID + password.') + '</li><li>' + T('শিক্ষক লগইন করবেন শিক্ষক আইডি + পাসওয়ার্ড দিয়ে।', 'Teachers sign in with Teacher ID + password.') + '</li><li>' + T('কেউ পাসওয়ার্ড ভুলে গেলে এখান থেকে শুধু তার আইডি দিয়ে নতুন তৈরি করুন।', 'If someone forgets, generate a new one for their ID only.') + '</li><li>' + T('Google Sheet-এর password কলামে সরাসরি সাধারণ পাসওয়ার্ড লিখে দিলেও চলবে; প্রথম লগইনে তা নিজে থেকেই গোপন (hash) হয়ে যাবে।', 'You can also type a plain password into the sheet; it is hashed automatically on first login.') + '</li></ul></div></div><div id="pgout"></div>';
      var target = 'students';
      $$('#pgt button', el).forEach(function (b) { b.addEventListener('click', function () { target = b.dataset.t; $$('#pgt button', el).forEach(function (x) { x.classList.toggle('active', x === b); }); $('#pgc', el).style.display = target === 'students' ? '' : 'none'; }); });
      $('#pgf', el).addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target;
        var ids = str(f.elements['ids'].value).split(/[,\s]+/).filter(Boolean);
        var msg = ids.length ? n(ids.length) + T(' জনের', ' people') : (f.elements['onlyMissing'].checked ? T('যাদের পাসওয়ার্ড নেই তাদের', 'everyone without a password') : T('সবার (পুরনো পাসওয়ার্ড আর কাজ করবে না)', 'everyone (old passwords will stop working)'));
        A.confirmBox(T('নতুন পাসওয়ার্ড তৈরি হবে: ', 'Generate new passwords for: ') + msg + '?', T('তৈরি করুন', 'Generate'), !f.elements['onlyMissing'].checked && !ids.length).then(function (ok) {
          if (!ok) return;
          var btn = f.querySelector('button[type=submit]'); A.busy(btn, true);
          api('genPasswords', { target: target, class: target === 'students' ? f.elements['class'].value : '', onlyMissing: f.elements['onlyMissing'].checked, ids: ids }).then(function (res) {
            A.busy(btn, false);
            if (!res.ok) return toast(res.error, 'error');
            cache.students = null;
            if (!res.list.length) { toast(T('কারো জন্য তৈরি করার দরকার হয়নি', 'Nobody matched'), 'error'); return; }
            showSlips(res.list, target);
          });
        });
      });
    });
    function showSlips(list, target) {
      var box = $('#pgout', el);
      var site = A.siteName();
      var loginUrl = location.href.split('#')[0] + '#/login';
      box.innerHTML = '<div class="card"><div class="card-head wrap"><div><h3>' + n(list.length) + T(' জনের নতুন পাসওয়ার্ড', ' new passwords') + '</h3><small class="text-red">' + T('এই তালিকা শুধু এখনই দেখা যাবে। এখনই প্রিন্ট বা ডাউনলোড করে রাখুন।', 'This list is shown only now. Print or download it.') + '</small></div><div class="head-actions"><button class="btn btn-ghost btn-sm" id="slcsv">' + icon('download') + 'CSV</button><button class="btn btn-primary btn-sm" id="slprint">' + icon('print') + T('স্লিপ প্রিন্ট', 'Print slips') + '</button></div></div>' +
        '<div class="slips" id="slips">' + list.map(function (x) { return '<div class="slip"><strong>' + h(site) + '</strong><span>' + h(x.name) + (x.class ? ' · ' + h(x.class) + (x.section ? ' (' + h(x.section) + ')' : '') + (x.roll ? ' · ' + T('রোল ', 'Roll ') + h(x.roll) : '') : '') + '</span><div class="slip-cred"><span>' + T('আইডি', 'ID') + ': <b>' + h(x.id) + '</b></span><span>' + T('পাসওয়ার্ড', 'Password') + ': <b class="mono">' + h(x.password) + '</b></span></div><small>' + h(loginUrl) + '</small></div>'; }).join('') + '</div></div>';
      $('#slprint', el).addEventListener('click', function () { A.printEl($('#slips', el)); });
      $('#slcsv', el).addEventListener('click', function () { A.downloadCSV([['id', 'name', 'class', 'section', 'roll', 'password']].concat(list.map(function (x) { return [x.id, x.name, x.class, x.section, x.roll, x.password]; })), target + '-passwords.csv'); });
      box.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function myAccount(el) {
    el.innerHTML = '<div id="pwx"></div>';
    // শিক্ষার্থী/শিক্ষকের একই ফর্ম
    var html = '<div class="card card-pad narrow-card"><h3>' + icon('key') + T('আমার পাসওয়ার্ড পরিবর্তন', 'Change my password') + '</h3><form class="form" id="apw"><label class="field"><span>' + T('বর্তমান পাসওয়ার্ড', 'Current password') + '</span><input type="password" name="old" required></label><label class="field"><span>' + T('নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'New password (min 6)') + '</span><input type="password" name="nw" minlength="6" required></label><label class="field"><span>' + T('আবার নতুন পাসওয়ার্ড', 'Repeat new password') + '</span><input type="password" name="nw2" minlength="6" required></label><button class="btn btn-primary">' + icon('check') + T('পরিবর্তন করুন', 'Update') + '</button></form>' + (A.DEMO ? '' : '<p class="muted small">' + T('শুরুর admin / admin123 পাসওয়ার্ড অবশ্যই বদলে নিন।', 'Be sure to change the starter admin / admin123 password.') + '</p>') + '</div>';
    el.innerHTML = html;
    $('#apw', el).addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (f.elements['nw'].value !== f.elements['nw2'].value) return toast(T('নতুন পাসওয়ার্ড দুটো মেলেনি', 'Passwords do not match'), 'error');
      var btn = f.querySelector('button'); A.busy(btn, true);
      api('changePassword', { oldPassword: f.elements['old'].value, newPassword: f.elements['nw'].value }).then(function (res) {
        A.busy(btn, false);
        if (!res.ok) return toast(res.error, 'error');
        f.reset(); toast(T('পাসওয়ার্ড বদলানো হয়েছে', 'Password updated'), 'success');
      });
    });
  }

  /* ============================ HELP ============================ */
  function helpView(el) {
    var items = [
      [T('নোটিস দেবো কীভাবে?', 'How do I post a notice?'), T('বাম মেনু → নোটিস → "নতুন"। শিরোনাম, তারিখ, বিস্তারিত লিখে সেভ করুন। "কারা দেখবে" অপশনে নির্দিষ্ট শ্রেণি বেছে নিলে শুধু সেই শ্রেণির শিক্ষার্থীরা ড্যাশবোর্ডে দেখবে।', 'Menu → Notices → New. Use "Audience" to target one class.')],
      [T('ফল প্রকাশের পুরো ধাপ', 'Publishing results, step by step'), T('১) শ্রেণি, বিষয়, শিক্ষার্থী ও শিক্ষক যোগ করুন। ২) "পরীক্ষা ও প্রকাশ" থেকে পরীক্ষা তৈরি করুন। ৩) শিক্ষকরা নিজের লগইন থেকে নম্বর দেবেন (বা আপনি "নম্বর এন্ট্রি" থেকে দেবেন)। ৪) "অগ্রগতি" দেখে সব নম্বর এসেছে কিনা দেখুন, তারপর "এন্ট্রি বন্ধ"। ৫) "ফল প্রকাশ করুন" চাপুন। GPA, গ্রেড ও মেধাক্রম নিজে থেকে হিসাব হবে।', '1) Add classes, subjects, students, teachers. 2) Create the exam. 3) Teachers enter marks. 4) Check progress and lock. 5) Publish. GPA, grades and merit are calculated automatically.')],
      [T('ছবি কীভাবে দেবো?', 'How do I add images?'), T('যেকোনো ছবির ঘরে "ছবি আপলোড" চাপুন — ছবিটি আপনার Google Drive-এ জমা হবে। অথবা Drive-এ ছবি রেখে "Anyone with the link" করে লিংক পেস্ট করুন।', 'Click "Upload image" — it is saved to your Google Drive. Or paste a Drive link shared as "Anyone with the link".')],
      [T('অনেক শিক্ষার্থী একসাথে যোগ', 'Adding many students at once'), T('শিক্ষার্থী পাতায় "ইমপোর্ট" → নমুনা ফাইল ডাউনলোড → Excel-এ পূরণ → পেস্ট বা CSV দিন। অথবা সরাসরি Google Sheet-এর Students ট্যাবে লিখুন — ওয়েবসাইট নিজে থেকেই আপডেট হবে।', 'Students → Import, or type directly into the Students tab of the Google Sheet.')],
      [T('Google Sheet-এ সরাসরি বদলালে?', 'Editing the Google Sheet directly'), T('সব ডাটা Google Sheet-এ থাকে, তাই শিটে বদলালেও চলবে। শিটে বদলের পর ওয়েবসাইটে দেখাতে সর্বোচ্চ ৫ মিনিট লাগতে পারে, অথবা শিটের "🏫 EduSheet → ক্যাশ পরিষ্কার" চাপুন।', 'All data lives in the Google Sheet, so editing it there works too. The website updates within 5 minutes, or use the sheet menu "EduSheet → Clear cache".')],
      [T('শিক্ষার্থী পাসওয়ার্ড ভুলে গেলে', 'A student forgot the password'), T('"লগইন পাসওয়ার্ড" পাতায় তার আইডি লিখে নতুন পাসওয়ার্ড তৈরি করুন।', 'Generate a new one for their ID on the Login passwords page.')],
      [T('এডিটর কী করতে পারে?', 'What can an editor do?'), T('এডিটর শুধু নোটিস, খবর/ব্লগ, পেইজ, গ্যালারি, ডাউনলোড আর বার্তা দেখতে পারে। শিক্ষার্থীর তথ্য, ফল বা সেটিংস দেখতে পারে না।', 'Editors manage website content only.')],
      [T('লেখা সাজানো (বোল্ড, তালিকা)', 'Formatting text'), T('**দুই তারকা** = বোল্ড, *এক তারকা* = ইটালিক, লাইনের শুরুতে "- " = তালিকা, "## " = উপশিরোনাম, [লেখা](লিংক) = লিংক। লেখার উপরের ছোট বাটনগুলোও ব্যবহার করতে পারেন।', '**bold**, *italic*, "- " for lists, "## " for headings, [text](link) for links.')]
    ];
    el.innerHTML = '<div class="card">' + items.map(function (x, i) { return '<details class="faq"' + (i ? '' : ' open') + '><summary>' + h(x[0]) + '</summary><p>' + h(x[1]) + '</p></details>'; }).join('') + '</div><p class="muted small center">EduSheet v' + h(C.VERSION) + (A.DEMO ? ' · ' + T('ডেমো মোড', 'Demo mode') + ' · <a href="javascript:void 0" id="dreset">' + T('ডেমো ডাটা আবার শুরু থেকে', 'Reset demo data') + '</a>' : '') + '</p>';
    var rs = $('#dreset', el);
    if (rs) rs.addEventListener('click', function () { A.confirmBox(T('ডেমোর সব পরিবর্তন মুছে শুরুর অবস্থায় ফিরবে।', 'All demo changes will be reset.'), T('রিসেট', 'Reset'), true).then(function (ok) { if (!ok) return; window.EduDemo.reset(); localStorage.removeItem('edusheet-session'); localStorage.removeItem('edusheet-pub:demo'); location.hash = '#/'; location.reload(); }); });
  }

  window.EduAdmin = { nav: nav };
})();
