/**
 * DailyHisab — Google Sheets backend (Google Apps Script Web App)
 * ---------------------------------------------------------------
 * 1) Open the "DailyHisab Data" sheet → Extensions → Apps Script → paste this file.
 * 2) Run setup() once (authorize).
 * 3) Back in the sheet, reload, then menu DailyHisab → "Set a password" for the admin.
 * 4) Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 * 5) Put the /exec URL into dailyhisab/js/config.js (apiUrl).
 *
 * Security
 *   - Passwords: salted + peppered SHA-256, 2000 rounds (h2$...). Pepper lives in Script Properties.
 *     A plain password typed into the sheet still works once and is hashed on that first login.
 *   - Sessions: random 64-char tokens; only a SHA-256 of each token is stored (Script Properties).
 *   - Login: 5 wrong tries per username → 10 minute block, plus a short delay on every failure.
 *   - Every write is validated (types, sizes, ids) and text that starts with = + - @ is stored as
 *     plain text, so nobody can plant a formula in the sheet.
 *
 * Sheet layout
 *   Users      : Username | Password | DisplayName | Active | Settings | CreatedAt | LastLogin
 *                Row 2 (the first user under the header) is ALWAYS the admin.
 *   <username> : one tab per user with that user's entries
 *   Categories : Username | ID | Name | Type | Icon | Color | Order | Archived | UpdatedAt
 *   Accounts   : Username | ID | Name | Icon | Currency | InitialBalance | IncludeInTotal | Order | Archived | UpdatedAt
 *   Site       : Key | Value
 *   Log        : Time | Username | Action | Details
 */

var SYS = { USERS: 'Users', SITE: 'Site', CATS: 'Categories', ACCS: 'Accounts', LOG: 'Log' };
var HEAD = {
  Users: ['Username', 'Password', 'DisplayName', 'Active', 'Settings', 'CreatedAt', 'LastLogin'],
  Site: ['Key', 'Value'],
  Categories: ['Username', 'ID', 'Name', 'Type', 'Icon', 'Color', 'Order', 'Archived', 'UpdatedAt'],
  Accounts: ['Username', 'ID', 'Name', 'Icon', 'Currency', 'InitialBalance', 'IncludeInTotal', 'Order', 'Archived', 'UpdatedAt'],
  Log: ['Time', 'Username', 'Action', 'Details'],
  entries: ['ID', 'Date', 'Type', 'Amount', 'Category', 'Account', 'ToAccount', 'Note', 'Recurring', 'CreatedAt', 'UpdatedAt']
};
var NUMERIC = { Amount: 1, InitialBalance: 1, Order: 1 };
var BOOL = { Archived: 1, IncludeInTotal: 1 };
var SESSION_DAYS = 30;
var HASH_ROUNDS = 2000;
var MAX_BODY = 5 * 1024 * 1024;   // 5 MB per request
var MAX_ITEMS = 5000;              // items per sync call
var LIMITS = { id: 64, name: 60, note: 500, icon: 16, color: 9, currency: 8, displayName: 60 };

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

/* ============================== ENTRY POINTS ============================== */

function doGet() {
  return out({ ok: true, data: { app: 'DailyHisab', status: 'running' } });
}

