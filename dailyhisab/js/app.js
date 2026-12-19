/* DailyHisab — user app. Vanilla JS, no dependencies. */
(function () {
  'use strict';
  var API = window.DH_API;

  /* ------------------------------ helpers ------------------------------ */
  function $(s, root) { return (root || document).querySelector(s); }
  function $$(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = String(s).slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function todayStr() { return ymd(new Date()); }
  function monthDay(y, m, d) { var last = new Date(y, m + 1, 0).getDate(); return new Date(y, m, Math.min(d, last)); }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function download(name, text, type) {
    // Inside the Android app a blob link cannot download, so the native "Save as" picker is used.
    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      try { if (window.AndroidBridge.saveFile(name, text, type) !== false) return; } catch (e) {}
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  /* line icons from the <svg> sprite in index.html */
  function ic(name, cls) { return '<svg class="i' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }

  /* In-app dialogs (no browser confirm/prompt boxes). Each returns a Promise. */
  function dialog(opts) {
    return new Promise(function (resolve) {
      var d = $('#dialog');
      var input = opts.input ? '<input class="input" id="dlgIn" type="' + (opts.input.type || 'text') + '"' +
        (opts.input.mode ? ' inputmode="' + opts.input.mode + '"' : '') + (opts.input.max ? ' maxlength="' + opts.input.max + '"' : '') +
        ' autocomplete="off" placeholder="' + esc(opts.input.ph || '') + '">' : '';
      d.innerHTML = '<div class="dlg" role="alertdialog" aria-modal="true"><p class="dlg-msg">' + esc(opts.msg) + '</p>' + input +
        '<div class="dlg-act"><button class="btn ghost" data-no>' + esc(opts.no || t('cancel')) + '</button>' +
        '<button class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-yes>' + esc(opts.yes || 'OK') + '</button></div></div>';
      d.classList.remove('hidden');
      var prevKey = document.onkeydown;
      function done(v) { d.classList.add('hidden'); d.innerHTML = ''; document.onkeydown = prevKey; resolve(v); }
      $('[data-no]', d).onclick = function () { done(opts.input ? null : false); };
      $('[data-yes]', d).onclick = function () { done(opts.input ? $('#dlgIn', d).value : true); };
      d.onclick = function (ev) { if (ev.target === d) done(opts.input ? null : false); };
      document.onkeydown = function (ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); done(opts.input ? null : false); }
        else if (ev.key === 'Enter') { ev.preventDefault(); $('[data-yes]', d).click(); }
      };
      setTimeout(function () { var f = $('#dlgIn', d) || $('[data-yes]', d); if (f) f.focus(); }, 30);
    });
  }
  function ask(msg, danger) { return dialog({ msg: msg, danger: !!danger, yes: danger ? t('delete') : 'OK' }); }
  async function sha256(s) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  var EMOJIS = '🧾 🛒 🍽️ 🚌 🚕 🏠 📞 💊 📚 👕 🎮 🎁 👪 🧴 ⚽ 💼 📈 🏦 💰 💵 📱 💳 🚗 ✈️ 🏥 🐾 ☕ 🍔 🍕 🎓 💡 🔧 🎬 🎵 📦 🧸 👶 💍 🏋️ 🚲 ⛽ 🧹 🪴 🐱 📺 💻 🎨 📷 🏖️ 🔥 🛋️ 🚆 🏢 💸 🪙 🎉 🕌 🙏 📝 👮 💄 🧺 🍼 💐'.split(' ');
  // muted, ink-like colours that sit well on the paper background (light and dark)
  var COLORS = ['#a23b2c', '#c0623f', '#c4893a', '#a98a2d', '#7c8a3b', '#4f8a4f', '#2f7a63', '#2e7480', '#3b6a95', '#53619c', '#6e5694', '#8b4f86', '#a24c6a', '#8a5a44', '#6f6a5e', '#4d6b6b'];
  var CURRENCY_CODES = ['BDT', 'USD', 'EUR', 'GBP', 'INR', 'SAR', 'AED', 'MYR', 'SGD', 'CAD', 'AUD', 'JPY', 'CNY', 'QAR', 'KWD', 'OMR', 'PKR'];
  var SYMBOL = { BDT: '৳', USD: '$', EUR: '€', GBP: '£', INR: '₹', JPY: '¥', CNY: '¥' };

  /* ------------------------------- i18n -------------------------------- */
  var I18N = {
    en: {
      loginSub: 'Your money, synced to Google Sheets', username: 'Username', password: 'Password', login: 'Log in',
      enterPin: 'Enter passcode', forgotPin: 'Forgot? Log out', account: 'Account', allAccounts: 'All accounts',
      day: 'Day', week: 'Week', month: 'Month', year: 'Year', all: 'All', interval: 'Interval', chooseDate: 'Choose date', apply: 'Apply',
      categories: 'Categories', accounts: 'Accounts', currencies: 'Currencies', settings: 'Settings', syncNow: 'Synchronize', logout: 'Log out',
      balance: 'Balance', budgetLeft: 'Budget left', carryOver: 'Carry over', income: 'Income', expense: 'Expense', expenses: 'Expenses', transfer: 'Transfer', transfers: 'Transfers',
      newExpense: 'New expense', newIncome: 'New income', editEntry: 'Edit entry', newTransfer: 'New transfer', note: 'Note', date: 'Date', category: 'Category',
      recurring: 'Repeat', none: 'Never', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly', save: 'Save', delete: 'Delete', cancel: 'Cancel',
      from: 'From', to: 'To', allTime: 'All time', noData: 'No records in this period. Tap − or + to add one.', search: 'Search', searchPh: 'Note, category, account or amount',
      name: 'Name', icon: 'Icon', color: 'Color', type: 'Type', currency: 'Currency', initialBalance: 'Initial balance', includeInTotal: 'Include in total balance',
      add: 'Add', mainCurrency: 'Main currency', otherCurrencies: 'Other currencies', rateHint: '1 unit = ? main currency',
      balanceSec: 'Balance', budgetMode: 'Budget mode', monthlyBudget: 'Monthly budget', futureRecurring: 'Future recurring records', general: 'General settings',
      darkTheme: 'Dark theme', language: 'Language', firstDayWeek: 'First day of week', firstDayMonth: 'First day of month', passcode: 'Passcode protection',
      importMonefy: 'Import from Monefy (CSV)', data: 'Data', exportCsv: 'Export to file (CSV)', backup: 'Create data backup', restore: 'Restore data', clearData: 'Clear data', security: 'Account',
      changePassword: 'Change password', lastSync: 'Last sync', synced: 'Synced', syncing: 'Syncing…', offline: 'Offline', pending: 'pending',
      saved: 'Saved', deleted: 'Deleted', enterAmount: 'Enter an amount', pickCategory: 'Pick a category', sameAccount: 'Choose two different accounts',
      archived: 'Archived (in use)', confirmDelete: 'Delete this?', unknown: 'Unknown', results: 'results',
      pinSet: 'Choose a 4-digit passcode', pinAgain: 'Type it again', pinBad: 'Passcode must be 4 digits and match', pinWait: 'Too many tries. Wait 30 seconds.',
      restoreAsk: 'Replace ALL your current data with this backup? Entries in file:', clearAsk: 'Delete ALL entries? This cannot be undone. Make a backup first.',
      logoutAsk: 'Some changes are not synced yet. Log out anyway?', pwMismatch: 'New passwords do not match', pwShort: 'Use at least 8 characters',
      curPass: 'Current password', newPass: 'New password', newPass2: 'Repeat new password', inc: 'In', exp: 'Out', carry: 'Carried'
    },
    bn: {
      loginSub: 'আপনার হিসাব, Google Sheet-এ সিঙ্ক', username: 'ইউজারনেম', password: 'পাসওয়ার্ড', login: 'লগইন',
      enterPin: 'পাসকোড দিন', forgotPin: 'ভুলে গেছেন? লগআউট', account: 'অ্যাকাউন্ট', allAccounts: 'সব অ্যাকাউন্ট',
      day: 'দিন', week: 'সপ্তাহ', month: 'মাস', year: 'বছর', all: 'সব', interval: 'সময়সীমা', chooseDate: 'তারিখ বাছুন', apply: 'প্রয়োগ',
      categories: 'ক্যাটাগরি', accounts: 'অ্যাকাউন্ট', currencies: 'কারেন্সি', settings: 'সেটিংস', syncNow: 'সিঙ্ক করুন', logout: 'লগআউট',
      balance: 'ব্যালান্স', budgetLeft: 'বাজেট বাকি', carryOver: 'আগের জের', income: 'আয়', expense: 'খরচ', expenses: 'খরচ', transfer: 'ট্রান্সফার', transfers: 'ট্রান্সফার',
      newExpense: 'নতুন খরচ', newIncome: 'নতুন আয়', editEntry: 'এন্ট্রি এডিট', newTransfer: 'নতুন ট্রান্সফার', note: 'নোট', date: 'তারিখ', category: 'ক্যাটাগরি',
      recurring: 'পুনরাবৃত্তি', none: 'না', daily: 'প্রতিদিন', weekly: 'সাপ্তাহিক', monthly: 'মাসিক', yearly: 'বাৎসরিক', save: 'সেভ', delete: 'ডিলিট', cancel: 'বাতিল',
      from: 'থেকে', to: 'তে', allTime: 'সব সময়', noData: 'এই সময়ে কোনো এন্ট্রি নেই। − বা + চেপে যোগ করুন।', search: 'খুঁজুন', searchPh: 'নোট, ক্যাটাগরি, অ্যাকাউন্ট বা টাকা',
      name: 'নাম', icon: 'আইকন', color: 'রং', type: 'ধরন', currency: 'কারেন্সি', initialBalance: 'শুরুর ব্যালান্স', includeInTotal: 'মোট ব্যালান্সে ধরুন',
      add: 'যোগ', mainCurrency: 'মূল কারেন্সি', otherCurrencies: 'অন্যান্য কারেন্সি', rateHint: '১ ইউনিট = ? মূল কারেন্সি',
      balanceSec: 'ব্যালান্স', budgetMode: 'বাজেট মোড', monthlyBudget: 'মাসিক বাজেট', futureRecurring: 'ভবিষ্যতের পুনরাবৃত্ত এন্ট্রি', general: 'সাধারণ সেটিংস',
      darkTheme: 'ডার্ক থিম', language: 'ভাষা', firstDayWeek: 'সপ্তাহের প্রথম দিন', firstDayMonth: 'মাসের প্রথম দিন', passcode: 'পাসকোড সুরক্ষা',
      importMonefy: 'Monefy থেকে ইম্পোর্ট (CSV)', data: 'ডেটা', exportCsv: 'ফাইলে এক্সপোর্ট (CSV)', backup: 'ব্যাকআপ তৈরি', restore: 'ব্যাকআপ থেকে ফেরত', clearData: 'ডেটা মুছুন', security: 'অ্যাকাউন্ট',
      changePassword: 'পাসওয়ার্ড বদলান', lastSync: 'শেষ সিঙ্ক', synced: 'সিঙ্কড', syncing: 'সিঙ্ক হচ্ছে…', offline: 'অফলাইন', pending: 'বাকি',
      saved: 'সেভ হয়েছে', deleted: 'ডিলিট হয়েছে', enterAmount: 'টাকার পরিমাণ দিন', pickCategory: 'একটি ক্যাটাগরি বাছুন', sameAccount: 'দুটি আলাদা অ্যাকাউন্ট বাছুন',
      archived: 'আর্কাইভ (ব্যবহৃত)', confirmDelete: 'ডিলিট করবেন?', unknown: 'অজানা', results: 'ফলাফল',
      pinSet: '৪ অঙ্কের একটি পাসকোড দিন', pinAgain: 'আবার একই পাসকোড দিন', pinBad: 'পাসকোড ৪ অঙ্কের হতে হবে আর দুবার মিলতে হবে', pinWait: 'অনেকবার ভুল হয়েছে। ৩০ সেকেন্ড অপেক্ষা করুন।',
      restoreAsk: 'এখনকার সব ডেটার জায়গায় এই ব্যাকআপ বসবে। ফাইলে এন্ট্রি:', clearAsk: 'সব এন্ট্রি মুছে যাবে, ফেরত আনা যাবে না। আগে ব্যাকআপ নিয়ে রাখুন।',
      logoutAsk: 'কিছু পরিবর্তন এখনো সিঙ্ক হয়নি। তবুও লগআউট করবেন?', pwMismatch: 'নতুন পাসওয়ার্ড দুটো মেলেনি', pwShort: 'কমপক্ষে ৮ অক্ষর দিন',
      curPass: 'বর্তমান পাসওয়ার্ড', newPass: 'নতুন পাসওয়ার্ড', newPass2: 'নতুন পাসওয়ার্ড আবার', inc: 'আয়', exp: 'খরচ', carry: 'জের'
    }
  };
  function t(k) { var L = I18N[S.settings.lang] || I18N.en; return L[k] || I18N.en[k] || k; }
  function locale() { return S.settings.lang === 'bn' ? 'bn-BD' : 'en-GB'; }
  function applyI18n() {
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach(function (el) { el.placeholder = t(el.dataset.i18nPh); });
  }

  /* ------------------------------- state ------------------------------- */
  var DEFAULT_SETTINGS = { currency: 'BDT', currencies: [], budgetMode: false, budget: 0, carryOver: true, futureRecurring: false, dark: false, lang: 'bn', weekStart: 6, monthStart: 1 };
  var S = {
    user: null, settings: Object.assign({}, DEFAULT_SETTINGS), site: {},
    categories: [], accounts: [], entries: [],
    period: { type: 'month', anchor: new Date(), from: null, to: null },
    accountFilter: 'all', view: 'chart', open: {}, lastSync: ''
  };

  /* ---------------------------- local cache ---------------------------- */
  function k(name) { return 'dh_' + name + '_' + (S.user ? S.user.username : ''); }
  function saveCache() {
    localStorage.setItem(k('cache'), JSON.stringify({ user: S.user, settings: S.settings, site: S.site, categories: S.categories, accounts: S.accounts, entries: S.entries, lastSync: S.lastSync }));
  }
  function loadCache(username) {
    try { return JSON.parse(localStorage.getItem('dh_cache_' + username)); } catch (e) { return null; }
  }
  function getQueue() { try { return JSON.parse(localStorage.getItem(k('queue'))) || []; } catch (e) { return []; } }
  function setQueue(q) { localStorage.setItem(k('queue'), JSON.stringify(q)); }

  /* ------------------------------ syncing ------------------------------ */
  function applyOpLocal(op) {
    var list = S[op.collection];
    if (!list) return;
    if (op.op === 'upsert') op.items.forEach(function (it) {
      var i = list.findIndex(function (x) { return x.id === it.id; });
      if (i >= 0) list[i] = it; else list.push(it);
    });
    else if (op.op === 'remove') S[op.collection] = list.filter(function (x) { return op.ids.indexOf(x.id) < 0; });
  }
  function enqueue(op) {
    applyOpLocal(op);
    var q = getQueue(); q.push(op); setQueue(q);
    saveCache(); render(); scheduleFlush();
  }
  function upsert(collection, item) { enqueue({ op: 'upsert', collection: collection, items: [item] }); }
  function remove(collection, id) { enqueue({ op: 'remove', collection: collection, ids: [id] }); }

  var flushTimer = null, flushing = false, retryTimer = null;
  function scheduleFlush(ms) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, ms == null ? 600 : ms); }
  async function flush() {
    if (flushing || !S.user) return;
    var dirty = localStorage.getItem(k('settingsDirty'));
    var q = getQueue();
    if (!q.length && !dirty) { setSync('ok'); return true; }
    flushing = true; setSync('busy');
    try {
      if (dirty) { await API.call('saveSettings', { settings: S.settings }); localStorage.removeItem(k('settingsDirty')); }
      if (q.length) {
        await API.call('sync', { ops: q });
        setQueue(getQueue().slice(q.length));
      }
      S.lastSync = new Date().toISOString(); saveCache();
      flushing = false;
      if (getQueue().length) return flush();
      setSync('ok');
      return true;
    } catch (e) {
      flushing = false;
      setSync('off');
      if (!handleErr(e, true)) return false;
      clearTimeout(retryTimer); retryTimer = setTimeout(flush, 30000);
      return false;
    }
  }
  function setSync(state) {
    var b = $('#syncBadge'); if (!b) return;
    var n = getQueue().length;
    b.className = 'sync-badge ' + state;
    b.textContent = state === 'ok' ? t('synced') : state === 'busy' ? t('syncing') : t('offline') + (n ? ' · ' + n + ' ' + t('pending') : '');
    b.title = b.textContent;
  }
  async function bootstrap() {
    setSync('busy');
    try {
      await flush();
      var d = await API.call('bootstrap');
      S.user = d.user; S.site = d.site || {};
      S.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
      S.categories = d.categories || []; S.accounts = d.accounts || []; S.entries = d.entries || [];
      getQueue().forEach(applyOpLocal);
      S.lastSync = new Date().toISOString();
      saveCache(); applySettings(); render();
      setSync(getQueue().length ? 'busy' : 'ok');
    } catch (e) {
      setSync('off');
      handleErr(e);
    }
  }
  /* returns true when the error was a network/server error (retryable) */
  function handleErr(e, quiet) {
    if (e && e.auth) { toast(e.message); logoutLocal(); return false; }
    if (!quiet || !e.offline) toast(e.message || String(e));
    return true;
  }

  /* ------------------------------- lookups ------------------------------ */
  function catById(id) { return S.categories.find(function (c) { return c.id === id; }); }
  function accById(id) { return S.accounts.find(function (a) { return a.id === id; }); }
  function activeCats(type) { return S.categories.filter(function (c) { return c.type === type && !c.archived; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name); }); }
  function activeAccs() { return S.accounts.filter(function (a) { return !a.archived; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); }
  function rate(code) {
    if (!code || code === S.settings.currency) return 1;
    var c = (S.settings.currencies || []).find(function (x) { return x.code === code; });
    return c ? Number(c.rate) || 1 : 1;
  }
  function accCur(id) { var a = accById(id); return (a && a.currency) || S.settings.currency; }
  function inMain(e) { return (Number(e.amount) || 0) * rate(accCur(e.account)); }
  function money(n, cur) {
    cur = cur || S.settings.currency;
    var sym = SYMBOL[cur] || cur + ' ';
    var s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n < 0 ? '−' : '') + sym + s;
  }

  /* ------------------------------- periods ------------------------------ */
  function range(p) {
    p = p || S.period;
    var a = p.anchor, ws = Number(S.settings.weekStart) || 0, ms = Number(S.settings.monthStart) || 1;
    switch (p.type) {
      case 'day': return [ymd(a), ymd(a)];
      case 'week': { var s = addDays(a, -((a.getDay() - ws + 7) % 7)); return [ymd(s), ymd(addDays(s, 6))]; }
      case 'year': return [a.getFullYear() + '-01-01', a.getFullYear() + '-12-31'];
      case 'all': return ['0000-01-01', '9999-12-31'];
      case 'interval': return [p.from, p.to];
      default: {
        var y = a.getFullYear(), m = a.getMonth();
        if (a.getDate() < ms) m--;
        return [ymd(monthDay(y, m, ms)), ymd(addDays(monthDay(y, m + 1, ms), -1))];
      }
    }
  }
  function shifted(p, dir) {
    var n = Object.assign({}, p, { anchor: new Date(p.anchor) });
    var a = n.anchor;
    if (p.type === 'day') a.setDate(a.getDate() + dir);
    else if (p.type === 'week') a.setDate(a.getDate() + 7 * dir);
    else if (p.type === 'year') a.setFullYear(a.getFullYear() + dir);
    else if (p.type === 'month') { var st = parse(range(p)[0]); n.anchor = monthDay(st.getFullYear(), st.getMonth() + dir, Number(S.settings.monthStart) || 1); }
    else if (p.type === 'interval') {
      var len = Math.round((parse(p.to) - parse(p.from)) / 864e5) + 1;
      n.from = ymd(addDays(parse(p.from), len * dir)); n.to = ymd(addDays(parse(p.to), len * dir));
    }
    return n;
  }
  function short(s) { return parse(s).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }); }
  function label(p) {
    var r = range(p);
    switch (p.type) {
      case 'day': return p.anchor.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
      case 'week': return short(r[0]) + ' – ' + short(r[1]);
      case 'year': return String(p.anchor.getFullYear());
      case 'all': return t('allTime');
      case 'interval': return short(r[0]) + ' – ' + short(r[1]);
      default:
        if ((Number(S.settings.monthStart) || 1) === 1) return parse(r[0]).toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
        return short(r[0]) + ' – ' + short(r[1]);
    }
  }

  /* --------------------------- calculations ---------------------------- */
  function nextOcc(start, rec, i) {
    var d = new Date(start);
    if (rec === 'daily') d.setDate(d.getDate() + i);
    else if (rec === 'weekly') d.setDate(d.getDate() + 7 * i);
    else if (rec === 'monthly') return monthDay(start.getFullYear(), start.getMonth() + i, start.getDate());
    else if (rec === 'yearly') d.setFullYear(d.getFullYear() + i);
    return d;
  }
  /* All entries (recurring ones expanded into virtual copies) dated within [from, to]. */
  function expand(from, to) {
    var today = todayStr();
    var limit = S.settings.futureRecurring ? (to < ymd(addDays(new Date(), 366)) ? to : ymd(addDays(new Date(), 366))) : (to < today ? to : today);
    var out = [];
    S.entries.forEach(function (e) {
      if (!e.recurring || e.recurring === 'none') { if (e.date >= from && e.date <= to) out.push(e); return; }
      var start = parse(e.date);
      for (var i = 0; i < 5000; i++) {
        var ds = ymd(i === 0 ? start : nextOcc(start, e.recurring, i));
        if (ds > to || (ds > limit && i > 0)) break;
        if (ds >= from) out.push(i === 0 ? e : Object.assign({}, e, { date: ds, _virtual: true, _src: e.id }));
      }
    });
    return out;
  }
  function accIncluded(id) { var a = accById(id); return !a || a.includeInTotal !== false; }
  function matches(e) {
    var f = S.accountFilter;
    if (f === 'all') return e.type === 'transfer' || accIncluded(e.account);
    return e.account === f || (e.type === 'transfer' && e.toAccount === f);
  }
  function signed(e) {
    var v = inMain(e), f = S.accountFilter;
    if (e.type === 'income') return v;
    if (e.type === 'expense') return -v;
    if (f === 'all') return 0;
    return e.account === f ? -v : (e.toAccount === f ? v : 0);
  }
  function balanceBefore(date) {
    var f = S.accountFilter, b = 0;
    S.accounts.forEach(function (a) {
      if ((f === 'all' && a.includeInTotal !== false) || a.id === f) b += (Number(a.initialBalance) || 0) * rate(a.currency);
    });
    expand('0000-01-01', ymd(addDays(parse(date), -1))).filter(matches).forEach(function (e) { b += signed(e); });
    return b;
  }
  function stats() {
    var r = range(), list = expand(r[0], r[1]).filter(matches);
    var inc = 0, exp = 0, groups = {}, transfers = [];
    list.forEach(function (e) {
      var v = inMain(e);
      if (e.type === 'transfer') { transfers.push(e); return; }
      if (e.type === 'income') inc += v; else exp += v;
      var g = groups[e.category] || (groups[e.category] = { id: e.category, type: e.type, total: 0, items: [] });
      g.total += v; g.items.push(e);
    });
    var carry = S.settings.carryOver ? balanceBefore(r[0]) : 0;
    var trNet = transfers.reduce(function (s, e) { return s + signed(e); }, 0);
    var balance = S.settings.budgetMode ? (Number(S.settings.budget) || 0) - exp : carry + inc - exp + trNet;
    return { from: r[0], to: r[1], inc: inc, exp: exp, carry: carry, groups: groups, transfers: transfers, balance: balance };
  }
  function accBalance(a) {
    var b = Number(a.initialBalance) || 0;
    expand('0000-01-01', todayStr()).forEach(function (e) {
      var v = Number(e.amount) || 0;
      if (e.account === a.id) b += e.type === 'income' ? v : -v;
      if (e.type === 'transfer' && e.toAccount === a.id) b += v * rate(accCur(e.account)) / rate(a.currency);
    });
    return b;
  }

  /* ------------------------------- render ------------------------------- */
  function render() {
    if (!S.user) return;
    $('#brand').textContent = S.site.SiteName || 'DailyHisab';
    var acc = accById(S.accountFilter);
    $('#subAccount').textContent = acc ? acc.icon + ' ' + acc.name : t('allAccounts');
    $('#pCur').textContent = label(S.period);
    var canShift = S.period.type !== 'all';
    $('#pPrev').textContent = canShift ? label(shifted(S.period, -1)) : '';
    $('#pNext').textContent = canShift ? label(shifted(S.period, 1)) : '';
    var st = stats();
    var bl = S.settings.budgetMode ? t('budgetLeft') : t('balance');
    $('#balanceBtn').innerHTML = '<small>' + esc(bl) + '</small><b class="' + (st.balance < 0 ? 'neg' : '') + '">' + esc(money(st.balance)) + '</b>' +
      '<span class="view-hint">' + ic(S.view === 'chart' ? 'list' : 'ring') + '</span>';
    if (S.view === 'chart') renderChart(st); else renderList(st);
    $('#chartView').classList.toggle('hidden', S.view !== 'chart');
    $('#listView').classList.toggle('hidden', S.view !== 'list');
    renderFilter();
    var an = S.site.Announcement;
    $('#announce').textContent = an || '';
    $('#announce').classList.toggle('hidden', !an);
  }

  function renderChart(st) {
    var slices = Object.keys(st.groups).map(function (id) { return st.groups[id]; })
      .filter(function (g) { return g.type === 'expense'; }).sort(function (a, b) { return b.total - a.total; });
    var R = 38, C = 2 * Math.PI * R, off = 0, svg = '', GAP = slices.length > 1 ? 0.8 : 0;
    svg += '<circle cx="50" cy="50" r="' + R + '" fill="none" stroke="var(--line)" stroke-width="9"/>';
    slices.forEach(function (g) {
      var c = catById(g.id) || { color: '#999' };
      var len = st.exp ? C * g.total / st.exp : 0;
      var drawn = Math.max(len - GAP, 0.3);
      svg += '<circle cx="50" cy="50" r="' + R + '" fill="none" stroke="' + esc(c.color || '#8a8172') + '" stroke-width="9" stroke-dasharray="' + drawn + ' ' + (C - drawn) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 50 50)"/>';
      off += len;
    });
    // bubbles: categories with spending first, then other expense categories (0%), max 12
    var shown = slices.map(function (g) { return { cat: catById(g.id), pct: st.exp ? Math.round(100 * g.total / st.exp) : 0, id: g.id }; });
    activeCats('expense').forEach(function (c) { if (shown.length < 12 && !st.groups[c.id]) shown.push({ cat: c, pct: 0, id: c.id }); });
    shown = shown.slice(0, 12);
    var html = '<svg viewBox="0 0 100 100" aria-hidden="true">' + svg + '</svg>';
    html += '<div class="donut-center"><div class="c-row c-inc"><small>' + esc(t('inc')) + '</small>' + esc(money(st.inc)) + '</div>' +
      '<div class="c-row c-exp"><small>' + esc(t('exp')) + '</small>' + esc(money(st.exp)) + '</div>' +
      (S.settings.carryOver ? '<div class="c-row c-bal"><small>' + esc(t('carry')) + '</small>' + esc(money(st.carry)) + '</div>' : '') + '</div>';
    shown.forEach(function (s, i) {
      var ang = (-90 + i * 360 / shown.length) * Math.PI / 180;
      var x = 50 + 42 * Math.cos(ang), y = 50 + 42 * Math.sin(ang);
      var c = s.cat || { icon: '?', color: '#8a8172', name: t('unknown') };
      html += '<button class="bubble' + (s.pct ? '' : ' zero') + '" data-cat="' + esc(s.id) + '" style="left:' + x + '%;top:' + y + '%;--c:' + esc(c.color) + '" title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '">' +
        '<span class="ic">' + esc(c.icon) + '</span><span class="pct">' + s.pct + '%</span></button>';
    });
    $('#donutWrap').innerHTML = html;
    $$('#donutWrap .bubble').forEach(function (b) {
      b.onclick = function () { openEntry({ type: 'expense', category: b.dataset.cat }); };
    });
  }

  function entryRow(e) {
    var acc = accById(e.account), to = accById(e.toAccount);
    var cls = e.type === 'income' ? 'amt-inc' : e.type === 'expense' ? 'amt-exp' : 'amt-tr';
    var title = e.type === 'transfer' ? (acc ? acc.name : '?') + ' → ' + (to ? to.name : '?') : short(e.date) + ' · ' + (acc ? acc.icon + ' ' + acc.name : '');
    return '<div class="entry-row" data-id="' + esc(e._src || e.id) + '"><div class="info"><div>' + esc(title) + (e.recurring && e.recurring !== 'none' ? ' ' + ic('repeat', 'tiny') : '') + '</div>' +
      '<div class="note">' + esc(e.type === 'transfer' ? short(e.date) + ' ' + (e.note || '') : e.note || '') + '</div></div>' +
      '<div class="' + cls + '">' + esc(money(Number(e.amount) || 0, accCur(e.account))) + '</div></div>';
  }

  function renderList(st) {
    var html = '';
    if (S.settings.carryOver) {
      html += '<div class="cat-row"><span class="chev"></span><span class="ic">' + ic('carry') + '</span><span class="nm">' + esc(t('carryOver')) + '</span><span class="' + (st.carry >= 0 ? 'amt-inc' : 'amt-exp') + '">' + esc(money(st.carry)) + '</span></div>';
    }
    ['income', 'expense'].forEach(function (type) {
      var gs = Object.keys(st.groups).map(function (id) { return st.groups[id]; }).filter(function (g) { return g.type === type; }).sort(function (a, b) { return b.total - a.total; });
      if (!gs.length) return;
      html += '<div class="section-head">' + esc(t(type === 'income' ? 'income' : 'expenses')) + '</div>';
      gs.forEach(function (g) {
        var c = catById(g.id) || { icon: '?', name: t('unknown'), color: '#8a8172' };
        var key = type + g.id, open = S.open[key];
        html += '<div class="cat-row' + (open ? ' open' : '') + '" data-key="' + esc(key) + '"><span class="chev">›</span><span class="ic">' + esc(c.icon) + '</span>' +
          '<span class="nm"><i class="dot" style="--c:' + esc(c.color) + '"></i>' + esc(c.name) + ' <span class="badge">' + g.items.length + '</span></span>' +
          '<span class="' + (type === 'income' ? 'amt-inc' : 'amt-exp') + '">' + esc(money(g.total)) + '</span></div>';
        if (open) g.items.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).forEach(function (e) { html += entryRow(e); });
      });
    });
    if (st.transfers.length) {
      var open = S.open.transfers;
      html += '<div class="section-head">' + esc(t('transfers')) + '</div>';
      html += '<div class="cat-row' + (open ? ' open' : '') + '" data-key="transfers"><span class="chev">›</span><span class="ic">' + ic('transfer') + '</span><span class="nm">' + esc(t('transfers')) + ' <span class="badge">' + st.transfers.length + '</span></span><span class="amt-tr"></span></div>';
      if (open) st.transfers.forEach(function (e) { html += entryRow(e); });
    }
    if (!Object.keys(st.groups).length && !st.transfers.length) html += '<p class="empty">' + esc(t('noData')) + '</p>';
    $('#listView').innerHTML = html;
    $$('#listView .cat-row[data-key]').forEach(function (r) { r.onclick = function () { S.open[r.dataset.key] = !S.open[r.dataset.key]; render(); }; });
    $$('#listView .entry-row').forEach(function (r) { r.onclick = function () { editEntryById(r.dataset.id); }; });
  }

  function renderFilter() {
    var sel = $('#accFilter');
    var opts = '<option value="all">' + esc(t('allAccounts')) + ' (' + esc(S.settings.currency) + ')</option>';
    activeAccs().forEach(function (a) { opts += '<option value="' + esc(a.id) + '">' + esc(a.icon + ' ' + a.name) + '</option>'; });
    sel.innerHTML = opts; sel.value = S.accountFilter;
    $$('.period-btns button').forEach(function (b) { b.classList.toggle('active', b.dataset.p === S.period.type); });
  }

  /* ------------------------------- drawers ------------------------------ */
  function openDrawer(side) {
    closeDrawers();
    $('#drawer' + side).classList.add('open');
    $('#scrim').classList.remove('hidden');
    if (side === 'Right') {
      $('#menuUser').innerHTML = '<b>' + esc(S.user.displayName) + '</b><div class="muted small">@' + esc(S.user.username) + (S.user.isAdmin ? ' · admin' : '') + '</div>' +
        '<div class="muted small">' + esc(t('lastSync')) + ': ' + esc(S.lastSync ? new Date(S.lastSync).toLocaleString(locale()) : '—') + '</div>';
      $('#adminLink').classList.toggle('hidden', !S.user.isAdmin);
    }
  }
  function closeDrawers() { $$('.drawer').forEach(function (d) { d.classList.remove('open'); }); $('#scrim').classList.add('hidden'); }

  /* --------------------------- modal / page ---------------------------- */
  function showModal(html, onKey) {
    var m = $('#modal'); m.innerHTML = '<div class="sheet">' + html + '</div>'; m.classList.remove('hidden');
    m.onclick = function (ev) { if (ev.target === m) closeModal(); };
    document.onkeydown = function (ev) { if (ev.key === 'Escape') closeModal(); else if (onKey) onKey(ev); };
    return m;
  }
  function closeModal() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; document.onkeydown = null; }
  function showPage(title, body, headExtra) {
    var p = $('#page');
    p.innerHTML = '<div class="page-head"><button class="icon-btn" data-back aria-label="Back">' + ic('back') + '</button><h2>' + esc(title) + '</h2>' + (headExtra || '') + '</div><div class="page-body">' + body + '</div>';
    p.classList.remove('hidden');
    $('[data-back]', p).onclick = closePage;
    return p;
  }
  function closePage() { $('#page').classList.add('hidden'); $('#page').innerHTML = ''; }

  /* ----------------------- calculator / amount pad ---------------------- */
  function evalExpr(expr) {
    var tokens = String(expr).replace(/\s/g, '').match(/(\d+\.?\d*|\.\d+|[+\-×÷])/g);
    if (!tokens) return 0;
    var nums = [], ops = [];
    var prec = { '+': 1, '-': 1, '×': 2, '÷': 2 };
    function apply() {
      var b = nums.pop(), a = nums.pop(), o = ops.pop();
      if (a === undefined) { nums.push(o === '-' ? -b : b); return; }
      nums.push(o === '+' ? a + b : o === '-' ? a - b : o === '×' ? a * b : b ? a / b : 0);
    }
    tokens.forEach(function (tk) {
      if (prec[tk]) { while (ops.length && prec[ops[ops.length - 1]] >= prec[tk]) apply(); ops.push(tk); }
      else nums.push(parseFloat(tk));
    });
    while (ops.length) apply();
    var v = nums.pop() || 0;
    return Math.round(v * 100) / 100;
  }
  function keypadHtml() {
    var keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '.', '0', '⌫', '+'];
    return '<div class="keypad">' + keys.map(function (k) { return '<button type="button" data-k="' + k + '" class="' + (/[÷×\-+⌫]/.test(k) ? 'op' : '') + '">' + (k === '-' ? '−' : k) + '</button>'; }).join('') +
      '<button type="button" data-k="C" class="op" style="grid-column:span 2">C</button><button type="button" data-k="=" class="op" style="grid-column:span 2">=</button></div>';
  }
  function bindKeypad(root, state, onChange) {
    function press(k) {
      if (k === 'C') state.expr = '';
      else if (k === '⌫') state.expr = state.expr.slice(0, -1);
      else if (k === '=') state.expr = String(evalExpr(state.expr) || '');
      else if (/[÷×\-+]/.test(k)) { if (state.expr && !/[÷×\-+]$/.test(state.expr)) state.expr += k; }
      else if (k === '.') { var last = state.expr.split(/[÷×\-+]/).pop(); if (last.indexOf('.') < 0) state.expr += (last ? '' : '0') + '.'; }
      else if (state.expr.replace(/.*[÷×\-+]/, '').length < 12) state.expr += k;
      onChange();
    }
    $$('.keypad button', root).forEach(function (b) { b.onclick = function () { press(b.dataset.k); }; });
    return function (ev) {
      if (ev.target && /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return false;
      var map = { '*': '×', '/': '÷', 'Backspace': '⌫', 'Delete': 'C', '=': '=' };
      var key = map[ev.key] || ev.key;
      if (/^[0-9.+\-×÷⌫C=]$/.test(key)) { ev.preventDefault(); press(key); return true; }
      return false;
    };
  }

  /* ------------------------------ entries ------------------------------- */
  function editEntryById(id) {
    var e = S.entries.find(function (x) { return x.id === id; });
    if (!e) return;
    if (e.type === 'transfer') openTransfer(e); else openEntry(e);
  }

  function openEntry(init) {
    var editing = !!init.id;
    var accs = activeAccs();
    var st = {
      id: init.id || API.uid('e'), type: init.type || 'expense', expr: init.amount ? String(init.amount) : '',
      category: init.category || '', account: init.account || (S.accountFilter !== 'all' ? S.accountFilter : (accs[0] && accs[0].id)) || '',
      date: init.date || (S.period.type === 'day' ? ymd(S.period.anchor) : todayStr()), note: init.note || '', recurring: init.recurring || 'none',
      createdAt: init.createdAt
    };
    function draw() {
      var title = editing ? t('editEntry') : t(st.type === 'income' ? 'newIncome' : 'newExpense');
      var cats = activeCats(st.type);
      var cur = catById(st.category);
      if (cur && cats.indexOf(cur) < 0) cats.unshift(cur); // keep archived category visible while editing
      var html = '<div class="sheet-head ' + st.type + '"><button class="icon-btn" data-close aria-label="Close">' + ic('close') + '</button><h2>' + esc(title) + '</h2><button class="icon-btn" data-save aria-label="Save">' + ic('check') + '</button></div>' +
        '<div class="sheet-body">' +
        '<div class="tabs"><button data-type="expense" class="' + (st.type === 'expense' ? 'active' : '') + '">− ' + esc(t('expense')) + '</button><button data-type="income" class="' + (st.type === 'income' ? 'active' : '') + '">+ ' + esc(t('income')) + '</button></div>' +
        '<div class="amount-box"><span class="cur">' + esc(accCur(st.account)) + '</span><span class="val" id="amtVal">' + esc(st.expr || '0') + '</span></div>' +
        keypadHtml() +
        '<div class="row"><div><label class="field-label">' + esc(t('account')) + '</label><select class="select" id="fAcc">' +
        accs.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === st.account ? ' selected' : '') + '>' + esc(a.icon + ' ' + a.name) + '</option>'; }).join('') + '</select></div>' +
        '<div><label class="field-label">' + esc(t('date')) + '</label><input type="date" class="input" id="fDate" value="' + esc(st.date) + '"></div></div>' +
        '<div class="row"><div><label class="field-label">' + esc(t('note')) + '</label><input class="input" id="fNote" maxlength="200" value="' + esc(st.note) + '"></div>' +
        '<div><label class="field-label">' + esc(t('recurring')) + '</label><select class="select" id="fRec">' +
        ['none', 'daily', 'weekly', 'monthly', 'yearly'].map(function (r) { return '<option value="' + r + '"' + (r === st.recurring ? ' selected' : '') + '>' + esc(t(r)) + '</option>'; }).join('') + '</select></div></div>' +
        '<label class="field-label">' + esc(t('category')) + '</label><div class="cat-grid">' +
        cats.map(function (c) { return '<button type="button" data-cat="' + esc(c.id) + '" class="' + (c.id === st.category ? 'sel' : '') + '"><span class="ic">' + esc(c.icon) + '</span><span>' + esc(c.name) + '</span></button>'; }).join('') + '</div>' +
        '<div class="actions">' + (editing ? '<button class="btn danger" data-del>' + esc(t('delete')) + '</button>' : '') + '<button class="btn primary" data-save>' + esc(t('save')) + '</button></div></div>';
      var keyHandler = null;
      var m = showModal(html, function (ev) {
        if (ev.key === 'Enter' && !(ev.target && ev.target.tagName === 'SELECT')) { ev.preventDefault(); save(); return; }
        if (keyHandler) keyHandler(ev);
      });
      keyHandler = bindKeypad(m, st, function () { $('#amtVal').textContent = st.expr || '0'; });
      $('[data-close]', m).onclick = closeModal;
      $$('[data-save]', m).forEach(function (b) { b.onclick = save; });
      $$('[data-type]', m).forEach(function (b) { b.onclick = function () { readFields(); if (st.type !== b.dataset.type) { st.type = b.dataset.type; st.category = ''; } draw(); }; });
      $$('[data-cat]', m).forEach(function (b) { b.onclick = function () { st.category = b.dataset.cat; $$('[data-cat]', m).forEach(function (x) { x.classList.toggle('sel', x === b); }); }; });
      $('#fAcc').onchange = function () { st.account = this.value; $('.amount-box .cur', m).textContent = accCur(st.account); };
      var del = $('[data-del]', m);
      if (del) del.onclick = async function () { if (await ask(t('confirmDelete'), true)) { remove('entries', st.id); closeModal(); toast(t('deleted')); } };
    }
    function readFields() {
      st.account = $('#fAcc').value; st.date = $('#fDate').value || todayStr(); st.note = $('#fNote').value.trim(); st.recurring = $('#fRec').value;
    }
    function save() {
      readFields();
      var amount = evalExpr(st.expr);
      if (!(amount > 0)) return toast(t('enterAmount'));
      if (!st.category) return toast(t('pickCategory'));
      upsert('entries', { id: st.id, date: st.date, type: st.type, amount: amount, category: st.category, account: st.account, toAccount: '', note: st.note, recurring: st.recurring, createdAt: st.createdAt || new Date().toISOString() });
      closeModal(); toast(t('saved'));
    }
    draw();
  }

  function openTransfer(init) {
    init = init || {};
    var editing = !!init.id, accs = activeAccs();
    var st = { id: init.id || API.uid('e'), expr: init.amount ? String(init.amount) : '', createdAt: init.createdAt };
    var from = init.account || (accs[0] && accs[0].id), to = init.toAccount || (accs[1] && accs[1].id) || from;
    function opts(sel) { return accs.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.icon + ' ' + a.name + ' · ' + (a.currency || S.settings.currency)) + '</option>'; }).join(''); }
    var html = '<div class="sheet-head"><button class="icon-btn" data-close aria-label="Close">' + ic('close') + '</button><h2>' + esc(editing ? t('editEntry') : t('newTransfer')) + '</h2><button class="icon-btn" data-save aria-label="Save">' + ic('check') + '</button></div>' +
      '<div class="sheet-body"><label class="field-label">' + esc(t('date')) + '</label><input type="date" class="input" id="tDate" value="' + esc(init.date || todayStr()) + '">' +
      '<div class="amount-box" style="margin-top:.8rem"><span class="cur" id="tCur">' + esc(accCur(from)) + '</span><span class="val" id="amtVal">' + esc(st.expr || '0') + '</span></div>' + keypadHtml() +
      '<label class="field-label">' + esc(t('note')) + '</label><input class="input" id="tNote" maxlength="200" value="' + esc(init.note || '') + '">' +
      '<label class="field-label">' + esc(t('from')) + '</label><select class="select" id="tFrom">' + opts(from) + '</select>' +
      '<div class="tr-arrow">' + ic('down') + '</div>' +
      '<label class="field-label" style="margin-top:0">' + esc(t('to')) + '</label><select class="select" id="tTo">' + opts(to) + '</select>' +
      '<div class="actions">' + (editing ? '<button class="btn danger" data-del>' + esc(t('delete')) + '</button>' : '') + '<button class="btn primary" data-save>' + esc(t('save')) + '</button></div></div>';
    var keyHandler = null;
    var m = showModal(html, function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); save(); } else if (keyHandler) keyHandler(ev); });
    keyHandler = bindKeypad(m, st, function () { $('#amtVal').textContent = st.expr || '0'; });
    $('#tFrom').onchange = function () { $('#tCur').textContent = accCur(this.value); };
    $('[data-close]', m).onclick = closeModal;
    $$('[data-save]', m).forEach(function (b) { b.onclick = save; });
    var del = $('[data-del]', m);
    if (del) del.onclick = async function () { if (await ask(t('confirmDelete'), true)) { remove('entries', st.id); closeModal(); toast(t('deleted')); } };
    function save() {
      var amount = evalExpr(st.expr), f = $('#tFrom').value, to2 = $('#tTo').value;
      if (!(amount > 0)) return toast(t('enterAmount'));
      if (!f || f === to2) return toast(t('sameAccount'));
      upsert('entries', { id: st.id, date: $('#tDate').value || todayStr(), type: 'transfer', amount: amount, category: '', account: f, toAccount: to2, note: $('#tNote').value.trim(), recurring: 'none', createdAt: st.createdAt || new Date().toISOString() });
      closeModal(); toast(t('saved'));
    }
  }

  /* ----------------------------- categories ----------------------------- */
  var catTab = 'expense';
  function pageCategories() {
    function draw() {
      var list = S.categories.filter(function (c) { return c.type === catTab; }).sort(function (a, b) { return (a.archived - b.archived) || (a.order || 0) - (b.order || 0); });
      var body = '<div class="tabs"><button data-tab="expense" class="' + (catTab === 'expense' ? 'active' : '') + '">' + esc(t('expenses')) + '</button><button data-tab="income" class="' + (catTab === 'income' ? 'active' : '') + '">' + esc(t('income')) + '</button></div>' +
        list.map(function (c) { return '<div class="list-item" data-id="' + esc(c.id) + '"><span class="ic" style="--c:' + esc(c.color) + '">' + esc(c.icon) + '</span><div class="grow"><b>' + esc(c.name) + '</b>' + (c.archived ? '<div class="sub2">' + esc(t('archived')) + '</div>' : '') + '</div>' + ic('chev', 'muted') + '</div>'; }).join('');
      var p = showPage(t('categories'), body, '<button class="icon-btn" data-add aria-label="Add">' + ic('plus') + '</button>');
      $$('[data-tab]', p).forEach(function (b) { b.onclick = function () { catTab = b.dataset.tab; draw(); }; });
      $$('.list-item', p).forEach(function (r) { r.onclick = function () { editCategory(catById(r.dataset.id), draw); }; });
      $('[data-add]', p).onclick = function () { editCategory({ type: catTab }, draw); };
    }
    draw();
  }
  function editCategory(c, done) {
    var isNew = !c.id;
    var st = { id: c.id || API.uid('c'), name: c.name || '', type: c.type || 'expense', icon: c.icon || '🏷️', color: c.color || COLORS[Math.floor(Math.random() * COLORS.length)], order: c.order != null ? c.order : S.categories.length, archived: !!c.archived };
    var html = '<div class="sheet-head ' + st.type + '"><button class="icon-btn" data-close aria-label="Close">' + ic('close') + '</button><h2>' + esc(isNew ? t('add') + ' · ' + t('category') : st.name) + '</h2><button class="icon-btn" data-save aria-label="Save">' + ic('check') + '</button></div><div class="sheet-body">' +
      '<label class="field-label">' + esc(t('name')) + '</label><input class="input" id="cName" maxlength="40" value="' + esc(st.name) + '">' +
      (isNew ? '<label class="field-label">' + esc(t('type')) + '</label><select class="select" id="cType"><option value="expense"' + (st.type === 'expense' ? ' selected' : '') + '>' + esc(t('expense')) + '</option><option value="income"' + (st.type === 'income' ? ' selected' : '') + '>' + esc(t('income')) + '</option></select>' : '') +
      '<label class="field-label">' + esc(t('icon')) + '</label><div class="emoji-grid">' + EMOJIS.map(function (e) { return '<button type="button" data-emo="' + e + '" class="' + (e === st.icon ? 'sel' : '') + '">' + e + '</button>'; }).join('') + '</div>' +
      '<label class="field-label">' + esc(t('color')) + '</label><div class="colors">' + COLORS.map(function (col) { return '<button type="button" data-col="' + col + '" class="' + (col === st.color ? 'sel' : '') + '" style="background:' + col + '"></button>'; }).join('') + '</div>' +
      (st.archived ? '<label class="setting"><span>' + esc(t('archived')) + '</span><span class="switch"><input type="checkbox" id="cArch" checked><span></span></span></label>' : '') +
      '<div class="actions">' + (!isNew ? '<button class="btn danger" data-del>' + esc(t('delete')) + '</button>' : '') + '<button class="btn primary" data-save>' + esc(t('save')) + '</button></div></div>';
    var m = showModal(html);
    $('[data-close]', m).onclick = closeModal;
    $$('[data-emo]', m).forEach(function (b) { b.onclick = function () { st.icon = b.dataset.emo; $$('[data-emo]', m).forEach(function (x) { x.classList.toggle('sel', x === b); }); }; });
    $$('[data-col]', m).forEach(function (b) { b.onclick = function () { st.color = b.dataset.col; $$('[data-col]', m).forEach(function (x) { x.classList.toggle('sel', x === b); }); }; });
    $$('[data-save]', m).forEach(function (b) {
      b.onclick = function () {
        st.name = $('#cName').value.trim();
        if (!st.name) return toast(t('name') + '?');
        if ($('#cType')) st.type = $('#cType').value;
        if ($('#cArch')) st.archived = $('#cArch').checked;
        upsert('categories', st); closeModal(); toast(t('saved')); done();
      };
    });
    var del = $('[data-del]', m);
    if (del) del.onclick = async function () {
      if (!(await ask(t('confirmDelete'), true))) return;
      var used = S.entries.some(function (e) { return e.category === st.id; });
      if (used) upsert('categories', Object.assign({}, st, { archived: true })); else remove('categories', st.id);
      closeModal(); toast(used ? t('archived') : t('deleted')); done();
    };
  }

  /* ------------------------------ accounts ------------------------------ */
  function pageAccounts() {
    function draw() {
      var list = S.accounts.slice().sort(function (a, b) { return (a.archived - b.archived) || (a.order || 0) - (b.order || 0); });
      var total = 0;
      var rows = list.map(function (a) {
        var b = accBalance(a);
        if (!a.archived && a.includeInTotal !== false) total += b * rate(a.currency);
        return '<div class="list-item" data-id="' + esc(a.id) + '"><span class="ic">' + esc(a.icon) + '</span><div class="grow"><b>' + esc(a.name) + '</b><div class="sub2">' + esc(money(b, a.currency || S.settings.currency)) + (a.archived ? ' · ' + esc(t('archived')) : '') + (a.includeInTotal === false ? ' · ' + esc(t('includeInTotal')) + ': ✕' : '') + '</div></div>' + ic('chev', 'muted') + '</div>';
      }).join('');
      var body = '<div class="total-card"><div class="k">' + esc(t('balance')) + '</div><div class="v">' + esc(money(total)) + '</div></div>' + rows;
      var p = showPage(t('accounts'), body, '<button class="icon-btn" data-add aria-label="Add">' + ic('plus') + '</button>');
      $$('.list-item', p).forEach(function (r) { r.onclick = function () { editAccount(accById(r.dataset.id), draw); }; });
      $('[data-add]', p).onclick = function () { editAccount({}, draw); };
    }
    draw();
  }
  function editAccount(a, done) {
    var isNew = !a.id;
    var st = { id: a.id || API.uid('a'), name: a.name || '', icon: a.icon || '💳', currency: a.currency || S.settings.currency, initialBalance: a.initialBalance || 0, includeInTotal: a.includeInTotal !== false, order: a.order != null ? a.order : S.accounts.length, archived: !!a.archived };
    var curs = [S.settings.currency].concat((S.settings.currencies || []).map(function (c) { return c.code; }));
    if (curs.indexOf(st.currency) < 0) curs.push(st.currency);
    var html = '<div class="sheet-head"><button class="icon-btn" data-close aria-label="Close">' + ic('close') + '</button><h2>' + esc(isNew ? t('add') + ' · ' + t('account') : st.name) + '</h2><button class="icon-btn" data-save aria-label="Save">' + ic('check') + '</button></div><div class="sheet-body">' +
      '<label class="field-label">' + esc(t('name')) + '</label><input class="input" id="aName" maxlength="40" value="' + esc(st.name) + '">' +
      '<div class="row"><div><label class="field-label">' + esc(t('currency')) + '</label><select class="select" id="aCur">' + curs.map(function (c) { return '<option' + (c === st.currency ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div><label class="field-label">' + esc(t('initialBalance')) + '</label><input class="input" id="aInit" type="number" step="0.01" value="' + esc(st.initialBalance) + '"></div></div>' +
      '<label class="setting"><span>' + esc(t('includeInTotal')) + '</span><span class="switch"><input type="checkbox" id="aInc"' + (st.includeInTotal ? ' checked' : '') + '><span></span></span></label>' +
      (st.archived ? '<label class="setting"><span>' + esc(t('archived')) + '</span><span class="switch"><input type="checkbox" id="aArch" checked><span></span></span></label>' : '') +
      '<label class="field-label">' + esc(t('icon')) + '</label><div class="emoji-grid">' + EMOJIS.map(function (e) { return '<button type="button" data-emo="' + e + '" class="' + (e === st.icon ? 'sel' : '') + '">' + e + '</button>'; }).join('') + '</div>' +
      '<div class="actions">' + (!isNew ? '<button class="btn danger" data-del>' + esc(t('delete')) + '</button>' : '') + '<button class="btn primary" data-save>' + esc(t('save')) + '</button></div></div>';
    var m = showModal(html);
    $('[data-close]', m).onclick = closeModal;
    $$('[data-emo]', m).forEach(function (b) { b.onclick = function () { st.icon = b.dataset.emo; $$('[data-emo]', m).forEach(function (x) { x.classList.toggle('sel', x === b); }); }; });
    $$('[data-save]', m).forEach(function (b) {
      b.onclick = function () {
        st.name = $('#aName').value.trim();
        if (!st.name) return toast(t('name') + '?');
        st.currency = $('#aCur').value; st.initialBalance = Number($('#aInit').value) || 0; st.includeInTotal = $('#aInc').checked;
        if ($('#aArch')) st.archived = $('#aArch').checked;
        upsert('accounts', st); closeModal(); toast(t('saved')); done();
      };
    });
    var del = $('[data-del]', m);
    if (del) del.onclick = async function () {
      if (!(await ask(t('confirmDelete'), true))) return;
      var used = S.entries.some(function (e) { return e.account === st.id || e.toAccount === st.id; });
      if (used) upsert('accounts', Object.assign({}, st, { archived: true })); else remove('accounts', st.id);
      if (S.accountFilter === st.id) S.accountFilter = 'all';
      closeModal(); toast(used ? t('archived') : t('deleted')); done();
    };
  }

  /* ----------------------------- currencies ----------------------------- */
  function pageCurrencies() {
    var list = (S.settings.currencies || []).map(function (c) { return { code: c.code, rate: c.rate }; });
    function draw() {
      var body = '<label class="field-label">' + esc(t('mainCurrency')) + '</label><select class="select" id="mainCur">' +
        CURRENCY_CODES.concat(CURRENCY_CODES.indexOf(S.settings.currency) < 0 ? [S.settings.currency] : []).map(function (c) { return '<option' + (c === S.settings.currency ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' +
        '<label class="field-label">' + esc(t('otherCurrencies')) + ' — ' + esc(t('rateHint')) + '</label>' +
        list.map(function (c, i) {
          return '<div class="list-item"><select class="select" data-code="' + i + '" style="max-width:110px">' + CURRENCY_CODES.map(function (x) { return '<option' + (x === c.code ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
            '<input class="input" type="number" step="0.0001" data-rate="' + i + '" value="' + esc(c.rate) + '"><button class="mini-btn red" data-rm="' + i + '" aria-label="Remove">' + ic('close') + '</button></div>';
        }).join('') +
        '<div class="actions"><button class="btn ghost" data-addcur>' + ic('plus') + ' ' + esc(t('add')) + '</button><button class="btn primary" data-savecur>' + esc(t('save')) + '</button></div>';
      var p = showPage(t('currencies'), body);
      function read() {
        list.forEach(function (c, i) { c.code = $('[data-code="' + i + '"]', p).value; c.rate = Number($('[data-rate="' + i + '"]', p).value) || 1; });
      }
      $$('[data-rm]', p).forEach(function (b) { b.onclick = function () { read(); list.splice(+b.dataset.rm, 1); draw(); }; });
      $('[data-addcur]', p).onclick = function () { read(); list.push({ code: 'USD', rate: 120 }); draw(); };
      $('[data-savecur]', p).onclick = function () {
        read();
        var main = $('#mainCur', p).value;
        saveSettings({ currency: main, currencies: list.filter(function (c) { return c.code !== main; }) });
        toast(t('saved')); closePage();
      };
    }
    draw();
  }

  /* ------------------------------ settings ------------------------------ */
  function saveSettings(patch) {
    Object.assign(S.settings, patch);
    localStorage.setItem(k('settingsDirty'), '1');
    saveCache(); applySettings(); render(); scheduleFlush(200);
  }
  function applySettings() {
    document.body.classList.toggle('dark', !!S.settings.dark);
    if (window.AndroidBridge && typeof window.AndroidBridge.setSystemBars === 'function') {
      try { window.AndroidBridge.setSystemBars(!!S.settings.dark); } catch (e) {}
    }
    document.documentElement.lang = S.settings.lang === 'bn' ? 'bn' : 'en';
    applyI18n(); setSync(getQueue().length ? 'busy' : 'ok');
  }
  function sw(id, on) { return '<span class="switch"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span></span></span>'; }

  function pageSettings() {
    var s = S.settings;
    var days = [0, 1, 2, 3, 4, 5, 6].map(function (d) { return '<option value="' + d + '"' + (+s.weekStart === d ? ' selected' : '') + '>' + new Date(2024, 0, 7 + d).toLocaleDateString(locale(), { weekday: 'long' }) + '</option>'; }).join('');
    var mdays = ''; for (var d = 1; d <= 28; d++) mdays += '<option' + (+s.monthStart === d ? ' selected' : '') + '>' + d + '</option>';
    var hasPin = !!localStorage.getItem(k('pin'));
    var body =
      '<div class="section-head">' + esc(t('balanceSec')) + '</div>' +
      '<label class="setting"><span>' + esc(t('budgetMode')) + '</span>' + sw('sBudget', s.budgetMode) + '</label>' +
      '<div class="setting' + (s.budgetMode ? '' : ' hidden') + '" id="budgetRow"><span>' + esc(t('monthlyBudget')) + '</span><input class="input" type="number" id="sBudgetAmt" value="' + esc(s.budget || 0) + '"></div>' +
      '<label class="setting"><span>' + esc(t('carryOver')) + '</span>' + sw('sCarry', s.carryOver) + '</label>' +
      '<label class="setting"><span>' + esc(t('futureRecurring')) + '</span>' + sw('sFuture', s.futureRecurring) + '</label>' +
      '<div class="section-head">' + esc(t('general')) + '</div>' +
      '<label class="setting"><span>' + esc(t('darkTheme')) + '</span>' + sw('sDark', s.dark) + '</label>' +
      '<div class="setting"><span>' + esc(t('language')) + '</span><select class="select" id="sLang"><option value="en"' + (s.lang === 'en' ? ' selected' : '') + '>English</option><option value="bn"' + (s.lang === 'bn' ? ' selected' : '') + '>বাংলা</option></select></div>' +
      '<div class="setting"><span>' + esc(t('currency')) + '</span><button class="link" id="sCur">' + esc(s.currency) + '</button></div>' +
      '<div class="setting"><span>' + esc(t('firstDayWeek')) + '</span><select class="select" id="sWeek">' + days + '</select></div>' +
      '<div class="setting"><span>' + esc(t('firstDayMonth')) + '</span><select class="select" id="sMonth">' + mdays + '</select></div>' +
      '<label class="setting"><span>' + esc(t('passcode')) + '</span>' + sw('sPin', hasPin) + '</label>' +
      '<div class="section-head">' + esc(t('data')) + '</div>' +
      '<button class="menu-item" id="sCsv">' + ic('export') + esc(t('exportCsv')) + '</button>' +
      '<button class="menu-item" id="sBackup">' + ic('save') + esc(t('backup')) + '</button>' +
      '<button class="menu-item" id="sRestore">' + ic('import') + esc(t('restore')) + '</button><input type="file" id="sFile" accept=".json,application/json" class="hidden">' +
      '<button class="menu-item" id="sMonefy">' + ic('file') + esc(t('importMonefy')) + '</button><input type="file" id="sMonefyFile" accept=".csv,text/csv" class="hidden">' +
      '<button class="menu-item danger-text" id="sClear">' + ic('trash') + esc(t('clearData')) + '</button>' +
      '<div class="section-head">' + esc(t('security')) + '</div>' +
      '<button class="menu-item" id="sSync">' + ic('sync') + esc(t('syncNow')) + ' <small class="muted">(' + esc(t('lastSync')) + ': ' + esc(S.lastSync ? new Date(S.lastSync).toLocaleString(locale()) : '—') + ')</small></button>' +
      '<button class="menu-item" id="sPass">' + ic('key') + esc(t('changePassword')) + '</button>' +
      '<p class="colophon">DailyHisab · ' + (API.demo ? 'Demo mode' : 'Google Sheet') + ' · v1.0</p>';
    var p = showPage(t('settings'), body);
    $('#sBudget', p).onchange = function () { saveSettings({ budgetMode: this.checked }); $('#budgetRow', p).classList.toggle('hidden', !this.checked); };
    $('#sBudgetAmt', p).onchange = function () { saveSettings({ budget: Number(this.value) || 0 }); };
    $('#sCarry', p).onchange = function () { saveSettings({ carryOver: this.checked }); };
    $('#sFuture', p).onchange = function () { saveSettings({ futureRecurring: this.checked }); };
    $('#sDark', p).onchange = function () { saveSettings({ dark: this.checked }); };
    $('#sLang', p).onchange = function () { saveSettings({ lang: this.value }); pageSettings(); };
    $('#sCur', p).onclick = pageCurrencies;
    $('#sWeek', p).onchange = function () { saveSettings({ weekStart: Number(this.value) }); };
    $('#sMonth', p).onchange = function () { saveSettings({ monthStart: Number(this.value) }); };
    $('#sPin', p).onchange = async function () {
      if (!this.checked) { localStorage.removeItem(k('pin')); toast(t('saved')); return; }
      var box = this;
      var pinIn = { type: 'password', mode: 'numeric', max: 4, ph: '••••' };
      var a = await dialog({ msg: t('pinSet'), input: pinIn, yes: t('save') });
      var b = a && await dialog({ msg: t('pinAgain'), input: pinIn, yes: t('save') });
      if (!a || !/^\d{4}$/.test(a) || a !== b) { box.checked = false; toast(t('pinBad')); return; }
      localStorage.setItem(k('pin'), await sha256(S.user.username + ':' + a)); toast(t('saved'));
    };
    $('#sCsv', p).onclick = exportCsv;
    $('#sBackup', p).onclick = function () {
      var data = { app: 'DailyHisab', version: 1, exportedAt: new Date().toISOString(), user: S.user.username, settings: S.settings, categories: S.categories, accounts: S.accounts, entries: S.entries };
      download('dailyhisab-backup-' + S.user.username + '-' + todayStr() + '.json', JSON.stringify(data, null, 1), 'application/json');
    };
    $('#sRestore', p).onclick = function () { $('#sFile', p).click(); };
    $('#sFile', p).onchange = async function () {
      var f = this.files[0]; if (!f) return;
      try {
        var data = JSON.parse(await f.text());
        if (!Array.isArray(data.entries)) throw new Error('Not a DailyHisab backup file');
        if (!(await dialog({ msg: t('restoreAsk') + ' ' + data.entries.length, danger: true, yes: t('restore') }))) return;
        if (!(await flush())) throw new Error(t('offline'));
        await API.call('importData', { data: data, mode: 'replace' });
        await bootstrap(); toast(t('saved')); closePage();
      } catch (e) { handleErr(e); }
    };
    $('#sMonefy', p).onclick = function () { $('#sMonefyFile', p).click(); };
    $('#sMonefyFile', p).onchange = async function () {
      var f = this.files[0]; this.value = '';
      if (!f) return;
      try { openMonefyImport(await f.text()); } catch (e) { handleErr(e); }
    };
    $('#sClear', p).onclick = async function () {
      if (!(await dialog({ msg: t('clearAsk'), danger: true, yes: t('clearData') }))) return;
      try {
        if (!(await flush())) throw new Error(t('offline'));
        await API.call('clearData', { collections: ['entries'] });
        await bootstrap(); toast(t('deleted')); closePage();
      } catch (e) { handleErr(e); }
    };
    $('#sSync', p).onclick = async function () { await bootstrap(); pageSettings(); };
    $('#sPass', p).onclick = changePassword;
  }

  function changePassword() {
    var html = '<div class="sheet-head"><button class="icon-btn" data-close aria-label="Close">' + ic('close') + '</button><h2>' + esc(t('changePassword')) + '</h2></div><div class="sheet-body">' +
      '<label class="field-label">' + esc(t('curPass')) + '</label><input class="input" type="password" id="pOld" autocomplete="current-password">' +
      '<label class="field-label">' + esc(t('newPass')) + '</label><input class="input" type="password" id="pNew" minlength="8" autocomplete="new-password">' +
      '<label class="field-label">' + esc(t('newPass2')) + '</label><input class="input" type="password" id="pNew2" minlength="8" autocomplete="new-password">' +
      '<div class="actions"><button class="btn primary" data-go>' + esc(t('save')) + '</button></div></div>';
    var m = showModal(html);
    $('[data-close]', m).onclick = closeModal;
    $('[data-go]', m).onclick = async function () {
      var n = $('#pNew').value;
      if (n !== $('#pNew2').value) return toast(t('pwMismatch'));
      if (n.length < 8) return toast(t('pwShort'));
      try { await API.call('changePassword', { oldPassword: $('#pOld').value, newPassword: n }); closeModal(); toast(t('saved')); } catch (e) { handleErr(e); }
    };
  }

  /* ------------------------- Monefy CSV import -------------------------- */
  /* Monefy export: date,account,category,amount,currency,converted amount,currency,description
     - negative amount = expense, positive = income
     - "Initial balance 'X'" rows set the account's starting balance
     - transfers come as "To 'B'" (on account A, negative) and "From 'A'" (on account B, positive) */
  function parseCsv(text) {
    text = String(text).replace(/^﻿/, '');
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(function (c) { return c.trim() !== ''; })) rows.push(row);
        row = [];
      } else cell += ch;
    }
    row.push(cell);
    if (row.some(function (c) { return c.trim() !== ''; })) rows.push(row);
    return rows;
  }

  var NAME_ICONS = [
    [/food|grocer|bazar|bazaar/i, '🛒'], [/eat|restaurant|cafe|khichuri/i, '🍽️'], [/transport|\bbus\b|train|metro/i, '🚌'], [/taxi|uber|pathao|cng|rickshaw/i, '🚕'],
    [/health|medic|doctor|hospital/i, '💊'], [/educat|book|school|course|study/i, '📚'], [/communic|phone|mobile|internet/i, '📞'], [/bill/i, '🧾'],
    [/rent|house|home|utility/i, '🏠'], [/family/i, '👪'], [/cloth|dress/i, '👕'], [/gift/i, '🎁'], [/sadaqah|charity|zakat|donat/i, '🙏'],
    [/debt|loan/i, '🪙'], [/salary|wage/i, '💼'], [/business|work|freelanc|proc/i, '📈'], [/deposit|interest|credit|saving/i, '🏦'],
    [/sport|gym/i, '⚽'], [/entertain|movie|game/i, '🎮'], [/toilet|daily need|cosmetic/i, '🧴'], [/wife|zawjah|spouse|husband/i, '💍'], [/car|fuel|petrol/i, '🚗']
  ];
  function guessIcon(name, fallback) {
    for (var i = 0; i < NAME_ICONS.length; i++) if (NAME_ICONS[i][0].test(name)) return NAME_ICONS[i][1];
    return fallback;
  }
  function accIcon(name) {
    if (/cash/i.test(name)) return '💵';
    if (/card/i.test(name)) return '💳';
    if (/bkash|nagad|rocket|upay|mcash|cellfin|pathao|pay|wallet/i.test(name)) return '📱';
    if (/bank|plc|ltd|dbb|ibb|ebl|city|brac|mtb|prime/i.test(name)) return '🏦';
    return '👛';
  }

  /* Builds the import plan (no changes are made here). dateFmt: 'dmy' or 'mdy'. */
  function planMonefy(text, dateFmt) {
    var rows = parseCsv(text);
    var hi = rows.findIndex(function (r) { var j = r.join(',').toLowerCase(); return j.indexOf('account') >= 0 && j.indexOf('category') >= 0 && j.indexOf('amount') >= 0; });
    if (hi < 0) throw new Error('This does not look like a Monefy CSV (no date/account/category/amount header).');
    var head = rows[hi].map(function (h) { return h.trim().toLowerCase(); });
    function col(name, dflt) { var i = head.indexOf(name); return i >= 0 ? i : dflt; }
    var cDate = head.findIndex(function (h) { return /date|^ate$/.test(h); }); if (cDate < 0) cDate = 0;
    var cAcc = col('account', 1), cCat = col('category', 2), cAmt = col('amount', 3), cCur = col('currency', 4), cNote = col('description', 7);
    if (cNote < 0) cNote = 7;
    var data = rows.slice(hi + 1);

    // detect day/month order if not given
    var detected = 'dmy';
    data.forEach(function (r) { var p = String(r[cDate] || '').split(/[\/.\-]/); if (p.length === 3 && p[0].length <= 2 && +p[1] > 12) detected = 'mdy'; });
    dateFmt = dateFmt || detected;
    function toYmd(s) {
      s = String(s || '').trim();
      var p = s.split(/[\/.\-]/);
      if (p.length !== 3) return '';
      if (p[0].length === 4) return p[0] + '-' + pad(+p[1]) + '-' + pad(+p[2]);
      var y = p[2].length === 2 ? '20' + p[2] : p[2];
      var d = dateFmt === 'dmy' ? +p[0] : +p[1], m = dateFmt === 'dmy' ? +p[1] : +p[0];
      if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return '';
      return y + '-' + pad(m) + '-' + pad(d);
    }
    function num(s) { var v = Number(String(s || '').replace(/[\s,]/g, '').replace('−', '-')); return isFinite(v) ? v : NaN; }

    var main = S.settings.currency;
    var accByName = {}, catByKey = {};
    S.accounts.forEach(function (a) { accByName[a.name.trim().toLowerCase()] = a; });
    S.categories.forEach(function (c) { catByKey[c.type + '|' + c.name.trim().toLowerCase()] = c; });
    var newAccs = [], newCats = [], changedAccs = {}, n = 0;
    function getAcc(name, cur) {
      name = String(name || '').trim() || 'Imported';
      var k2 = name.toLowerCase();
      if (!accByName[k2]) {
        var a = { id: API.uid('a') + (n++), name: name, icon: accIcon(name), currency: cur || main, initialBalance: 0, includeInTotal: true, order: S.accounts.length + newAccs.length, archived: false };
        accByName[k2] = a; newAccs.push(a);
      }
      return accByName[k2];
    }
    function getCat(name, type) {
      name = String(name || '').trim() || 'Other';
      var k2 = type + '|' + name.toLowerCase();
      if (!catByKey[k2]) {
        var c = { id: API.uid('c') + (n++), name: name, type: type, icon: guessIcon(name, type === 'income' ? '💰' : '🏷️'), color: COLORS[(S.categories.length + newCats.length) % COLORS.length], order: S.categories.length + newCats.length, archived: false };
        catByKey[k2] = c; newCats.push(c);
      }
      return catByKey[k2];
    }

    var entries = [], initBal = {}, tos = [], froms = [], skipped = [];
    data.forEach(function (r, i) {
      var date = toYmd(r[cDate]), amt = num(r[cAmt]), cat = String(r[cCat] || '').trim(), accName = String(r[cAcc] || '').trim();
      var cur = String(r[cCur] || '').trim().toUpperCase() || main, note = String(r[cNote] || '').trim();
      if (!date || isNaN(amt)) { skipped.push('Row ' + (hi + i + 2) + ': ' + r.join(',')); return; }
      var m;
      if ((m = cat.match(/^initial balance\s*['‘’"](.*)['‘’"]$/i))) {
        var acc0 = getAcc(accName || m[1], cur);
        initBal[acc0.id] = (initBal[acc0.id] || 0) + amt; return;
      }
      if ((m = cat.match(/^to\s*['‘’"](.*)['‘’"]$/i))) { tos.push({ date: date, amt: Math.abs(amt), from: getAcc(accName, cur), to: getAcc(m[1], cur), note: note }); return; }
      if ((m = cat.match(/^from\s*['‘’"](.*)['‘’"]$/i))) { froms.push({ date: date, amt: Math.abs(amt), from: getAcc(m[1], cur), to: getAcc(accName, cur), note: note }); return; }
      if (amt === 0) { skipped.push('Row ' + (hi + i + 2) + ' (zero amount): ' + r.join(',')); return; }
      var type = amt < 0 ? 'expense' : 'income';
      entries.push({ date: date, type: type, amount: Math.round(Math.abs(amt) * 100) / 100, category: getCat(cat, type).id, account: getAcc(accName, cur).id, toAccount: '', note: note, recurring: 'none' });
    });
    // pair "To" and "From" rows; an unpaired "From" still becomes a transfer
    var used = {};
    tos.forEach(function (x) { entries.push({ date: x.date, type: 'transfer', amount: x.amt, category: '', account: x.from.id, toAccount: x.to.id, note: x.note, recurring: 'none' }); });
    froms.forEach(function (y) {
      var j = tos.findIndex(function (x, k) { return !used[k] && x.date === y.date && x.from === y.from && x.to === y.to && x.amt === y.amt; });
      if (j < 0) j = tos.findIndex(function (x, k) { return !used[k] && x.date === y.date && x.from === y.from && x.to === y.to; });
      if (j >= 0) { used[j] = 1; return; }
      entries.push({ date: y.date, type: 'transfer', amount: y.amt, category: '', account: y.from.id, toAccount: y.to.id, note: y.note, recurring: 'none' });
    });

    // skip entries that already exist (so importing the same file twice adds nothing)
    function sig(e) { return [e.date, e.type, (+e.amount).toFixed(2), e.account, e.category || '', e.toAccount || '', (e.note || '').trim()].join('|'); }
    var have = {};
    S.entries.forEach(function (e) { var s = sig(e); have[s] = (have[s] || 0) + 1; });
    var dup = 0, fresh = [];
    entries.forEach(function (e) {
      var s = sig(e);
      if (have[s]) { have[s]--; dup++; return; }
      e.id = API.uid('m') + (n++);
      e.createdAt = new Date().toISOString();
      fresh.push(e);
    });

    // starting balances
    var balList = [];
    Object.keys(initBal).forEach(function (id) {
      var a = newAccs.find(function (x) { return x.id === id; }) || S.accounts.find(function (x) { return x.id === id; });
      var v = Math.round(initBal[id] * 100) / 100;
      balList.push({ name: a.name, value: v, old: Number(a.initialBalance) || 0 });
      if ((Number(a.initialBalance) || 0) !== v) {
        if (newAccs.indexOf(a) >= 0) a.initialBalance = v;
        else changedAccs[id] = Object.assign({}, a, { initialBalance: v });
      }
    });

    var dates = fresh.map(function (e) { return e.date; }).sort();
    var sum = function (type) { return fresh.filter(function (e) { return e.type === type; }).reduce(function (s, e) { return s + e.amount; }, 0); };
    return {
      dateFmt: dateFmt, detected: detected, rows: data.length, entries: fresh, dup: dup, skipped: skipped,
      newAccs: newAccs, newCats: newCats, changedAccs: Object.keys(changedAccs).map(function (k3) { return changedAccs[k3]; }), balances: balList,
      from: dates[0], to: dates[dates.length - 1],
      inc: { n: fresh.filter(function (e) { return e.type === 'income'; }).length, sum: sum('income') },
      exp: { n: fresh.filter(function (e) { return e.type === 'expense'; }).length, sum: sum('expense') },
      tr: fresh.filter(function (e) { return e.type === 'transfer'; }).length
    };
  }

  function openMonefyImport(text, dateFmt) {
    var plan;
    try { plan = planMonefy(text, dateFmt); } catch (e) { return toast(e.message); }
    var bn = S.settings.lang === 'bn';
    function li(label, v) { return '<div class="setting"><span>' + esc(label) + '</span><b>' + esc(v) + '</b></div>'; }
    var html = '<div class="sheet-head"><button class="icon-btn" data-close aria-label="Close">' + ic('close') + '</button><h2>' + esc(t('importMonefy')) + '</h2></div><div class="sheet-body">' +
      '<div class="setting"><span>' + (bn ? 'তারিখের ধরন' : 'Date format') + '</span><select class="select" id="mFmt"><option value="dmy"' + (plan.dateFmt === 'dmy' ? ' selected' : '') + '>DD/MM/YYYY</option><option value="mdy"' + (plan.dateFmt === 'mdy' ? ' selected' : '') + '>MM/DD/YYYY</option></select></div>' +
      li(bn ? 'ফাইলের সারি' : 'Rows in file', plan.rows) +
      li(bn ? 'সময়' : 'Period', plan.from ? plan.from + ' → ' + plan.to : '—') +
      li((bn ? 'নতুন আয়' : 'New income') + ' (' + plan.inc.n + ')', money(plan.inc.sum)) +
      li((bn ? 'নতুন খরচ' : 'New expenses') + ' (' + plan.exp.n + ')', money(plan.exp.sum)) +
      li(bn ? 'নতুন ট্রান্সফার' : 'New transfers', plan.tr) +
      li(bn ? 'আগে থেকেই আছে (বাদ যাবে)' : 'Already imported (skipped)', plan.dup) +
      (plan.skipped.length ? li(bn ? 'পড়া যায়নি (বাদ যাবে)' : 'Unreadable rows (skipped)', plan.skipped.length) : '') +
      (plan.newAccs.length ? '<label class="field-label">' + (bn ? 'নতুন অ্যাকাউন্ট' : 'New accounts') + ' (' + plan.newAccs.length + ')</label><p class="small">' + plan.newAccs.map(function (a) { return esc(a.icon + ' ' + a.name); }).join(', ') + '</p>' : '') +
      (plan.newCats.length ? '<label class="field-label">' + (bn ? 'নতুন ক্যাটাগরি' : 'New categories') + ' (' + plan.newCats.length + ')</label><p class="small">' + plan.newCats.map(function (c) { return esc(c.icon + ' ' + c.name + (c.type === 'income' ? ' (+)' : '')); }).join(', ') + '</p>' : '') +
      (plan.balances.length ? '<label class="field-label">' + (bn ? 'শুরুর ব্যালান্স (Initial balance)' : 'Starting balances (Initial balance)') + '</label><p class="small">' + plan.balances.map(function (b) { return esc(b.name + ': ' + money(b.value)); }).join(' · ') + '</p>' : '') +
      (plan.skipped.length ? '<details class="small"><summary>' + (bn ? 'বাদ পড়া সারি' : 'Skipped rows') + '</summary><pre style="white-space:pre-wrap">' + esc(plan.skipped.slice(0, 50).join('\n')) + '</pre></details>' : '') +
      '<p class="muted small">' + (bn ? 'আগের ডেটা মুছবে না, শুধু নতুন এন্ট্রি যোগ হবে। একই ফাইল আবার ইম্পোর্ট করলে ডুপ্লিকেট হবে না।' : 'Nothing is deleted; only new entries are added. Importing the same file again adds no duplicates.') + '</p>' +
      '<div class="actions"><button class="btn ghost" data-close>' + esc(t('cancel')) + '</button><button class="btn primary" id="mGo"' + (plan.entries.length || plan.changedAccs.length || plan.newAccs.length ? '' : ' disabled') + '>' + (bn ? 'ইম্পোর্ট করুন' : 'Import') + ' (' + plan.entries.length + ')</button></div></div>';
    var m = showModal(html);
    $$('[data-close]', m).forEach(function (b) { b.onclick = closeModal; });
    $('#mFmt', m).onchange = function () { openMonefyImport(text, this.value); };
    $('#mGo', m).onclick = async function () {
      var btn = this; btn.disabled = true;
      try {
        if (!(await flush())) throw new Error(t('offline'));
        var accs = plan.newAccs.concat(plan.changedAccs), CH = 1500;
        await API.call('importData', { mode: 'merge', data: { categories: plan.newCats, accounts: accs, entries: plan.entries.slice(0, CH) } });
        for (var i = CH; i < plan.entries.length; i += CH) {
          btn.textContent = Math.round(100 * i / plan.entries.length) + '%';
          await API.call('importData', { mode: 'merge', data: { entries: plan.entries.slice(i, i + CH) } });
        }
        closeModal(); closePage();
        await bootstrap();
        toast((bn ? 'ইম্পোর্ট হয়েছে: ' : 'Imported: ') + plan.entries.length);
      } catch (e) { btn.disabled = false; handleErr(e); }
    };
  }

  function exportCsv() {
    var rows = [['Date', 'Type', 'Amount', 'Currency', 'Category', 'Account', 'ToAccount', 'Note', 'Repeat']];
    S.entries.slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (e) {
      var c = catById(e.category), a = accById(e.account), to = accById(e.toAccount);
      rows.push([e.date, e.type, e.amount, accCur(e.account), c ? c.name : '', a ? a.name : '', to ? to.name : '', e.note || '', e.recurring || 'none']);
    });
    var csv = rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
    download('dailyhisab-' + S.user.username + '-' + todayStr() + '.csv', '﻿' + csv, 'text/csv;charset=utf-8');
  }

  /* ------------------------------- search ------------------------------- */
  function pageSearch() {
    var p = showPage(t('search'), '<input class="input" id="q" autofocus placeholder="' + esc(t('searchPh')) + '"><p class="muted small" id="qCount"></p><div id="qRes"></div>');
    var q = $('#q', p);
    function run() {
      var s = q.value.trim().toLowerCase();
      var res = !s ? [] : S.entries.filter(function (e) {
        var c = catById(e.category), a = accById(e.account), to = accById(e.toAccount);
        return [e.note, c && c.name, a && a.name, to && to.name, String(e.amount), e.date].join(' ').toLowerCase().indexOf(s) >= 0;
      }).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 300);
      $('#qCount', p).textContent = s ? res.length + ' ' + t('results') : '';
      $('#qRes', p).innerHTML = res.map(function (e) {
        var c = catById(e.category);
        return '<div class="cat-row" style="padding-left:.9rem"><span class="ic">' + (e.type === 'transfer' ? ic('transfer') : esc(c ? c.icon : '?')) + '</span><span class="nm" style="display:block">' + esc(e.type === 'transfer' ? t('transfer') : c ? c.name : t('unknown')) + '<div class="muted small">' + esc(short(e.date) + ' ' + (e.note || '')) + '</div></span>' +
          '<span class="' + (e.type === 'income' ? 'amt-inc' : e.type === 'expense' ? 'amt-exp' : 'amt-tr') + '" data-id="' + esc(e.id) + '">' + esc(money(Number(e.amount), accCur(e.account))) + '</span></div>';
      }).join('');
      $$('#qRes .cat-row', p).forEach(function (r) { r.onclick = function () { editEntryById($('[data-id]', r).dataset.id); }; });
    }
    q.oninput = run;
    setTimeout(function () { q.focus(); }, 50);
  }

  /* -------------------------------- PIN --------------------------------- */
  function needPin() { return !!(S.user && localStorage.getItem(k('pin'))); }
  function showLock() {
    var lock = $('#lock'), typed = '';
    lock.classList.remove('hidden');
    var pad2 = $('#pinPad');
    pad2.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(function (d) { return d ? '<button data-d="' + d + '"' + (d === '⌫' ? ' aria-label="Delete">' + ic('backspace') : '>' + d) + '</button>' : '<span></span>'; }).join('');
    function dots() { $$('#pinDots i').forEach(function (i, n) { i.classList.toggle('on', n < typed.length); }); }
    dots();
    $$('#pinPad button').forEach(function (b) {
      b.onclick = async function () {
        if (b.dataset.d === '⌫') typed = typed.slice(0, -1); else if (typed.length < 4) typed += b.dataset.d;
        dots();
        if (typed.length === 4) {
          var waitUntil = Number(localStorage.getItem(k('pinWait')) || 0);
          if (Date.now() < waitUntil) { typed = ''; dots(); toast(t('pinWait')); return; }
          var ok = (await sha256(S.user.username + ':' + typed)) === localStorage.getItem(k('pin'));
          if (ok) { lock.classList.add('hidden'); localStorage.removeItem(k('pinFails')); }
          else {
            var f = Number(localStorage.getItem(k('pinFails')) || 0) + 1;
            localStorage.setItem(k('pinFails'), String(f));
            if (f >= 5) { localStorage.setItem(k('pinWait'), String(Date.now() + 30000)); localStorage.setItem(k('pinFails'), '0'); toast(t('pinWait')); }
            typed = ''; dots(); $('#pinDots').classList.add('shake'); setTimeout(function () { $('#pinDots').classList.remove('shake'); }, 400);
          }
        }
      };
    });
    $('#pinForgot').onclick = function () { lock.classList.add('hidden'); localStorage.removeItem(k('pin')); doLogout(); };
  }

  /* ------------------------------- session ------------------------------ */
  function showLogin(msg) {
    $('#app').classList.add('hidden');
    $('#login').classList.remove('hidden');
    $('#loginErr').textContent = msg || '';
    $('#demoHint').classList.toggle('hidden', !API.demo);
    applyI18n();
  }
  function logoutLocal() {
    if (S.user && getQueue().length) console.warn('DailyHisab: unsynced changes were kept in this browser for', S.user.username);
    localStorage.removeItem(API.tokenKey);
    localStorage.removeItem('dh_user');
    S.user = null;
    closeModal(); closePage(); closeDrawers();
    showLogin();
  }
  async function doLogout() {
    if (getQueue().length && !(await dialog({ msg: t('logoutAsk'), danger: true, yes: t('logout') }))) return;
    try { await API.call('logout'); } catch (e) {}
    logoutLocal();
  }
  function startApp() {
    $('#login').classList.add('hidden');
    $('#app').classList.remove('hidden');
    $('#demoBar').classList.toggle('hidden', !API.demo);
    applySettings(); render();
    if (needPin()) showLock();
    bootstrap();
  }

  /* -------------------------------- events ------------------------------ */
  function bind() {
    $('#loginForm').onsubmit = async function (ev) {
      ev.preventDefault();
      var btn = $('button', this); btn.disabled = true; $('#loginErr').textContent = '';
      try {
        var d = await API.call('login', { username: $('#lgUser').value.trim().toLowerCase(), password: $('#lgPass').value });
        localStorage.setItem(API.tokenKey, d.token);
        localStorage.setItem('dh_user', d.user.username);
        $('#lgPass').value = '';
        S.user = d.user;
        var c = loadCache(d.user.username);
        if (c) { S.settings = Object.assign({}, DEFAULT_SETTINGS, c.settings); S.categories = c.categories || []; S.accounts = c.accounts || []; S.entries = c.entries || []; S.site = c.site || {}; }
        startApp();
      } catch (e) { $('#loginErr').textContent = e.message; }
      btn.disabled = false;
    };
    $('#btnLeft').onclick = function () { openDrawer('Left'); };
    $('#btnRight').onclick = function () { openDrawer('Right'); };
    $('#scrim').onclick = closeDrawers;
    $('#btnSearch').onclick = pageSearch;
    $('#btnTransfer').onclick = function () { if (activeAccs().length < 2) return toast(t('sameAccount')); openTransfer(); };
    $('#addExpense').onclick = function () { openEntry({ type: 'expense' }); };
    $('#addIncome').onclick = function () { openEntry({ type: 'income' }); };
    $('#balanceBtn').onclick = function () { S.view = S.view === 'chart' ? 'list' : 'chart'; render(); };
    $('#prevP').onclick = function () { if (S.period.type !== 'all') { S.period = shifted(S.period, -1); render(); } };
    $('#nextP').onclick = function () { if (S.period.type !== 'all') { S.period = shifted(S.period, 1); render(); } };
    $('#accFilter').onchange = function () { S.accountFilter = this.value; render(); };
    $$('.period-btns button').forEach(function (b) {
      b.onclick = function () {
        var p = b.dataset.p;
        $('#intervalBox').classList.toggle('hidden', p !== 'interval');
        if (p === 'interval') { var r = range(); $('#ivFrom').value = r[0] > '1900' ? r[0] : todayStr(); $('#ivTo').value = r[1] < '9000' ? r[1] : todayStr(); return; }
        if (p === 'choose') { var ci = $('#chooseDate'); ci.value = ymd(S.period.anchor); try { ci.showPicker(); } catch (e) { ci.classList.remove('hidden'); ci.focus(); } return; }
        S.period = { type: p, anchor: S.period.anchor };
        render(); closeDrawers();
      };
    });
    $('#ivApply').onclick = function () {
      var f = $('#ivFrom').value, to = $('#ivTo').value;
      if (!f || !to || f > to) return toast('From ≤ To');
      S.period = { type: 'interval', anchor: parse(f), from: f, to: to }; render(); closeDrawers();
    };
    $('#chooseDate').onchange = function () {
      if (!this.value) return;
      S.period = { type: 'day', anchor: parse(this.value) }; this.classList.add('hidden'); render(); closeDrawers();
    };
    $$('#drawerRight [data-page]').forEach(function (b) {
      b.onclick = function () { closeDrawers(); ({ categories: pageCategories, accounts: pageAccounts, currencies: pageCurrencies, settings: pageSettings })[b.dataset.page](); };
    });
    $('#btnSyncNow').onclick = function () { closeDrawers(); bootstrap(); };
    $('#btnLogout').onclick = function () { closeDrawers(); doLogout(); };

    // swipe left/right on the main area to change period
    var sx = 0, sy = 0;
    $('#main').addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    $('#main').addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dy) < 50 && S.period.type !== 'all') { S.period = shifted(S.period, dx < 0 ? 1 : -1); render(); }
    }, { passive: true });

    window.addEventListener('online', function () { scheduleFlush(100); });
    window.addEventListener('offline', function () { setSync('off'); });
    var hiddenAt = 0;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (!S.user) return;
      if (needPin() && Date.now() - hiddenAt > 60000) showLock();
      if (Date.now() - hiddenAt > 30000) bootstrap(); // pull edits made elsewhere (e.g. directly in the sheet)
    });
  }

  /* Android back button: close the top-most layer first. */
  window.dhHandleBack = function () {
    if (!$('#dialog').classList.contains('hidden')) { $('[data-no]', $('#dialog')).click(); return true; }
    if (!$('#modal').classList.contains('hidden')) { closeModal(); return true; }
    if (!$('#page').classList.contains('hidden')) { closePage(); return true; }
    if ($('.drawer.open')) { closeDrawers(); return true; }
    if (S.view === 'list') { S.view = 'chart'; render(); return true; }
    return false;
  };

  /* -------------------------------- boot -------------------------------- */
  if ('serviceWorker' in navigator && /^https:$/.test(location.protocol) && !window.AndroidBridge && location.hostname !== 'appassets.androidplatform.net') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
  bind();
  var token = localStorage.getItem(API.tokenKey), uname = localStorage.getItem('dh_user');
  if (token && uname) {
    var c = loadCache(uname);
    S.user = (c && c.user) || { username: uname, displayName: uname };
    if (c) { S.settings = Object.assign({}, DEFAULT_SETTINGS, c.settings); S.site = c.site || {}; S.categories = c.categories || []; S.accounts = c.accounts || []; S.entries = c.entries || []; S.lastSync = c.lastSync || ''; }
    startApp();
  } else {
    showLogin();
  }
})();
