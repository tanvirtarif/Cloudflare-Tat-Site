/**
 * Unified Data, Auth & File Upload API Client
 * - Single combined Question PDF per Model Test (`questionDriveUrl`)
 * - Separate MCQ and Written paper uploads into dedicated Drive folders (MCQ / Written)
 * - Strict backend enforcement: Written paper can only be submitted after MCQ submission succeeds
 */
window.TMApi = (function () {
  const KEYS = window.TM_CONFIG.STORAGE_KEYS;
  const U = window.TMUtils;

  function getApiUrl() {
    const override = localStorage.getItem(KEYS.API_OVERRIDE);
    if (override && override.trim()) return override.trim();
    return (window.TM_CONFIG.API_URL || '').trim();
  }

  function isDemoMode() {
    return !getApiUrl();
  }

  function setApiOverride(url) {
    const clean = (url || '').trim();
    if (clean) localStorage.setItem(KEYS.API_OVERRIDE, clean);
    else localStorage.removeItem(KEYS.API_OVERRIDE);
  }

  function saveSession(auth, user) {
    localStorage.setItem(KEYS.SESSION, JSON.stringify({ auth, user }));
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(KEYS.SESSION);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearSession() {
    localStorage.removeItem(KEYS.SESSION);
    sessionStorage.removeItem(KEYS.SESSION);
  }

  /* ==================== DEMO DATABASE ==================== */

  function createDefaultDemoDb() {
    const samplePdf = 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf';
    const tests = [
      { id: 'du-iba', code: 'DU IBA', title: 'DU IBA Admission Exam', examDate: '2026-12-05', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'milestone' },
      { id: 'fmt-01', code: 'FMT 01', title: 'Final Model Test 01', examDate: '2026-12-06', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: samplePdf, solutionDriveUrl: samplePdf, mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'fmt-02', code: 'FMT 02', title: 'Final Model Test 02', examDate: '2026-12-07', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'fmt-03', code: 'FMT 03', title: 'Final Model Test 03', examDate: '2026-12-08', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'fmt-04', code: 'FMT 04', title: 'Final Model Test 04', examDate: '2026-12-09', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'fmt-05', code: 'FMT 05', title: 'Final Model Test 05', examDate: '2026-12-10', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'du-a', code: 'DU A', title: 'DU A Unit Admission Exam', examDate: '2026-12-12', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'milestone' },
      { id: 'fmt-06', code: 'FMT 06', title: 'Final Model Test 06', examDate: '2026-12-13', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'fmt-07', code: 'FMT 07', title: 'Final Model Test 07', examDate: '2026-12-14', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'fmt-08', code: 'FMT 08', title: 'Final Model Test 08', examDate: '2026-12-15', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'fmt-09', code: 'FMT 09', title: 'Final Model Test 09', examDate: '2026-12-16', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'fmt-10', code: 'FMT 10', title: 'Final Model Test 10', examDate: '2026-12-17', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'model_test' },
      { id: 'du-b', code: 'DU B', title: 'DU B Unit Final Admission Exam', examDate: '2026-12-19', startTime: '11:00', mcqDuration: 45, writtenDuration: 45, questionDriveUrl: '', solutionDriveUrl: '', mcqFolderId: '', writtenFolderId: '', keepViewableAfter: true, active: true, category: 'milestone' }
    ];

    return {
      settings: {
        courseTitle: 'TestMission DU B Final Model Test',
        subtitle: '(ProjectConsistency × Finishers byTanvirTarif)',
        telegramUrl: 'https://t.me/',
        classroomUrl: 'https://classroom.google.com/',
        submissionsRootFolderId: '',
        notice: 'সকাল ১০:৫০-এ আসন গ্রহণ ও ১০:৫৫-এ OMR পূরণ শুরু করুন। ঠিক সকাল ১১:০০টায় ৯০ মিনিটের পরীক্ষা শুরু হবে।'
      },
      users: [
        { username: 'admin', password: 'admin123', name: 'Tanvir Tarif (Admin)', roll: 'ADMIN', serial: '000', status: 'active' },
        { username: 'du101', password: '123456', name: 'তানভীর আহমেদ', roll: '1001', serial: 'S-01', status: 'active' },
        { username: 'du102', password: '123456', name: 'নুসরাত জাহান', roll: '1002', serial: 'S-02', status: 'active' },
        { username: 'du103', password: '123456', name: 'মাহমুদুল হাসান', roll: '1003', serial: 'S-03', status: 'active' }
      ],
      tests,
      submissions: []
    };
  }

  function loadDemoDb() {
    try {
      const raw = localStorage.getItem(KEYS.DEMO_DB);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.submissions)) parsed.submissions = [];
        return parsed;
      }
    } catch {
      // ignore
    }
    const fresh = createDefaultDemoDb();
    localStorage.setItem(KEYS.DEMO_DB, JSON.stringify(fresh));
    return fresh;
  }

  function saveDemoDb(db) {
    localStorage.setItem(KEYS.DEMO_DB, JSON.stringify(db));
  }

  function resetDemoDb() {
    const fresh = createDefaultDemoDb();
    saveDemoDb(fresh);
    return fresh;
  }

  function formatUsersWithRoles(users) {
    return users.map((u, idx) => ({
      ...u,
      role: idx === 0 ? 'admin' : 'student',
      status: idx === 0 ? 'active' : (u.status || 'active')
    }));
  }

  function buildDemoUserSubsMap(db, username) {
    const target = String(username || '').toLowerCase();
    const map = {};
    (db.submissions || []).forEach((s) => {
      if (s.username.toLowerCase() !== target) return;
      if (!map[s.testId]) map[s.testId] = {};
      if (!map[s.testId][s.part]) map[s.testId][s.part] = s;
    });
    return map;
  }

  function filterDemoTestsForUser(db, user, subsMap) {
    if (user.role === 'admin') return db.tests;
    const subs = subsMap || {};
    const now = U.nowMs();
    return db.tests
      .filter((t) => t.active !== false)
      .map((t) => {
        if (t.category === 'milestone') return { ...t, questionDriveUrl: '', solutionDriveUrl: '' };
        const st = U.getTestState(t, now);
        const isEnded = st.phase === 'ended';
        const isArchive = isEnded && t.keepViewableAfter;
        const canSeePdf = (st.phase !== 'upcoming' && !isEnded) || isArchive;
        const hasWrittenSub = Boolean(subs[t.id] && subs[t.id].written);
        const canSeeSolution = hasWrittenSub || isEnded;
        return {
          ...t,
          questionDriveUrl: canSeePdf ? (t.questionDriveUrl || t.mcqDriveUrl || '') : '',
          solutionDriveUrl: canSeeSolution ? (t.solutionDriveUrl || '') : ''
        };
      });
  }

  function handleDemoRequest(payload) {
    const db = loadDemoDb();
    const action = payload.action;

    const findAuthUser = (uname, pass) => {
      if (!uname || !pass) return null;
      const target = String(uname).trim().toLowerCase();
      const idx = db.users.findIndex(
        (u) => u.username.trim().toLowerCase() === target && String(u.password) === String(pass).trim()
      );
      if (idx === -1) return null;
      const u = db.users[idx];
      if (idx > 0 && u.status === 'inactive') {
        throw new Error('আপনার অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে। এডমিনের সাথে যোগাযোগ করুন।');
      }
      return {
        username: u.username,
        name: u.name,
        roll: u.roll,
        serial: u.serial,
        status: idx === 0 ? 'active' : u.status,
        role: idx === 0 ? 'admin' : 'student'
      };
    };

    try {
      if (action === 'login') {
        const user = findAuthUser(payload.username, payload.password);
        if (!user) return { ok: false, error: 'ইউজারনেইম অথবা পাসওয়ার্ড সঠিক নয়।' };
        const subsMap = buildDemoUserSubsMap(db, user.username);
        return {
          ok: true,
          serverTime: new Date().toISOString(),
          user,
          settings: db.settings,
          tests: filterDemoTestsForUser(db, user, subsMap),
          mySubmissions: subsMap
        };
      }

      const authUser = findAuthUser(payload.auth && payload.auth.username, payload.auth && payload.auth.password);
      if (!authUser) {
        return { ok: false, error: 'সেশন মেয়াদ শেষ হয়েছে। অনুগ্রহ করে পুনরায় লগইন করুন।', code: 'UNAUTHORIZED' };
      }

      if (action === 'getDashboard') {
        const subsMap = buildDemoUserSubsMap(db, authUser.username);
        return {
          ok: true,
          serverTime: new Date().toISOString(),
          user: authUser,
          settings: db.settings,
          tests: filterDemoTestsForUser(db, authUser, subsMap),
          mySubmissions: subsMap
        };
      }

      if (action === 'submitPaper') {
        const test = db.tests.find((t) => t.id === payload.testId);
        if (!test || test.category === 'milestone') return { ok: false, error: 'মডেল টেস্টটি পাওয়া যায়নি।' };
        const part = String(payload.part || '').toLowerCase();
        if (part !== 'mcq' && part !== 'written') return { ok: false, error: 'অবৈধ অংশ।' };

        const st = U.getTestState(test, U.nowMs());
        const existingSubs = buildDemoUserSubsMap(db, authUser.username);

        // Strict One-Time Submission Rule
        if (existingSubs[test.id] && existingSubs[test.id][part]) {
          return {
            ok: false,
            error: 'আপনি ইতিমধ্যেই এই অংশের উত্তরপত্র সাবমিট করেছেন। একবার সাবমিট করার পর আর পুনরায় আপলোড করা যাবে না।'
          };
        }

        if (authUser.role !== 'admin') {
          if (st.phase === 'upcoming') return { ok: false, error: 'পরীক্ষা এখনো শুরু হয়নি।' };
          if (part === 'mcq' && st.mcqRemainingMs <= 0) {
            return { ok: false, error: 'MCQ উত্তরপত্র সাবমিট করার ৪৫ মিনিট সময় শেষ হয়ে গেছে।' };
          }
          if (part === 'written') {
            if (st.phase === 'mcq' && (!existingSubs[test.id] || !existingSubs[test.id].mcq)) {
              return { ok: false, error: 'MCQ-এর সময় শেষ হওয়ার আগে Written সাবমিট করতে প্রথমে MCQ উত্তরপত্র সাবমিট করুন।' };
            }
            if (st.phase === 'ended') {
              return { ok: false, error: 'Written PDF সাবমিশনের চূড়ান্ত সময় শেষ হয়ে গেছে।' };
            }
          }
        }

        const extMatch = String(payload.fileName || '').match(/\.[a-zA-Z0-9]+$/);
        const ext = extMatch ? extMatch[0].toLowerCase() : '.pdf';
        const partTag = part === 'mcq' ? 'MCQ' : 'Written';
        const cleanName = U.buildSuggestedPdfName(authUser, test).replace(/\.pdf$/i, ext);
        const folderPath = `TestMission_DU_B_Submissions / ${test.code} / ${partTag}`;
        const dataPreviewUrl = payload.base64Data
          ? `data:${payload.mimeType || 'application/pdf'};base64,${payload.base64Data}`
          : '';

        const rec = {
          submissionId: `SUB-${Date.now()}`,
          submittedAt: new Date().toISOString(),
          testId: test.id,
          testCode: test.code,
          username: authUser.username,
          name: authUser.name,
          roll: authUser.roll,
          serial: authUser.serial,
          part,
          fileName: cleanName,
          fileId: `demo-${Date.now()}`,
          fileUrl: dataPreviewUrl,
          folderUrl: '',
          folderPath,
          fileSizeKb: Math.max(1, Math.round((String(payload.base64Data || '').length * 0.75) / 1024))
        };

        db.submissions.unshift(rec);
        saveDemoDb(db);
        const updatedSubs = buildDemoUserSubsMap(db, authUser.username);

        return {
          ok: true,
          serverTime: new Date().toISOString(),
          submission: rec,
          mySubmissions: updatedSubs,
          tests: filterDemoTestsForUser(db, authUser, updatedSubs)
        };
      }

      if (authUser.role !== 'admin') {
        return { ok: false, error: 'শুধুমাত্র এডমিনের জন্য সংরক্ষিত।', code: 'FORBIDDEN' };
      }

      if (action === 'getAdminData') {
        return {
          ok: true,
          serverTime: new Date().toISOString(),
          user: authUser,
          settings: db.settings,
          tests: db.tests,
          users: formatUsersWithRoles(db.users),
          submissions: db.submissions,
          mySubmissions: buildDemoUserSubsMap(db, authUser.username),
          rootFolderUrl: ''
        };
      }

      if (action === 'getSubmissions') {
        return { ok: true, submissions: db.submissions, rootFolderUrl: '' };
      }

      if (action === 'saveTest') {
        const t = payload.test;
        const id = t.id || `fmt-${Date.now()}`;
        const normalized = { ...t, id };
        const idx = db.tests.findIndex((x) => x.id === id);
        if (idx >= 0) db.tests[idx] = normalized;
        else db.tests.push(normalized);
        saveDemoDb(db);
        return { ok: true, tests: db.tests };
      }

      if (action === 'deleteTest') {
        db.tests = db.tests.filter((x) => x.id !== payload.id);
        saveDemoDb(db);
        return { ok: true, tests: db.tests };
      }

      if (action === 'saveUser') {
        const u = payload.userData;
        const orig = (payload.originalUsername || '').trim().toLowerCase();
        const nextLower = u.username.trim().toLowerCase();
        const origIdx = orig ? db.users.findIndex((x) => x.username.toLowerCase() === orig) : -1;
        const dupIdx = db.users.findIndex((x, i) => x.username.toLowerCase() === nextLower && i !== origIdx);
        if (dupIdx >= 0) return { ok: false, error: 'এই ইউজারনেইমটি ইতিমধ্যেই ব্যবহৃত হচ্ছে।' };
        if (origIdx >= 0) db.users[origIdx] = { ...u, status: origIdx === 0 ? 'active' : u.status };
        else db.users.push({ ...u, status: u.status || 'active' });
        saveDemoDb(db);
        return { ok: true, users: formatUsersWithRoles(db.users) };
      }

      if (action === 'bulkAddUsers') {
        let added = 0;
        let skipped = 0;
        const existing = new Set(db.users.map((u) => u.username.toLowerCase()));
        (payload.users || []).forEach((u) => {
          const uname = String(u.username || '').trim();
          const pass = String(u.password || '').trim();
          if (!uname || !pass || existing.has(uname.toLowerCase())) { skipped++; return; }
          existing.add(uname.toLowerCase());
          db.users.push({ username: uname, password: pass, name: String(u.name || '').trim(), roll: String(u.roll || '').trim(), serial: String(u.serial || '').trim(), status: 'active' });
          added++;
        });
        saveDemoDb(db);
        return { ok: true, added, skipped, users: formatUsersWithRoles(db.users) };
      }

      if (action === 'deleteUser') {
        const idx = db.users.findIndex((x) => x.username.toLowerCase() === String(payload.username).toLowerCase());
        if (idx === 0) return { ok: false, error: 'প্রথম রো-এর এডমিন অ্যাকাউন্ট মুছে ফেলা যাবে না।' };
        if (idx > 0) { db.users.splice(idx, 1); saveDemoDb(db); }
        return { ok: true, users: formatUsersWithRoles(db.users) };
      }

      if (action === 'saveSettings') {
        db.settings = { ...db.settings, ...payload.settings };
        saveDemoDb(db);
        return { ok: true, settings: db.settings, rootFolderUrl: '' };
      }

      return { ok: false, error: 'অজানা অ্যাকশন।' };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  /* ==================== NETWORK ==================== */

  async function request(payload) {
    if (isDemoMode()) {
      const res = handleDemoRequest(payload);
      if (res.serverTime) U.syncServerTime(res.serverTime);
      return res;
    }

    const url = getApiUrl();
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error(`সার্ভার রেসপন্স ত্রুটি (${res.status})`);
    const data = await res.json();
    if (data && data.serverTime) U.syncServerTime(data.serverTime);
    return data;
  }

  async function testConnection(urlToTest) {
    const clean = (urlToTest || '').trim();
    if (!clean) return { ok: false, error: 'অনুগ্রহ করে একটি বৈধ Web App URL দিন।' };
    const sep = clean.includes('?') ? '&' : '?';
    const res = await fetch(`${clean}${sep}action=ping`, { method: 'GET' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  }

  function withAuth(action, extra) {
    const session = getSession();
    return request({ action, auth: session ? session.auth : null, ...(extra || {}) });
  }

  return {
    getApiUrl,
    isDemoMode,
    setApiOverride,
    saveSession,
    getSession,
    clearSession,
    resetDemoDb,
    testConnection,
    login: (username, password) => request({ action: 'login', username, password }),
    getDashboard: () => withAuth('getDashboard'),
    submitPaper: (data) => withAuth('submitPaper', data),
    getAdminData: () => withAuth('getAdminData'),
    getSubmissions: () => withAuth('getSubmissions'),
    saveTest: (test) => withAuth('saveTest', { test }),
    deleteTest: (id) => withAuth('deleteTest', { id }),
    saveUser: (userData, originalUsername) => withAuth('saveUser', { userData, originalUsername }),
    bulkAddUsers: (users) => withAuth('bulkAddUsers', { users }),
    deleteUser: (username) => withAuth('deleteUser', { username }),
    saveSettings: (settings) => withAuth('saveSettings', { settings })
  };
})();
