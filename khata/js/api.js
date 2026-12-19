/* Khata API layer: the same actions DailyHisab's app.js calls, answered by Supabase
   (Auth for logins, PostgREST + row level security for data, the kh-admin edge function for user management).
   No Supabase SDK: plain fetch, so nothing loads from another site. */
(function () {
  'use strict';
  var CFG = window.DH_CONFIG || {};
  var BASE = String(CFG.supabaseUrl || '').replace(/\/+$/, '');
  var KEY = CFG.supabaseKey || '';
  var TOKEN_KEY = 'dh_token';
  var SESSION_KEY = 'kh_session';
  var EMAIL_DOMAIN = 'khata.tanvirtarif.com';
  var PAGE = 1000;

  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function err(msg, extra) { var e = new Error(msg); if (extra) Object.assign(e, extra); return e; }
  function authErr(msg) { return err(msg || 'আবার লগইন করুন', { auth: true }); }

  /* ------------------------------ session ------------------------------ */
  function getSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || null; } catch (e) { return null; } }
  function setSession(s) {
    var v = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || (Math.floor(Date.now() / 1000) + (s.expires_in || 3600)), user_id: (s.user && s.user.id) || (getSession() || {}).user_id };
    localStorage.setItem(SESSION_KEY, JSON.stringify(v));
    return v;
  }
  function clearSession() { localStorage.removeItem(SESSION_KEY); }

  async function http(path, opts) {
    opts = opts || {};
    var headers = Object.assign({ apikey: KEY }, opts.headers || {});
    if (opts.body !== undefined && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    var res;
    try {
      res = await fetch(BASE + path, { method: opts.method || 'GET', headers: headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
    } catch (e) { throw err('নেট সংযোগ নেই, পরে আবার চেষ্টা হবে', { offline: true }); }
    var text = await res.text();
    var data = null;
    if (text) { try { data = JSON.parse(text); } catch (e) { data = text; } }
    if (!res.ok) {
      var m = (data && (data.msg || data.message || data.error_description || data.error)) || ('Server error ' + res.status);
      if (typeof m !== 'string') m = JSON.stringify(m);
      throw err(m, { status: res.status, code: data && (data.code || data.error_code), range: res.headers.get('content-range') });
    }
    return { data: data, headers: res.headers };
  }

  var refreshing = null;
  async function accessToken() {
    var s = getSession();
    if (!s || !s.refresh_token) throw authErr();
    if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
    if (!refreshing) {
      refreshing = (async function () {
        try {
          var r = await http('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } });
          return setSession(r.data).access_token;
        } catch (e) {
          if (e.offline) throw e;
          clearSession(); throw authErr();
        } finally { refreshing = null; }
      })();
    }
    return refreshing;
  }

  async function rest(path, opts) {
    opts = opts || {};
    var t = await accessToken();
    opts.headers = Object.assign({ Authorization: 'Bearer ' + t }, opts.headers || {});
    try { return await http('/rest/v1/' + path, opts); }
    catch (e) {
      if (e.status === 401 || /JWT/.test(e.message)) { clearSession(); throw authErr(); }
      if (e.status === 403 || e.code === '42501') {
        if (/NOT_MEMBER/.test(e.message)) { clearSession(); throw authErr('এই অ্যাকাউন্ট চালু নেই'); }
        if (/অ্যাডমিন/.test(e.message)) throw err(e.message);
        throw err('এই কাজের অনুমতি নেই');
      }
      if (e.code === '23514' || e.code === '22P02' || e.code === '22007' || e.code === '22003') throw err('কিছু তথ্য ঠিক ঘরে নেই (তারিখ, টাকা বা নাম দেখুন)');
      throw e;
    }
  }
  function rpc(fn, args) { return rest('rpc/' + fn, { method: 'POST', body: args || {} }).then(function (r) { return r.data; }); }

  async function fnCall(action, payload, needAuth) {
    var headers = {};
    if (needAuth) headers.Authorization = 'Bearer ' + await accessToken();
    try {
      var r = await http('/functions/v1/kh-admin', { method: 'POST', headers: headers, body: Object.assign({ action: action }, payload || {}) });
      return r.data.data;
    } catch (e) {
      var m = e.message || '';
      try { var j = JSON.parse(m); m = j.error || m; } catch (x) {}
      if (/^AUTH:/.test(m)) { clearSession(); throw authErr(m.replace(/^AUTH:\s*/, '')); }
      if (e.offline) throw e;
      throw err(m);
    }
  }

  /* ------------------------ field mapping (app ↔ db) ------------------------ */
  var MAP = {
    categories: { table: 'kh_categories', f: { id: 'id', name: 'name', type: 'type', icon: 'icon', color: 'color', order: 'ord', archived: 'archived', updatedAt: 'updated_at' } },
    accounts: { table: 'kh_accounts', f: { id: 'id', name: 'name', icon: 'icon', currency: 'currency', initialBalance: 'initial_balance', includeInTotal: 'include_in_total', order: 'ord', archived: 'archived', updatedAt: 'updated_at' } },
    entries: { table: 'kh_entries', f: { id: 'id', date: 'date', type: 'type', amount: 'amount', category: 'category', account: 'account', toAccount: 'to_account', note: 'note', recurring: 'recurring', createdAt: 'created_at', updatedAt: 'updated_at' } }
  };
  var ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
  function num(v) { v = Number(v); return isFinite(v) && Math.abs(v) < 1e13 ? Math.round(v * 100) / 100 : 0; }
  function ref(v) { v = String(v || ''); return /^[A-Za-z0-9_-]{0,64}$/.test(v) ? v : ''; }
  function clip(v, n) { return String(v == null ? '' : v).slice(0, n); }
  function toRow(coll, it, userId) {
    if (!it || !ID_RE.test(String(it.id || ''))) return null;
    var r = { user_id: userId, id: String(it.id) };
    if (coll === 'entries') {
      var date = String(it.date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || ['expense', 'income', 'transfer'].indexOf(it.type) < 0) return null;
      r.date = date; r.type = it.type; r.amount = Math.abs(num(it.amount));
      r.category = ref(it.category); r.account = ref(it.account); r.to_account = ref(it.toAccount);
      r.note = clip(it.note, 500);
      r.recurring = ['none', 'daily', 'weekly', 'monthly', 'yearly'].indexOf(it.recurring) >= 0 ? it.recurring : 'none';
      var c = it.createdAt && !isNaN(Date.parse(it.createdAt)) ? new Date(it.createdAt).toISOString() : new Date().toISOString();
      r.created_at = c;
    } else if (coll === 'categories') {
      r.name = clip(it.name, 60); r.type = it.type === 'income' ? 'income' : 'expense'; r.icon = clip(it.icon, 16);
      r.color = /^#[0-9a-fA-F]{3,8}$/.test(String(it.color)) ? it.color : '#8a8172'; r.ord = num(it.order); r.archived = !!it.archived;
    } else if (coll === 'accounts') {
      r.name = clip(it.name, 60); r.icon = clip(it.icon, 16); r.currency = /^[A-Z]{3}$/.test(String(it.currency)) ? it.currency : 'BDT';
      r.initial_balance = num(it.initialBalance); r.include_in_total = it.includeInTotal !== false; r.ord = num(it.order); r.archived = !!it.archived;
    } else return null;
    return r;
  }
  function fromRow(coll, r) {
    var f = MAP[coll].f, o = {};
    Object.keys(f).forEach(function (k) { o[k] = r[f[k]]; });
    if (coll === 'entries') { o.amount = Number(o.amount); o.date = String(o.date).slice(0, 10); }
    if (coll === 'accounts') o.initialBalance = Number(o.initialBalance);
    if (o.order != null) o.order = Number(o.order);
    return o;
  }

  async function listAll(coll, userId) {
    var out = [], from = 0;
    for (;;) {
      var r = await rest(MAP[coll].table + '?select=*&user_id=eq.' + userId + '&order=id', { headers: { Range: from + '-' + (from + PAGE - 1), 'Range-Unit': 'items' } });
      out = out.concat(r.data || []);
      if (!r.data || r.data.length < PAGE) break;
      from += PAGE;
    }
    return out.map(function (x) { return fromRow(coll, x); });
  }
  async function upsertItems(coll, items, userId) {
    var rows = (items || []).map(function (it) { return toRow(coll, it, userId); }).filter(Boolean);
    for (var i = 0; i < rows.length; i += 500) {
      await rest(MAP[coll].table + '?on_conflict=user_id,id', { method: 'POST', body: rows.slice(i, i + 500), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    }
    return rows.length;
  }
  async function removeItems(coll, ids, userId) {
    ids = (ids || []).map(String).filter(function (x) { return ID_RE.test(x); });
    for (var i = 0; i < ids.length; i += 100) {
      await rest(MAP[coll].table + '?user_id=eq.' + userId + '&id=in.(' + ids.slice(i, i + 100).map(function (x) { return '"' + x + '"'; }).join(',') + ')', { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    }
  }
  async function clearColl(coll, userId) { await rest(MAP[coll].table + '?user_id=eq.' + userId, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); }
  async function applyOps(ops, userId) {
    for (var i = 0; i < (ops || []).length; i++) {
      var op = ops[i];
      if (!MAP[op.collection]) continue;
      if (op.op === 'upsert') await upsertItems(op.collection, op.items, userId);
      else if (op.op === 'remove') await removeItems(op.collection, op.ids, userId);
    }
    return { applied: (ops || []).length, serverTime: new Date().toISOString() };
  }

  function me() { var s = getSession(); if (!s || !s.user_id) throw authErr(); return s.user_id; }
  async function siteObj() {
    var r = await rest('kh_site?select=key,value');
    var o = {};
    (r.data || []).forEach(function (x) { o[x.key] = x.value; });
    if (!o.SiteName) o.SiteName = 'খাতা';
    return o;
  }
  function pubProfile(p) { return { id: p.id, username: p.username, displayName: p.display_name, active: p.active, isAdmin: p.is_admin, lastLogin: p.last_login || '', createdAt: p.created_at }; }
  async function profileByName(username) {
    var r = await rest('kh_profiles?select=*&username=eq.' + encodeURIComponent(String(username || '')));
    if (!r.data || !r.data[0]) throw err('ইউজার পাওয়া যায়নি');
    return r.data[0];
  }

  /* ------------------------------ actions ------------------------------ */
  var A = {
    ping: function () { return rpc('kh_ping'); },
    setupStatus: function () { return fnCall('status', {}, false); },
    setupAdmin: function (p) { return fnCall('bootstrap', { username: p.username, password: p.password, displayName: p.displayName }, false); },
    login: async function (p) {
      var name = String(p.username || '').trim().toLowerCase();
      if (!name) throw err('ইউজারনেম দিন');
      var email = name.indexOf('@') > 0 ? name : name + '@' + EMAIL_DOMAIN;
      try {
        var r = await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: String(p.password || '') } });
        setSession(r.data);
      } catch (e) {
        if (e.offline) throw e;
        if (e.status === 429) throw err('অনেকবার চেষ্টা হয়েছে, কিছুক্ষণ পরে আবার চেষ্টা করুন');
        if (/banned/i.test(e.message)) throw err('এই অ্যাকাউন্ট বন্ধ করা আছে');
        throw err('ইউজারনেম বা পাসওয়ার্ড ভুল');
      }
      var u;
      try { u = await rpc('kh_after_login'); }
      catch (e) { await A.logout().catch(function () {}); throw err(e.auth ? 'এই অ্যাকাউন্ট চালু নেই' : e.message); }
      return { token: 'sb', user: { username: u.username, displayName: u.displayName, isAdmin: u.isAdmin, active: u.active, lastLogin: u.lastLogin, createdAt: u.createdAt } };
    },
    logout: async function () {
      var s = getSession();
      if (s && s.access_token) { try { await http('/auth/v1/logout?scope=local', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token } }); } catch (e) {} }
      clearSession();
      return {};
    },
    bootstrap: async function () {
      var id = me();
      var res = await Promise.all([
        rest('kh_profiles?select=*&id=eq.' + id), siteObj(), listAll('categories', id), listAll('accounts', id), listAll('entries', id)
      ]);
      var p = res[0].data && res[0].data[0];
      if (!p || !p.active) { clearSession(); throw authErr('এই অ্যাকাউন্ট চালু নেই'); }
      return { user: pubProfile(p), settings: p.settings || {}, site: res[1], categories: res[2], accounts: res[3], entries: res[4], serverTime: new Date().toISOString() };
    },
    sync: function (p) { return applyOps(p.ops, me()); },
    saveSettings: async function (p) { return { settings: await rpc('kh_save_settings', { s: p.settings || {} }) }; },
    changePassword: async function (p) {
      var np = String(p.newPassword || '');
      if (np.length < 8) throw err('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে');
      if (np.length > 72) throw err('পাসওয়ার্ড ৭২ অক্ষরের বেশি হতে পারবে না');
      var prof = (await rest('kh_profiles?select=username&id=eq.' + me())).data[0];
      try { await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: prof.username + '@' + EMAIL_DOMAIN, password: String(p.oldPassword || '') } }).then(function (r) { setSession(r.data); }); }
      catch (e) { if (e.offline) throw e; throw err('বর্তমান পাসওয়ার্ড ভুল'); }
      await http('/auth/v1/user', { method: 'PUT', headers: { Authorization: 'Bearer ' + await accessToken() }, body: { password: np } });
      await rpc('kh_log_action', { p_action: 'changePassword', p_details: '' }).catch(function () {});
      return {};
    },
    importData: async function (p) {
      var id = me(), d = p.data || {};
      var colls = ['categories', 'accounts', 'entries'];
      for (var i = 0; i < colls.length; i++) {
        var c = colls[i];
        if (!Array.isArray(d[c])) continue;
        if (p.mode === 'replace') await clearColl(c, id);
        await upsertItems(c, d[c], id);
      }
      if (d.settings && typeof d.settings === 'object') await rpc('kh_save_settings', { s: d.settings });
      await rpc('kh_log_action', { p_action: 'importData', p_details: p.mode || 'merge' }).catch(function () {});
      return {};
    },
    clearData: async function (p) {
      var id = me();
      var colls = (p.collections || ['entries']).filter(function (c) { return MAP[c]; });
      for (var i = 0; i < colls.length; i++) await clearColl(colls[i], id);
      await rpc('kh_log_action', { p_action: 'clearData', p_details: colls.join(',') }).catch(function () {});
      return {};
    },

    /* ----- admin ----- */
    adminStats: async function () {
      var rows = await rpc('kh_admin_stats');
      return { users: (rows || []).map(function (r) {
        return { username: r.username, displayName: r.display_name, active: r.active, isAdmin: r.is_admin, lastLogin: r.last_login || '', createdAt: r.created_at, entries: Number(r.entries), income: Number(r.income), expense: Number(r.expense) };
      }) };
    },
    adminUsers: async function () {
      var r = await rest('kh_profiles?select=*&order=is_admin.desc,created_at');
      return { users: (r.data || []).map(pubProfile) };
    },
    adminSaveUser: function (p) { return fnCall('saveUser', { user: p.user, isNew: !!p.isNew }, true); },
    adminDeleteUser: function (p) { return fnCall('deleteUser', { username: p.username, deleteData: !!p.deleteData }, true); },
    adminUserData: async function (p) {
      var u = await profileByName(p.username);
      var res = await Promise.all([listAll('categories', u.id), listAll('accounts', u.id), listAll('entries', u.id)]);
      return { user: pubProfile(u), settings: u.settings || {}, categories: res[0], accounts: res[1], entries: res[2] };
    },
    adminSync: async function (p) {
      var u = await profileByName(p.username);
      var r = await applyOps(p.ops, u.id);
      await rpc('kh_log_action', { p_action: 'adminEdit', p_details: u.username }).catch(function () {});
      return r;
    },
    adminSite: async function () { return { site: await siteObj() }; },
    adminSaveSite: async function (p) {
      var allowed = ['SiteName', 'Announcement', 'DefaultCurrency', 'DefaultCategories', 'DefaultAccounts'];
      var rows = Object.keys(p.site || {}).filter(function (k) { return allowed.indexOf(k) >= 0; }).map(function (k) { return { key: k, value: p.site[k] == null ? '' : p.site[k] }; });
      if (rows.length) await rest('kh_site?on_conflict=key', { method: 'POST', body: rows, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
      await rpc('kh_log_action', { p_action: 'adminSaveSite', p_details: '' }).catch(function () {});
      return { site: await siteObj() };
    },
    adminLog: async function (p) {
      var lim = Math.min(Math.max(parseInt(p.limit, 10) || 200, 1), 1000);
      var r = await rest('kh_log?select=at,username,action,details&order=at.desc&limit=' + lim);
      return { log: (r.data || []).map(function (l) { return { time: l.at, username: l.username, action: l.action, details: l.details }; }) };
    }
  };

  window.DH_API = {
    demo: false,
    uid: uid,
    tokenKey: TOKEN_KEY,
    call: async function (action, payload) {
      var fn = A[action];
      if (!fn) throw err('Unknown action: ' + action);
      return fn(Object.assign({}, payload || {}));
    },
    resetDemo: function () {}
  };
})();
