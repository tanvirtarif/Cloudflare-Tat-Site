/* DailyHisab API layer: talks to the Apps Script backend, or to a localStorage demo backend when no URL is set. */
(function () {
  'use strict';
  var URL_ = '';
  var DEMO = !URL_;
  var TOKEN_KEY = 'pv_token';

  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var DEFAULT_CATEGORIES = [
    ['Bills', 'expense', '🧾', '#8a5a44'], ['Food', 'expense', '🛒', '#a24c6a'], ['Eating out', 'expense', '🍽️', '#c0623f'],
    ['Transport', 'expense', '🚌', '#a23b2c'], ['Taxi', 'expense', '🚕', '#c4893a'], ['House', 'expense', '🏠', '#3b6a95'],
    ['Communications', 'expense', '📞', '#6e5694'], ['Health', 'expense', '💊', '#a23b2c'], ['Education', 'expense', '📚', '#2e7480'],
    ['Clothes', 'expense', '👕', '#53619c'], ['Entertainment', 'expense', '🎮', '#6e5694'], ['Gifts', 'expense', '🎁', '#8b4f86'],
    ['Family', 'expense', '👪', '#2e7480'], ['Toiletry', 'expense', '🧴', '#4d6b6b'], ['Sports', 'expense', '⚽', '#4f8a4f'],
    ['Salary', 'income', '💼', '#2f7a63'], ['Business', 'income', '📈', '#2f7a63'], ['Deposits', 'income', '🏦', '#4f8a4f'],
    ['Savings', 'income', '💰', '#7c8a3b'], ['Gift', 'income', '🎁', '#a98a2d']
  ];
  var DEFAULT_ACCOUNTS = [['Cash', '💵'], ['Bank', '🏦'], ['bKash', '📱']];

  /* ----------------------------- remote ----------------------------- */
  async function remote(action, payload) {
    var body = Object.assign({ action: action, token: localStorage.getItem(TOKEN_KEY) || '' }, payload || {});
    var res;
    try {
      res = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    } catch (e) {
      var err = new Error('নেট সংযোগ নেই, পরে আবার চেষ্টা হবে');
      err.offline = true;
      throw err;
    }
    var j;
    try { j = await res.json(); } catch (e) {
      throw new Error('সার্ভার থেকে ঠিক উত্তর আসেনি। Apps Script ডিপ্লয়মেন্ট ঠিক আছে কিনা দেখুন।');
    }
    if (!j.ok) {
      var e2 = new Error(j.error || 'Server error');
      if (/^AUTH:/.test(j.error || '')) { e2.auth = true; e2.message = j.error.replace(/^AUTH:\s*/, ''); }
      throw e2;
    }
    return j.data;
  }

  /* ------------------------------ demo ------------------------------ */
  var DB_KEY = 'pv_demo_db';
  function loadDb() {
    var db = null;
    try { db = JSON.parse(localStorage.getItem(DB_KEY)); } catch (e) {}
    if (!db) db = seedDb();
    return db;
  }
  function saveDb(db) { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
  function now() { return new Date().toISOString(); }

  function seedSpace(db, username) {
    if (db.data[username]) return;
    var cats = DEFAULT_CATEGORIES.map(function (c, i) { return { id: uid('c'), name: c[0], type: c[1], icon: c[2], color: c[3], order: i, archived: false }; });
    var accs = DEFAULT_ACCOUNTS.map(function (a, i) { return { id: uid('a'), name: a[0], icon: a[1], currency: 'BDT', initialBalance: i === 0 ? 5000 : 0, includeInTotal: true, order: i, archived: false }; });
    db.data[username] = { categories: cats, accounts: accs, entries: [] };
  }

  function seedDb() {
    var db = {
      users: [
        { username: 'admin', password: 'admin1234', displayName: 'Admin', active: true, settings: {}, createdAt: now(), lastLogin: '' },
        { username: 'demo', password: 'demo1234', displayName: 'Demo User', active: true, settings: {}, createdAt: now(), lastLogin: '' }
      ],
      data: {}, sessions: {}, log: [],
      site: { SiteName: 'DailyHisab', Announcement: 'এই ঘোষণাটি Admin CMS → Site settings থেকে বদলানো যায়।', DefaultCurrency: 'BDT' }
    };
    seedSpace(db, 'admin');
    seedSpace(db, 'demo');
    // sample entries for the demo user, spread over this and last month
    var d = db.data.demo;
    var byName = {};
    d.categories.forEach(function (c) { byName[c.name] = c.id; });
    var cash = d.accounts[0].id, bank = d.accounts[1].id, bk = d.accounts[2].id;
    var today = new Date();
    function day(offset) { var x = new Date(today); x.setDate(x.getDate() - offset); return x.toISOString().slice(0, 10); }
    var sample = [
      [0, 'expense', 120, 'Food', cash, 'Vegetables'], [1, 'expense', 450, 'Eating out', bk, 'Lunch with friends'],
      [2, 'expense', 60, 'Transport', cash, 'Bus'], [3, 'expense', 1200, 'Education', bank, 'Books'],
      [4, 'expense', 999, 'Communications', bk, 'Internet bill'], [6, 'expense', 650, 'Health', cash, 'Medicine'],
      [8, 'expense', 3000, 'Family', bank, ''], [9, 'income', 25000, 'Salary', bank, 'Monthly salary'],
      [12, 'income', 1500, 'Business', bk, 'Freelance'], [15, 'expense', 220, 'Taxi', bk, 'CNG'],
      [20, 'expense', 1800, 'Clothes', bank, 'Shirt'], [35, 'expense', 900, 'Food', cash, 'Groceries'],
      [38, 'income', 25000, 'Salary', bank, 'Monthly salary'], [40, 'expense', 400, 'Entertainment', bk, 'Movie']
    ];
    sample.forEach(function (s) {
      d.entries.push({ id: uid('e'), date: day(s[0]), type: s[1], amount: s[2], category: byName[s[3]], account: s[4], toAccount: '', note: s[5], recurring: 'none', createdAt: now(), updatedAt: now() });
    });
    d.entries.push({ id: uid('e'), date: day(10), type: 'expense', amount: 8000, category: byName.House, account: bank, toAccount: '', note: 'House rent', recurring: 'monthly', createdAt: now(), updatedAt: now() });
    d.entries.push({ id: uid('e'), date: day(5), type: 'transfer', amount: 2000, category: '', account: bank, toAccount: bk, note: 'Cash out', recurring: 'none', createdAt: now(), updatedAt: now() });
    return db;
  }

  function dlog(db, u, a, d) { db.log.push({ time: now(), username: u, action: a, details: d || '' }); if (db.log.length > 500) db.log.shift(); }
  function pub(u, i) { return { username: u.username, displayName: u.displayName, active: u.active, isAdmin: i === 0, lastLogin: u.lastLogin, createdAt: u.createdAt }; }
  function findU(db, name) { for (var i = 0; i < db.users.length; i++) if (db.users[i].username === name) return { u: db.users[i], i: i }; return null; }
  function dAuth(db, p) {
    var name = db.sessions[p.token];
    var f = name && findU(db, name);
    if (!f || !f.u.active) { var e = new Error('আবার লগইন করুন'); e.auth = true; throw e; }
    return f;
  }
  function dAdmin(db, p) { var f = dAuth(db, p); if (f.i !== 0) throw new Error('শুধু অ্যাডমিনের জন্য'); return f; }
  function applyOps(db, username, ops) {
    seedSpace(db, username);
    var space = db.data[username];
    ops.forEach(function (op) {
      var list = space[op.collection];
      if (!list) return;
      if (op.op === 'upsert') {
        (op.items || []).forEach(function (it) {
          it = Object.assign({}, it, { updatedAt: now() });
          var idx = list.findIndex(function (x) { return x.id === it.id; });
          if (idx >= 0) list[idx] = it; else list.push(it);
        });
      } else if (op.op === 'remove') {
        var ids = op.ids || [];
        space[op.collection] = list.filter(function (x) { return ids.indexOf(x.id) < 0; });
      }
    });
    return { applied: ops.length, serverTime: now() };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var DEMO_ACTIONS = {
    ping: function () { return { pong: true, demo: true }; },
    login: function (db, p) {
      var f = findU(db, String(p.username || '').trim().toLowerCase());
      if (!f || !f.u.active || f.u.password !== p.password) throw new Error('ইউজারনেম বা পাসওয়ার্ড ভুল');
      var t = uid('t');
      db.sessions[t] = f.u.username;
      f.u.lastLogin = now();
      seedSpace(db, f.u.username);
      dlog(db, f.u.username, 'login');
      return { token: t, user: pub(f.u, f.i) };
    },
    logout: function (db, p) { delete db.sessions[p.token]; return {}; },
    bootstrap: function (db, p) {
      var f = dAuth(db, p);
      seedSpace(db, f.u.username);
      var s = db.data[f.u.username];
      return { user: pub(f.u, f.i), settings: f.u.settings || {}, site: db.site, categories: s.categories, accounts: s.accounts, entries: s.entries, serverTime: now() };
    },
    sync: function (db, p) { var f = dAuth(db, p); return applyOps(db, f.u.username, p.ops || []); },
    saveSettings: function (db, p) { var f = dAuth(db, p); f.u.settings = p.settings || {}; return { settings: f.u.settings }; },
    changePassword: function (db, p) {
      var f = dAuth(db, p);
      if (f.u.password !== p.oldPassword) throw new Error('বর্তমান পাসওয়ার্ড ভুল');
      if (String(p.newPassword || '').length < 8) throw new Error('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে');
      f.u.password = p.newPassword; return {};
    },
    importData: function (db, p) {
      var f = dAuth(db, p); var d = p.data || {};
      seedSpace(db, f.u.username);
      ['categories', 'accounts', 'entries'].forEach(function (c) {
        if (!Array.isArray(d[c])) return;
        if (p.mode === 'replace') db.data[f.u.username][c] = [];
        applyOps(db, f.u.username, [{ op: 'upsert', collection: c, items: d[c] }]);
      });
      if (d.settings) f.u.settings = d.settings;
      return {};
    },
    clearData: function (db, p) {
      var f = dAuth(db, p);
      (p.collections || ['entries']).forEach(function (c) { db.data[f.u.username][c] = []; });
      return {};
    },
    adminStats: function (db, p) {
      dAdmin(db, p);
      return { users: db.users.map(function (u, i) {
        var s = db.data[u.username] || { entries: [] }; var inc = 0, exp = 0;
        s.entries.forEach(function (e) { if (e.type === 'income') inc += +e.amount; else if (e.type === 'expense') exp += +e.amount; });
        return Object.assign(pub(u, i), { entries: s.entries.length, income: inc, expense: exp });
      }) };
    },
    adminUsers: function (db, p) { dAdmin(db, p); return { users: db.users.map(pub) }; },
    adminSaveUser: function (db, p) {
      var a = dAdmin(db, p); var d = p.user || {};
      var name = String(d.username || '').trim().toLowerCase();
      if (!/^[a-z0-9_]{3,30}$/.test(name)) throw new Error('Username: use 3-30 lowercase letters, digits or _');
      var f = findU(db, name);
      if (p.isNew) {
        if (f) throw new Error('Username already exists');
        if (!d.password || d.password.length < 8) throw new Error('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে');
        db.users.push({ username: name, password: d.password, displayName: d.displayName || name, active: d.active !== false, settings: {}, createdAt: now(), lastLogin: '' });
        seedSpace(db, name);
      } else {
        if (!f) throw new Error('User not found');
        if (d.displayName !== undefined) f.u.displayName = d.displayName;
        if (d.active !== undefined) { if (f.i === 0 && !d.active) throw new Error('The admin cannot be deactivated'); f.u.active = !!d.active; }
        if (d.password) { if (String(d.password).length < 8) throw new Error('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে'); f.u.password = d.password; }
      }
      dlog(db, a.u.username, p.isNew ? 'adminCreateUser' : 'adminUpdateUser', name);
      var g = findU(db, name); return { user: pub(g.u, g.i) };
    },
    adminDeleteUser: function (db, p) {
      var a = dAdmin(db, p); var f = findU(db, p.username);
      if (!f) throw new Error('User not found');
      if (f.i === 0) throw new Error('The admin row cannot be deleted');
      db.users.splice(f.i, 1);
      if (p.deleteData) delete db.data[p.username];
      dlog(db, a.u.username, 'adminDeleteUser', p.username);
      return {};
    },
    adminUserData: function (db, p) {
      dAdmin(db, p); var f = findU(db, p.username);
      if (!f) throw new Error('User not found');
      seedSpace(db, f.u.username); var s = db.data[f.u.username];
      return { user: pub(f.u, f.i), settings: f.u.settings, categories: s.categories, accounts: s.accounts, entries: s.entries };
    },
    adminSync: function (db, p) { var a = dAdmin(db, p); dlog(db, a.u.username, 'adminEdit', p.username); return applyOps(db, p.username, p.ops || []); },
    adminSite: function (db, p) { dAdmin(db, p); return { site: db.site }; },
    adminSaveSite: function (db, p) { var a = dAdmin(db, p); Object.assign(db.site, p.site || {}); dlog(db, a.u.username, 'adminSaveSite'); return { site: db.site }; },
    adminLog: function (db, p) { dAdmin(db, p); return { log: db.log.slice().reverse().slice(0, p.limit || 200) }; }
  };

  async function demo(action, payload) {
    await new Promise(function (r) { setTimeout(r, 120); });
    var db = loadDb();
    var fn = DEMO_ACTIONS[action];
    if (!fn) throw new Error('Unknown action: ' + action);
    var p = Object.assign({ token: localStorage.getItem(TOKEN_KEY) || '' }, clone(payload || {}));
    var res = fn(db, p);
    saveDb(db);
    return clone(res);
  }

  window.DH_API = {
    demo: DEMO,
    uid: uid,
    tokenKey: TOKEN_KEY,
    call: function (action, payload) { return DEMO ? demo(action, payload) : remote(action, payload); },
    resetDemo: function () { localStorage.removeItem(DB_KEY); }
  };
})();

/* temporary design preview: open straight into the sample user's data */
(function () {
  var db = JSON.parse(localStorage.getItem('pv_demo_db') || 'null');
  if (!db) { window.DH_API.call('ping'); }
})();
