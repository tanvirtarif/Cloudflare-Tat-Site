(function () {
  'use strict';

  var root = document.documentElement;
  var EMAIL = 'withtanvirtarif@gmail.com';

  var TEXT = {
    bn: {
      langBtn: 'EN',
      langLabel: 'Switch to English',
      errName: 'আপনার নাম লিখুন।',
      errMsg: 'বার্তার ঘরে কিছু লিখুন।',
      subject: 'ওয়েবসাইট থেকে বার্তা'
    },
    en: {
      langBtn: 'বাংলা',
      langLabel: 'বাংলায় দেখুন',
      errName: 'Enter your name.',
      errMsg: 'Write a message.',
      subject: 'Message from the website'
    }
  };

  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }

  /* ---------- Language (home page only) ---------- */
  var langBtn = document.getElementById('langBtn');
  if (langBtn) {
    var titles = { bn: langBtn.getAttribute('data-title-bn'), en: langBtn.getAttribute('data-title-en') };
    var applyLang = function (lang) {
      var t = TEXT[lang];
      root.lang = lang;
      if (titles[lang]) document.title = titles[lang];
      langBtn.textContent = t.langBtn;
      langBtn.setAttribute('aria-label', t.langLabel);
      langBtn.setAttribute('lang', lang === 'bn' ? 'en' : 'bn');
      document.querySelectorAll('option[data-bn]').forEach(function (o) {
        o.textContent = o.getAttribute('data-' + lang);
      });
    };
    langBtn.addEventListener('click', function () {
      var next = root.lang === 'bn' ? 'en' : 'bn';
      applyLang(next);
      store('lang', next);
    });
    applyLang(root.lang === 'en' ? 'en' : 'bn');
  } else {
    root.lang = 'bn';
  }

  /* ---------- Theme ---------- */
  var themeBtn = document.getElementById('themeBtn');
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  function isDark() {
    return root.dataset.theme ? root.dataset.theme === 'dark' : media.matches;
  }
  if (themeBtn) {
    var syncThemeBtn = function () { themeBtn.setAttribute('aria-pressed', String(isDark())); };
    themeBtn.addEventListener('click', function () {
      root.dataset.theme = isDark() ? 'light' : 'dark';
      store('theme', root.dataset.theme);
      syncThemeBtn();
    });
    if (media.addEventListener) media.addEventListener('change', syncThemeBtn);
    syncThemeBtn();
  }

  /* ---------- Header: compact on scroll ---------- */
  var bar = document.getElementById('bar');
  if (bar) {
    var onScroll = function () { bar.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Mobile menu ---------- */
  var menu = document.getElementById('menu');
  var menuBtn = document.getElementById('menuBtn');
  if (menu && menuBtn) {
    var setMenu = function (open) {
      menu.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
    };
    menuBtn.addEventListener('click', function () {
      setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) {
        setMenu(false);
        menuBtn.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (menu.classList.contains('is-open') && bar && !bar.contains(e.target)) setMenu(false);
    });
  }

  /* ---------- Active menu link and soft reveal ---------- */
  if ('IntersectionObserver' in window) {
    if (menu) {
      var links = {};
      menu.querySelectorAll('a[href^="#"]').forEach(function (a) {
        links[a.getAttribute('href').slice(1)] = a;
      });
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var a = links[entry.target.id];
          if (a && entry.isIntersecting) {
            Object.keys(links).forEach(function (k) { links[k].classList.remove('is-active'); });
            a.classList.add('is-active');
          }
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      Object.keys(links).forEach(function (id) {
        var el = document.getElementById(id);
        if (el) spy.observe(el);
      });
    }

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      var reveal = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            reveal.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px' });
      document.querySelectorAll('.section__head, .topic, .feature, .card, .about__story, .about__path, .item, .follow, .contact__intro, .form, .feat, .plan, .step, .syl, .problem, .band, .mentor, .proof, .post-card')
        .forEach(function (el) {
          el.classList.add('reveal');
          reveal.observe(el);
        });
    }
  }

  /* ---------- Contact form: opens the visitor's email app ---------- */
  var form = document.getElementById('contactForm');
  var error = document.getElementById('formError');
  if (form && error) {
    var showError = function (text, field) {
      error.textContent = text;
      error.hidden = false;
      field.focus();
    };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = TEXT[root.lang] || TEXT.bn;
      var f = form.elements;
      var name = f['name'].value.trim().slice(0, 120);
      var msg = f['message'].value.trim().slice(0, 4000);
      var topic = f['topic'].value;

      if (!name) { return showError(t.errName, f['name']); }
      if (!msg) { return showError(t.errMsg, f['message']); }
      error.hidden = true;

      var body = msg + '\n\n' + name;
      window.location.href = 'mailto:' + EMAIL +
        '?subject=' + encodeURIComponent(t.subject + ': ' + topic) +
        '&body=' + encodeURIComponent(body);
    });
  }

  /* ---------- Year in footer ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    var y = String(new Date().getFullYear());
    el.textContent = el.getAttribute('data-year') === 'bn'
      ? y.replace(/[0-9]/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; })
      : y;
  });
})();
