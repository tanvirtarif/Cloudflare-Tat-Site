/**
 * TATFT — Google Sheets backend (Google Apps Script Web App)
 * ----------------------------------------------------------
 * 1) Create a Google Sheet → Extensions → Apps Script → paste this file.
 * 2) Run setup() once (authorize).
 * 3) Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 * 4) Put the /exec URL into tatft/js/config.js (apiUrl).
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

var DEFAULT_CATEGORIES = [
  ['Bills', 'expense', '🧾', '#c2785c'], ['Food', 'expense', '🛒', '#e57399'], ['Eating out', 'expense', '🍽️', '#f08a5d'],
  ['Transport', 'expense', '🚌', '#ef6c57'], ['Taxi', 'expense', '🚕', '#f2b134'], ['House', 'expense', '🏠', '#5b8def'],
  ['Communications', 'expense', '📞', '#9a7fb8'], ['Health', 'expense', '💊', '#d9534f'], ['Education', 'expense', '📚', '#17a2b8'],
  ['Clothes', 'expense', '👕', '#6f9bd1'], ['Entertainment', 'expense', '🎮', '#7a6ff0'], ['Gifts', 'expense', '🎁', '#e0679b'],
  ['Family', 'expense', '👪', '#4a90b8'], ['Toiletry', 'expense', '🧴', '#5f7c8a'], ['Sports', 'expense', '⚽', '#3f8f5f'],
  ['Salary', 'income', '💼', '#2e9e5b'], ['Business', 'income', '📈', '#21a179'], ['Deposits', 'income', '🏦', '#3fae8c'],
  ['Savings', 'income', '💰', '#57b36b'], ['Gift', 'income', '🎁', '#67b86f']
];
var DEFAULT_ACCOUNTS = [['Cash', '💵'], ['Bank', '🏦'], ['bKash', '📱']];

/* ============================== ENTRY POINTS ============================== */