function doPost(e) {
  var req;
  var body = (e && e.postData && e.postData.contents) || '{}';
  if (body.length > MAX_BODY) return out({ ok: false, error: 'অনুরোধটি অনেক বড়' });
  try {
    req = JSON.parse(body);
  } catch (err) {
    return out({ ok: false, error: 'Bad JSON' });
  }
  try {
    if (!req || typeof req !== 'object' || typeof req.action !== 'string' || !Object.prototype.hasOwnProperty.call(ACTIONS, req.action)) {
      throw new Error('Unknown action');
    }
    var fn = ACTIONS[req.action];
    return out({ ok: true, data: fn(req) });
  } catch (err) {
    return out({ ok: false, error: String(err.message || err) });
  }
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ================================ ACTIONS ================================= */

var ACTIONS = {
  ping: function () { return { pong: true }; },

  login: function (r) {
    var username = cleanUsername(r.username);
    var password = String(r.password || '');
    if (!username || !password || password.length > 200) throw new Error('ইউজারনেম আর পাসওয়ার্ড দিন');
    var cache = CacheService.getScriptCache();
    var failKey = 'F_' + username;
    var fails = Number(cache.get(failKey) || 0);
    if (fails >= 5) throw new Error('অনেকবার ভুল হয়েছে। ১০ মিনিট পর আবার চেষ্টা করুন।');

    var u = findUser(username);
    if (!u || !u.active || !checkPassword(u, password)) {
      cache.put(failKey, String(fails + 1), 600);
      Utilities.sleep(700 + Math.floor(Math.random() * 600));
      throw new Error('ইউজারনেম বা পাসওয়ার্ড ভুল');
    }
    cache.remove(failKey);
    usersSheet().getRange(u.row, 7).setValue(new Date().toISOString());
    ensureUserSpace(u.username);
    var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); // 64 hex chars
    var props = PropertiesService.getScriptProperties();
    cleanSessions(props);
    props.setProperty(sessionKey(token), JSON.stringify({ u: u.username, exp: Date.now() + SESSION_DAYS * 864e5 }));
    log(u.username, 'login', '');
    return { token: token, user: publicUser(u) };
  },

  logout: function (r) {
    if (r.token) PropertiesService.getScriptProperties().deleteProperty(sessionKey(r.token));
    return {};
  },

  bootstrap: function (r) {
    var u = auth(r);
    ensureUserSpace(u.username);
    return {
      user: publicUser(u),
      settings: u.settings,
      site: siteSettings(false),
      categories: listColl('categories', u.username),
      accounts: listColl('accounts', u.username),
      entries: listColl('entries', u.username),
      serverTime: new Date().toISOString()
    };
  },

  sync: function (r) {
    var u = auth(r);
    return withLock(function () { return applyOps(u.username, r.ops || []); });
  },

  saveSettings: function (r) {
    var u = auth(r);
    var s = r.settings || {};
    s = cleanSettings(s);
    usersSheet().getRange(u.row, 5).setValue(JSON.stringify(s));
    return { settings: s };
  },

  changePassword: function (r) {
    var u = auth(r);
    if (!checkPassword(u, String(r.oldPassword || ''))) throw new Error('বর্তমান পাসওয়ার্ড ভুল');
    var np = String(r.newPassword || '');
    checkNewPassword(np);
    usersSheet().getRange(u.row, 2).setValue(hashPassword(np));
    killSessions(u.username, r.token);
    log(u.username, 'changePassword', '');
    return {};
  },

  importData: function (r) {
    var u = auth(r);
    var d = r.data || {};
    return withLock(function () {
      ['categories', 'accounts', 'entries'].forEach(function (c) {
        if (!Array.isArray(d[c])) return;
        if (d[c].length > 50000) throw new Error('ফাইলে অনেক বেশি এন্ট্রি');
        if (r.mode === 'replace') clearColl(c, u.username);
        upsertColl(c, u.username, d[c]);
      });
      if (d.settings && typeof d.settings === 'object') usersSheet().getRange(u.row, 5).setValue(JSON.stringify(cleanSettings(d.settings)));
      log(u.username, 'importData', r.mode || 'merge');
      return {};
    });
  },

  clearData: function (r) {
    var u = auth(r);
    var list = (Array.isArray(r.collections) ? r.collections : ['entries']).filter(function (c) {
      return c === 'entries' || c === 'categories' || c === 'accounts';
    });
    return withLock(function () {
      list.forEach(function (c) { clearColl(c, u.username); });
      log(u.username, 'clearData', list.join(','));
      return {};
    });
  },

  /* ------------------------------ ADMIN ------------------------------ */

  adminStats: function (r) {
    authAdmin(r);
    var users = allUsers();
    var rows = users.map(function (u) {
      var entries = listColl('entries', u.username);
      var inc = 0, exp = 0;
      entries.forEach(function (e) {
        if (e.type === 'income') inc += Number(e.amount) || 0;
        else if (e.type === 'expense') exp += Number(e.amount) || 0;
      });
      return {
        username: u.username, displayName: u.displayName, active: u.active, isAdmin: u.isAdmin,
        entries: entries.length, income: inc, expense: exp, lastLogin: u.lastLogin, createdAt: u.createdAt
      };
    });
    return { users: rows };
  },

  adminUsers: function (r) {
    authAdmin(r);
    return { users: allUsers().map(publicUser) };
  },

  adminSaveUser: function (r) {
    var admin = authAdmin(r);
    var d = r.user || {};
    var username = cleanUsername(d.username);
    if (!username) throw new Error('ইউজারনেম: ৩-৩০ অক্ষর, শুধু ছোট ইংরেজি অক্ষর, সংখ্যা বা _');
    return withLock(function () {
      var sh = usersSheet();
      var u = findUser(username);
      if (r.isNew) {
        if (u) throw new Error('এই ইউজারনেম আগে থেকেই আছে');
        if (isReserved(username)) throw new Error('এই ইউজারনেম ব্যবহার করা যাবে না');
        checkNewPassword(String(d.password || ''));
        sh.appendRow([username, hashPassword(String(d.password)), safe(clip(d.displayName || username, LIMITS.displayName)),
          d.active === false ? 'FALSE' : 'TRUE', '{}', new Date().toISOString(), '']);
        ensureUserSpace(username);
        log(admin.username, 'adminCreateUser', username);
      } else {
        if (!u) throw new Error('ইউজার পাওয়া যায়নি');
        if (d.displayName !== undefined) sh.getRange(u.row, 3).setValue(safe(clip(d.displayName, LIMITS.displayName)));
        if (d.active !== undefined) {
          if (u.isAdmin && d.active === false) throw new Error('অ্যাডমিনকে বন্ধ করা যাবে না');
          sh.getRange(u.row, 4).setValue(d.active ? 'TRUE' : 'FALSE');
          if (!d.active) killSessions(username);
        }
        if (d.password) {
          checkNewPassword(String(d.password));
          sh.getRange(u.row, 2).setValue(hashPassword(String(d.password)));
          killSessions(username);
        }
        log(admin.username, 'adminUpdateUser', username);
      }
      return { user: publicUser(findUser(username)) };
    });
  },

  adminDeleteUser: function (r) {
    var admin = authAdmin(r);
    var username = cleanUsername(r.username);
    return withLock(function () {
      var u = findUser(username);
      if (!u) throw new Error('ইউজার পাওয়া যায়নি');
      if (u.isAdmin) throw new Error('অ্যাডমিনের সারি মোছা যাবে না');
      killSessions(username);
      if (r.deleteData) {
        ['categories', 'accounts'].forEach(function (c) { clearColl(c, username); });
        var tab = ss().getSheetByName(username);
        if (tab) ss().deleteSheet(tab);
      }
      usersSheet().deleteRow(u.row);
      log(admin.username, 'adminDeleteUser', username + (r.deleteData ? ' (+data)' : ''));
      return {};
    });
  },

  adminUserData: function (r) {
    authAdmin(r);
    var u = findUser(cleanUsername(r.username));
    if (!u) throw new Error('ইউজার পাওয়া যায়নি');
    return {
      user: publicUser(u), settings: u.settings,
      categories: listColl('categories', u.username),
      accounts: listColl('accounts', u.username),
      entries: listColl('entries', u.username)
    };
  },

  adminSync: function (r) {
    var admin = authAdmin(r);
    var u = findUser(cleanUsername(r.username));
    if (!u) throw new Error('ইউজার পাওয়া যায়নি');
    return withLock(function () {
      var res = applyOps(u.username, r.ops || []);
      log(admin.username, 'adminEdit', u.username + ' ' + (r.ops || []).length + ' op(s)');
      return res;
    });
  },

  adminSite: function (r) {
    authAdmin(r);
    return { site: siteSettings(true) };
  },

  adminSaveSite: function (r) {
    var admin = authAdmin(r);
    var site = r.site || {};
    return withLock(function () {
      var sh = sheetOf(SYS.SITE, HEAD.Site);
      var vals = sh.getDataRange().getValues();
      var allowed = { SiteName: 1, Announcement: 1, DefaultCurrency: 1, DefaultCategories: 1, DefaultAccounts: 1 };
      Object.keys(site).forEach(function (k) {
        if (!allowed[k]) return;
        var v = typeof site[k] === 'string' ? site[k] : JSON.stringify(site[k]);
        v = safe(clip(v, 20000));
        var found = false;
        for (var i = 1; i < vals.length; i++) {
          if (vals[i][0] === k) { sh.getRange(i + 1, 2).setValue(v); found = true; break; }
        }
        if (!found) sh.appendRow([k, v]);
      });
      log(admin.username, 'adminSaveSite', Object.keys(site).join(','));
      return { site: siteSettings(true) };
    });
  },

  adminLog: function (r) {
    authAdmin(r);
    var sh = sheetOf(SYS.LOG, HEAD.Log);
    var n = sh.getLastRow() - 1;
    if (n <= 0) return { log: [] };
    var take = Math.min(n, Math.max(1, Math.min(1000, Number(r.limit) || 200)));
    var vals = sh.getRange(sh.getLastRow() - take + 1, 1, take, 4).getValues().reverse();
    return { log: vals.map(function (v) { return { time: str(v[0]), username: v[1], action: v[2], details: v[3] }; }) };
  }
};

