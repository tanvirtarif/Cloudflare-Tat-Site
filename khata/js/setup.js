/* First run only: while no admin exists, the login card offers "create the admin account".
   The kh-admin edge function accepts this exactly once; after that the form never shows again. */
(function () {
  'use strict';
  if (localStorage.getItem(window.DH_API.tokenKey)) return;
  var card = document.getElementById('loginForm');
  if (!card) return;
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text) e.textContent = text;
    return e;
  }
  window.DH_API.call('setupStatus').then(function (s) {
    if (!s || !s.needsSetup) return;
    var keep = card.querySelectorAll('.seal, .wordmark');
    var form = el('form', { id: 'setupForm', 'class': 'login-card', autocomplete: 'off' });
    keep.forEach(function (k) { form.appendChild(k.cloneNode(true)); });
    form.appendChild(el('p', { 'class': 'tagline' }, 'প্রথমবার চালু করা'));
    form.appendChild(el('p', { 'class': 'setup-note' }, 'আপনার অ্যাডমিন অ্যাকাউন্ট বানান। এটা একবারই করা যায়; পরে অন্য ইউজার অ্যাডমিন প্যানেল থেকে যোগ করবেন।'));
    var fields = [
      ['suName', 'আপনার নাম', 'text', 'name', 60],
      ['suUser', 'ইউজারনেম (ছোট হাতের ইংরেজি, সংখ্যা বা _)', 'text', 'username', 30],
      ['suPass', 'পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)', 'password', 'new-password', 72],
      ['suPass2', 'পাসওয়ার্ড আবার লিখুন', 'password', 'new-password', 72]
    ];
    fields.forEach(function (f) {
      form.appendChild(el('label', { 'class': 'field-label', 'for': f[0] }, f[1]));
      var i = el('input', { id: f[0], 'class': 'input', type: f[2], autocomplete: f[3], maxlength: String(f[4]), autocapitalize: 'none', spellcheck: 'false' });
      if (f[0] !== 'suName') i.required = true;
      form.appendChild(i);
    });
    var btn = el('button', { 'class': 'btn primary wide', type: 'submit' }, 'অ্যাডমিন অ্যাকাউন্ট বানান');
    form.appendChild(btn);
    var errP = el('p', { 'class': 'err', role: 'alert' });
    form.appendChild(errP);
    card.classList.add('hidden');
    card.parentNode.insertBefore(form, card);
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      errP.textContent = '';
      var u = document.getElementById('suUser').value.trim().toLowerCase();
      var p1 = document.getElementById('suPass').value, p2 = document.getElementById('suPass2').value;
      if (!/^[a-z0-9_]{3,30}$/.test(u)) { errP.textContent = 'ইউজারনেম: ৩-৩০ অক্ষর, ছোট হাতের ইংরেজি, সংখ্যা বা _'; return; }
      if (p1.length < 8) { errP.textContent = 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে'; return; }
      if (p1 !== p2) { errP.textContent = 'দুটো পাসওয়ার্ড মিলছে না'; return; }
      btn.disabled = true;
      try {
        await window.DH_API.call('setupAdmin', { username: u, password: p1, displayName: document.getElementById('suName').value.trim() });
        form.remove();
        card.classList.remove('hidden');
        document.getElementById('lgUser').value = u;
        document.getElementById('lgPass').value = p1;
        if (card.requestSubmit) card.requestSubmit(); else card.querySelector('button[type=submit]').click();
      } catch (e) {
        errP.textContent = e.message || String(e);
        btn.disabled = false;
      }
    });
  }).catch(function () {});
})();