function doGet() {
  return out({ ok: true, data: { app: 'TATFT', status: 'running', time: new Date().toISOString() } });
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return out({ ok: false, error: 'Bad JSON' });
  }
  try {
    var fn = ACTIONS[req.action];
    if (!fn) throw new Error('Unknown action: ' + req.action);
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
    if (!username || !password) throw new Error('Username and password required');
    var cache = CacheService.getScriptCache();
    var failKey = 'F_' + username;
    var fails = Number(cache.get(failKey) || 0);
    if (fails >= 5) throw new Error('Too many attempts. Try again in 10 minutes.');

    var u = findUser(username);
    if (!u || !u.active || !checkPassword(u, password)) {
      cache.put(failKey, String(fails + 1), 600);
      throw new Error('Wrong username or password');
    }
    cache.remove(failKey);
    usersSheet().getRange(u.row, 7).setValue(new Date().toISOString());
    ensureUserSpace(u.username);
    var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    var props = PropertiesService.getScriptProperties();
    cleanSessions(props);
    props.setProperty('S_' + token, JSON.stringify({ u: u.username, exp: Date.now() + SESSION_DAYS * 864e5 }));
    log(u.username, 'login', '');
    return { token: token, user: publicUser(u) };
  },

  logout: function (r) {
    if (r.token) PropertiesService.getScriptProperties().deleteProperty('S_' + r.token);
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
    usersSheet().getRange(u.row, 5).setValue(JSON.stringify(s));
    return { settings: s };
  },

  changePassword: function (r) {
    var u = auth(r);
    if (!checkPassword(u, String(r.oldPassword || ''))) throw new Error('Current password is wrong');
    var np = String(r.newPassword || '');
    if (np.length < 4) throw new Error('New password must be at least 4 characters');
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
        if (r.mode === 'replace') clearColl(c, u.username);
        upsertColl(c, u.username, d[c]);
      });
      if (d.settings) usersSheet().getRange(u.row, 5).setValue(JSON.stringify(d.settings));
      log(u.username, 'importData', r.mode || 'merge');
      return {};
    });
  },

  clearData: function (r) {
    var u = auth(r);
    var list = r.collections || ['entries'];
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
    if (!username) throw new Error('Username: use 3-30 lowercase letters, digits or _');
    return withLock(function () {
      var sh = usersSheet();
      var u = findUser(username);
      if (r.isNew) {
        if (u) throw new Error('Username already exists');
        if (isReserved(username)) throw new Error('That username is reserved');
        if (!d.password || String(d.password).length < 4) throw new Error('Password must be at least 4 characters');
        sh.appendRow([username, hashPassword(String(d.password)), d.displayName || username,
          d.active === false ? 'FALSE' : 'TRUE', '{}', new Date().toISOString(), '']);
        ensureUserSpace(username);
        log(admin.username, 'adminCreateUser', username);
      } else {
        if (!u) throw new Error('User not found');
        if (d.displayName !== undefined) sh.getRange(u.row, 3).setValue(d.displayName);
        if (d.active !== undefined) {
          if (u.isAdmin && d.active === false) throw new Error('The admin cannot be deactivated');
          sh.getRange(u.row, 4).setValue(d.active ? 'TRUE' : 'FALSE');
          if (!d.active) killSessions(username);
        }
        if (d.password) {
          if (String(d.password).length < 4) throw new Error('Password must be at least 4 characters');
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
      if (!u) throw new Error('User not found');
      if (u.isAdmin) throw new Error('The admin row cannot be deleted');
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
    if (!u) throw new Error('User not found');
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
    if (!u) throw new Error('User not found');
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
      Object.keys(site).forEach(function (k) {
        var v = typeof site[k] === 'string' ? site[k] : JSON.stringify(site[k]);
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
    var take = Math.min(n, Number(r.limit) || 200);
    var vals = sh.getRange(sh.getLastRow() - take + 1, 1, take, 4).getValues().reverse();
    return { log: vals.map(function (v) { return { time: str(v[0]), username: v[1], action: v[2], details: v[3] }; }) };
  }
};

/* ============================ AUTH & USERS ============================ */

function auth(r) {
  if (!r.token) throw new Error('AUTH: Please log in');
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty('S_' + r.token);
  if (!raw) throw new Error('AUTH: Session expired, please log in again');
  var s = JSON.parse(raw);
  if (s.exp < Date.now()) { props.deleteProperty('S_' + r.token); throw new Error('AUTH: Session expired, please log in again'); }
  var u = findUser(s.u);
  if (!u || !u.active) { props.deleteProperty('S_' + r.token); throw new Error('AUTH: Account disabled'); }
  return u;
}

function authAdmin(r) {
  var u = auth(r);
  if (!u.isAdmin) throw new Error('Admin only');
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

function hashPassword(plain, salt) {
  salt = salt || Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  var h = salt + '|' + plain + '|' + pepper();
  for (var i = 0; i < 300; i++) h = sha(h + salt);
  return 'h$' + salt + '$' + h;
}

function checkPassword(u, plain) {
  var stored = u.password;
  if (!stored) return false;
  if (stored.indexOf('h$') !== 0) {
    // plain text typed by the admin into the sheet → compare, then upgrade to a hash
    if (stored !== plain) return false;
    usersSheet().getRange(u.row, 2).setValue(hashPassword(plain));
    return true;
  }
  var parts = stored.split('$');
  return hashPassword(plain, parts[1]) === stored;
}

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
    if (k.indexOf('S_') !== 0 || k === 'S_' + exceptToken) return;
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
  return String(v);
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
  if (!ids || !ids.length) return 0;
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
  ops.forEach(function (op) {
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
  if (!full) return { SiteName: o.SiteName || 'TATFT', Announcement: o.Announcement || '', DefaultCurrency: o.DefaultCurrency || 'BDT' };
  return o;
}

function withLock(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function log(username, action, details) {
  try { sheetOf(SYS.LOG, HEAD.Log).appendRow([new Date().toISOString(), username, action, String(details || '')]); } catch (e) {}
}

/* =============================== SETUP ================================ */

/** Run once from the Apps Script editor. */
function setup() {
  var sh = usersSheet();
  if (sh.getLastRow() < 2) {
    sh.appendRow(['admin', 'changeme', 'Admin', 'TRUE', '{}', new Date().toISOString(), '']);
  }
  sh.getRange('A2').setNote('Row 2 is always the ADMIN. Type a plain password in column B; it is hashed on first login.');
  var site = sheetOf(SYS.SITE, HEAD.Site);
  if (site.getLastRow() < 2) {
    site.getRange(2, 1, 4, 2).setValues([
      ['SiteName', 'TATFT Money Manager'],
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
  SpreadsheetApp.getActive().toast('TATFT setup done. Change the admin password in Users!B2, then deploy as a Web App.');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('TATFT')
    .addItem('Setup / repair tabs', 'setup')
    .addItem('Hash plain-text passwords', 'hashAllPasswords')
    .addItem('Sign out all users', 'signOutAll')
    .addToUi();
}

/** Converts every plain-text password in Users!B to a hash. */
function hashAllPasswords() {
  var sh = usersSheet();
  var n = 0;
  allUsers().forEach(function (u) {
    if (u.password && u.password.indexOf('h$') !== 0) { sh.getRange(u.row, 2).setValue(hashPassword(u.password)); n++; }
  });
  SpreadsheetApp.getActive().toast(n + ' password(s) hashed.');
}

function signOutAll() {
  var props = PropertiesService.getScriptProperties();
  Object.keys(props.getProperties()).forEach(function (k) { if (k.indexOf('S_') === 0) props.deleteProperty(k); });
  SpreadsheetApp.getActive().toast('All sessions cleared.');
}