/* ============================ AUTH & USERS ============================ */

function auth(r) {
  if (typeof r.token !== 'string' || !/^[a-f0-9]{64}$/.test(r.token)) throw new Error('AUTH: আবার লগইন করুন');
  var props = PropertiesService.getScriptProperties();
  var key = sessionKey(r.token);
  var raw = props.getProperty(key);
  if (!raw) throw new Error('AUTH: সেশন শেষ, আবার লগইন করুন');
  var s = JSON.parse(raw);
  if (s.exp < Date.now()) { props.deleteProperty(key); throw new Error('AUTH: সেশন শেষ, আবার লগইন করুন'); }
  var u = findUser(s.u);
  if (!u || !u.active) { props.deleteProperty(key); throw new Error('AUTH: অ্যাকাউন্ট বন্ধ আছে'); }
  return u;
}

function authAdmin(r) {
  var u = auth(r);
  if (!u.isAdmin) throw new Error('শুধু অ্যাডমিনের জন্য');
  return u;
}

function usersSheet() { return sheetOf(SYS.USERS, HEAD.Users); }

function allUsers() {
  var vals = usersSheet().getDataRange().getValues();
  var list = [];
  for (var i = 1; i < vals.length; i++) {
    var row = vals[i];
    var name = cleanUsername(row[0]);
    if (!name) continue;
    var settings = {};
    try { settings = row[4] ? JSON.parse(row[4]) : {}; } catch (e) { settings = {}; }
    var act = String(row[3]).trim().toLowerCase();
    list.push({
      row: i + 1, username: name, password: String(row[1] || ''), displayName: String(row[2] || name),
      active: !(act === 'false' || act === 'no' || act === '0' || act === 'inactive'),
      settings: settings, createdAt: str(row[5]), lastLogin: str(row[6]),
      isAdmin: i === 1 // the first data row (row 2) is the admin
    });
  }
  return list;
}

