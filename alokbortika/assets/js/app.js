/* =====================================================================
 * EduSheet — ওয়েবসাইট, লগইন, শিক্ষার্থী ও শিক্ষকের ড্যাশবোর্ড
 * ===================================================================== */
(function () {
  'use strict';

  var CFG = window.EDU_CONFIG || {};
  var DEMO = !CFG.API_URL;
  var LS_SESSION = 'edusheet-session';
  var LS_LANG = 'edusheet-lang';
  var LS_PUB = 'edusheet-pub:' + (CFG.API_URL || 'demo');

  var state = {
    pub: null,
    lang: null,
    session: readJSON(LS_SESSION),
    dash: null,           // ড্যাশবোর্ডের ডাটা
    dirty: false          // অসংরক্ষিত পরিবর্তন
  };

  /* ============================ HELPERS ============================ */
  function readJSON(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function writeJSON(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lang() { return state.lang || 'bn'; }
  function T(bn, en) { return lang() === 'en' && en != null ? en : bn; }
  function L(o) { if (!o) return ''; if (typeof o === 'string') return o; return o[lang()] || o.bn || o.en || ''; }
  var BN = '০১২৩৪৫৬৭৮৯';
  function n(x) {
    if (x === null || x === undefined || x === '') return '';
    var s = String(x);
    return lang() === 'bn' ? s.replace(/[0-9]/g, function (d) { return BN[d]; }) : s;
  }
  function num(v) { return EduCore.util.num(v); }
  function str(v) { return v == null ? '' : String(v).trim(); }
  function fmtDate(iso, opts) {
    if (!iso) return '';
    var d = new Date(String(iso).length <= 10 ? iso + 'T00:00:00' : iso);
    if (isNaN(d)) return h(iso);
    try { return d.toLocaleDateString(lang() === 'bn' ? 'bn-BD' : 'en-GB', opts || { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return iso; }
  }
  function fmtDateTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return h(iso);
    return d.toLocaleString(lang() === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  }
  function dayParts(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return { d: '', m: '' };
    return { d: n(d.getDate()), m: d.toLocaleDateString(lang() === 'bn' ? 'bn-BD' : 'en-GB', { month: 'short' }) };
  }
  function money(x) { return n((num(x) || 0).toLocaleString('en-IN')) + ' ' + T('৳', 'BDT'); }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /** Google Drive লিংককে সরাসরি ছবির লিংকে বদলায় */
  function imgUrl(u) {
    u = str(u);
    if (!u) return '';
    var m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
    if (m) return 'https://lh3.googleusercontent.com/d/' + m[1];
    if (/^(https?:|data:image\/)/i.test(u) || /^[\w\-\/.]+\.(png|jpe?g|gif|webp|svg)$/i.test(u)) return u;
    return '';
  }
  function safeUrl(u) {
    u = str(u);
    if (/^(https?:|mailto:|tel:|#)/i.test(u)) return u;
    if (/^[\w\-\/.]+\.(pdf|docx?|xlsx?|png|jpe?g)$/i.test(u)) return u;
    return '';
  }
  function initials(name) {
    var p = str(name).replace(/^((মো\.|মোঃ|md\.?|mohammad|মোহাম্মদ|মাওলানা|ড\.|ডা\.|dr\.?|ইঞ্জি\.|engr\.?|অধ্যাপক|prof\.?)\s*)+/i, '').split(/\s+/);
    return (p[0] ? p[0].charAt(0) : '?') + (p[1] ? p[1].charAt(0) : '');
  }
  function avatar(name, photo, cls) {
    var u = imgUrl(photo);
    if (u) return '<span class="avatar ' + (cls || '') + '"><img src="' + h(u) + '" alt="" loading="lazy"></span>';
    return '<span class="avatar ' + (cls || '') + '" aria-hidden="true">' + h(initials(name)) + '</span>';
  }

  /* ---------- নিরাপদ মার্কডাউন (লেখা সাজানোর জন্য) ---------- */
  function inline(s) {
    s = h(s);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (_, alt, u) { var x = imgUrl(u.replace(/&amp;/g, '&')); return x ? '<img src="' + h(x) + '" alt="' + alt + '" loading="lazy">' : ''; });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, txt, u) { var x = safeUrl(u.replace(/&amp;/g, '&')); return x ? '<a href="' + h(x) + '"' + (/^https?:/.test(x) ? ' target="_blank" rel="noopener"' : '') + '>' + txt + '</a>' : txt; });
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, function (_, pre, u) { return pre + '<a href="' + u + '" target="_blank" rel="noopener">' + u + '</a>'; });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    return s;
  }
  function md(text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n');
    var out = [], para = [], list = null;
    function flushP() { if (para.length) { out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; } }
    function flushL() { if (list) { out.push('<' + list.tag + '>' + list.items.map(function (i) { return '<li>' + inline(i) + '</li>'; }).join('') + '</' + list.tag + '>'); list = null; } }
    lines.forEach(function (raw) {
      var line = raw.trim(), m;
      if (!line) { flushP(); flushL(); return; }
      if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { flushP(); flushL(); var lv = m[1].length + 1; out.push('<h' + lv + '>' + inline(m[2]) + '</h' + lv + '>'); return; }
      if (/^(-{3,}|\*{3,})$/.test(line)) { flushP(); flushL(); out.push('<hr>'); return; }
      if ((m = line.match(/^>\s?(.*)$/))) { flushP(); flushL(); out.push('<blockquote>' + inline(m[1]) + '</blockquote>'); return; }
      if ((m = line.match(/^[-*•]\s+(.*)$/))) { flushP(); if (!list || list.tag !== 'ul') { flushL(); list = { tag: 'ul', items: [] }; } list.items.push(m[1]); return; }
      if ((m = line.match(/^[0-9০-৯]+[.)]\s+(.*)$/))) { flushP(); if (!list || list.tag !== 'ol') { flushL(); list = { tag: 'ol', items: [] }; } list.items.push(m[1]); return; }
      flushL(); para.push(line);
    });
    flushP(); flushL();
    return out.join('');
  }
  function plain(text, max) {
    var s = String(text || '').replace(/[#*>\[\]!]|\(https?:[^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    return max && s.length > max ? s.slice(0, max).trim() + '…' : s;
  }

  /* ---------- আইকন ---------- */
  var ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    page: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    teacher: '<circle cx="12" cy="7" r="4"/><path d="M5.5 21a6.5 6.5 0 0 1 13 0"/><path d="M15 15l-3 3-3-3"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M8.2 13.2 7 22l5-3 5 3-1.2-8.8"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    wallet: '<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20M16 15h2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    print: '<path d="M6 9V2h12v7"/><rect x="2" y="9" width="20" height="8" rx="2"/><path d="M6 14h12v8H6z"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5"/><path d="M5 3h14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    map: '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M15 8l2 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    ext: '<path d="M15 3h6v6M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
    facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    youtube: '<path d="M22.5 6.4a2.8 2.8 0 0 0-2-2C18.8 4 12 4 12 4s-6.8 0-8.5.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 1 12a29 29 0 0 0 .5 5.6 2.8 2.8 0 0 0 2 2C5.2 20 12 20 12 20s6.8 0 8.5-.4a2.8 2.8 0 0 0 2-2A29 29 0 0 0 23 12a29 29 0 0 0-.5-5.6z"/><path d="m10 15 5-3-5-3z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.9-1"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>'
  };
  function icon(name, cls) { return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.file) + '</svg>'; }

  /* ---------- টোস্ট, মডাল ---------- */
  function toast(msg, type) {
    var wrap = $('#toasts');
    if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toasts'; wrap.className = 'toast-wrap'; wrap.setAttribute('role', 'status'); document.body.appendChild(wrap); }
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, type === 'error' ? 5000 : 2800);
    setTimeout(function () { el.remove(); }, type === 'error' ? 5400 : 3200);
  }
  function modal(opts) {
    var back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = '<div class="modal ' + (opts.size || '') + '" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + h(opts.title || '') + '</h3><button class="btn-icon" data-close aria-label="' + T('বন্ধ', 'Close') + '">' + icon('x') + '</button></div><div class="modal-body">' + (opts.body || '') + '</div>' + (opts.foot ? '<div class="modal-foot">' + opts.foot + '</div>' : '') + '</div>';
    document.body.appendChild(back);
    document.body.classList.add('no-scroll');
    function close() { back.remove(); if (!$('.modal-back')) document.body.classList.remove('no-scroll'); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    back.addEventListener('click', function (e) { if (e.target === back && !opts.sticky) close(); if (e.target.closest('[data-close]')) close(); });
    var first = back.querySelector('input,select,textarea');
    if (first && opts.focus !== false) setTimeout(function () { first.focus(); }, 50);
    return { el: back, body: back.querySelector('.modal-body'), close: close };
  }
  function confirmBox(msg, okLabel, danger) {
    return new Promise(function (res) {
      var done = false;
      var m = modal({
        title: T('নিশ্চিত করুন', 'Please confirm'), size: 'sm', body: '<p>' + h(msg) + '</p>',
        foot: '<button class="btn btn-ghost" data-close>' + T('না', 'Cancel') + '</button><button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-ok>' + h(okLabel || T('হ্যাঁ', 'Yes')) + '</button>',
        onClose: function () { if (!done) res(false); }
      });
      m.el.querySelector('[data-ok]').addEventListener('click', function () { done = true; m.close(); res(true); });
    });
  }
  function busy(btn, on) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>' + T('অপেক্ষা করুন…', 'Please wait…'); }
    else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
  }

  /* ============================ API ============================ */
  function api(action, data) {
    var req = {};
    for (var k in (data || {})) req[k] = data[k];
    req.action = action;
    if (state.session && state.session.token) req.token = state.session.token;
    var p;
    if (DEMO) {
      p = new Promise(function (res) { setTimeout(function () { res(EduDemo.call(req)); }, action === 'public' ? 0 : 180); });
    } else {
      p = fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify(req), redirect: 'follow' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .catch(function (e) { return { ok: false, error: T('সার্ভারের সাথে যোগাযোগ হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not reach the server. Check your connection.'), code: 'NETWORK', detail: String(e) }; });
    }
    return p.then(function (res) {
      if (res && res.code === 'UNAUTHORIZED' && action !== 'login') {
        setSession(null);
        toast(res.error, 'error');
        go('login');
      }
      return res || { ok: false, error: 'Empty response' };
    });
  }
  function setSession(s) { state.session = s; writeJSON(LS_SESSION, s); }

  /* ============================ THEME ============================ */
  function settings() { return (state.pub && state.pub.settings) || {}; }
  function hexToRgb(hex) {
    var m = String(hex || '').replace('#', '').match(/^([0-9a-f]{6}|[0-9a-f]{3})$/i);
    if (!m) return null;
    var x = m[1].length === 3 ? m[1].split('').map(function (c) { return c + c; }).join('') : m[1];
    return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)];
  }
  function shade(rgb, f) { return 'rgb(' + rgb.map(function (c) { return Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f); }).join(',') + ')'; }
  function applyTheme(st) {
    var root = document.documentElement.style;
    var p = hexToRgb(st.primaryColor) || hexToRgb(CFG.PRIMARY_COLOR) || [15, 107, 92];
    var a = hexToRgb(st.accentColor) || [200, 144, 30];
    root.setProperty('--primary', 'rgb(' + p.join(',') + ')');
    root.setProperty('--primary-rgb', p.join(','));
    root.setProperty('--primary-dark', shade(p, -0.28));
    root.setProperty('--primary-soft', shade(p, 0.9));
    root.setProperty('--primary-softer', shade(p, 0.95));
    root.setProperty('--accent', 'rgb(' + a.join(',') + ')');
    root.setProperty('--accent-soft', shade(a, 0.86));
    var fav = imgUrl(st.favicon) || imgUrl(st.logo);
    var link = $('link[rel="icon"]');
    if (fav && link) link.href = fav;
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.content = 'rgb(' + p.join(',') + ')';
    var desc = $('meta[name="description"]');
    if (desc) desc.content = plain(st.aboutShort || st.tagline || '', 160);
  }
  function siteName() { var st = settings(); return lang() === 'en' && st.siteNameEn ? st.siteNameEn : (st.siteName || CFG.SITE_NAME || ''); }
  function setTitle(t) { document.title = (t ? t + ' — ' : '') + siteName(); }
  function logoHtml(cls) {
    var st = settings();
    var u = imgUrl(st.logo);
    if (u) return '<img class="brand-logo ' + (cls || '') + '" src="' + h(u) + '" alt="' + h(siteName()) + '">';
    return '<span class="brand-mark ' + (cls || '') + '" aria-hidden="true">' + h(initials(st.shortName || siteName()).slice(0, 2)) + '</span>';
  }
  function feature(k) { var v = settings()[k]; return v === undefined ? true : !!v; }

  /* ============================ ROUTER ============================ */
  function go(path) { if (location.hash !== '#/' + path) location.hash = '#/' + path; else render(); }
  function parseRoute() {
    var raw = decodeURIComponent((location.hash || '#/').replace(/^#\/?/, ''));
    var q = raw.split('?');
    var parts = q[0].split('/').filter(Boolean);
    var params = {};
    (q[1] || '').split('&').forEach(function (kv) { if (!kv) return; var x = kv.split('='); params[x[0]] = decodeURIComponent(x[1] || ''); });
    return { parts: parts, name: parts[0] || 'home', params: params };
  }

  window.addEventListener('hashchange', function () {
    render();
  });
  window.addEventListener('beforeunload', function (e) { if (state.dirty) { e.preventDefault(); e.returnValue = ''; } });

  var lastRouteName = null;
  function render() {
    var r = parseRoute();
    if (state.dirty && lastRouteName !== null) {
      // অসংরক্ষিত নম্বর/হাজিরা থাকলে সতর্ক করি
      if (!window.confirm(T('কিছু পরিবর্তন এখনো সেভ হয়নি। পাতা ছেড়ে যাবেন?', 'You have unsaved changes. Leave this page?'))) {
        history.back(); return;
      }
      state.dirty = false;
    }
    lastRouteName = r.name;
    var dashRoutes = ['student', 'teacher', 'admin'];
    document.body.classList.toggle('is-dash', dashRoutes.indexOf(r.name) >= 0);
    if (dashRoutes.indexOf(r.name) >= 0) return renderDash(r);
    renderPublic(r);
  }

  /* ============================ PUBLIC SHELL ============================ */
  function navItems() {
    var st = settings();
    var pages = (state.pub && state.pub.pages || []).filter(function (p) { return p.inMenu; });
    var items = [{ href: '', label: T('হোম', 'Home'), key: 'home' }];
    var about = pages.filter(function (p) { return p.slug === 'about'; })[0];
    if (about) items.push({ href: 'page/about', label: about.title, key: 'page/about' });
    items.push({ href: 'notices', label: T('নোটিস', 'Notices'), key: 'notices' });
    if (feature('enableNews') || feature('enableEvents') || feature('enableBlog')) items.push({ href: 'news', label: T('খবর ও ইভেন্ট', 'News & Events'), key: 'news' });
    items.push({ href: 'results', label: T('ফলাফল', 'Results'), key: 'results' });
    if (feature('enableTeachers')) items.push({ href: 'teachers', label: T('শিক্ষকবৃন্দ', 'Teachers'), key: 'teachers' });
    var more = [];
    pages.forEach(function (p) { if (p.slug !== 'about') more.push({ href: 'page/' + p.slug, label: p.title, key: 'page/' + p.slug }); });
    if (feature('enableBlog')) more.push({ href: 'blog', label: T('ব্লগ', 'Blog'), key: 'blog' });
    if (feature('enableGallery')) more.push({ href: 'gallery', label: T('গ্যালারি', 'Gallery'), key: 'gallery' });
    if (feature('enableDownloads')) more.push({ href: 'downloads', label: T('ডাউনলোড', 'Downloads'), key: 'downloads' });
    items.push({ href: 'contact', label: T('যোগাযোগ', 'Contact'), key: 'contact' });
    return { items: items, more: more, st: st };
  }

  function shellHtml(r) {
    var st = settings();
    var nav = navItems();
    var cur = r.parts.slice(0, 2).join('/') || 'home';
    function link(it) {
      var active = cur === it.key || (it.key !== 'home' && cur.indexOf(it.key) === 0) || (it.key === 'news' && (cur.indexOf('post') === 0 || cur === 'events'));
      return '<a class="nav-link' + (active ? ' active' : '') + '" href="#/' + it.href + '">' + h(it.label) + '</a>';
    }
    var more = nav.more.length ? '<div class="nav-more"><button class="nav-link" type="button" aria-haspopup="true">' + T('আরও', 'More') + ' <span class="caret"></span></button><div class="nav-drop">' + nav.more.map(link).join('') + '</div></div>' : '';
    var session = state.session;
    var loginBtn = session
      ? '<a class="btn btn-sm btn-primary" href="#/' + (session.user.role === 'editor' ? 'admin' : session.user.role) + '">' + icon('grid') + '<span>' + T('ড্যাশবোর্ড', 'Dashboard') + '</span></a>'
      : '<a class="btn btn-sm btn-primary" href="#/login">' + icon('user') + '<span>' + T('লগইন', 'Login') + '</span></a>';
    var langBtn = st.langSwitch !== false ? '<button class="lang-btn" data-lang type="button" title="Language">' + (lang() === 'bn' ? 'EN' : 'বাং') + '</button>' : '';
    var top = '<div class="topbar"><div class="container topbar-in">' +
      '<div class="tb-info">' + (st.phone ? '<a href="tel:' + h(EduCore.util.toAsciiDigits(st.phone).replace(/[^\d+]/g, '')) + '">' + icon('phone') + h(st.phone) + '</a>' : '') +
      (st.email ? '<a href="mailto:' + h(st.email) + '" class="hide-sm">' + icon('mail') + h(st.email) + '</a>' : '') +
      (st.eiin ? '<span class="hide-sm">EIIN: ' + h(st.eiin) + '</span>' : '') + '</div>' +
      '<div class="tb-actions">' + (DEMO ? '<span class="demo-pill">' + T('ডেমো', 'Demo') + '</span>' : '') + langBtn + '</div></div></div>';
    var header = '<header class="site-header"><div class="container hdr">' +
      '<a class="brand" href="#/">' + logoHtml() + '<span class="brand-text"><span class="brand-name">' + h(siteName()) + '</span>' + (st.tagline ? '<span class="brand-tag">' + h(st.tagline) + '</span>' : '') + '</span></a>' +
      '<nav class="main-nav" aria-label="' + T('প্রধান মেনু', 'Main menu') + '">' + nav.items.map(link).join('') + more + '</nav>' +
      '<div class="hdr-actions">' + loginBtn + '<button class="menu-btn btn-icon" data-menu aria-label="' + T('মেনু', 'Menu') + '">' + icon('menu') + '</button></div>' +
      '</div></header>';
    var drawer = '<div class="drawer" id="drawer" hidden><div class="drawer-panel"><div class="drawer-head">' + logoHtml('sm') + '<strong>' + h(siteName()) + '</strong><button class="btn-icon" data-menu-close aria-label="' + T('বন্ধ', 'Close') + '">' + icon('x') + '</button></div><nav>' + nav.items.concat(nav.more).map(link).join('') + '</nav><div class="drawer-foot">' + loginBtn + langBtn + '</div></div></div>';
    var ticker = '';
    var notices = state.pub && state.pub.notices || [];
    if ((st.tickerText || notices.length) && r.name === 'home') {
      var items = st.tickerText ? [h(st.tickerText)] : notices.slice(0, 5).map(function (x) { return '<a href="#/notice/' + h(x.id) + '">' + h(x.title) + '</a>'; });
      ticker = '<div class="ticker"><div class="container ticker-in"><span class="ticker-label">' + icon('bell') + T('সর্বশেষ', 'Latest') + '</span><div class="ticker-track"><div class="ticker-move">' + items.join('<span class="dot">•</span>') + '<span class="dot">•</span>' + items.join('<span class="dot">•</span>') + '</div></div></div></div>';
    }
    return top + header + drawer + ticker + '<main id="main" class="page" tabindex="-1"></main>' + footerHtml();
  }

  function footerHtml() {
    var st = settings();
    var social = '';
    if (safeUrl(st.facebook)) social += '<a href="' + h(st.facebook) + '" target="_blank" rel="noopener" aria-label="Facebook">' + icon('facebook') + '</a>';
    if (safeUrl(st.youtube)) social += '<a href="' + h(st.youtube) + '" target="_blank" rel="noopener" aria-label="YouTube">' + icon('youtube') + '</a>';
    var year = n(new Date().getFullYear());
    var links = [['results', T('ফলাফল', 'Results')], ['notices', T('নোটিস', 'Notices')], ['contact', T('যোগাযোগ', 'Contact')], ['login', T('লগইন', 'Login')]];
    if (feature('enableDownloads')) links.splice(2, 0, ['downloads', T('ডাউনলোড', 'Downloads')]);
    return '<footer class="footer"><div class="container footer-grid">' +
      '<div class="f-brand"><div class="f-logo">' + logoHtml() + '<div><strong>' + h(siteName()) + '</strong>' + (st.established ? '<span>' + T('স্থাপিত', 'Est.') + ' ' + h(n(st.established)) + '</span>' : '') + '</div></div>' +
      (st.aboutShort ? '<p>' + h(plain(st.aboutShort, 170)) + '</p>' : '') + (social ? '<div class="f-social">' + social + '</div>' : '') + '</div>' +
      '<div><h4>' + T('প্রয়োজনীয় লিংক', 'Quick links') + '</h4><ul>' + links.map(function (l) { return '<li><a href="#/' + l[0] + '">' + h(l[1]) + '</a></li>'; }).join('') + '</ul></div>' +
      '<div><h4>' + T('যোগাযোগ', 'Contact') + '</h4><ul class="f-contact">' +
      (st.address ? '<li>' + icon('map') + '<span>' + h(st.address) + '</span></li>' : '') +
      (st.phone ? '<li>' + icon('phone') + '<span>' + h(st.phone) + '</span></li>' : '') +
      (st.email ? '<li>' + icon('mail') + '<span>' + h(st.email) + '</span></li>' : '') +
      (st.officeHours ? '<li>' + icon('clock') + '<span>' + h(st.officeHours) + '</span></li>' : '') + '</ul></div>' +
      '</div><div class="container f-bottom"><span>© ' + year + ' ' + h(siteName()) + (st.footerText ? ' · ' + h(st.footerText) : '') + '</span>' +
      (CFG.DEVELOPER_NAME ? '<span>' + T('ডেভেলপ করেছে', 'Developed by') + ' ' + (safeUrl(CFG.DEVELOPER_URL) ? '<a href="' + h(CFG.DEVELOPER_URL) + '" target="_blank" rel="noopener">' + h(CFG.DEVELOPER_NAME) + '</a>' : h(CFG.DEVELOPER_NAME)) + '</span>' : '') +
      '</div></footer>';
  }

  function bindShell() {
    var drawer = $('#drawer');
    $$('[data-menu]').forEach(function (b) { b.addEventListener('click', function () { drawer.hidden = false; requestAnimationFrame(function () { drawer.classList.add('open'); }); }); });
    function closeDrawer() { drawer.classList.remove('open'); setTimeout(function () { drawer.hidden = true; }, 200); }
    if (drawer) drawer.addEventListener('click', function (e) { if (e.target === drawer || e.target.closest('[data-menu-close]') || e.target.closest('a')) closeDrawer(); });
    $$('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { state.lang = lang() === 'bn' ? 'en' : 'bn'; writeJSON(LS_LANG, state.lang); document.documentElement.lang = state.lang; render(); }); });
    $$('.nav-more > button').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); b.parentNode.classList.toggle('open'); }); });
    document.addEventListener('click', function () { $$('.nav-more.open').forEach(function (x) { x.classList.remove('open'); }); });
  }

  function renderPublic(r) {
    var app = $('#app');
    if (!state.pub) { app.innerHTML = '<div class="boot"><span class="spin lg"></span></div>'; return; }
    app.innerHTML = shellHtml(r);
    bindShell();
    var main = $('#main');
    var views = {
      home: viewHome, notices: viewNotices, notice: viewNotice, news: viewPosts, blog: viewPosts, events: viewPosts, post: viewPost,
      results: viewResults, teachers: viewTeachers, gallery: viewGallery, downloads: viewDownloads, page: viewPage, contact: viewContact, login: viewLogin
    };
    var fn = views[r.name] || viewNotFound;
    fn(main, r);
    if (r.name !== 'home') window.scrollTo(0, 0);
  }

  function pageHead(title, sub, crumbs) {
    return '<section class="page-head"><div class="container"><nav class="crumbs"><a href="#/">' + T('হোম', 'Home') + '</a>' + (crumbs || []).map(function (c) { return '<span>/</span>' + (c[1] ? '<a href="#/' + c[1] + '">' + h(c[0]) + '</a>' : '<span>' + h(c[0]) + '</span>'); }).join('') + '</nav><h1>' + h(title) + '</h1>' + (sub ? '<p>' + h(sub) + '</p>' : '') + '</div></section>';
  }
  function empty(msg, ic) { return '<div class="empty">' + icon(ic || 'file') + '<p>' + h(msg) + '</p></div>'; }

  /* ============================ HOME ============================ */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-print],[data-reload]') : null;
    if (!t) return;
    if (t.hasAttribute('data-print')) window.print(); else location.reload();
  });

  function viewHome(main) {
    var p = state.pub, st = p.settings;
    setTitle('');
    var heroImg = imgUrl(st.heroImage);
    var stats = [
      { v: p.stats.students, l: T('শিক্ষার্থী', 'Students') },
      { v: p.stats.teachers, l: T('শিক্ষক', 'Teachers') },
      { v: p.stats.classes, l: T('শ্রেণি', 'Classes') }
    ];
    if (st.statPassRate) stats.push({ v: st.statPassRate, l: T('পাসের হার', 'Pass rate') });
    else if (st.established) stats.push({ v: st.established, l: T('প্রতিষ্ঠাকাল', 'Established') });
    var admission = st.admissionOpen ? '<a class="admission-pill" href="' + h(safeUrl(st.admissionLink) || '#/contact') + '"><span class="pulse"></span>' + T('ভর্তি চলছে', 'Admissions open') + icon('arrow') + '</a>' : '';
    var hero = '<section class="hero"><div class="container hero-in"><div class="hero-text">' + admission +
      '<h1>' + h(st.heroTitle || siteName()) + '</h1>' +
      '<p class="lead">' + h(st.heroSubtitle || st.tagline || '') + '</p>' +
      '<div class="hero-actions"><a class="btn btn-accent btn-lg" href="#/results">' + icon('award') + T('ফলাফল দেখুন', 'Check results') + '</a><a class="btn btn-outline-light btn-lg" href="#/notices">' + icon('bell') + T('নোটিস বোর্ড', 'Notice board') + '</a></div>' +
      '</div><div class="hero-media">' + (heroImg ? '<img src="' + h(heroImg) + '" alt="">' : '<div class="hero-art">' + logoHtml('xl') + '</div>') +
      '<div class="hero-card">' + icon('sparkle') + '<div><strong>' + h(n(p.stats.students)) + '+</strong><span>' + T('শিক্ষার্থী আমাদের সাথে পড়ছে', 'students learning with us') + '</span></div></div></div></div></section>';
    var statsHtml = '<section class="container"><div class="stats">' + stats.map(function (s) { return '<div class="stat"><span class="stat-num">' + h(n(s.v)) + '</span><span class="stat-label">' + h(s.l) + '</span></div>'; }).join('') + '</div></section>';

    var notices = p.notices.slice(0, 6);
    var noticeBox = '<div class="card"><div class="card-head"><h2>' + icon('bell') + T('নোটিস বোর্ড', 'Notice board') + '</h2><a class="link-more" href="#/notices">' + T('সব নোটিস', 'All notices') + icon('right') + '</a></div>' +
      (notices.length ? '<div class="notice-list">' + notices.map(noticeItem).join('') + '</div>' : empty(T('এখনো কোনো নোটিস নেই', 'No notices yet'), 'bell')) + '</div>';
    var quick = [
      ['results', 'award', T('ফলাফল', 'Results'), T('পরীক্ষার ফল দেখুন', 'Exam results')],
      ['login', 'user', T('শিক্ষার্থী লগইন', 'Student login'), T('ড্যাশবোর্ড, রুটিন, ফি', 'Dashboard, routine, fees')],
      ['login?role=teacher', 'teacher', T('শিক্ষক লগইন', 'Teacher login'), T('নম্বর ও হাজিরা', 'Marks & attendance')]
    ];
    if (feature('enableDownloads')) quick.push(['downloads', 'download', T('ডাউনলোড', 'Downloads'), T('ফরম, সিলেবাস, রুটিন', 'Forms & syllabus')]);
    var admPage = p.pages.filter(function (x) { return x.slug === 'admission'; })[0];
    if (admPage) quick.push(['page/admission', 'clipboard', admPage.title, T('নিয়ম ও প্রয়োজনীয় কাগজ', 'Rules & documents')]);
    var quickBox = '<div class="quick">' + quick.map(function (q) { return '<a class="quick-item" href="#/' + q[0] + '"><span class="qi-icon">' + icon(q[1]) + '</span><span><strong>' + h(q[2]) + '</strong><small>' + h(q[3]) + '</small></span>' + icon('right', 'qi-go') + '</a>'; }).join('') + '</div>';

    var about = '';
    if (st.aboutShort || st.headMessage) {
      about = '<section class="section"><div class="container grid-2 about-grid">' +
        '<div class="about-text"><span class="eyebrow">' + T('আমাদের সম্পর্কে', 'About us') + '</span><h2>' + h(siteName()) + '</h2><p>' + h(st.aboutShort) + '</p>' +
        (p.pages.some(function (x) { return x.slug === 'about'; }) ? '<a class="btn btn-ghost" href="#/page/about">' + T('বিস্তারিত পড়ুন', 'Read more') + icon('arrow') + '</a>' : '') + '</div>' +
        (st.headMessage ? '<div class="card head-msg"><div class="head-top">' + avatar(st.headName, st.headPhoto, 'lg') + '<div><span class="eyebrow">' + T('বাণী', 'Message') + '</span><h3>' + h(st.headName) + '</h3><span class="muted">' + h(st.headTitle) + '</span></div></div><div class="prose clamp">' + md(st.headMessage) + '</div></div>' : '') +
        '</div></section>';
    }

    var posts = p.posts.slice().sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (b.date > a.date ? 1 : -1); }).slice(0, 3);
    var postsHtml = posts.length && (feature('enableNews') || feature('enableBlog') || feature('enableEvents')) ? '<section class="section alt"><div class="container"><div class="section-head"><div><span class="eyebrow">' + T('ক্যাম্পাসের খবর', 'Campus news') + '</span><h2>' + T('খবর ও ইভেন্ট', 'News & events') + '</h2></div><a class="link-more" href="#/news">' + T('সব দেখুন', 'View all') + icon('right') + '</a></div><div class="grid-3">' + posts.map(postCard).join('') + '</div></div></section>' : '';

    var teachers = p.teachers.slice(0, 4);
    var teachersHtml = teachers.length && feature('enableTeachers') ? '<section class="section"><div class="container"><div class="section-head"><div><span class="eyebrow">' + T('আমাদের শিক্ষকবৃন্দ', 'Our faculty') + '</span><h2>' + T('অভিজ্ঞ ও আন্তরিক শিক্ষক', 'Experienced, caring teachers') + '</h2></div><a class="link-more" href="#/teachers">' + T('সবাইকে দেখুন', 'Meet everyone') + icon('right') + '</a></div><div class="grid-4">' + teachers.map(personCard).join('') + '</div></div></section>' : '';

    var gallery = p.gallery.slice(0, 6);
    var galleryHtml = gallery.length && feature('enableGallery') ? '<section class="section alt"><div class="container"><div class="section-head"><div><span class="eyebrow">' + T('গ্যালারি', 'Gallery') + '</span><h2>' + T('ক্যাম্পাসের মুহূর্ত', 'Moments on campus') + '</h2></div><a class="link-more" href="#/gallery">' + T('সব ছবি', 'All photos') + icon('right') + '</a></div><div class="gallery-grid home">' + gallery.map(galleryItem).join('') + '</div></div></section>' : '';

    var cta = '<section class="section"><div class="container"><div class="cta"><div><h2>' + T('কোনো প্রশ্ন আছে?', 'Have a question?') + '</h2><p>' + h(st.officeHours || T('অফিস সময়ে আমাদের সাথে যোগাযোগ করুন।', 'Reach us during office hours.')) + '</p></div><div class="cta-actions">' + (st.phone ? '<a class="btn btn-light" href="tel:' + h(EduCore.util.toAsciiDigits(st.phone).replace(/[^\d+]/g, '')) + '">' + icon('phone') + h(st.phone) + '</a>' : '') + '<a class="btn btn-outline-light" href="#/contact">' + icon('mail') + T('বার্তা পাঠান', 'Send a message') + '</a></div></div></div></section>';

    main.innerHTML = hero + statsHtml + '<section class="section"><div class="container grid-main">' + noticeBox + quickBox + '</div></section>' + about + postsHtml + teachersHtml + galleryHtml + cta;
    bindGallery(main);
  }

  function noticeItem(x) {
    var d = dayParts(x.date);
    return '<a class="notice-item" href="#/notice/' + h(x.id) + '"><span class="nl-date"><b>' + h(d.d) + '</b><small>' + h(d.m) + '</small></span><span class="nl-body"><span class="nl-title">' + (x.pinned ? '<span class="pin" title="' + T('গুরুত্বপূর্ণ', 'Important') + '">' + icon('sparkle') + '</span>' : '') + h(x.title) + '</span><span class="nl-meta">' + (x.category ? '<span class="badge">' + h(x.category) + '</span>' : '') + '<span>' + fmtDate(x.date) + '</span>' + (x.attachment ? '<span class="att">' + icon('file') + T('সংযুক্তি', 'Attachment') + '</span>' : '') + '</span></span>' + icon('right', 'nl-go') + '</a>';
  }
  function typeLabel(t) { return { news: T('খবর', 'News'), blog: T('ব্লগ', 'Blog'), event: T('ইভেন্ট', 'Event') }[t] || t; }
  function postCard(x) {
    var cover = imgUrl(x.cover);
    return '<a class="post-card" href="#/post/' + h(x.id) + '"><div class="post-cover">' + (cover ? '<img src="' + h(cover) + '" alt="" loading="lazy">' : '<div class="cover-ph">' + icon(x.type === 'event' ? 'calendar' : 'news') + '</div>') + '<span class="badge on-img">' + h(typeLabel(x.type)) + '</span></div><div class="post-body"><span class="post-meta">' + (x.type === 'event' && x.eventDate ? icon('calendar') + fmtDate(x.eventDate) : fmtDate(x.date)) + '</span><h3>' + h(x.title) + '</h3><p>' + h(plain(x.excerpt || x.body, 120)) + '</p></div></a>';
  }
  function personCard(x) {
    return '<div class="person-card">' + avatar(x.name, x.photo, 'xl') + '<h3>' + h(x.name) + '</h3><span class="person-role">' + h(x.designation) + '</span>' + (x.subjects ? '<span class="muted small">' + h(x.subjects) + '</span>' : '') + '</div>';
  }
  function galleryItem(g, i) {
    return '<button class="g-item" data-g="' + i + '" type="button"><img src="' + h(imgUrl(g.image)) + '" alt="' + h(g.title) + '" loading="lazy">' + (g.title ? '<span class="g-cap">' + h(g.title) + '</span>' : '') + '</button>';
  }
  function bindGallery(root, list) {
    list = list || state.pub.gallery;
    $$('[data-g]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.dataset.g;
        var m = modal({ title: list[i].title || '', size: 'lg', body: '<div class="lightbox"><img src="' + h(imgUrl(list[i].image)) + '" alt=""></div>', focus: false });
        m.el.classList.add('dark');
      });
    });
  }

  /* ============================ NOTICES ============================ */
  function viewNotices(main, r) {
    setTitle(T('নোটিস', 'Notices'));
    var all = state.pub.notices;
    var cats = [];
    all.forEach(function (x) { if (x.category && cats.indexOf(x.category) < 0) cats.push(x.category); });
    main.innerHTML = pageHead(T('নোটিস বোর্ড', 'Notice board'), T('প্রতিষ্ঠানের সকল বিজ্ঞপ্তি', 'All announcements'), [[T('নোটিস', 'Notices')]]) +
      '<section class="section tight"><div class="container narrow"><div class="toolbar"><div class="search">' + icon('search') + '<input type="search" id="q" placeholder="' + T('নোটিস খুঁজুন…', 'Search notices…') + '" value="' + h(r.params.q || '') + '"></div>' +
      (cats.length ? '<div class="chips" id="cats"><button class="chip active" data-c="">' + T('সব', 'All') + '</button>' + cats.map(function (c) { return '<button class="chip" data-c="' + h(c) + '">' + h(c) + '</button>'; }).join('') + '</div>' : '') +
      '</div><div class="card"><div class="notice-list" id="list"></div></div></div></section>';
    var cat = '';
    function draw() {
      var q = str($('#q').value).toLowerCase();
      var list = all.filter(function (x) { return (!cat || x.category === cat) && (!q || (x.title + ' ' + x.body).toLowerCase().indexOf(q) >= 0); });
      $('#list').innerHTML = list.length ? list.map(noticeItem).join('') : empty(T('কোনো নোটিস পাওয়া যায়নি', 'No notices found'), 'bell');
    }
    $('#q').addEventListener('input', draw);
    $$('#cats .chip').forEach(function (b) { b.addEventListener('click', function () { $$('#cats .chip').forEach(function (x) { x.classList.remove('active'); }); b.classList.add('active'); cat = b.dataset.c; draw(); }); });
    draw();
  }
  function viewNotice(main, r) {
    var x = state.pub.notices.filter(function (n) { return n.id === r.parts[1]; })[0];
    if (!x) return viewNotFound(main);
    setTitle(x.title);
    main.innerHTML = pageHead(x.title, '', [[T('নোটিস', 'Notices'), 'notices'], [T('বিস্তারিত', 'Details')]]) +
      '<section class="section tight"><div class="container narrow"><article class="card card-pad"><div class="meta-row">' + (x.category ? '<span class="badge">' + h(x.category) + '</span>' : '') + '<span>' + icon('calendar') + fmtDate(x.date) + '</span></div><div class="prose">' + (md(x.body) || '<p class="muted">' + T('বিস্তারিত নেই।', 'No details.') + '</p>') + '</div>' +
      (safeUrl(x.attachment) ? '<a class="attachment" href="' + h(safeUrl(x.attachment)) + '" target="_blank" rel="noopener">' + icon('file') + '<span><strong>' + T('সংযুক্ত ফাইল', 'Attached file') + '</strong><small>' + T('খুলতে চাপুন', 'Tap to open') + '</small></span>' + icon('ext') + '</a>' : '') +
      '<div class="article-foot"><button class="btn btn-ghost btn-sm" type="button" data-print>' + icon('print') + T('প্রিন্ট', 'Print') + '</button><a class="btn btn-ghost btn-sm" href="#/notices">' + T('সব নোটিস', 'All notices') + '</a></div></article></div></section>';
  }

  /* ============================ POSTS ============================ */
  function viewPosts(main, r) {
    var type = r.name === 'blog' ? 'blog' : r.name === 'events' ? 'event' : (r.params.type || '');
    var title = type === 'blog' ? T('ব্লগ', 'Blog') : type === 'event' ? T('ইভেন্ট', 'Events') : T('খবর ও ইভেন্ট', 'News & Events');
    setTitle(title);
    var types = [];
    if (feature('enableNews')) types.push(['news', T('খবর', 'News')]);
    if (feature('enableEvents')) types.push(['event', T('ইভেন্ট', 'Events')]);
    if (feature('enableBlog')) types.push(['blog', T('ব্লগ', 'Blog')]);
    var allowed = types.map(function (t) { return t[0]; });
    var list = state.pub.posts.filter(function (x) { return allowed.indexOf(x.type) >= 0 && (!type || x.type === type); });
    var upcoming = state.pub.posts.filter(function (x) { return x.type === 'event' && x.eventDate && x.eventDate >= todayISO(); }).sort(function (a, b) { return a.eventDate > b.eventDate ? 1 : -1; });
    main.innerHTML = pageHead(title, '', [[title]]) + '<section class="section tight"><div class="container">' +
      '<div class="chips mb">' + '<a class="chip' + (!type ? ' active' : '') + '" href="#/news">' + T('সব', 'All') + '</a>' + types.map(function (t) { return '<a class="chip' + (type === t[0] ? ' active' : '') + '" href="#/' + (t[0] === 'blog' ? 'blog' : t[0] === 'event' ? 'events' : 'news?type=news') + '">' + h(t[1]) + '</a>'; }).join('') + '</div>' +
      (upcoming.length && type !== 'blog' ? '<div class="upcoming card card-pad"><h3>' + icon('calendar') + T('আসন্ন ইভেন্ট', 'Upcoming events') + '</h3>' + upcoming.slice(0, 3).map(function (e) { var d = dayParts(e.eventDate); return '<a class="up-item" href="#/post/' + h(e.id) + '"><span class="nl-date"><b>' + d.d + '</b><small>' + h(d.m) + '</small></span><span><strong>' + h(e.title) + '</strong><small>' + h(e.eventPlace) + '</small></span></a>'; }).join('') + '</div>' : '') +
      (list.length ? '<div class="grid-3">' + list.map(postCard).join('') + '</div>' : empty(T('এখনো কিছু প্রকাশ করা হয়নি', 'Nothing published yet'), 'news')) + '</div></section>';
  }
  function viewPost(main, r) {
    var x = state.pub.posts.filter(function (p) { return p.id === r.parts[1]; })[0];
    if (!x) return viewNotFound(main);
    setTitle(x.title);
    var cover = imgUrl(x.cover);
    var related = state.pub.posts.filter(function (p) { return p.id !== x.id && p.type === x.type; }).slice(0, 3);
    main.innerHTML = pageHead(x.title, x.excerpt, [[typeLabel(x.type), x.type === 'blog' ? 'blog' : 'news'], [T('বিস্তারিত', 'Details')]]) +
      '<section class="section tight"><div class="container narrow"><article class="card article">' + (cover ? '<img class="article-cover" src="' + h(cover) + '" alt="">' : '') +
      '<div class="card-pad"><div class="meta-row"><span class="badge">' + h(typeLabel(x.type)) + '</span><span>' + icon('calendar') + fmtDate(x.date) + '</span>' + (x.author ? '<span>' + icon('user') + h(x.author) + '</span>' : '') + '</div>' +
      (x.type === 'event' && x.eventDate ? '<div class="event-box"><div>' + icon('calendar') + '<span><small>' + T('তারিখ', 'Date') + '</small><strong>' + fmtDate(x.eventDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '</strong></span></div>' + (x.eventPlace ? '<div>' + icon('map') + '<span><small>' + T('স্থান', 'Venue') + '</small><strong>' + h(x.eventPlace) + '</strong></span></div>' : '') + '</div>' : '') +
      '<div class="prose">' + md(x.body) + '</div>' + (x.tags ? '<div class="tags">' + x.tags.split(',').map(function (t) { return '<span class="chip sm">#' + h(t.trim()) + '</span>'; }).join('') + '</div>' : '') + '</div></article>' +
      (related.length ? '<h3 class="mt">' + T('আরও পড়ুন', 'Read more') + '</h3><div class="grid-3">' + related.map(postCard).join('') + '</div>' : '') + '</div></section>';
  }

  /* ============================ PAGES ============================ */
  function viewPage(main, r) {
    var x = state.pub.pages.filter(function (p) { return p.slug === r.parts[1]; })[0];
    if (!x) return viewNotFound(main);
    setTitle(x.title);
    var img = imgUrl(x.image);
    main.innerHTML = pageHead(x.title, '', [[x.title]]) + '<section class="section tight"><div class="container narrow"><article class="card article">' + (img ? '<img class="article-cover" src="' + h(img) + '" alt="">' : '') + '<div class="card-pad prose">' + md(x.body) + '</div></article></div></section>';
  }
  function viewNotFound(main) {
    setTitle(T('পাওয়া যায়নি', 'Not found'));
    main.innerHTML = '<section class="section"><div class="container narrow center">' + empty(T('দুঃখিত, এই পাতাটি পাওয়া যায়নি।', 'Sorry, this page was not found.'), 'search') + '<a class="btn btn-primary" href="#/">' + T('হোমে ফিরে যান', 'Go home') + '</a></div></section>';
  }

  /* ============================ TEACHERS / GALLERY / DOWNLOADS ============================ */
  function viewTeachers(main) {
    setTitle(T('শিক্ষকবৃন্দ', 'Teachers'));
    var list = state.pub.teachers;
    main.innerHTML = pageHead(T('শিক্ষক ও কর্মকর্তা', 'Teachers & staff'), T('আমাদের নিবেদিতপ্রাণ শিক্ষকমণ্ডলী', 'Our dedicated team'), [[T('শিক্ষকবৃন্দ', 'Teachers')]]) +
      '<section class="section tight"><div class="container">' + (list.length ? '<div class="grid-4">' + list.map(function (x, i) { return '<button type="button" class="person-card as-btn" data-t="' + i + '">' + avatar(x.name, x.photo, 'xl') + '<h3>' + h(x.name) + '</h3><span class="person-role">' + h(x.designation) + '</span>' + (x.subjects ? '<span class="muted small">' + h(x.subjects) + '</span>' : '') + '</button>'; }).join('') + '</div>' : empty(T('তালিকা শিগগিরই যোগ হবে', 'Coming soon'), 'users')) + '</div></section>';
    $$('[data-t]', main).forEach(function (b) {
      b.addEventListener('click', function () {
        var x = list[+b.dataset.t];
        modal({
          title: x.name, focus: false,
          body: '<div class="profile-modal">' + avatar(x.name, x.photo, 'xxl') + '<div><p class="person-role">' + h(x.designation) + '</p>' +
            '<dl class="dl">' + (x.department ? '<dt>' + T('বিভাগ', 'Department') + '</dt><dd>' + h(x.department) + '</dd>' : '') + (x.subjects ? '<dt>' + T('বিষয়', 'Subjects') + '</dt><dd>' + h(x.subjects) + '</dd>' : '') + (x.qualification ? '<dt>' + T('যোগ্যতা', 'Qualification') + '</dt><dd>' + h(x.qualification) + '</dd>' : '') + (x.email ? '<dt>' + T('ইমেইল', 'Email') + '</dt><dd>' + h(x.email) + '</dd>' : '') + (x.phone ? '<dt>' + T('মোবাইল', 'Phone') + '</dt><dd>' + h(x.phone) + '</dd>' : '') + '</dl>' + (x.bio ? '<p>' + h(x.bio) + '</p>' : '') + '</div></div>'
        });
      });
    });
  }
  function viewGallery(main) {
    setTitle(T('গ্যালারি', 'Gallery'));
    var all = state.pub.gallery;
    var albums = [];
    all.forEach(function (g) { if (g.album && albums.indexOf(g.album) < 0) albums.push(g.album); });
    main.innerHTML = pageHead(T('গ্যালারি', 'Gallery'), '', [[T('গ্যালারি', 'Gallery')]]) + '<section class="section tight"><div class="container">' +
      (albums.length > 1 ? '<div class="chips mb" id="albums"><button class="chip active" data-a="">' + T('সব', 'All') + '</button>' + albums.map(function (a) { return '<button class="chip" data-a="' + h(a) + '">' + h(a) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="gallery-grid" id="gg"></div></div></section>';
    function draw(album) {
      var list = all.filter(function (g) { return !album || g.album === album; });
      $('#gg').innerHTML = list.length ? list.map(galleryItem).join('') : empty(T('এখনো কোনো ছবি নেই', 'No photos yet'), 'image');
      bindGallery($('#gg'), list);
    }
    $$('#albums .chip').forEach(function (b) { b.addEventListener('click', function () { $$('#albums .chip').forEach(function (x) { x.classList.remove('active'); }); b.classList.add('active'); draw(b.dataset.a); }); });
    draw('');
  }
  function viewDownloads(main) {
    setTitle(T('ডাউনলোড', 'Downloads'));
    var list = state.pub.downloads;
    main.innerHTML = pageHead(T('ডাউনলোড', 'Downloads'), T('ফরম, সিলেবাস, রুটিন ও অন্যান্য ফাইল', 'Forms, syllabus, routines and more'), [[T('ডাউনলোড', 'Downloads')]]) +
      '<section class="section tight"><div class="container narrow"><div class="card">' + (list.length ? '<div class="dl-list">' + list.map(function (d) {
        var u = safeUrl(d.file);
        return '<a class="dl-item" ' + (u ? 'href="' + h(u) + '" target="_blank" rel="noopener"' : '') + '><span class="qi-icon">' + icon('file') + '</span><span class="dl-body"><strong>' + h(d.title) + '</strong><small>' + (d.category ? h(d.category) + ' · ' : '') + fmtDate(d.date) + '</small></span><span class="btn btn-sm btn-ghost">' + icon('download') + T('ডাউনলোড', 'Download') + '</span></a>';
      }).join('') + '</div>' : empty(T('এখনো কোনো ফাইল নেই', 'No files yet'), 'download')) + '</div></div></section>';
  }

  /* ============================ CONTACT ============================ */
  function viewContact(main) {
    setTitle(T('যোগাযোগ', 'Contact'));
    var st = settings();
    var map = str(st.mapEmbed);
    var mapOk = /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/.test(map);
    main.innerHTML = pageHead(T('যোগাযোগ', 'Contact us'), T('যেকোনো প্রয়োজনে আমাদের লিখুন বা ফোন করুন', 'Write or call us anytime'), [[T('যোগাযোগ', 'Contact')]]) +
      '<section class="section tight"><div class="container grid-2 contact-grid"><div class="card card-pad"><h3>' + T('যোগাযোগের তথ্য', 'Contact details') + '</h3><ul class="contact-list">' +
      (st.address ? '<li>' + icon('map') + '<div><small>' + T('ঠিকানা', 'Address') + '</small><span>' + h(st.address) + '</span></div></li>' : '') +
      (st.phone ? '<li>' + icon('phone') + '<div><small>' + T('ফোন', 'Phone') + '</small><a href="tel:' + h(EduCore.util.toAsciiDigits(st.phone).replace(/[^\d+]/g, '')) + '">' + h(st.phone) + '</a></div></li>' : '') +
      (st.email ? '<li>' + icon('mail') + '<div><small>' + T('ইমেইল', 'Email') + '</small><a href="mailto:' + h(st.email) + '">' + h(st.email) + '</a></div></li>' : '') +
      (st.officeHours ? '<li>' + icon('clock') + '<div><small>' + T('অফিস সময়', 'Office hours') + '</small><span>' + h(st.officeHours) + '</span></div></li>' : '') + '</ul>' +
      (mapOk ? '<iframe class="map" src="' + h(map) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="map"></iframe>' : '') + '</div>' +
      (feature('enableContactForm') ? '<form class="card card-pad form" id="cform"><h3>' + T('বার্তা পাঠান', 'Send a message') + '</h3>' +
        '<div class="row2"><label class="field"><span>' + T('আপনার নাম', 'Your name') + ' *</span><input name="name" required maxlength="80"></label><label class="field"><span>' + T('মোবাইল', 'Phone') + '</span><input name="phone" inputmode="tel" maxlength="30"></label></div>' +
        '<label class="field"><span>' + T('ইমেইল', 'Email') + '</span><input name="email" type="email" maxlength="80"></label>' +
        '<label class="field"><span>' + T('বিষয়', 'Subject') + '</span><input name="subject" maxlength="120"></label>' +
        '<label class="field"><span>' + T('বার্তা', 'Message') + ' *</span><textarea name="message" rows="5" required maxlength="3000"></textarea></label>' +
        '<input name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<button class="btn btn-primary" type="submit">' + icon('mail') + T('পাঠান', 'Send') + '</button></form>' : '') + '</div></section>';
    var f = $('#cform');
    if (f) f.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = f.querySelector('button[type=submit]');
      var data = {};
      new FormData(f).forEach(function (v, k) { data[k] = v; });
      busy(btn, true);
      api('contact', data).then(function (res) {
        busy(btn, false);
        if (!res.ok) return toast(res.error, 'error');
        f.innerHTML = '<div class="success-box">' + icon('check') + '<h3>' + T('ধন্যবাদ!', 'Thank you!') + '</h3><p>' + T('আপনার বার্তা পৌঁছেছে। শিগগিরই যোগাযোগ করা হবে।', 'Your message has been received. We will get back to you soon.') + '</p></div>';
      });
    });
  }

  /* ============================ RESULTS ============================ */
  function viewResults(main, r) {
    setTitle(T('ফলাফল', 'Results'));
    var st = settings(), p = state.pub;
    if (!st.publicResults) {
      main.innerHTML = pageHead(T('ফলাফল', 'Results'), '', [[T('ফলাফল', 'Results')]]) + '<section class="section tight"><div class="container narrow">' + empty(T('ওয়েবসাইটে সবার জন্য ফল দেখা বন্ধ আছে। শিক্ষার্থী লগইন করে নিজের ফল দেখতে পারবে।', 'Public result check is turned off. Students can log in to see their results.'), 'lock') + '<div class="center"><a class="btn btn-primary" href="#/login">' + T('লগইন', 'Login') + '</a></div></div></section>';
      return;
    }
    var exams = p.exams;
    var verify = st.resultVerify;
    main.innerHTML = pageHead(T('পরীক্ষার ফলাফল', 'Exam results'), T('রোল বা শিক্ষার্থী আইডি দিয়ে ফল দেখুন', 'Find a result by roll or student ID'), [[T('ফলাফল', 'Results')]]) +
      '<section class="section tight"><div class="container"><div class="result-layout"><form class="card card-pad form result-form" id="rform">' +
      (exams.length ? '' : '<div class="note">' + T('এখনো কোনো পরীক্ষার ফল প্রকাশিত হয়নি।', 'No results have been published yet.') + '</div>') +
      '<label class="field"><span>' + T('পরীক্ষা', 'Exam') + '</span><select name="examId" required>' + exams.map(function (e) { return '<option value="' + h(e.id) + '">' + h(e.name) + (e.class ? ' — ' + h(e.class) : '') + '</option>'; }).join('') + '</select></label>' +
      '<div class="seg" id="mode"><button type="button" class="active" data-m="roll">' + T('রোল দিয়ে', 'By roll') + '</button><button type="button" data-m="id">' + T('আইডি দিয়ে', 'By student ID') + '</button></div>' +
      '<div id="byRoll"><div class="row2"><label class="field"><span>' + T('শ্রেণি', 'Class') + '</span><select name="class" id="rclass">' + p.classes.map(function (c) { return '<option>' + h(c.name) + '</option>'; }).join('') + '</select></label><label class="field"><span>' + T('শাখা', 'Section') + '</span><select name="section" id="rsec"></select></label></div>' +
      '<label class="field"><span>' + T('রোল নম্বর', 'Roll number') + '</span><input name="roll" inputmode="numeric" autocomplete="off"></label></div>' +
      '<div id="byId" hidden><label class="field"><span>' + T('শিক্ষার্থী আইডি', 'Student ID') + '</span><input name="studentId" autocomplete="off" placeholder="S2026001"></label></div>' +
      (verify === 'dob' ? '<label class="field"><span>' + T('জন্ম তারিখ', 'Date of birth') + '</span><input type="date" name="verify" required></label>' : '') +
      (verify === 'phone' ? '<label class="field"><span>' + T('অভিভাবকের মোবাইলের শেষ ৪ সংখ্যা', 'Last 4 digits of guardian phone') + '</span><input name="verify" inputmode="numeric" maxlength="4" required></label>' : '') +
      '<button class="btn btn-primary btn-block" type="submit"' + (exams.length ? '' : ' disabled') + '>' + icon('search') + T('ফল দেখুন', 'Show result') + '</button></form>' +
      '<div id="rout" class="result-out">' + '<div class="result-hint">' + icon('award') + '<p>' + T('বাম পাশের ঘরগুলো পূরণ করে "ফল দেখুন" চাপুন। পূর্ণাঙ্গ মার্কশিট এখানে দেখাবে এবং প্রিন্ট করা যাবে।', 'Fill in the form and press "Show result". The full mark sheet will appear here, ready to print.') + '</p></div></div></div></div></section>';
    var mode = 'roll';
    function secs() {
      var c = p.classes.filter(function (x) { return x.name === $('#rclass').value; })[0];
      var list = c && c.sections ? c.sections.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];
      $('#rsec').innerHTML = '<option value="">' + T('সব/প্রযোজ্য নয়', 'Any') + '</option>' + list.map(function (s) { return '<option>' + h(s) + '</option>'; }).join('');
      $('#rsec').closest('.field').style.display = list.length ? '' : 'none';
    }
    if ($('#rclass')) { $('#rclass').addEventListener('change', secs); secs(); }
    $$('#mode button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#mode button').forEach(function (x) { x.classList.remove('active'); }); b.classList.add('active'); mode = b.dataset.m;
        $('#byRoll').hidden = mode !== 'roll'; $('#byId').hidden = mode !== 'id';
      });
    });
    $('#rform').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, btn = f.querySelector('button[type=submit]');
      var data = { examId: f.elements['examId'].value, verify: f.elements['verify'] ? f.elements['verify'].value : '' };
      if (mode === 'roll') { data.class = f.elements['class'].value; data.section = f.elements['section'].value; data.roll = f.elements['roll'].value; if (!str(data.roll)) return toast(T('রোল নম্বর লিখুন', 'Enter roll number'), 'error'); }
      else { data.studentId = f.elements['studentId'].value; if (!str(data.studentId)) return toast(T('আইডি লিখুন', 'Enter student ID'), 'error'); }
      busy(btn, true);
      api('result', data).then(function (res) {
        busy(btn, false);
        var out = $('#rout');
        if (!res.ok) { out.innerHTML = '<div class="result-hint err">' + icon('x') + '<p>' + h(res.error) + '</p></div>'; return; }
        out.innerHTML = marksheet(res.result);
        bindPrint(out);
        if (window.innerWidth < 900) out.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  /** পূর্ণাঙ্গ মার্কশিট — ওয়েবসাইট, শিক্ষার্থী ড্যাশবোর্ড ও এডমিনে একই */
  function marksheet(res, opts) {
    opts = opts || {};
    var st = settings();
    var showMcq = res.subjects.some(function (s) { return s.mcqMax > 0; });
    var showPr = res.subjects.some(function (s) { return s.practicalMax > 0; });
    var rows = res.subjects.map(function (s) {
      var fail = s.point === 0 && !s.optional;
      return '<tr class="' + (fail ? 'fail' : '') + '"><td class="l">' + h(s.subject) + (s.optional ? ' <small class="muted">(' + T('ঐচ্ছিক', 'optional') + ')</small>' : '') + '</td><td>' + n(s.fullMarks) + '</td><td>' + (s.absent ? '—' : n(s.written)) + '</td>' + (showMcq ? '<td>' + (s.absent || !s.mcqMax ? '—' : n(s.mcq)) + '</td>' : '') + (showPr ? '<td>' + (s.absent || !s.practicalMax ? '—' : n(s.practical)) + '</td>' : '') + '<td><b>' + (s.absent ? T('অনুপস্থিত', 'Absent') : n(s.total)) + '</b></td><td><b>' + h(s.grade) + '</b></td><td>' + n(Number(s.point).toFixed(2)) + '</td></tr>';
    }).join('');
    var pass = res.passed;
    return '<div class="marksheet card" id="ms">' +
      '<div class="ms-head">' + logoHtml('ms-logo') + '<div><h2>' + h(siteName()) + '</h2>' + (st.address ? '<p>' + h(st.address) + '</p>' : '') + '<h3>' + h(res.exam.name) + '</h3></div>' + (res.photo && imgUrl(res.photo) ? avatar(res.name, res.photo, 'ms-photo') : '') + '</div>' +
      '<div class="ms-info"><dl>' +
      '<dt>' + T('নাম', 'Name') + '</dt><dd><b>' + h(res.name) + '</b></dd>' +
      '<dt>' + T('শ্রেণি', 'Class') + '</dt><dd>' + h(res.class) + (res.section ? ' (' + h(res.section) + ')' : '') + '</dd>' +
      '<dt>' + T('রোল', 'Roll') + '</dt><dd>' + n(res.roll) + '</dd>' +
      '<dt>' + T('আইডি', 'ID') + '</dt><dd>' + h(res.studentId) + '</dd>' +
      (res.group ? '<dt>' + T('বিভাগ', 'Group') + '</dt><dd>' + h(res.group) + '</dd>' : '') +
      (res.fatherName ? '<dt>' + T('পিতা', 'Father') + '</dt><dd>' + h(res.fatherName) + '</dd>' : '') +
      '</dl></div>' +
      '<div class="table-wrap"><table class="tbl ms-table"><thead><tr><th class="l">' + T('বিষয়', 'Subject') + '</th><th>' + T('পূর্ণমান', 'Full') + '</th><th>' + T('লিখিত', 'Written') + '</th>' + (showMcq ? '<th>MCQ</th>' : '') + (showPr ? '<th>' + T('ব্যবহারিক', 'Practical') + '</th>' : '') + '<th>' + T('মোট', 'Total') + '</th><th>' + T('গ্রেড', 'Grade') + '</th><th>' + T('পয়েন্ট', 'Point') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="ms-summary">' +
      '<div class="sum ' + (pass ? 'ok' : 'bad') + '"><small>' + T('ফলাফল', 'Result') + '</small><strong>' + (pass ? T('উত্তীর্ণ', 'Passed') : T('অকৃতকার্য', 'Failed')) + '</strong></div>' +
      '<div class="sum"><small>GPA</small><strong>' + n(Number(res.gpa).toFixed(2)) + '</strong></div>' +
      '<div class="sum"><small>' + T('গ্রেড', 'Grade') + '</small><strong>' + h(res.grade) + '</strong></div>' +
      '<div class="sum"><small>' + T('মোট নম্বর', 'Total marks') + '</small><strong>' + n(res.totalMarks) + '<span>/' + n(res.fullMarks) + '</span></strong></div>' +
      (res.position ? '<div class="sum"><small>' + T('মেধাক্রম', 'Position') + '</small><strong>' + n(res.position) + (res.outOf ? '<span>/' + n(res.outOf) + '</span>' : '') + '</strong></div>' : '') +
      '</div>' +
      (res.subjects.some(function (s) { return s.optional; }) ? '<p class="muted small">' + T('ঐচ্ছিক বিষয় ছাড়া GPA', 'GPA without optional subject') + ': ' + n(Number(res.gpaWithoutOptional).toFixed(2)) + '</p>' : '') +
      '<div class="ms-foot"><span class="muted small">' + T('প্রকাশ', 'Published') + ': ' + fmtDate(res.exam.publishDate) + '</span>' + (opts.noPrint ? '' : '<button class="btn btn-ghost btn-sm no-print" data-print>' + icon('print') + T('প্রিন্ট / PDF', 'Print / PDF') + '</button>') + '</div>' +
      '<div class="ms-sign print-only"><span>' + T('শ্রেণি শিক্ষক', 'Class teacher') + '</span><span>' + h(st.headTitle || T('প্রধান শিক্ষক', 'Head teacher')) + '</span></div>' +
      '</div>';
  }
  function bindPrint(root) {
    $$('[data-print]', root).forEach(function (b) { b.addEventListener('click', function () { printEl(b.closest('.marksheet') || root); }); });
  }
  function printEl(el) {
    document.body.classList.add('printing');
    $$('.print-target').forEach(function (x) { x.classList.remove('print-target'); });
    el.classList.add('print-target');
    setTimeout(function () {
      window.print();
      setTimeout(function () { document.body.classList.remove('printing'); el.classList.remove('print-target'); }, 400);
    }, 60);
  }

  /* ============================ LOGIN ============================ */
  function viewLogin(main, r) {
    setTitle(T('লগইন', 'Login'));
    var st = settings();
    if (state.session) { var ro = state.session.user.role; go(ro === 'editor' ? 'admin' : ro); return; }
    var roles = [];
    if (st.studentLogin !== false) roles.push(['student', T('শিক্ষার্থী', 'Student'), T('শিক্ষার্থী আইডি', 'Student ID')]);
    if (st.teacherLogin !== false) roles.push(['teacher', T('শিক্ষক', 'Teacher'), T('শিক্ষক আইডি', 'Teacher ID')]);
    roles.push(['admin', T('এডমিন', 'Admin'), T('ইউজারনেম', 'Username')]);
    var role = r.params.role && roles.some(function (x) { return x[0] === r.params.role; }) ? r.params.role : roles[0][0];
    var demo = DEMO ? '<div class="demo-box"><strong>' + icon('sparkle') + T('ডেমো লগইন — একটায় চাপুন', 'Demo logins — tap one') + '</strong><div class="demo-chips">' + EduDemo.logins.map(function (d, i) { return '<button type="button" class="chip" data-demo="' + i + '">' + h(L(d.label)) + ' <small>' + h(d.id) + '</small></button>'; }).join('') + '</div></div>' : '';
    main.innerHTML = '<section class="login-wrap"><div class="login-card card"><div class="login-brand">' + logoHtml() + '<h1>' + T('লগইন করুন', 'Sign in') + '</h1><p class="muted">' + h(siteName()) + '</p></div>' +
      '<div class="seg full" id="roles">' + roles.map(function (x) { return '<button type="button" data-r="' + x[0] + '" class="' + (x[0] === role ? 'active' : '') + '">' + h(x[1]) + '</button>'; }).join('') + '</div>' +
      '<form class="form" id="lform"><label class="field"><span id="idlabel"></span><input name="id" autocomplete="username" required autocapitalize="off"></label>' +
      '<label class="field"><span>' + T('পাসওয়ার্ড', 'Password') + '</span><div class="pw-wrap"><input name="password" type="password" autocomplete="current-password" required><button type="button" class="btn-icon" data-showpw aria-label="' + T('পাসওয়ার্ড দেখুন', 'Show password') + '">' + icon('eye') + '</button></div></label>' +
      '<button class="btn btn-primary btn-block btn-lg" type="submit">' + icon('key') + T('প্রবেশ করুন', 'Sign in') + '</button></form>' +
      '<p class="muted small center">' + T('পাসওয়ার্ড জানা না থাকলে অফিসে বা শ্রেণি শিক্ষকের সাথে যোগাযোগ করুন।', 'Forgot your password? Contact the office or your class teacher.') + '</p>' + demo + '</div></section>';
    function setRole(x) {
      role = x;
      $$('#roles button').forEach(function (b) { b.classList.toggle('active', b.dataset.r === x); });
      $('#idlabel').textContent = roles.filter(function (y) { return y[0] === x; })[0][2];
    }
    setRole(role);
    $$('#roles button').forEach(function (b) { b.addEventListener('click', function () { setRole(b.dataset.r); }); });
    $('[data-showpw]').addEventListener('click', function () { var i = $('#lform').password; i.type = i.type === 'password' ? 'text' : 'password'; });
    $$('[data-demo]').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = EduDemo.logins[+b.dataset.demo];
        setRole(d.role); $('#lform').id.value = d.id; $('#lform').password.value = d.password;
        $('#lform').requestSubmit ? $('#lform').requestSubmit() : $('#lform').dispatchEvent(new Event('submit'));
      });
    });
    $('#lform').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, btn = f.querySelector('button[type=submit]');
      busy(btn, true);
      api('login', { role: role, id: f.elements['id'].value, password: f.elements['password'].value }).then(function (res) {
        busy(btn, false);
        if (!res.ok) return toast(res.error, 'error');
        setSession({ token: res.token, user: res.user });
        toast(T('স্বাগতম, ', 'Welcome, ') + res.user.name, 'success');
        go(res.user.role === 'editor' ? 'admin' : res.user.role);
      });
    });
  }

  /* ============================ DASHBOARD SHELL ============================ */
  function renderDash(r) {
    var s = state.session;
    var need = r.name;
    if (!s || !(s.user.role === need || (need === 'admin' && s.user.role === 'editor'))) {
      if (s) { go(s.user.role === 'editor' ? 'admin' : s.user.role); return; }
      go('login' + (need === 'teacher' ? '?role=teacher' : need === 'admin' ? '?role=admin' : ''));
      return;
    }
    var mod = need === 'student' ? StudentDash : need === 'teacher' ? TeacherDash : window.EduAdmin;
    if (!mod) { $('#app').innerHTML = '<p class="center">admin.js missing</p>'; return; }
    var nav = mod.nav(s.user);
    var section = r.parts[1] || nav[0].key;
    var cur = nav.filter(function (x) { return x.key === section; })[0] || nav[0];
    var roleName = { student: T('শিক্ষার্থী', 'Student'), teacher: T('শিক্ষক', 'Teacher'), admin: T('এডমিন', 'Admin'), editor: T('এডিটর', 'Editor') }[s.user.role];
    var groups = [], byGroup = {};
    nav.forEach(function (x) { var g = x.group || ''; if (!byGroup[g]) { byGroup[g] = []; groups.push(g); } byGroup[g].push(x); });
    $('#app').innerHTML = '<div class="dash"><aside class="dash-side" id="side"><div class="dash-brand"><a href="#/">' + logoHtml('sm') + '<span>' + h(siteName()) + '</span></a></div>' +
      '<nav class="dash-nav">' + groups.map(function (g) { return (g ? '<div class="dn-group">' + h(g) + '</div>' : '') + byGroup[g].map(function (x) { return '<a href="#/' + need + '/' + x.key + '" class="' + (x.key === cur.key ? 'active' : '') + '">' + icon(x.icon) + '<span>' + h(x.label) + '</span>' + (x.badge ? '<em class="nb">' + h(n(x.badge)) + '</em>' : '') + '</a>'; }).join(''); }).join('') + '</nav>' +
      '<div class="dash-user">' + avatar(s.user.name, '', 'sm') + '<div><strong>' + h(s.user.name) + '</strong><small>' + h(roleName) + ' · ' + h(s.user.id) + '</small></div></div>' +
      '<div class="dash-side-foot"><a class="btn btn-ghost btn-sm" href="#/">' + icon('globe') + T('ওয়েবসাইট', 'Website') + '</a><button class="btn btn-ghost btn-sm" data-logout>' + icon('logout') + T('লগআউট', 'Logout') + '</button></div></aside>' +
      '<div class="dash-scrim" id="scrim"></div>' +
      '<div class="dash-main"><header class="dash-top"><button class="btn-icon dash-menu" id="dmenu" aria-label="' + T('মেনু', 'Menu') + '">' + icon('menu') + '</button><h1>' + h(cur.label) + '</h1><div class="dash-top-actions">' + (DEMO ? '<span class="demo-pill">' + T('ডেমো', 'Demo') + '</span>' : '') + (settings().langSwitch !== false ? '<button class="lang-btn" data-lang type="button">' + (lang() === 'bn' ? 'EN' : 'বাং') + '</button>' : '') + '<button class="btn-icon" data-logout title="' + T('লগআউট', 'Logout') + '">' + icon('logout') + '</button></div></header>' +
      '<div class="dash-content" id="dc"><div class="boot"><span class="spin lg"></span></div></div></div></div>';
    setTitle(cur.label);
    $$('[data-logout]').forEach(function (b) { b.addEventListener('click', logout); });
    $$('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { state.lang = lang() === 'bn' ? 'en' : 'bn'; writeJSON(LS_LANG, state.lang); document.documentElement.lang = state.lang; render(); }); });
    var side = $('#side'), scrim = $('#scrim');
    $('#dmenu').addEventListener('click', function () { side.classList.add('open'); scrim.classList.add('show'); });
    scrim.addEventListener('click', function () { side.classList.remove('open'); scrim.classList.remove('show'); });
    window.scrollTo(0, 0);
    cur.render($('#dc'), r, s.user);
  }
  function logout() {
    var tok = state.session && state.session.token;
    if (tok) api('logout', {});
    setSession(null);
    state.dash = null;
    state.dirty = false;
    go('login');
  }
  function loadDash(action, force) {
    if (state.dash && state.dash._action === action && !force && Date.now() - state.dash._at < 60000) return Promise.resolve(state.dash);
    return api(action, {}).then(function (res) {
      if (res.ok) { res._action = action; res._at = Date.now(); state.dash = res; }
      return res;
    });
  }
  function errBox(el, res) { el.innerHTML = '<div class="card card-pad">' + empty(res.error || T('কিছু একটা সমস্যা হয়েছে', 'Something went wrong'), 'x') + '</div>'; }
  function kpi(ic, label, value, sub, tone) {
    return '<div class="kpi ' + (tone || '') + '"><span class="kpi-ic">' + icon(ic) + '</span><div><small>' + h(label) + '</small><strong>' + value + '</strong>' + (sub ? '<span>' + sub + '</span>' : '') + '</div></div>';
  }
  function dayLabel(d) {
    var m = { Saturday: ['শনিবার', 'Saturday'], Sunday: ['রবিবার', 'Sunday'], Monday: ['সোমবার', 'Monday'], Tuesday: ['মঙ্গলবার', 'Tuesday'], Wednesday: ['বুধবার', 'Wednesday'], Thursday: ['বৃহস্পতিবার', 'Thursday'], Friday: ['শুক্রবার', 'Friday'] }[d];
    return m ? T(m[0], m[1]) : d;
  }
  function todayName() { return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()]; }
  function fmtTime(t) {
    if (!t) return '';
    var m = String(t).match(/^(\d{1,2}):(\d{2})/);
    if (!m) return h(t);
    var hh = +m[1], ap = hh >= 12 ? T('অপরাহ্ন', 'PM') : T('পূর্বাহ্ন', 'AM');
    if (lang() === 'bn') return n((hh % 12 || 12) + ':' + m[2]);
    return (hh % 12 || 12) + ':' + m[2] + ' ' + ap;
  }
  function routineTable(rows, showClass) {
    if (!rows.length) return empty(T('রুটিন এখনো দেওয়া হয়নি', 'No routine yet'), 'clock');
    var days = EduCore.DAYS.filter(function (d) { return rows.some(function (r) { return r.day === d; }); });
    var today = todayName();
    return '<div class="routine">' + days.map(function (d) {
      var list = rows.filter(function (r) { return r.day === d; });
      return '<div class="rt-day' + (d === today ? ' today' : '') + '"><h4>' + h(dayLabel(d)) + (d === today ? ' <span class="badge badge-green">' + T('আজ', 'Today') + '</span>' : '') + '</h4>' + list.map(function (r) {
        return '<div class="rt-item"><span class="rt-time">' + fmtTime(r.start) + (r.end ? '–' + fmtTime(r.end) : '') + '</span><span class="rt-sub"><strong>' + h(r.subject) + '</strong><small>' + (showClass ? h(r.class) + (r.section ? ' (' + h(r.section) + ')' : '') + ' · ' : '') + (r.teacher && !showClass ? h(r.teacher) : '') + (r.room ? ' · ' + T('রুম', 'Room') + ' ' + n(r.room) : '') + '</small></span></div>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }
  function noticeCards(list) {
    if (!list.length) return empty(T('কোনো নোটিস নেই', 'No notices'), 'bell');
    return '<div class="notice-list">' + list.map(function (x, i) {
      var d = dayParts(x.date);
      return '<button type="button" class="notice-item" data-ni="' + i + '"><span class="nl-date"><b>' + d.d + '</b><small>' + h(d.m) + '</small></span><span class="nl-body"><span class="nl-title">' + h(x.title) + '</span><span class="nl-meta">' + (x.audience && x.audience.indexOf('class:') === 0 ? '<span class="badge badge-amber">' + T('শ্রেণি নোটিস', 'Class notice') + '</span>' : x.category ? '<span class="badge">' + h(x.category) + '</span>' : '') + (x.createdBy ? '<span>' + h(x.createdBy) + '</span>' : '') + '</span></span>' + icon('right', 'nl-go') + '</button>';
    }).join('') + '</div>';
  }
  function bindNoticeCards(root, list) {
    $$('[data-ni]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var x = list[+b.dataset.ni];
        modal({ title: x.title, focus: false, body: '<div class="meta-row"><span>' + icon('calendar') + fmtDate(x.date) + '</span></div><div class="prose">' + (md(x.body) || '') + '</div>' + (safeUrl(x.attachment) ? '<a class="attachment" href="' + h(safeUrl(x.attachment)) + '" target="_blank" rel="noopener">' + icon('file') + '<span><strong>' + T('সংযুক্ত ফাইল', 'Attached file') + '</strong></span>' + icon('ext') + '</a>' : '') });
      });
    });
  }
  function passwordView(el) {
    el.innerHTML = '<div class="card card-pad narrow-card"><h3>' + icon('key') + T('পাসওয়ার্ড পরিবর্তন', 'Change password') + '</h3><form class="form" id="pwf">' +
      '<label class="field"><span>' + T('বর্তমান পাসওয়ার্ড', 'Current password') + '</span><input type="password" name="old" required autocomplete="current-password"></label>' +
      '<label class="field"><span>' + T('নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'New password (min 6 characters)') + '</span><input type="password" name="nw" required minlength="6" autocomplete="new-password"></label>' +
      '<label class="field"><span>' + T('আবার নতুন পাসওয়ার্ড', 'Repeat new password') + '</span><input type="password" name="nw2" required minlength="6" autocomplete="new-password"></label>' +
      '<button class="btn btn-primary" type="submit">' + icon('check') + T('পরিবর্তন করুন', 'Update password') + '</button></form></div>';
    $('#pwf').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (f.elements['nw'].value !== f.elements['nw2'].value) return toast(T('নতুন পাসওয়ার্ড দুটো মেলেনি', 'New passwords do not match'), 'error');
      var btn = f.querySelector('button');
      busy(btn, true);
      api('changePassword', { oldPassword: f.elements['old'].value, newPassword: f.elements['nw'].value }).then(function (res) {
        busy(btn, false);
        if (!res.ok) return toast(res.error, 'error');
        f.reset();
        toast(T('পাসওয়ার্ড বদলানো হয়েছে', 'Password updated'), 'success');
      });
    });
  }

  /* ============================ STUDENT DASHBOARD ============================ */
  var StudentDash = {
    nav: function () {
      var st = settings();
      var items = [
        { key: 'home', icon: 'home', label: T('ড্যাশবোর্ড', 'Dashboard'), render: stHome },
        { key: 'results', icon: 'award', label: T('আমার ফলাফল', 'My results'), render: stResults },
        { key: 'routine', icon: 'clock', label: T('ক্লাস রুটিন', 'Class routine'), render: stRoutine }
      ];
      if (st.showAttendance !== false) items.push({ key: 'attendance', icon: 'clipboard', label: T('হাজিরা', 'Attendance'), render: stAttendance });
      if (st.showFees !== false) items.push({ key: 'fees', icon: 'wallet', label: T('বেতন ও ফি', 'Fees'), render: stFees });
      items.push({ key: 'notices', icon: 'bell', label: T('নোটিস', 'Notices'), render: stNotices });
      items.push({ key: 'profile', icon: 'user', label: T('আমার তথ্য', 'My profile'), render: stProfile });
      return items;
    }
  };
  function withDash(action, el, fn) {
    loadDash(action).then(function (d) { if (!el.isConnected) return; if (!d.ok) return errBox(el, d); fn(d); });
  }
  function stHome(el) {
    withDash('studentDash', el, function (d) {
      var p = d.profile, last = d.results[0];
      var att = d.attendance, fees = d.fees;
      var todayR = d.routine.filter(function (r) { return r.day === todayName(); });
      el.innerHTML = '<div class="welcome card">' + avatar(p.name, p.photo, 'lg') + '<div><small class="muted">' + T('আসসালামু আলাইকুম / শুভেচ্ছা', 'Welcome back') + '</small><h2>' + h(p.name) + '</h2><p class="muted">' + h(p.class) + (p.section ? ' · ' + T('শাখা', 'Section') + ' ' + h(p.section) + '' : '') + ' · ' + T('রোল', 'Roll') + ' ' + n(p.roll) + ' · ' + h(p.studentId) + '</p></div></div>' +
        '<div class="kpis">' +
        kpi('award', T('সর্বশেষ GPA', 'Latest GPA'), last ? n(Number(last.gpa).toFixed(2)) : '—', last ? h(last.exam.name) : T('ফল প্রকাশ হয়নি', 'No results yet'), 'green') +
        kpi('chart', T('মেধাক্রম', 'Merit position'), last && last.position ? n(last.position) + '<span class="muted">/' + n(last.outOf) + '</span>' : '—', last ? h(p.class) : '', 'blue') +
        (att ? kpi('clipboard', T('উপস্থিতি', 'Attendance'), att.rate != null ? n(att.rate) + '%' : '—', n(att.present) + ' ' + T('দিন উপস্থিত', 'days present'), 'amber') : '') +
        (fees ? kpi('wallet', T('বকেয়া', 'Due'), money(fees.totalDue), fees.totalDue > 0 ? T('পরিশোধ করুন', 'Please pay') : T('কোনো বকেয়া নেই', 'All clear'), fees.totalDue > 0 ? 'red' : 'green') : '') +
        '</div><div class="grid-2 dash-grid"><div class="card"><div class="card-head"><h3>' + icon('clock') + T('আজকের ক্লাস', "Today's classes") + '</h3><a class="link-more" href="#/student/routine">' + T('পুরো রুটিন', 'Full routine') + icon('right') + '</a></div><div class="card-pad">' +
        (todayR.length ? routineTable(todayR) : empty(T('আজ কোনো ক্লাস নেই', 'No classes today'), 'clock')) + '</div></div>' +
        '<div class="card"><div class="card-head"><h3>' + icon('bell') + T('নোটিস', 'Notices') + '</h3><a class="link-more" href="#/student/notices">' + T('সব', 'All') + icon('right') + '</a></div>' + noticeCards(d.notices.slice(0, 5)) + '</div></div>' +
        (d.classTeacher ? '<div class="card card-pad ct-card">' + avatar(d.classTeacher.name, d.classTeacher.photo) + '<div><small class="muted">' + T('শ্রেণি শিক্ষক', 'Class teacher') + '</small><strong>' + h(d.classTeacher.name) + '</strong><span class="muted small">' + h(d.classTeacher.designation) + '</span></div></div>' : '');
      bindNoticeCards(el, d.notices.slice(0, 5));
    });
  }
  function stResults(el, r) {
    withDash('studentDash', el, function (d) {
      if (!d.results.length) { el.innerHTML = '<div class="card card-pad">' + empty(T('এখনো কোনো পরীক্ষার ফল প্রকাশিত হয়নি', 'No results published yet'), 'award') + '</div>'; return; }
      var sel = r.params.exam || d.results[0].exam.id;
      el.innerHTML = '<div class="exam-tabs">' + d.results.map(function (x) {
        return '<a href="#/student/results?exam=' + h(x.exam.id) + '" class="exam-tab' + (x.exam.id === sel ? ' active' : '') + '"><strong>' + h(x.exam.name) + '</strong><span>GPA ' + n(Number(x.gpa).toFixed(2)) + ' · ' + h(x.grade) + '</span></a>';
      }).join('') + '</div>' + (d.results.length > 1 ? progressChart(d.results) : '') + '<div id="msbox"></div>';
      var res = d.results.filter(function (x) { return x.exam.id === sel; })[0] || d.results[0];
      $('#msbox', el).innerHTML = marksheet(res);
      bindPrint(el);
    });
  }
  function progressChart(results) {
    var list = results.slice().reverse();
    var max = Math.max.apply(null, list.map(function (x) { return x.gpa; }).concat([5]));
    return '<div class="card card-pad"><h3>' + icon('chart') + T('অগ্রগতি', 'Progress') + '</h3><div class="bars">' + list.map(function (x) {
      return '<div class="bar-col"><span class="bar-val">' + n(Number(x.gpa).toFixed(2)) + '</span><div class="bar" style="height:' + Math.max(6, x.gpa / max * 100) + '%"></div><small>' + h(x.exam.name.replace(/\s*\d{4}$/, '').replace(/\s*[০-৯]{4}$/, '')) + '</small></div>';
    }).join('') + '</div></div>';
  }
  function stRoutine(el) {
    withDash('studentDash', el, function (d) { el.innerHTML = '<div class="card card-pad">' + routineTable(d.routine) + '</div>' + (d.subjects.length ? '<div class="card"><div class="card-head"><h3>' + icon('book') + T('বিষয় ও শিক্ষক', 'Subjects & teachers') + '</h3></div><div class="table-wrap"><table class="tbl"><thead><tr><th class="l">' + T('বিষয়', 'Subject') + '</th><th>' + T('কোড', 'Code') + '</th><th class="l">' + T('শিক্ষক', 'Teacher') + '</th></tr></thead><tbody>' + d.subjects.map(function (s) { return '<tr><td class="l">' + h(s.name) + '</td><td>' + n(s.code) + '</td><td class="l">' + h(s.teacher) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : ''); });
  }
  function stAttendance(el) {
    withDash('studentDash', el, function (d) {
      var a = d.attendance;
      if (!a || !a.total) { el.innerHTML = '<div class="card card-pad">' + empty(T('এখনো হাজিরার তথ্য নেই', 'No attendance records yet'), 'clipboard') + '</div>'; return; }
      var lab = { P: T('উপস্থিত', 'Present'), A: T('অনুপস্থিত', 'Absent'), L: T('দেরি', 'Late') };
      el.innerHTML = '<div class="kpis">' + kpi('check', T('উপস্থিত', 'Present'), n(a.present), '', 'green') + kpi('x', T('অনুপস্থিত', 'Absent'), n(a.absent), '', 'red') + kpi('clock', T('দেরিতে', 'Late'), n(a.late), '', 'amber') + kpi('chart', T('উপস্থিতির হার', 'Attendance rate'), n(a.rate) + '%', n(a.total) + ' ' + T('দিন', 'days'), 'blue') + '</div>' +
        '<div class="card card-pad"><h3>' + T('সাম্প্রতিক হাজিরা', 'Recent attendance') + '</h3><div class="att-grid">' + a.recent.map(function (x) { var dp = dayParts(x.date); return '<div class="att-cell s-' + x.status + '" title="' + h(lab[x.status]) + '"><b>' + dp.d + '</b><small>' + h(dp.m) + '</small><span>' + h(lab[x.status]) + '</span></div>'; }).join('') + '</div></div>';
    });
  }
  function stFees(el) {
    withDash('studentDash', el, function (d) {
      var f = d.fees;
      if (!f || !f.items.length) { el.innerHTML = '<div class="card card-pad">' + empty(T('কোনো ফি-র তথ্য নেই', 'No fee records'), 'wallet') + '</div>'; return; }
      var lab = { paid: [T('পরিশোধিত', 'Paid'), 'badge-green'], partial: [T('আংশিক', 'Partial'), 'badge-amber'], due: [T('বকেয়া', 'Due'), 'badge-red'] };
      el.innerHTML = '<div class="kpis">' + kpi('wallet', T('মোট বকেয়া', 'Total due'), money(f.totalDue), '', f.totalDue ? 'red' : 'green') + kpi('check', T('মোট পরিশোধ', 'Total paid'), money(f.totalPaid), '', 'green') + '</div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th class="l">' + T('খাত', 'Item') + '</th><th>' + T('টাকা', 'Amount') + '</th><th>' + T('পরিশোধ', 'Paid') + '</th><th>' + T('বকেয়া', 'Due') + '</th><th>' + T('শেষ তারিখ', 'Due date') + '</th><th>' + T('অবস্থা', 'Status') + '</th></tr></thead><tbody>' +
        f.items.map(function (x) { return '<tr><td class="l">' + h(x.title) + (x.note ? '<br><small class="muted">' + h(x.note) + '</small>' : '') + '</td><td>' + money(x.amount) + '</td><td>' + money(x.paid) + '</td><td>' + money(x.due) + '</td><td>' + fmtDate(x.dueDate, { day: 'numeric', month: 'short' }) + '</td><td><span class="badge ' + lab[x.status][1] + '">' + lab[x.status][0] + '</span></td></tr>'; }).join('') +
        '</tbody></table></div></div><p class="muted small">' + T('বেতন পরিশোধের পর অফিস থেকে হালনাগাদ করা হয়। কোনো ভুল থাকলে অফিসে জানান।', 'Records are updated by the office after payment. Report any mistakes to the office.') + '</p>';
    });
  }
  function stNotices(el) {
    withDash('studentDash', el, function (d) { el.innerHTML = '<div class="card">' + noticeCards(d.notices) + '</div>'; bindNoticeCards(el, d.notices); });
  }
  function stProfile(el) {
    withDash('studentDash', el, function (d) {
      var p = d.profile;
      var rows = [[T('শিক্ষার্থী আইডি', 'Student ID'), p.studentId], [T('নাম', 'Name'), p.name], [T('শ্রেণি', 'Class'), p.class], [T('শাখা', 'Section'), p.section], [T('রোল', 'Roll'), n(p.roll)], [T('বিভাগ', 'Group'), p.group], [T('সেশন', 'Session'), n(p.session)], [T('জন্ম তারিখ', 'Date of birth'), fmtDate(p.dob)], [T('পিতার নাম', "Father's name"), p.fatherName], [T('মাতার নাম', "Mother's name"), p.motherName], [T('অভিভাবকের মোবাইল', 'Guardian phone'), p.guardianPhone], [T('ঠিকানা', 'Address'), p.address]];
      el.innerHTML = '<div class="grid-2 dash-grid"><div class="card card-pad"><div class="profile-top">' + avatar(p.name, p.photo, 'xl') + '<div><h2>' + h(p.name) + '</h2><span class="muted">' + h(p.class) + '</span></div></div><dl class="dl">' + rows.filter(function (x) { return str(x[1]); }).map(function (x) { return '<dt>' + h(x[0]) + '</dt><dd>' + h(x[1]) + '</dd>'; }).join('') + '</dl><p class="muted small">' + T('তথ্যে ভুল থাকলে অফিসে যোগাযোগ করুন।', 'Contact the office to correct any details.') + '</p></div><div id="pwbox"></div></div>';
      passwordView($('#pwbox'));
    });
  }

  /* ============================ TEACHER DASHBOARD ============================ */
  var TeacherDash = {
    nav: function () {
      var items = [
        { key: 'home', icon: 'home', label: T('ড্যাশবোর্ড', 'Dashboard'), render: tcHome },
        { key: 'marks', icon: 'edit', label: T('নম্বর এন্ট্রি', 'Marks entry'), render: function (el, r, u) { withDash('teacherDash', el, function (d) { marksEntryView(el, r, { exams: d.exams, subjects: d.subjects, base: 'teacher/marks' }); }); } },
        { key: 'results', icon: 'award', label: T('শ্রেণির ফলাফল', 'Class results'), render: function (el, r) { withDash('teacherDash', el, function (d) { classResultsView(el, r, { exams: d.exams, classes: d.classes.map(function (c) { return c.name; }), base: 'teacher/results' }); }); } }
      ];
      if (settings().showAttendance !== false) items.push({ key: 'attendance', icon: 'clipboard', label: T('হাজিরা', 'Attendance'), render: function (el, r) { withDash('teacherDash', el, function (d) { attendanceView(el, r, { classes: d.classes, base: 'teacher/attendance' }); }); } });
      items.push({ key: 'notice', icon: 'bell', label: T('শ্রেণি নোটিস', 'Class notices'), render: tcNotices });
      items.push({ key: 'routine', icon: 'clock', label: T('আমার রুটিন', 'My routine'), render: function (el) { withDash('teacherDash', el, function (d) { el.innerHTML = '<div class="card card-pad">' + routineTable(d.routine, true) + '</div>'; }); } });
      items.push({ key: 'profile', icon: 'user', label: T('আমার তথ্য', 'My profile'), render: tcProfile });
      return items;
    }
  };
  function tcHome(el) {
    withDash('teacherDash', el, function (d) {
      var p = d.profile;
      var todayR = d.routine.filter(function (r) { return r.day === todayName(); });
      var open = d.exams.filter(function (e) { return !e.locked && !e.published; });
      el.innerHTML = '<div class="welcome card">' + avatar(p.name, p.photo, 'lg') + '<div><small class="muted">' + T('শুভেচ্ছা', 'Welcome back') + '</small><h2>' + h(p.name) + '</h2><p class="muted">' + h(p.designation) + (p.subjects ? ' · ' + h(p.subjects) : '') + '</p></div></div>' +
        '<div class="kpis">' + kpi('layers', T('আমার শ্রেণি', 'My classes'), n(d.classes.length), '', 'blue') + kpi('book', T('বিষয়', 'Subjects'), n(d.subjects.filter(function (s) { return s.mine; }).length), '', 'green') + kpi('clock', T('আজকের ক্লাস', "Today's classes"), n(todayR.length), '', 'amber') + kpi('edit', T('নম্বর এন্ট্রি চলছে', 'Open for marks'), n(open.length), open[0] ? h(open[0].name) : '', 'red') + '</div>' +
        '<div class="grid-2 dash-grid"><div class="card"><div class="card-head"><h3>' + icon('layers') + T('আমার শ্রেণিগুলো', 'My classes') + '</h3></div><div class="list">' + (d.classes.length ? d.classes.map(function (c) { return '<div class="list-row"><span><strong>' + h(c.name) + '</strong><small>' + n(c.students) + ' ' + T('জন শিক্ষার্থী', 'students') + (c.sections ? ' · ' + T('শাখা', 'Sections') + ': ' + h(c.sections) : '') + '</small></span>' + (c.classTeacher ? '<span class="badge badge-green">' + T('শ্রেণি শিক্ষক', 'Class teacher') + '</span>' : '') + '</div>'; }).join('') : empty(T('আপনাকে এখনো কোনো শ্রেণি/বিষয় দেওয়া হয়নি', 'No classes assigned yet'), 'layers')) + '</div></div>' +
        '<div class="card"><div class="card-head"><h3>' + icon('clock') + T('আজকের রুটিন', "Today's routine") + '</h3></div><div class="card-pad">' + (todayR.length ? routineTable(todayR, true) : empty(T('আজ কোনো ক্লাস নেই', 'No classes today'), 'clock')) + '</div></div></div>' +
        '<div class="card"><div class="card-head"><h3>' + icon('bell') + T('শিক্ষকদের জন্য নোটিস', 'Notices for teachers') + '</h3></div>' + noticeCards(d.notices.slice(0, 6)) + '</div>';
      bindNoticeCards(el, d.notices.slice(0, 6));
    });
  }
  function tcNotices(el) {
    withDash('teacherDash', el, function (d) {
      el.innerHTML = '<div class="grid-2 dash-grid"><form class="card card-pad form" id="tnf"><h3>' + icon('plus') + T('শ্রেণিতে নোটিস দিন', 'Post a class notice') + '</h3>' +
        '<label class="field"><span>' + T('শ্রেণি', 'Class') + '</span><select name="class">' + d.classes.map(function (c) { return '<option>' + h(c.name) + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>' + T('শিরোনাম', 'Title') + '</span><input name="title" required maxlength="150"></label>' +
        '<label class="field"><span>' + T('বিস্তারিত', 'Details') + '</span><textarea name="body" rows="4"></textarea></label>' +
        '<button class="btn btn-primary" type="submit"' + (d.classes.length ? '' : ' disabled') + '>' + icon('check') + T('প্রকাশ করুন', 'Publish') + '</button><p class="muted small">' + T('নোটিসটি শুধু ঐ শ্রেণির শিক্ষার্থীরা তাদের ড্যাশবোর্ডে দেখবে।', 'Only students of that class will see it on their dashboard.') + '</p></form>' +
        '<div class="card"><div class="card-head"><h3>' + T('আমার দেওয়া নোটিস', 'My notices') + '</h3></div><div class="list">' + (d.myNotices.length ? d.myNotices.map(function (x) { return '<div class="list-row"><span><strong>' + h(x.title) + '</strong><small>' + h(String(x.audience).replace('class:', '')) + ' · ' + fmtDate(x.date) + '</small></span><button class="btn-icon danger" data-del="' + h(x.id) + '" data-cls="' + h(String(x.audience).replace('class:', '')) + '" title="' + T('মুছুন', 'Delete') + '">' + icon('trash') + '</button></div>'; }).join('') : empty(T('এখনো কোনো নোটিস দেননি', 'No notices yet'), 'bell')) + '</div></div></div>';
      $('#tnf').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target, btn = f.querySelector('button');
        busy(btn, true);
        api('teacherNotice', { notice: { class: f.elements['class'].value, title: f.elements['title'].value, body: f.elements['body'].value } }).then(function (res) {
          busy(btn, false);
          if (!res.ok) return toast(res.error, 'error');
          toast(T('নোটিস প্রকাশিত হয়েছে', 'Notice published'), 'success');
          loadDash('teacherDash', true).then(function () { tcNotices(el); });
        });
      });
      $$('[data-del]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          confirmBox(T('নোটিসটি মুছে ফেলবেন?', 'Delete this notice?'), T('মুছুন', 'Delete'), true).then(function (ok) {
            if (!ok) return;
            api('teacherNotice', { remove: true, notice: { id: b.dataset.del, class: b.dataset.cls } }).then(function (res) {
              if (!res.ok) return toast(res.error, 'error');
              loadDash('teacherDash', true).then(function () { tcNotices(el); });
            });
          });
        });
      });
    });
  }
  function tcProfile(el) {
    withDash('teacherDash', el, function (d) {
      var p = d.profile;
      var rows = [[T('শিক্ষক আইডি', 'Teacher ID'), p.teacherId], [T('পদবি', 'Designation'), p.designation], [T('বিভাগ', 'Department'), p.department], [T('বিষয়', 'Subjects'), p.subjects], [T('যোগ্যতা', 'Qualification'), p.qualification], [T('মোবাইল', 'Phone'), p.phone], [T('ইমেইল', 'Email'), p.email], [T('যোগদান', 'Joined'), fmtDate(p.joinDate)]];
      el.innerHTML = '<div class="grid-2 dash-grid"><div class="card card-pad"><div class="profile-top">' + avatar(p.name, p.photo, 'xl') + '<div><h2>' + h(p.name) + '</h2><span class="muted">' + h(p.designation) + '</span></div></div><dl class="dl">' + rows.filter(function (x) { return str(x[1]); }).map(function (x) { return '<dt>' + h(x[0]) + '</dt><dd>' + h(x[1]) + '</dd>'; }).join('') + '</dl></div><div id="pwbox"></div></div>';
      passwordView($('#pwbox'));
    });
  }

  /* ============================ SHARED: MARKS ENTRY ============================ */
  function marksEntryView(el, r, opt) {
    var exams = opt.exams, subjects = opt.subjects;
    var examId = r.params.exam || (exams.filter(function (e) { return !e.locked; })[0] || exams[0] || {}).id || '';
    var exam = exams.filter(function (e) { return e.id === examId; })[0];
    var subs = subjects.filter(function (s) { return !exam || !exam.class || s.class === exam.class; });
    var subjectId = r.params.subject || '';
    var classesOrdered = [];
    subs.forEach(function (s) { if (classesOrdered.indexOf(s.class) < 0) classesOrdered.push(s.class); });
    el.innerHTML = '<div class="card card-pad filters"><label class="field"><span>' + T('পরীক্ষা', 'Exam') + '</span><select id="mx">' + exams.map(function (e) { return '<option value="' + h(e.id) + '"' + (e.id === examId ? ' selected' : '') + '>' + h(e.name) + (e.locked ? ' 🔒' : '') + (e.class ? ' — ' + h(e.class) : '') + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + T('শ্রেণি ও বিষয়', 'Class & subject') + '</span><select id="ms"><option value="">' + T('— বেছে নিন —', '— Choose —') + '</option>' + classesOrdered.map(function (c) { return '<optgroup label="' + h(c) + '">' + subs.filter(function (s) { return s.class === c; }).map(function (s) { return '<option value="' + h(s.id) + '"' + (s.id === subjectId ? ' selected' : '') + '>' + h(s.name) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select></label></div><div id="mgrid"></div>';
    function nav() { var q = '?exam=' + encodeURIComponent($('#mx').value) + ($('#ms').value ? '&subject=' + encodeURIComponent($('#ms').value) : ''); state.dirty = false; location.hash = '#/' + opt.base + q; }
    $('#mx').addEventListener('change', function () { $('#ms').value = ''; nav(); });
    $('#ms').addEventListener('change', nav);
    if (!exams.length) { $('#mgrid').innerHTML = '<div class="card card-pad">' + empty(T('এখনো কোনো পরীক্ষা তৈরি করা হয়নি', 'No exams created yet'), 'award') + '</div>'; return; }
    if (!subjectId) { $('#mgrid').innerHTML = '<div class="card card-pad">' + empty(T('উপরে শ্রেণি ও বিষয় বেছে নিন', 'Choose a class and subject above'), 'edit') + '</div>'; return; }
    $('#mgrid').innerHTML = '<div class="boot"><span class="spin lg"></span></div>';
    api('marksSheet', { examId: examId, subjectId: subjectId }).then(function (d) {
      if (!d.ok) return errBox($('#mgrid'), d);
      drawMarksGrid($('#mgrid'), d, opt);
    });
  }
  function drawMarksGrid(box, d, opt) {
    var s = d.subject, locked = d.exam.locked && !(state.session.user.role === 'admin');
    var cols = [['written', T('লিখিত', 'Written'), s.writtenMax]];
    if (s.mcqMax > 0) cols.push(['mcq', 'MCQ', s.mcqMax]);
    if (s.practicalMax > 0) cols.push(['practical', T('ব্যবহারিক', 'Practical'), s.practicalMax]);
    var entered = d.rows.filter(function (x) { return x.written != null || x.mcq != null || x.practical != null || x.absent; }).length;
    box.innerHTML = '<div class="card"><div class="card-head wrap"><div><h3>' + h(s.name) + ' · ' + h(s.class) + '</h3><small class="muted">' + T('পূর্ণমান', 'Full marks') + ' ' + n(s.fullMarks) + (s.passMarks != null ? ' · ' + T('পাস', 'Pass') + ' ' + n(s.passMarks) : '') + ' · ' + T('এন্ট্রি হয়েছে', 'Entered') + ' ' + n(entered) + '/' + n(d.rows.length) + '</small></div>' +
      '<div class="head-actions">' + (locked ? '<span class="badge badge-red">' + icon('lock') + T('এন্ট্রি বন্ধ', 'Locked') + '</span>' : '<button class="btn btn-ghost btn-sm" id="paste">' + icon('clipboard') + T('Excel থেকে পেস্ট', 'Paste from Excel') + '</button>') + '</div></div>' +
      (d.rows.length ? '<div class="table-wrap"><table class="tbl marks-tbl"><thead><tr><th>' + T('রোল', 'Roll') + '</th><th class="l">' + T('নাম', 'Name') + '</th>' + cols.map(function (c) { return '<th>' + h(c[1]) + '<small>/' + n(c[2]) + '</small></th>'; }).join('') + '<th>' + T('মোট', 'Total') + '</th><th>' + T('অনুপস্থিত', 'Absent') + '</th><th class="l">' + T('মন্তব্য', 'Remarks') + '</th></tr></thead><tbody>' +
        d.rows.map(function (x, i) {
          return '<tr data-i="' + i + '"><td>' + n(x.roll) + (x.section ? '<small class="muted"> ' + h(x.section) + '</small>' : '') + '</td><td class="l">' + h(x.name) + '</td>' + cols.map(function (c, ci) { return '<td><input class="mk" data-f="' + c[0] + '" data-max="' + c[2] + '" data-r="' + i + '" data-c="' + ci + '" inputmode="decimal" value="' + (x[c[0]] == null ? '' : x[c[0]]) + '"' + (locked ? ' disabled' : '') + '></td>'; }).join('') + '<td class="tot"></td><td><input type="checkbox" class="ab"' + (x.absent ? ' checked' : '') + (locked ? ' disabled' : '') + '></td><td class="l"><input class="rm" value="' + h(x.remarks) + '"' + (locked ? ' disabled' : '') + ' maxlength="80"></td></tr>';
        }).join('') + '</tbody></table></div>' : empty(T('এই শ্রেণিতে কোনো শিক্ষার্থী নেই', 'No students in this class'), 'users')) +
      (locked || !d.rows.length ? '' : '<div class="sticky-save"><span class="muted small" id="mstate">' + T('Enter চাপলে নিচের ঘরে যাবে', 'Press Enter to move down') + '</span><button class="btn btn-primary" id="msave">' + icon('check') + T('সেভ করুন', 'Save marks') + '</button></div>') + '</div>';
    var tbody = box.querySelector('tbody');
    function rowTotal(tr) {
      var t = 0, any = false, bad = false;
      $$('.mk', tr).forEach(function (i) { var v = num(i.value); i.classList.toggle('bad', v !== null && (v < 0 || v > +i.dataset.max) || (str(i.value) !== '' && v === null)); if (i.classList.contains('bad')) bad = true; if (v !== null) { t += v; any = true; } });
      var cell = $('.tot', tr);
      var ab = $('.ab', tr).checked;
      cell.textContent = ab ? T('অনু.', 'Abs') : any ? n(Math.round(t * 100) / 100) : '';
      cell.className = 'tot' + (!ab && any && s.passMarks != null && t < s.passMarks ? ' low' : '');
      return !bad;
    }
    if (tbody) {
      $$('tr', tbody).forEach(rowTotal);
      tbody.addEventListener('input', function (e) { var tr = e.target.closest('tr'); if (tr) rowTotal(tr); state.dirty = true; var st = $('#mstate'); if (st) st.textContent = T('সেভ করা হয়নি', 'Unsaved changes'); });
      tbody.addEventListener('change', function (e) { if (e.target.classList.contains('ab')) { rowTotal(e.target.closest('tr')); state.dirty = true; } });
      tbody.addEventListener('keydown', function (e) {
        if (!e.target.classList.contains('mk')) return;
        if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          var rr = +e.target.dataset.r + (e.key === 'ArrowUp' ? -1 : 1), c = e.target.dataset.c;
          var next = tbody.querySelector('.mk[data-r="' + rr + '"][data-c="' + c + '"]');
          if (next) { next.focus(); next.select(); }
        }
      });
    }
    var saveBtn = $('#msave', box);
    if (saveBtn) saveBtn.addEventListener('click', function () {
      var ok = true;
      $$('tr', tbody).forEach(function (tr) { if (!rowTotal(tr)) ok = false; });
      if (!ok) return toast(T('লাল ঘরগুলোর নম্বর ঠিক করুন (সর্বোচ্চ নম্বরের বেশি হতে পারবে না)', 'Fix the red cells (marks cannot exceed the maximum)'), 'error');
      var rows = d.rows.map(function (x, i) {
        var tr = tbody.querySelector('tr[data-i="' + i + '"]');
        var o = { studentId: x.studentId, roll: x.roll, absent: $('.ab', tr).checked, remarks: $('.rm', tr).value };
        $$('.mk', tr).forEach(function (inp) { o[inp.dataset.f] = inp.value; });
        return o;
      });
      busy(saveBtn, true);
      api('saveMarks', { examId: d.exam.id, subjectId: s.id, rows: rows }).then(function (res) {
        busy(saveBtn, false);
        if (!res.ok) return toast(res.error, 'error');
        state.dirty = false;
        $('#mstate').textContent = T('সেভ হয়েছে ✓', 'Saved ✓');
        toast(n(res.saved) + T(' জনের নম্বর সেভ হয়েছে', ' rows saved'), 'success');
      });
    });
    var pasteBtn = $('#paste', box);
    if (pasteBtn) pasteBtn.addEventListener('click', function () {
      var m = modal({
        title: T('Excel/Sheet থেকে নম্বর পেস্ট', 'Paste marks from Excel/Sheets'),
        body: '<p class="muted small">' + T('প্রতি লাইনে: রোল, তারপর ', 'One line per student: roll, then ') + cols.map(function (c) { return h(c[1]); }).join(', ') + T(' (Excel থেকে কলামগুলো কপি করে এখানে পেস্ট করুন)', ' (copy the columns from Excel and paste here)') + '</p><textarea id="pt" rows="10" class="mono" placeholder="1\t55\t25\n2\t60\t27"></textarea>',
        foot: '<button class="btn btn-ghost" data-close>' + T('বাতিল', 'Cancel') + '</button><button class="btn btn-primary" id="pok">' + T('বসিয়ে দিন', 'Fill in') + '</button>'
      });
      $('#pok', m.el).addEventListener('click', function () {
        var lines = $('#pt', m.el).value.split(/\r?\n/), filled = 0, miss = [];
        lines.forEach(function (line) {
          var p = line.split(/\t|,|;/).map(function (x) { return x.trim(); });
          if (!p[0]) return;
          var roll = EduCore.util.toAsciiDigits(p[0]);
          var idx = -1;
          d.rows.forEach(function (x, i) { if (String(x.roll) === roll || String(x.studentId).toLowerCase() === roll.toLowerCase()) idx = i; });
          if (idx < 0) { miss.push(p[0]); return; }
          var tr = tbody.querySelector('tr[data-i="' + idx + '"]');
          cols.forEach(function (c, ci) { if (p[ci + 1] !== undefined) $('.mk[data-c="' + ci + '"]', tr).value = p[ci + 1]; });
          rowTotal(tr); filled++;
        });
        state.dirty = true;
        m.close();
        toast(n(filled) + T(' জনের নম্বর বসানো হয়েছে। এখন সেভ করুন।', ' rows filled. Now press Save.') + (miss.length ? T(' পাওয়া যায়নি: ', ' Not found: ') + miss.join(', ') : ''), miss.length ? 'error' : 'success');
      });
    });
  }

  /* ============================ SHARED: ATTENDANCE ============================ */
  function attendanceView(el, r, opt) {
    var classes = opt.classes;
    if (!classes.length) { el.innerHTML = '<div class="card card-pad">' + empty(T('আপনাকে এখনো কোনো শ্রেণি দেওয়া হয়নি', 'No classes assigned yet'), 'layers') + '</div>'; return; }
    var cls = r.params.class || classes[0].name;
    var c = classes.filter(function (x) { return x.name === cls; })[0] || classes[0];
    var secs = c.sections ? c.sections.split(',').map(function (x) { return x.trim(); }).filter(Boolean) : [];
    var sec = r.params.section != null ? r.params.section : (secs[0] || '');
    var date = r.params.date || todayISO();
    el.innerHTML = '<div class="card card-pad filters"><label class="field"><span>' + T('শ্রেণি', 'Class') + '</span><select id="ac">' + classes.map(function (x) { return '<option' + (x.name === c.name ? ' selected' : '') + '>' + h(x.name) + '</option>'; }).join('') + '</select></label>' +
      (secs.length ? '<label class="field"><span>' + T('শাখা', 'Section') + '</span><select id="as"><option value="">' + T('সব', 'All') + '</option>' + secs.map(function (x) { return '<option' + (x === sec ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + '</select></label>' : '') +
      '<label class="field"><span>' + T('তারিখ', 'Date') + '</span><input type="date" id="ad" value="' + h(date) + '" max="' + todayISO() + '"></label></div><div id="agrid"><div class="boot"><span class="spin lg"></span></div></div>';
    function nav() { state.dirty = false; location.hash = '#/' + opt.base + '?class=' + encodeURIComponent($('#ac').value) + '&section=' + encodeURIComponent($('#as') ? $('#as').value : '') + '&date=' + $('#ad').value; }
    $('#ac').addEventListener('change', function () { if ($('#as')) $('#as').value = ''; nav(); });
    if ($('#as')) $('#as').addEventListener('change', nav);
    $('#ad').addEventListener('change', nav);
    api('attendanceSheet', { class: c.name, section: sec, date: date }).then(function (d) {
      var box = $('#agrid');
      if (!d.ok) return errBox(box, d);
      var labels = { P: T('উপস্থিত', 'Present'), A: T('অনুপস্থিত', 'Absent'), L: T('দেরি', 'Late') };
      var marked = d.rows.filter(function (x) { return x.status; }).length;
      box.innerHTML = '<div class="card"><div class="card-head wrap"><div><h3>' + h(c.name) + (sec ? ' (' + h(sec) + ')' : '') + '</h3><small class="muted">' + fmtDate(d.date, { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + (marked ? T('হাজিরা নেওয়া হয়েছে', 'Already taken') + ' (' + n(marked) + ')' : T('এখনো নেওয়া হয়নি', 'Not taken yet')) + '</small></div><div class="head-actions"><button class="btn btn-ghost btn-sm" id="allp">' + icon('check') + T('সবাই উপস্থিত', 'All present') + '</button></div></div>' +
        (d.rows.length ? '<div class="att-list">' + d.rows.map(function (x, i) {
          var cur = x.status || '';
          return '<div class="att-row" data-i="' + i + '"><span class="att-roll">' + n(x.roll) + '</span><span class="att-name">' + h(x.name) + (x.section && !sec ? ' <small class="muted">' + h(x.section) + '</small>' : '') + '</span><span class="seg sm">' + ['P', 'L', 'A'].map(function (k) { return '<button type="button" data-s="' + k + '" class="s-' + k + (cur === k ? ' active' : '') + '">' + labels[k] + '</button>'; }).join('') + '</span></div>';
        }).join('') + '</div><div class="sticky-save"><span class="muted small" id="acount"></span><button class="btn btn-primary" id="asave">' + icon('check') + T('হাজিরা সেভ করুন', 'Save attendance') + '</button></div>' : empty(T('এই শ্রেণিতে কোনো শিক্ষার্থী নেই', 'No students'), 'users')) + '</div>';
      var status = d.rows.map(function (x) { return x.status || ''; });
      function count() {
        var c2 = { P: 0, A: 0, L: 0, '': 0 };
        status.forEach(function (s) { c2[s]++; });
        var el2 = $('#acount');
        if (el2) el2.textContent = T('উপস্থিত ', 'Present ') + n(c2.P) + ' · ' + T('দেরি ', 'Late ') + n(c2.L) + ' · ' + T('অনুপস্থিত ', 'Absent ') + n(c2.A) + (c2[''] ? ' · ' + T('বাকি ', 'Left ') + n(c2['']) : '');
      }
      count();
      $$('.att-row', box).forEach(function (row) {
        row.addEventListener('click', function (e) {
          var b = e.target.closest('button[data-s]'); if (!b) return;
          status[+row.dataset.i] = b.dataset.s;
          $$('button', row).forEach(function (x) { x.classList.toggle('active', x === b); });
          state.dirty = true; count();
        });
      });
      var allp = $('#allp');
      if (allp) allp.addEventListener('click', function () {
        status = status.map(function (s) { return s === 'A' || s === 'L' ? s : 'P'; });
        $$('.att-row', box).forEach(function (row, i) { $$('button', row).forEach(function (x) { x.classList.toggle('active', x.dataset.s === status[i]); }); });
        state.dirty = true; count();
      });
      var save = $('#asave');
      if (save) save.addEventListener('click', function () {
        if (status.some(function (s) { return !s; })) return toast(T('সবার হাজিরা দিন (বাকি আছে)', 'Mark everyone first'), 'error');
        busy(save, true);
        api('saveAttendance', { class: c.name, section: sec, date: d.date, rows: d.rows.map(function (x, i) { return { studentId: x.studentId, status: status[i] }; }) }).then(function (res) {
          busy(save, false);
          if (!res.ok) return toast(res.error, 'error');
          state.dirty = false;
          toast(T('হাজিরা সেভ হয়েছে', 'Attendance saved'), 'success');
        });
      });
    });
  }

  /* ============================ SHARED: CLASS RESULTS ============================ */
  function classResultsView(el, r, opt) {
    var exams = opt.exams, classes = opt.classes;
    if (!exams.length || !classes.length) { el.innerHTML = '<div class="card card-pad">' + empty(T('পরীক্ষা বা শ্রেণি নেই', 'No exams or classes yet'), 'award') + '</div>'; return; }
    var examId = r.params.exam || exams[0].id;
    var exam = exams.filter(function (e) { return e.id === examId; })[0] || exams[0];
    var okClasses = classes.filter(function (c) { return !exam.class || c === exam.class; });
    var cls = okClasses.indexOf(r.params.class) >= 0 ? r.params.class : okClasses[0];
    el.innerHTML = '<div class="card card-pad filters"><label class="field"><span>' + T('পরীক্ষা', 'Exam') + '</span><select id="rx">' + exams.map(function (e) { return '<option value="' + h(e.id) + '"' + (e.id === exam.id ? ' selected' : '') + '>' + h(e.name) + (e.published ? '' : ' (' + T('অপ্রকাশিত', 'unpublished') + ')') + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + T('শ্রেণি', 'Class') + '</span><select id="rc">' + okClasses.map(function (c) { return '<option' + (c === cls ? ' selected' : '') + '>' + h(c) + '</option>'; }).join('') + '</select></label></div><div id="rbox"><div class="boot"><span class="spin lg"></span></div></div>';
    function nav() { location.hash = '#/' + opt.base + '?exam=' + encodeURIComponent($('#rx').value) + '&class=' + encodeURIComponent($('#rc').value); }
    $('#rx').addEventListener('change', nav); $('#rc').addEventListener('change', nav);
    if (!cls) { $('#rbox').innerHTML = ''; return; }
    api('classResults', { examId: exam.id, class: cls }).then(function (d) {
      var box = $('#rbox');
      if (!d.ok) return errBox(box, d);
      var sm = d.summary;
      box.innerHTML = '<div class="kpis">' + kpi('users', T('পরীক্ষার্থী', 'Examinees'), n(sm.examinees), '', 'blue') + kpi('check', T('উত্তীর্ণ', 'Passed'), n(sm.passed), '', 'green') + kpi('x', T('অকৃতকার্য', 'Failed'), n(sm.failed), '', 'red') + kpi('chart', T('পাসের হার', 'Pass rate'), n(sm.passRate) + '%', Object.keys(sm.gradeCounts).map(function (g) { return h(g) + ': ' + n(sm.gradeCounts[g]); }).join(' · '), 'amber') + '</div>' +
        (d.results.length ? '<div class="card"><div class="card-head wrap"><h3>' + icon('award') + T('মেধাতালিকা ও টেবুলেশন শিট', 'Merit list & tabulation') + '</h3><div class="head-actions"><button class="btn btn-ghost btn-sm" id="rcsv">' + icon('download') + 'CSV</button><button class="btn btn-ghost btn-sm" id="rprint">' + icon('print') + T('প্রিন্ট', 'Print') + '</button><button class="btn btn-ghost btn-sm" id="rall">' + icon('file') + T('সব মার্কশিট প্রিন্ট', 'Print all mark sheets') + '</button></div></div>' +
          '<div class="table-wrap" id="tabu"><div class="print-only tabu-head"><h2>' + h(siteName()) + '</h2><p>' + h(d.exam.name) + ' · ' + h(d.class) + '</p></div><table class="tbl tabu"><thead><tr><th>' + T('মেধা', 'Pos') + '</th><th>' + T('রোল', 'Roll') + '</th><th class="l">' + T('নাম', 'Name') + '</th>' + d.subjects.map(function (s) { return '<th title="' + h(s.name) + '">' + h(s.name.length > 10 ? s.name.slice(0, 9) + '…' : s.name) + '</th>'; }).join('') + '<th>' + T('মোট', 'Total') + '</th><th>GPA</th><th>' + T('গ্রেড', 'Grade') + '</th></tr></thead><tbody>' +
          d.results.map(function (x, i) {
            return '<tr class="' + (x.passed ? '' : 'fail') + '" data-ri="' + i + '"><td><b>' + n(x.position) + '</b></td><td>' + n(x.roll) + '</td><td class="l"><a href="javascript:void 0" class="rlink">' + h(x.name) + '</a>' + (x.incomplete ? ' <span class="badge badge-amber" title="' + T('কিছু বিষয়ের নম্বর নেই', 'Some subjects missing') + '">' + n(x.incomplete) + '</span>' : '') + '</td>' + x.subjects.map(function (s) { return '<td class="' + (s.point === 0 && !s.optional ? 'f' : '') + '">' + (s.absent ? '—' : n(s.total)) + '<small>' + h(s.grade) + '</small></td>'; }).join('') + '<td><b>' + n(x.totalMarks) + '</b></td><td><b>' + n(Number(x.gpa).toFixed(2)) + '</b></td><td><b>' + h(x.grade) + '</b></td></tr>';
          }).join('') + '</tbody></table></div></div>' : '<div class="card card-pad">' + empty(T('এই শ্রেণির কারো নম্বর এখনো দেওয়া হয়নি', 'No marks entered for this class yet'), 'edit') + '</div>') +
        '<div id="allms" class="print-all"></div>';
      $$('[data-ri] .rlink', box).forEach(function (a) {
        a.addEventListener('click', function () {
          var x = d.results[+a.closest('tr').dataset.ri];
          var res = JSON.parse(JSON.stringify(x)); res.exam = d.exam;
          var m = modal({ title: x.name, size: 'lg', body: marksheet(res), focus: false });
          bindPrint(m.el);
        });
      });
      var csv = $('#rcsv');
      if (csv) csv.addEventListener('click', function () {
        var rows = [[T('মেধা', 'Position'), T('রোল', 'Roll'), T('আইডি', 'ID'), T('নাম', 'Name'), T('শাখা', 'Section')].concat(d.subjects.map(function (s) { return s.name; })).concat([T('মোট', 'Total'), 'GPA', T('গ্রেড', 'Grade'), T('ফল', 'Result')])];
        d.results.forEach(function (x) { rows.push([x.position, x.roll, x.studentId, x.name, x.section].concat(x.subjects.map(function (s) { return s.absent ? 'Abs' : s.total; })).concat([x.totalMarks, x.gpa, x.grade, x.passed ? 'Pass' : 'Fail'])); });
        downloadCSV(rows, 'result-' + d.class + '-' + d.exam.name + '.csv');
      });
      var pr = $('#rprint');
      if (pr) pr.addEventListener('click', function () { printEl($('#tabu')); });
      var all = $('#rall');
      if (all) all.addEventListener('click', function () {
        var box2 = $('#allms');
        box2.innerHTML = d.results.map(function (x) { var res = JSON.parse(JSON.stringify(x)); res.exam = d.exam; return '<div class="page-break">' + marksheet(res, { noPrint: true }) + '</div>'; }).join('');
        printEl(box2);
        setTimeout(function () { box2.innerHTML = ''; }, 1500);
      });
    });
  }

  function csvCell(v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function downloadCSV(rows, name) {
    var csv = '\ufeff' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name.replace(/[\\/:*?"<>|]+/g, '-');
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ============================ BOOT ============================ */
  function loadPublic(force) {
    return api('public', {}).then(function (res) {
      if (!res.ok) {
        if (!state.pub) $('#app').innerHTML = '<div class="boot err"><h2>' + T('সাইট লোড হয়নি', 'Could not load the site') + '</h2><p>' + h(res.error) + '</p><button class="btn btn-primary" type="button" data-reload>' + T('আবার চেষ্টা করুন', 'Try again') + '</button></div>';
        return;
      }
      var changed = JSON.stringify(res) !== JSON.stringify(state.pub);
      state.pub = res;
      writeJSON(LS_PUB, res);
      if (!state.lang) state.lang = res.settings.defaultLang || 'bn';
      if (res.settings.langSwitch === false) state.lang = res.settings.defaultLang || 'bn';
      document.documentElement.lang = state.lang;
      applyTheme(res.settings);
      var r = parseRoute();
      var busyForm = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if ((changed || force) && !busyForm && !state.dirty && (['student', 'teacher', 'admin'].indexOf(r.name) < 0 || force)) render();
    });
  }

  function boot() {
    state.lang = readJSON(LS_LANG);
    var cached = readJSON(LS_PUB);
    if (cached && cached.ok) {
      state.pub = cached;
      if (!state.lang) state.lang = cached.settings.defaultLang || 'bn';
      applyTheme(cached.settings);
    } else applyTheme({ primaryColor: CFG.PRIMARY_COLOR });
    document.documentElement.lang = state.lang || 'bn';
    if (DEMO && !readJSON('edusheet-demo-hint')) { writeJSON('edusheet-demo-hint', 1); }
    render();
    loadPublic();
    // প্রতি ৫ মিনিটে নতুন নোটিস/তথ্য
    setInterval(function () { if (!document.hidden) loadPublic(); }, 300000);
  }

  /* অন্য ফাইলের (admin.js) জন্য প্রকাশ */
  window.EduApp = {
    api: api, T: T, L: L, h: h, n: n, md: md, icon: icon, toast: toast, modal: modal, confirmBox: confirmBox, busy: busy, fmtDate: fmtDate, fmtDateTime: fmtDateTime,
    imgUrl: imgUrl, safeUrl: safeUrl, avatar: avatar, empty: empty, kpi: kpi, errBox: errBox, marksheet: marksheet, bindPrint: bindPrint, printEl: printEl,
    marksEntryView: marksEntryView, attendanceView: attendanceView, classResultsView: classResultsView, downloadCSV: downloadCSV,
    settings: settings, applyTheme: applyTheme, loadPublic: loadPublic, siteName: siteName, go: go, render: render, plain: plain,
    state: state, DEMO: DEMO, money: money, str: str, num: num, todayISO: todayISO
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
