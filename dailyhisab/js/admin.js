/* DailyHisab — Admin CMS. Only the first user row in the Users sheet is accepted by the backend. */
(function () {
  'use strict';
  var API = window.DH_API;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dt(s) { return s ? new Date(s).toLocaleString('en-GB') : '—'; }
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function download(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  var A = { tab: 'dashboard', users: [], site: {}, data: null, dataUser: '', q: '' };

  async function call(action, payload) {
    try { return await API.call(action, payload); }
    catch (e) {
      if (e.auth || /Admin only/.test(e.message)) { showLogin(e.auth ? e.message : 'This account is not the admin.'); }
      throw e;
    }
  }
  function fail(e) { toast(e.message || String(e)); }

  function showModal(html) {
    var m = $('#modal'); m.innerHTML = '<div class="sheet">' + html + '</div>'; m.classList.remove('hidden');
    m.onclick = function (ev) { if (ev.target === m) closeModal(); };
    $$('[data-close]', m).forEach(function (b) { b.onclick = closeModal; });
    return m;
  }
  function closeModal() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }
  var X = '<svg class="i" aria-hidden="true"><use href="#i-close"/></svg>';
  function confirmBox(msg) {
    return new Promise(function (res) {
      var m = showModal('<div class="sheet-body"><p class="dlg-msg">' + esc(msg) + '</p><div class="actions"><button class="btn ghost" data-no>Cancel</button><button class="btn danger" data-yes>Delete</button></div></div>');
      $('[data-no]', m).onclick = function () { closeModal(); res(false); };
      $('[data-yes]', m).onclick = function () { closeModal(); res(true); };
    });
  }

  /* ------------------------------ tabs ------------------------------ */
  function go(tab) {
    A.tab = tab;
    $$('.admin-tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === tab); });
    $('#body').innerHTML = '<p class="muted">Loading…</p>';
    ({ dashboard: dashboard, users: users, data: userData, site: site, log: activity })[tab]().catch(fail);
  }

  async function dashboard() {
    var d = await call('adminStats');
    A.users = d.users;
    var tot = d.users.reduce(function (s, u) { s.e += u.entries; s.i += u.income; s.x += u.expense; if (u.active) s.a++; return s; }, { e: 0, i: 0, x: 0, a: 0 });
    $('#body').innerHTML =
      '<div class="cards">' +
      card('Users', d.users.length) + card('Active users', tot.a) + card('Total entries', tot.e) +
      card('Total income', num(tot.i)) + card('Total expense', num(tot.x)) + card('Net', num(tot.i - tot.x)) + '</div>' +
      '<div class="table-wrap"><table><thead><tr><th>User</th><th>Name</th><th>Status</th><th class="num">Entries</th><th class="num">Income</th><th class="num">Expense</th><th class="num">Net</th><th>Last login</th><th></th></tr></thead><tbody>' +
      d.users.map(function (u) {
        return '<tr><td>' + esc(u.username) + (u.isAdmin ? ' <span class="pill">admin</span>' : '') + '</td><td>' + esc(u.displayName) + '</td><td>' + status(u.active) + '</td>' +
          '<td class="num">' + u.entries + '</td><td class="num">' + num(u.income) + '</td><td class="num">' + num(u.expense) + '</td><td class="num">' + num(u.income - u.expense) + '</td>' +
          '<td>' + esc(dt(u.lastLogin)) + '</td><td><button class="mini-btn" data-view="' + esc(u.username) + '">View data</button></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="muted small">Totals add raw amounts and ignore currency differences between accounts.</p>';
    $$('[data-view]').forEach(function (b) { b.onclick = function () { A.dataUser = b.dataset.view; go('data'); }; });
  }
  function card(k, v) { return '<div class="card"><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) + '</div></div>'; }
  function status(on) { return on ? '<span class="pill">active</span>' : '<span class="pill off">disabled</span>'; }

  /* ------------------------------ users ------------------------------ */
  async function users() {
    var d = await call('adminUsers');
    A.users = d.users;
    $('#body').innerHTML =
      '<div class="toolbar"><button class="btn primary" id="newUser">+ New user</button><span class="muted small">Row 2 of the Users sheet is the admin. You can also add users straight in the sheet (a plain password typed there is hashed on first login; the sheet menu DailyHisab avoids typing it at all).</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Username</th><th>Display name</th><th>Status</th><th>Created</th><th>Last login</th><th>Actions</th></tr></thead><tbody>' +
      d.users.map(function (u) {
        return '<tr><td><b>' + esc(u.username) + '</b>' + (u.isAdmin ? ' <span class="pill">admin</span>' : '') + '</td><td>' + esc(u.displayName) + '</td><td>' + status(u.active) + '</td>' +
          '<td>' + esc(dt(u.createdAt)) + '</td><td>' + esc(dt(u.lastLogin)) + '</td><td>' +
          '<button class="mini-btn" data-edit="' + esc(u.username) + '">Edit</button> ' +
          '<button class="mini-btn" data-pass="' + esc(u.username) + '">Reset password</button> ' +
          (u.isAdmin ? '' : '<button class="mini-btn" data-toggle="' + esc(u.username) + '">' + (u.active ? 'Disable' : 'Enable') + '</button> <button class="mini-btn red" data-del="' + esc(u.username) + '">Delete</button>') +
          '</td></tr>';
      }).join('') + '</tbody></table></div>';
    $('#newUser').onclick = function () { userForm(null); };
    $$('[data-edit]').forEach(function (b) { b.onclick = function () { userForm(A.users.find(function (u) { return u.username === b.dataset.edit; })); }; });
    $$('[data-pass]').forEach(function (b) {
      b.onclick = async function () {
        var name = b.dataset.pass;
        var m = showModal('<div class="sheet-head"><button class="icon-btn" data-close>' + X + '</button><h2>Reset password · ' + esc(name) + '</h2></div><div class="sheet-body">' +
          '<label class="field-label">New password (min 8 characters)</label><input class="input" type="password" id="npw" autocomplete="new-password">' +
          '<div class="actions"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="doPw">Save</button></div></div>');
        var p = await new Promise(function (res) {
          $('#doPw', m).onclick = function () { res($('#npw', m).value); };
          $$('[data-close]', m).forEach(function (c) { c.addEventListener('click', function () { res(''); }); });
        });
        closeModal();
        if (!p) return;
        if (p.length < 8) return toast('Password must be at least 8 characters');
        try { await call('adminSaveUser', { user: { username: b.dataset.pass, password: p } }); toast('Password reset. The user was signed out everywhere.'); } catch (e) { fail(e); }
      };
    });
    $$('[data-toggle]').forEach(function (b) {
      b.onclick = async function () {
        var u = A.users.find(function (x) { return x.username === b.dataset.toggle; });
        try { await call('adminSaveUser', { user: { username: u.username, active: !u.active } }); toast('Saved'); users().catch(fail); } catch (e) { fail(e); }
      };
    });
    $$('[data-del]').forEach(function (b) {
      b.onclick = function () {
        var name = b.dataset.del;
        var m = showModal('<div class="sheet-head expense"><button class="icon-btn" data-close aria-label="Close">' + X + '</button><h2>Delete ' + esc(name) + '?</h2></div><div class="sheet-body">' +
          '<p>This removes the user from the Users sheet. They can no longer log in.</p>' +
          '<label class="setting"><span>Also delete their tab, categories and accounts (cannot be undone)</span><span class="switch"><input type="checkbox" id="delData"><span></span></span></label>' +
          '<div class="actions"><button class="btn ghost" data-close>Cancel</button><button class="btn danger" id="doDel">Delete</button></div></div>');
        $('#doDel', m).onclick = async function () {
          try { await call('adminDeleteUser', { username: name, deleteData: $('#delData', m).checked }); closeModal(); toast('Deleted'); users().catch(fail); } catch (e) { fail(e); }
        };
      };
    });
  }

  function userForm(u) {
    var isNew = !u; u = u || { username: '', displayName: '', active: true };
    var m = showModal('<div class="sheet-head"><button class="icon-btn" data-close aria-label="Close">' + X + '</button><h2>' + (isNew ? 'New user' : 'Edit ' + esc(u.username)) + '</h2></div><div class="sheet-body">' +
      '<label class="field-label">Username (3-30: a-z, 0-9, _)</label><input class="input" id="fU" value="' + esc(u.username) + '"' + (isNew ? '' : ' disabled') + '>' +
      '<label class="field-label">Display name</label><input class="input" id="fN" value="' + esc(u.displayName) + '">' +
      (isNew ? '<label class="field-label">Password</label><input class="input" id="fP" type="text" autocomplete="off">' : '') +
      (u.isAdmin ? '' : '<label class="setting"><span>Active</span><span class="switch"><input type="checkbox" id="fA"' + (u.active ? ' checked' : '') + '><span></span></span></label>') +
      '<div class="actions"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="fSave">Save</button></div></div>');
    $('#fSave', m).onclick = async function () {
      var user = { username: $('#fU', m).value.trim().toLowerCase(), displayName: $('#fN', m).value.trim() };
      if ($('#fA', m)) user.active = $('#fA', m).checked;
      if (isNew) user.password = $('#fP', m).value;
      try { await call('adminSaveUser', { user: user, isNew: isNew }); closeModal(); toast(isNew ? 'User created (their tab is ready)' : 'Saved'); users().catch(fail); } catch (e) { fail(e); }
    };
  }

  /* ---------------------------- user data ---------------------------- */
  async function userData() {
    if (!A.users.length) A.users = (await call('adminUsers')).users;
    if (!A.dataUser) A.dataUser = A.users[0] && A.users[0].username;
    A.data = A.dataUser ? await call('adminUserData', { username: A.dataUser }) : null;
    drawData();
  }
  function drawData() {
    var d = A.data;
    var opts = A.users.map(function (u) { return '<option value="' + esc(u.username) + '"' + (u.username === A.dataUser ? ' selected' : '') + '>' + esc(u.username + ' — ' + u.displayName) + '</option>'; }).join('');
    if (!d) { $('#body').innerHTML = '<p>No users.</p>'; return; }
    var cats = {}, accs = {};
    d.categories.forEach(function (c) { cats[c.id] = c; });
    d.accounts.forEach(function (a) { accs[a.id] = a; });
    var q = A.q.toLowerCase();
    var list = d.entries.filter(function (e) {
      if (!q) return true;
      var c = cats[e.category], a = accs[e.account];
      return [e.date, e.type, e.amount, e.note, c && c.name, a && a.name].join(' ').toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    $('#body').innerHTML =
      '<div class="toolbar"><select class="select" id="selUser">' + opts + '</select><input class="input" id="q" placeholder="Search entries…" value="' + esc(A.q) + '">' +
      '<button class="btn" id="csv">⬇ CSV</button><button class="btn" id="reload">⟳ Reload</button></div>' +
      '<div class="cards">' + card('Entries', d.entries.length) + card('Categories', d.categories.length) + card('Accounts', d.accounts.length) + card('Currency', (d.settings && d.settings.currency) || 'BDT') + '</div>' +
      '<div class="table-wrap" style="max-height:60vh;overflow:auto"><table><thead><tr><th>Date</th><th>Type</th><th class="num">Amount</th><th>Category</th><th>Account</th><th>Note</th><th>Repeat</th><th></th></tr></thead><tbody>' +
      list.slice(0, 1000).map(function (e) {
        var c = cats[e.category], a = accs[e.account], to = accs[e.toAccount];
        return '<tr><td>' + esc(e.date) + '</td><td>' + esc(e.type) + '</td><td class="num">' + num(e.amount) + '</td><td>' + esc(e.type === 'transfer' ? '⇄' : c ? c.icon + ' ' + c.name : '?') + '</td>' +
          '<td>' + esc(a ? a.name : '?') + (to ? ' → ' + esc(to.name) : '') + '</td><td>' + esc(e.note) + '</td><td>' + esc(e.recurring || 'none') + '</td>' +
          '<td><button class="mini-btn" data-ed="' + esc(e.id) + '">Edit</button> <button class="mini-btn red" data-rm="' + esc(e.id) + '" aria-label="Delete">' + X + '</button></td></tr>';
      }).join('') + '</tbody></table></div>' +
      (list.length > 1000 ? '<p class="muted small">Showing the first 1000 of ' + list.length + '. Use search to narrow down.</p>' : '') +
      '<h3>Categories</h3><div class="toolbar">' + d.categories.map(function (c) { return '<span class="pill" style="background:' + esc(c.color) + '33">' + esc(c.icon + ' ' + c.name + ' · ' + c.type + (c.archived ? ' · archived' : '')) + '</span>'; }).join('') + '</div>' +
      '<h3>Accounts</h3><div class="toolbar">' + d.accounts.map(function (a) { return '<span class="pill">' + esc(a.icon + ' ' + a.name + ' · ' + a.currency + ' · start ' + num(a.initialBalance)) + '</span>'; }).join('') + '</div>';
    $('#selUser').onchange = function () { A.dataUser = this.value; A.q = ''; go('data'); };
    $('#q').oninput = function () { A.q = this.value; var pos = this.selectionStart; drawData(); var n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
    $('#reload').onclick = function () { go('data'); };
    $('#csv').onclick = function () {
      var rows = [['Date', 'Type', 'Amount', 'Category', 'Account', 'ToAccount', 'Note', 'Repeat']].concat(d.entries.map(function (e) {
        return [e.date, e.type, e.amount, (cats[e.category] || {}).name || '', (accs[e.account] || {}).name || '', (accs[e.toAccount] || {}).name || '', e.note || '', e.recurring || 'none'];
      }));
      download('dailyhisab-' + A.dataUser + '.csv', '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n'), 'text/csv');
    };
    $$('[data-rm]').forEach(function (b) {
      b.onclick = async function () {
        if (!(await confirmBox('Delete this entry from ' + A.dataUser + '\'s sheet?'))) return;
        try { await call('adminSync', { username: A.dataUser, ops: [{ op: 'remove', collection: 'entries', ids: [b.dataset.rm] }] }); toast('Deleted'); go('data'); } catch (e) { fail(e); }
      };
    });
    $$('[data-ed]').forEach(function (b) { b.onclick = function () { editEntry(d.entries.find(function (e) { return e.id === b.dataset.ed; }), d); }; });
  }

  function editEntry(e, d) {
    function opt(list, sel, label) { return list.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(label(x)) + '</option>'; }).join(''); }
    var m = showModal('<div class="sheet-head"><button class="icon-btn" data-close aria-label="Close">' + X + '</button><h2>Edit entry · ' + esc(A.dataUser) + '</h2></div><div class="sheet-body"><div class="form-grid">' +
      '<div><label class="field-label">Date</label><input class="input" type="date" id="eD" value="' + esc(e.date) + '"></div>' +
      '<div><label class="field-label">Type</label><select class="select" id="eT">' + ['expense', 'income', 'transfer'].map(function (x) { return '<option' + (x === e.type ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
      '<div><label class="field-label">Amount</label><input class="input" type="number" step="0.01" id="eA" value="' + esc(e.amount) + '"></div>' +
      '<div><label class="field-label">Category</label><select class="select" id="eC"><option value="">—</option>' + opt(d.categories, e.category, function (c) { return c.icon + ' ' + c.name + ' (' + c.type + ')'; }) + '</select></div>' +
      '<div><label class="field-label">Account</label><select class="select" id="eAc">' + opt(d.accounts, e.account, function (a) { return a.icon + ' ' + a.name; }) + '</select></div>' +
      '<div><label class="field-label">To account (transfer)</label><select class="select" id="eTo"><option value="">—</option>' + opt(d.accounts, e.toAccount, function (a) { return a.icon + ' ' + a.name; }) + '</select></div>' +
      '<div><label class="field-label">Repeat</label><select class="select" id="eR">' + ['none', 'daily', 'weekly', 'monthly', 'yearly'].map(function (x) { return '<option' + (x === (e.recurring || 'none') ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
      '<div><label class="field-label">Note</label><input class="input" id="eN" value="' + esc(e.note) + '"></div></div>' +
      '<div class="actions"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="eSave">Save to sheet</button></div></div>');
    $('#eSave', m).onclick = async function () {
      var item = Object.assign({}, e, {
        date: $('#eD', m).value, type: $('#eT', m).value, amount: Number($('#eA', m).value) || 0, category: $('#eC', m).value,
        account: $('#eAc', m).value, toAccount: $('#eTo', m).value, recurring: $('#eR', m).value, note: $('#eN', m).value
      });
      try { await call('adminSync', { username: A.dataUser, ops: [{ op: 'upsert', collection: 'entries', items: [item] }] }); closeModal(); toast('Saved'); go('data'); } catch (err) { fail(err); }
    };
  }

  /* --------------------------- site settings -------------------------- */
  async function site() {
    var s = (await call('adminSite')).site || {};
    A.site = s;
    function j(v) { return v == null || v === '' ? '' : typeof v === 'string' ? v : JSON.stringify(v, null, 2); }
    $('#body').innerHTML =
      '<div class="card" style="max-width:760px">' +
      '<label class="field-label">Site name</label><input class="input" id="sName" value="' + esc(s.SiteName || '') + '">' +
      '<label class="field-label">Announcement (shown as a banner to every user; leave empty to hide)</label><textarea class="input" id="sAnn" rows="2">' + esc(s.Announcement || '') + '</textarea>' +
      '<label class="field-label">Default currency for new users</label><input class="input" id="sCur" value="' + esc(s.DefaultCurrency || 'BDT') + '" maxlength="5">' +
      '<label class="field-label">Default categories for new users (JSON list of {name, type, icon, color}; empty = built-in list)</label><textarea class="input" id="sCats" rows="6" style="font-family:monospace">' + esc(j(s.DefaultCategories)) + '</textarea>' +
      '<label class="field-label">Default accounts for new users (JSON list of {name, icon, currency, initialBalance})</label><textarea class="input" id="sAccs" rows="4" style="font-family:monospace">' + esc(j(s.DefaultAccounts)) + '</textarea>' +
      '<div class="actions"><button class="btn primary" id="sSave">Save site settings</button></div></div>';
    $('#sSave').onclick = async function () {
      var out = { SiteName: $('#sName').value.trim(), Announcement: $('#sAnn').value.trim(), DefaultCurrency: $('#sCur').value.trim().toUpperCase() || 'BDT' };
      try {
        ['sCats', 'sAccs'].forEach(function (id, i) {
          var v = $('#' + id).value.trim();
          var key = i ? 'DefaultAccounts' : 'DefaultCategories';
          if (!v) { out[key] = ''; return; }
          var parsed = JSON.parse(v);
          if (!Array.isArray(parsed)) throw new Error(key + ' must be a JSON list [...]');
          out[key] = parsed;
        });
      } catch (e) { return fail(new Error('JSON error: ' + e.message)); }
      try { var r = await call('adminSaveSite', { site: out }); $('#siteName').textContent = r.site.SiteName || 'DailyHisab'; toast('Site settings saved'); } catch (e) { fail(e); }
    };
  }

  /* ------------------------------- log ------------------------------- */
  async function activity() {
    var d = await call('adminLog', { limit: 200 });
    $('#body').innerHTML = '<div class="table-wrap"><table><thead><tr><th>Time</th><th>User</th><th>Action</th><th>Details</th></tr></thead><tbody>' +
      (d.log.length ? d.log.map(function (l) { return '<tr><td>' + esc(dt(l.time)) + '</td><td>' + esc(l.username) + '</td><td>' + esc(l.action) + '</td><td>' + esc(l.details) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="muted">No activity yet.</td></tr>') +
      '</tbody></table></div>';
  }

  /* ------------------------------ session ------------------------------ */
  function showLogin(msg) {
    $('#admin').classList.add('hidden');
    $('#login').classList.remove('hidden');
    $('#loginErr').textContent = msg || '';
    $('#demoHint').classList.toggle('hidden', !API.demo);
  }
  async function enter() {
    try {
      var s = await call('adminSite');
      $('#siteName').textContent = (s.site && s.site.SiteName) || 'DailyHisab';
      $('#who').textContent = '@' + (localStorage.getItem('dh_user') || '') + (API.demo ? ' · demo mode' : '');
      $('#login').classList.add('hidden');
      $('#admin').classList.remove('hidden');
      go('dashboard');
    } catch (e) { if (!$('#admin').classList.contains('hidden')) fail(e); else showLogin(e.auth ? '' : e.message); }
  }

  $('#loginForm').onsubmit = async function (ev) {
    ev.preventDefault();
    var btn = $('button', this); btn.disabled = true; $('#loginErr').textContent = '';
    try {
      var d = await API.call('login', { username: $('#lgUser').value.trim().toLowerCase(), password: $('#lgPass').value });
      if (!d.user.isAdmin) { await API.call('logout', { token: d.token }).catch(function () {}); throw new Error('This account is not the admin.'); }
      localStorage.setItem(API.tokenKey, d.token);
      localStorage.setItem('dh_user', d.user.username);
      $('#lgPass').value = '';
      await enter();
    } catch (e) { $('#loginErr').textContent = e.message; }
    btn.disabled = false;
  };
  $('#logoutBtn').onclick = async function () {
    try { await API.call('logout'); } catch (e) {}
    localStorage.removeItem(API.tokenKey); localStorage.removeItem('dh_user');
    showLogin();
  };
  $$('.admin-tabs button').forEach(function (b) { b.onclick = function () { go(b.dataset.tab); }; });

  if (localStorage.getItem(API.tokenKey)) enter(); else showLogin();
})();