function findUser(username) {
  if (!username) return null;
  var list = allUsers();
  for (var i = 0; i < list.length; i++) if (list[i].username === username) return list[i];
  return null;
}

function publicUser(u) {
  return { username: u.username, displayName: u.displayName, active: u.active, isAdmin: u.isAdmin,
    lastLogin: u.lastLogin, createdAt: u.createdAt };
}

function cleanUsername(v) {
  var s = String(v || '').trim().toLowerCase();
  return /^[a-z0-9_]{3,30}$/.test(s) ? s : '';
}

function isReserved(name) {
  return Object.keys(SYS).some(function (k) { return SYS[k].toLowerCase() === name; });
}

/* Passwords: stored as h$<salt>$<sha256 hex>. A plain value typed into the sheet is upgraded on first login. */
function pepper() {
  var props = PropertiesService.getScriptProperties();
  var p = props.getProperty('PEPPER');
  if (!p) { p = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('PEPPER', p); }
  return p;
}

function sha(s) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

/* h2$<rounds>$<salt>$<hex>. The older h$<salt>$<hex> (300 rounds) is still accepted and upgraded on login. */
function hashPassword(plain, salt, rounds) {
  salt = salt || (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 24);
  rounds = rounds || HASH_ROUNDS;
  var h = salt + '|' + plain + '|' + pepper();
  for (var i = 0; i < rounds; i++) h = sha(h + salt);
  return 'h2$' + rounds + '$' + salt + '$' + h;
}

