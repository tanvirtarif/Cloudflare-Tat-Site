/**
 * Main Application Entry Point
 * Manages Login, Session Persistence, Role Routing (Admin vs Student), and Admin Preview Mode.
 */
(function () {
  const U = window.TMUtils;
  const Api = window.TMApi;

  let currentUser = null;
  let currentSettings = {};
  let currentTests = [];
  let currentMySubmissions = {};
  let adminPreviewingStudent = false;

  document.addEventListener('DOMContentLoaded', bootstrap);

  /* ---- TestMission পোর্টালের সাথে লগইন যুক্ত রাখা (একই সাইট, তাই localStorage দুই পোর্টালেই পড়া যায়) ---- */
  const TM = window.TM_CONFIG.TESTMISSION || {};

  /** এখানে লগইনের পর একই আইডি-পাসওয়ার্ডে TestMission পোর্টালেও লগইন করে রাখে; না মিললে কিছুই বদলায় না */
  async function linkTestMissionLogin(username, password) {
    if (!TM.API_URL || !TM.SESSION_KEY || !username || !password) return;
    try {
      const res = await fetch(TM.API_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'login', token: '', username, password })
      });
      const d = await res.json();
      if (d && d.success && d.token) {
        localStorage.setItem(TM.SESSION_KEY, JSON.stringify({ token: d.token, username: d.username, name: d.name, isAdmin: !!d.isAdmin }));
      }
    } catch (e) { /* TestMission সার্ভারে সমস্যা হলে শুধু অটো লগইন হবে না */ }
  }

  /** এখানে লগআউট করলে TestMission পোর্টাল থেকেও লগআউট */
  function logoutTestMission() {
    if (!TM.SESSION_KEY) return;
    try {
      const s = JSON.parse(localStorage.getItem(TM.SESSION_KEY) || 'null');
      if (s && s.token && TM.API_URL) {
        fetch(TM.API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'logout', token: s.token })
        }).catch(() => {});
      }
      localStorage.removeItem(TM.SESSION_KEY);
      if (TM.DRAFT_KEY) localStorage.removeItem(TM.DRAFT_KEY);
    } catch (e) {}
  }

  async function bootstrap() {
    bindGlobalEvents();
    updateDemoIndicators();

    const session = Api.getSession();
    if (!session || !session.auth) {
      showLogin();
      return;
    }

    try {
      const isAdmin = session.user && session.user.role === 'admin';
      const res = isAdmin ? await Api.getAdminData() : await Api.getDashboard();
      if (!res.ok) {
        if (res.code === 'UNAUTHORIZED') {
          Api.clearSession();
          showLogin();
          return;
        }
        throw new Error(res.error || 'ডেটা লোড করা যায়নি।');
      }
      enterPortal(res);
    } catch (err) {
      // Do NOT auto-logout on temporary network/offline issues; keep localStorage session intact
      document.getElementById('bootLoader').innerHTML = `
        <div class="card exam-locked-card" style="max-width:400px;margin:16px;">
          <h3>সংযোগে সাময়িক সমস্যা হয়েছে</h3>
          <p class="muted" style="margin-bottom:14px;">আপনার লগইন সেশন সংরক্ষিত আছে। ইন্টারনেট চেক করে আবার চেষ্টা করুন।</p>
          <div class="header-btn-group" style="justify-content:center;">
            <button type="button" class="btn btn-primary btn-sm" id="retryBootBtn">পুনরায় চেষ্টা করুন</button>
            <button type="button" class="btn btn-outline btn-sm" id="forceLoginBtn">লগআউট</button>
          </div>
        </div>
      `;
      document.getElementById('retryBootBtn').addEventListener('click', () => window.location.reload());
      document.getElementById('forceLoginBtn').addEventListener('click', () => {
        Api.clearSession();
        logoutTestMission();
        window.location.reload();
      });
    }
  }

  function bindGlobalEvents() {
    document.getElementById('loginForm').addEventListener('submit', handleLoginSubmit);

    const passInput = document.getElementById('loginPassword');
    const toggleBtn = document.getElementById('togglePasswordBtn');
    toggleBtn.addEventListener('click', () => {
      const isPass = passInput.type === 'password';
      passInput.type = isPass ? 'text' : 'password';
      toggleBtn.textContent = isPass ? 'Hide' : 'Show';
    });

    document.querySelectorAll('[data-fill-user]').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.getElementById('loginUsername').value = chip.dataset.fillUser;
        document.getElementById('loginPassword').value = chip.dataset.fillPass;
        document.getElementById('loginUsername').focus();
      });
    });

    // Universal modal close handlers (works for both Students and Admins)
    const closeModalClean = (modalEl) => {
      if (!modalEl || modalEl.classList.contains('hidden')) return;
      modalEl.classList.add('hidden');
      if (window.history.state && window.history.state.tmModal === modalEl.id) {
        window.history.back();
      }
    };

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModalClean(document.getElementById(btn.dataset.closeModal));
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModalClean(backdrop);
      });
    });

    // Global browser/phone Back button handler — keeps navigation inside the portal instead of exiting to browser home
    window.addEventListener('popstate', (event) => {
      const st = event.state || {};

      // 1. Close any open modal first
      const openModal = document.querySelector('.modal-backdrop:not(.hidden)');
      if (openModal && st.tmModal !== openModal.id) {
        openModal.classList.add('hidden');
        return;
      }

      // 2. Exit fullscreen PDF if active
      const fsWrap = document.getElementById('pdfFrameWrap');
      if (fsWrap && fsWrap.classList.contains('is-fullscreen') && !st.tmFullscreen) {
        fsWrap.classList.remove('is-fullscreen');
        const closeFs = document.getElementById('closeFullscreenPdfBtn');
        if (closeFs) closeFs.classList.add('hidden');
        document.body.style.overflow = '';
        return;
      }

      // 3. Delegate exam room / dashboard back transitions to TMStudent
      if (window.TMStudent && typeof window.TMStudent.handlePopState === 'function') {
        const handled = window.TMStudent.handlePopState(st);
        if (handled) return;
      }

      // 4. If admin was in student preview, return to admin panel cleanly
      if (currentUser && currentUser.role === 'admin' && adminPreviewingStudent && st.tmView !== 'admin-preview') {
        adminPreviewingStudent = false;
        applyRoleView();
      }
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
      window.TMStudent.stopTicker();
      Api.clearSession();
      logoutTestMission();
      currentUser = null;
      adminPreviewingStudent = false;
      document.getElementById('loginPassword').value = '';
      showLogin();
      U.showToast('Logout successful.');
    });

    document.getElementById('switchRoleViewBtn').addEventListener('click', () => {
      if (!currentUser || currentUser.role !== 'admin') return;
      adminPreviewingStudent = !adminPreviewingStudent;
      if (adminPreviewingStudent) {
        window.history.pushState({ tmView: 'admin-preview' }, '', '#preview');
      }
      applyRoleView();
    });
  }

  function updateDemoIndicators() {
    const demo = Api.isDemoMode();
    document.getElementById('demoNotice').classList.toggle('hidden', !demo);
    document.getElementById('headerModeBadge').classList.toggle('hidden', !demo);
  }

  function showLogin() {
    document.getElementById('bootLoader').classList.add('hidden');
    document.getElementById('portalView').classList.add('hidden');
    document.getElementById('loginView').classList.remove('hidden');
    document.getElementById('loginError').classList.add('hidden');
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    const errEl = document.getElementById('loginError');
    const btn = document.getElementById('loginSubmitBtn');

    errEl.classList.add('hidden');
    if (!username || !password) {
      errEl.textContent = 'Please enter correct Username & Password.';
      errEl.classList.remove('hidden');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Verifying...';

    try {
      const loginRes = await Api.login(username, password);
      if (!loginRes.ok) {
        throw new Error(loginRes.error || 'Sorry, Login failed.');
      }

      Api.saveSession({ username, password }, loginRes.user);
      if (!Api.isDemoMode()) linkTestMissionLogin(username, password); // অপেক্ষা না করে পেছনে চলবে

      if (loginRes.user.role === 'admin') {
        const adminRes = await Api.getAdminData();
        if (adminRes.ok) {
          enterPortal(adminRes);
          return;
        }
      }
      enterPortal(loginRes);
    } catch (err) {
      errEl.textContent = err.message || 'সার্ভারে সংযোগ করা যায়নি।';
      errEl.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Login';
    }
  }

  function enterPortal(data) {
    currentUser = data.user;
    currentSettings = data.settings || {};
    currentTests = data.tests || [];
    currentMySubmissions = data.mySubmissions || {};
    adminPreviewingStudent = false;

    applyBrandSettings(currentSettings);
    updateHeaderUserInfo(currentUser);

    document.getElementById('bootLoader').classList.add('hidden');
    document.getElementById('loginView').classList.add('hidden');
    document.getElementById('portalView').classList.remove('hidden');

    if (currentUser.role === 'admin') {
      window.TMAdmin.init(data, {
        onDataChanged: ({ tests, settings }) => {
          currentTests = tests;
          currentSettings = settings;
          applyBrandSettings(currentSettings);
          window.TMStudent.updateData(currentUser, currentSettings, currentTests, currentMySubmissions);
        },
        onPreviewTest: (testId) => {
          adminPreviewingStudent = true;
          window.history.pushState({ tmView: 'admin-preview' }, '', '#preview');
          applyRoleView();
          window.TMStudent.openExamRoom(testId);
        }
      });
    }

    // Seed base portal history state so Back button never accidentally leaves the app from the dashboard
    if (!window.history.state || !window.history.state.tmView) {
      window.history.replaceState({ tmView: 'dashboard' }, '', '#dashboard');
    }

    window.TMStudent.init(currentUser, currentSettings, currentTests, currentMySubmissions);
    applyRoleView();
  }

  function applyBrandSettings(settings) {
    const rawSub = (settings && settings.subtitle) || 'ProjectConsistency × Finishers byTanvirTarif';
    const cleanCredit = rawSub.replace(/^\((.*)\)$/, '$1').trim() || 'ProjectConsistency × Finishers byTanvirTarif';
    document.title = 'Test Mission — DU B Final Model Test Portal';
    document.getElementById('loginCourseTitle').textContent = 'Test Mission';
    document.getElementById('loginCourseSubtitle').textContent = cleanCredit;
    document.getElementById('headerCourseTitle').textContent = 'Test Mission';
    document.getElementById('headerCourseSubtitle').textContent = cleanCredit;
  }

  function updateHeaderUserInfo(user) {
    document.getElementById('userPillName').textContent = user.name || user.username;
    document.getElementById('userPillMeta').textContent =
      user.role === 'admin'
        ? 'ADMIN'
        : [user.roll ? `Code: ${user.roll}` : '', user.serial ? `SL: ${user.serial}` : ''].filter(Boolean).join(' • ') || user.username;
  }

  function applyRoleView() {
    const isAdmin = currentUser && currentUser.role === 'admin';
    const switchBtn = document.getElementById('switchRoleViewBtn');
    const adminArea = document.getElementById('adminArea');
    const studentArea = document.getElementById('studentArea');

    if (isAdmin) {
      switchBtn.classList.remove('hidden');
      if (adminPreviewingStudent) {
        switchBtn.textContent = '← এডমিন প্যানেলে ফিরুন';
        adminArea.classList.add('hidden');
        studentArea.classList.remove('hidden');
        window.TMStudent.updateData(currentUser, currentSettings, currentTests, currentMySubmissions);
      } else {
        switchBtn.textContent = 'স্টুডেন্ট প্রিভিউ';
        studentArea.classList.add('hidden');
        adminArea.classList.remove('hidden');
      }
    } else {
      switchBtn.classList.add('hidden');
      adminArea.classList.add('hidden');
      studentArea.classList.remove('hidden');
    }
  }
})();