function legacyHash(plain, salt) {
  var h = salt + '|' + plain + '|' + pepper();
  for (var i = 0; i < 300; i++) h = sha(h + salt);
  return 'h$' + salt + '$' + h;
}

function isHashed(v) { return /^h2?\$/.test(String(v || '')); }

function sameString(a, b) {
  a = String(a); b = String(b);
  var diff = a.length ^ b.length;
  for (var i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function checkPassword(u, plain) {
  var stored = u.password;
  if (!stored || !plain) return false;
  var parts = stored.split('$');
  if (parts[0] === 'h2') {
    return sameString(hashPassword(plain, parts[2], Number(parts[1]) || HASH_ROUNDS), stored);
  }
  var ok = parts[0] === 'h' ? sameString(legacyHash(plain, parts[1]), stored) : sameString(stored, plain);
  // plain text typed into the sheet (or an older hash) → upgrade on a correct login
  if (ok) usersSheet().getRange(u.row, 2).setValue(hashPassword(plain));
  return ok;
}

function checkNewPassword(p) {
  if (p.length < 8) throw new Error('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে');
  if (p.length > 200) throw new Error('পাসওয়ার্ড অনেক লম্বা');
  if (/^(.)\1+$/.test(p) || /^(12345678|password|qwertyui)/i.test(p)) throw new Error('আরেকটু কঠিন পাসওয়ার্ড দিন');
}

/* Only a hash of each session token is stored, so reading Script Properties never reveals a live token. */
function sessionKey(token) { return 'S_' + sha('dh-session|' + token).slice(0, 48); }

function cleanSessions(props) {
  var all = props.getProperties();
  var now = Date.now();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('S_') !== 0) return;
    try { if (JSON.parse(all[k]).exp < now) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}

function killSessions(username, exceptToken) {
  var props = PropertiesService.getScriptProperties();
  var all = props.getProperties();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('S_') !== 0 || (exceptToken && k === sessionKey(exceptToken))) return;
    try { if (JSON.parse(all[k]).u === username) props.deleteProperty(k); } catch (e) {}
  });
}

/* ============================= COLLECTIONS ============================= */

function ss() { return SpreadsheetApp.getActiveSpreadsheet(); }

function sheetOf(name, headers) {
  var sh = ss().getSheetByName(name);
  if (!sh) {
    sh = ss().insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#d8f3e3');
    sh.setFrozenRows(1);
  }
  return sh;
}

function userSheet(username) {
  var sh = ss().getSheetByName(username);
  if (!sh) {
    sh = sheetOf(username, HEAD.entries);
    sh.getRange('A:C').setNumberFormat('@'); // ID, Date, Type as plain text
    sh.getRange('E:K').setNumberFormat('@');
    sh.setTabColor('#7bc893');
  }
  return sh;
}

function coll(name, username) {
  if (name === 'entries') return { sh: userSheet(username), head: HEAD.entries, scoped: false };
  if (name === 'categories') return { sh: sheetOf(SYS.CATS, HEAD.Categories), head: HEAD.Categories, scoped: true };
  if (name === 'accounts') return { sh: sheetOf(SYS.ACCS, HEAD.Accounts), head: HEAD.Accounts, scoped: true };
  throw new Error('Unknown collection: ' + name);
}

function keyOf(h) { return h === 'ID' ? 'id' : h.charAt(0).toLowerCase() + h.slice(1); }

function str(v) {
  if (v instanceof Date) return Utilities.formatDate(v, ss().getSpreadsheetTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
  return v === null || v === undefined ? '' : String(v);
}

function fromCell(h, v) {
  if (NUMERIC[h]) return Number(v) || 0;
  if (BOOL[h]) return v === true || String(v).toLowerCase() === 'true';
  if (h === 'Date' && v instanceof Date) return Utilities.formatDate(v, ss().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  return str(v);
}

function toCell(h, v) {
  if (v === undefined || v === null) return '';
  if (NUMERIC[h]) return Number(v) || 0;
  if (BOOL[h]) return v ? 'TRUE' : 'FALSE';
  return safe(String(v));
}

/* Text starting with = + - @ would become a formula; a leading apostrophe keeps it as plain text. */
function safe(v) {
  v = String(v == null ? '' : v);
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

function clip(v, n) { v = String(v == null ? '' : v); return v.length > n ? v.slice(0, n) : v; }

/* Validates one item before it is written. Unknown fields are ignored by the header mapping anyway. */
function cleanItem(name, it) {
  if (!it || typeof it !== 'object') return null;
  var id = String(it.id || '');
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  var o = { id: id };
  function num(v) { v = Number(v); return isFinite(v) && Math.abs(v) < 1e13 ? Math.round(v * 100) / 100 : 0; }
  function refId(v) { v = String(v || ''); return /^[A-Za-z0-9_-]{0,64}$/.test(v) ? v : ''; }
  function color(v) { v = String(v || ''); return /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : '#8a8172'; }
  if (name === 'entries') {
    var type = String(it.type);
    if (['expense', 'income', 'transfer'].indexOf(type) < 0) return null;
    var date = String(it.date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    var rec = String(it.recurring || 'none');
    o.date = date; o.type = type; o.amount = Math.abs(num(it.amount));
    o.category = refId(it.category); o.account = refId(it.account); o.toAccount = refId(it.toAccount);
    o.note = clip(it.note, LIMITS.note);
    o.recurring = ['none', 'daily', 'weekly', 'monthly', 'yearly'].indexOf(rec) >= 0 ? rec : 'none';
    o.createdAt = clip(it.createdAt, 40);
  } else if (name === 'categories') {
    o.name = clip(it.name, LIMITS.name); o.type = it.type === 'income' ? 'income' : 'expense';
    o.icon = clip(it.icon, LIMITS.icon); o.color = color(it.color); o.order = num(it.order); o.archived = !!it.archived;
  } else if (name === 'accounts') {
    o.name = clip(it.name, LIMITS.name); o.icon = clip(it.icon, LIMITS.icon);
    o.currency = /^[A-Z]{3}$/.test(String(it.currency)) ? String(it.currency) : 'BDT';
    o.initialBalance = num(it.initialBalance); o.includeInTotal = it.includeInTotal !== false;
    o.order = num(it.order); o.archived = !!it.archived;
  } else return null;
  return o;
}

function cleanSettings(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return {};
  var json = JSON.stringify(s);
  if (json.length > 20000) throw new Error('সেটিংস অনেক বড়');
  return JSON.parse(json);
}

function listColl(name, username) {
  var c = coll(name, username);
  var vals = c.sh.getDataRange().getValues();
  var head = vals[0] || c.head;
  var res = [];
  for (var i = 1; i < vals.length; i++) {
    var row = vals[i];
    var o = {};
    head.forEach(function (h, j) { if (h && h !== 'Username') o[keyOf(h)] = fromCell(h, row[j]); });
    if (!o.id) continue;
    if (c.scoped && String(row[0]).toLowerCase() !== username) continue;
    res.push(o);
  }
  return res;
}

function upsertColl(name, username, items) {
  if (!items || !items.length) return 0;
  items = items.map(function (it) { return cleanItem(name, it); }).filter(function (it) { return it; });
  if (!items.length) return 0;
  var c = coll(name, username);
  var vals = c.sh.getDataRange().getValues();
  var head = vals[0];
  var idCol = head.indexOf('ID');
  var index = {};
  for (var i = 1; i < vals.length; i++) {
    if (c.scoped && String(vals[i][0]).toLowerCase() !== username) continue;
    index[String(vals[i][idCol])] = i + 1;
  }
  var now = new Date().toISOString();
  var fresh = [];
  items.forEach(function (it) {
    if (!it || !it.id) return;
    it.updatedAt = now;
    if (name === 'entries' && !it.createdAt) it.createdAt = now;
    var row = head.map(function (h) { return h === 'Username' ? username : toCell(h, it[keyOf(h)]); });
    var at = index[String(it.id)];
    if (at > 0) c.sh.getRange(at, 1, 1, head.length).setValues([row]);
    else if (at < 0) fresh[-at - 1] = row; // same id twice in one batch
    else { fresh.push(row); index[String(it.id)] = -fresh.length; }
  });
  if (fresh.length) c.sh.getRange(c.sh.getLastRow() + 1, 1, fresh.length, head.length).setValues(fresh);
  return items.length;
}

function removeColl(name, username, ids) {
  if (!Array.isArray(ids) || !ids.length) return 0;
  var c = coll(name, username);
  var vals = c.sh.getDataRange().getValues();
  var idCol = vals[0].indexOf('ID');
  var want = {};
  ids.forEach(function (id) { want[String(id)] = 1; });
  var rows = [];
  for (var i = 1; i < vals.length; i++) {
    if (c.scoped && String(vals[i][0]).toLowerCase() !== username) continue;
    if (want[String(vals[i][idCol])]) rows.push(i + 1);
  }
  rows.sort(function (a, b) { return b - a; }).forEach(function (r) { c.sh.deleteRow(r); });
  return rows.length;
}

function clearColl(name, username) {
  var c = coll(name, username);
  if (!c.scoped) {
    if (c.sh.getLastRow() > 1) c.sh.deleteRows(2, c.sh.getLastRow() - 1);
    return;
  }
  var vals = c.sh.getDataRange().getValues();
  for (var i = vals.length - 1; i >= 1; i--) {
    if (String(vals[i][0]).toLowerCase() === username) c.sh.deleteRow(i + 1);
  }
}

function applyOps(username, ops) {
  var done = 0;
  if (!Array.isArray(ops)) throw new Error('Bad request');
  var total = 0;
  ops.forEach(function (op) { total += ((op && (op.items || op.ids)) || []).length; });
  if (ops.length > 1000 || total > MAX_ITEMS) throw new Error('একবারে অনেক বেশি পরিবর্তন, আবার সিঙ্ক করুন');
  ops.forEach(function (op) {
    if (!op || ['entries', 'categories', 'accounts'].indexOf(op.collection) < 0) return;
    if (op.op === 'upsert') done += upsertColl(op.collection, username, op.items || []);
    else if (op.op === 'remove') done += removeColl(op.collection, username, op.ids || []);
  });
  return { applied: done, serverTime: new Date().toISOString() };
}

/* Creates the user's tab and default categories/accounts on first use. */
function ensureUserSpace(username) {
  userSheet(username);
  if (listColl('categories', username).length === 0) {
    var site = siteSettings(true);
    var cats = Array.isArray(site.DefaultCategories) && site.DefaultCategories.length ? site.DefaultCategories : DEFAULT_CATEGORIES.map(function (c) { return { name: c[0], type: c[1], icon: c[2], color: c[3] }; });
    upsertColl('categories', username, cats.map(function (c, i) {
      return { id: 'c' + Utilities.getUuid().slice(0, 8), name: c.name, type: c.type, icon: c.icon, color: c.color, order: i, archived: false };
    }));
    var accs = Array.isArray(site.DefaultAccounts) && site.DefaultAccounts.length ? site.DefaultAccounts : DEFAULT_ACCOUNTS.map(function (a) { return { name: a[0], icon: a[1] }; });
    var cur = site.DefaultCurrency || 'BDT';
    if (listColl('accounts', username).length === 0) {
      upsertColl('accounts', username, accs.map(function (a, i) {
        return { id: 'a' + Utilities.getUuid().slice(0, 8), name: a.name, icon: a.icon, currency: a.currency || cur,
          initialBalance: a.initialBalance || 0, includeInTotal: true, order: i, archived: false };
      }));
    }
  }
}

function siteSettings(full) {
  var vals = sheetOf(SYS.SITE, HEAD.Site).getDataRange().getValues();
  var o = {};
  for (var i = 1; i < vals.length; i++) {
    var k = vals[i][0], v = vals[i][1];
    if (!k) continue;
    if (typeof v === 'string' && /^[\[{]/.test(v.trim())) { try { v = JSON.parse(v); } catch (e) {} }
    o[k] = v;
  }
  if (!full) return { SiteName: o.SiteName || 'DailyHisab', Announcement: o.Announcement || '', DefaultCurrency: o.DefaultCurrency || 'BDT' };
  return o;
}

function withLock(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function log(username, action, details) {
  try { sheetOf(SYS.LOG, HEAD.Log).appendRow([new Date().toISOString(), username, action, safe(clip(details, 300))]); } catch (e) {}
}

/* =============================== SETUP ================================ */

/** Run once from the Apps Script editor. */
function setup() {
  var sh = usersSheet();
  if (sh.getLastRow() < 2) {
    // No default password: nobody can sign in until the owner sets one (menu DailyHisab → Set a password).
    sh.appendRow(['admin', '', 'Admin', 'TRUE', '{}', new Date().toISOString(), '']);
  }
  sh.getRange('A2').setNote('সারি ২ সবসময় অ্যাডমিন। পাসওয়ার্ড দিতে মেনু DailyHisab → পাসওয়ার্ড সেট করুন ব্যবহার করুন।');
  sh.getRange('B:B').setNumberFormat('@');
  var site = sheetOf(SYS.SITE, HEAD.Site);
  if (site.getLastRow() < 2) {
    site.getRange(2, 1, 4, 2).setValues([
      ['SiteName', 'DailyHisab'],
      ['Announcement', ''],
      ['DefaultCurrency', 'BDT'],
      ['DefaultAccounts', JSON.stringify(DEFAULT_ACCOUNTS.map(function (a) { return { name: a[0], icon: a[1] }; }))]
    ]);
  }
  sheetOf(SYS.CATS, HEAD.Categories);
  sheetOf(SYS.ACCS, HEAD.Accounts);
  sheetOf(SYS.LOG, HEAD.Log);
  pepper();
  var first = ss().getSheetByName('Sheet1');
  if (first && first.getLastRow() === 0 && ss().getSheets().length > 1) ss().deleteSheet(first);
  SpreadsheetApp.getActive().toast('DailyHisab setup শেষ। শিট রিলোড করে মেনু DailyHisab → পাসওয়ার্ড সেট করুন।');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('DailyHisab')
    .addItem('পাসওয়ার্ড সেট করুন', 'setPasswordFromMenu')
    .addItem('খোলা পাসওয়ার্ড হ্যাশ করুন', 'hashAllPasswords')
    .addItem('সবাইকে লগআউট করুন', 'signOutAll')
    .addItem('ট্যাব ঠিক করুন (setup)', 'setup')
    .addToUi();
}

/** Asks for a username and a new password and stores only the hash, so no password is ever typed into a cell. */
function setPasswordFromMenu() {
  var ui = SpreadsheetApp.getUi();
  var r1 = ui.prompt('পাসওয়ার্ড সেট করুন', 'ইউজারনেম লিখুন (অ্যাডমিন হলে সারি ২-এর নাম, শুরুতে admin):', ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  var u = findUser(cleanUsername(r1.getResponseText()));
  if (!u) { ui.alert('এই ইউজারনেম Users ট্যাবে নেই।'); return; }
  var r2 = ui.prompt('নতুন পাসওয়ার্ড', 'কমপক্ষে ৮ অক্ষর। এটা কোথাও লেখা থাকবে না, শুধু হ্যাশ রাখা হবে।', ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;
  var p = r2.getResponseText();
  try { checkNewPassword(p); } catch (e) { ui.alert(e.message); return; }
  usersSheet().getRange(u.row, 2).setValue(hashPassword(p));
  killSessions(u.username);
  log(u.username, 'setPassword', 'from sheet menu');
  ui.alert('পাসওয়ার্ড সেট হয়েছে: ' + u.username);
}

/** Converts every plain-text password in Users!B to a hash. */
function hashAllPasswords() {
  var sh = usersSheet();
  var n = 0;
  allUsers().forEach(function (u) {
    if (u.password && !isHashed(u.password)) { sh.getRange(u.row, 2).setValue(hashPassword(u.password)); n++; }
  });
  SpreadsheetApp.getActive().toast(n + ' password(s) hashed.');
}

function signOutAll() {
  var props = PropertiesService.getScriptProperties();
  Object.keys(props.getProperties()).forEach(function (k) { if (k.indexOf('S_') === 0) props.deleteProperty(k); });
  SpreadsheetApp.getActive().toast('All sessions cleared.');
}
