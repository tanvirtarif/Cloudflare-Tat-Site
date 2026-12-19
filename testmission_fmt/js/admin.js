/**
 * Admin CMS Controller
 * Streamlined single-PDF CMS for Model Tests + Countdown-only DU Main Exams,
 * Submissions Log (MCQ & Written Drive Folders), Students CRUD, and Settings.
 */
window.TMAdmin = (function () {
  const U = window.TMUtils;
  const Api = window.TMApi;

  let tests = [];
  let users = [];
  let submissions = [];
  let settings = {};
  let rootFolderUrl = '';
  let onDataChanged = null;
  let onPreviewTest = null;

  function init(data, callbacks) {
    tests = Array.isArray(data.tests) ? data.tests : [];
    users = Array.isArray(data.users) ? data.users : [];
    submissions = Array.isArray(data.submissions) ? data.submissions : [];
    settings = data.settings || {};
    rootFolderUrl = data.rootFolderUrl || '';
    onDataChanged = callbacks && callbacks.onDataChanged;
    onPreviewTest = callbacks && callbacks.onPreviewTest;

    bindEventsOnce();
    renderAll();
    showTab('tests');
  }

  let eventsBound = false;
  function bindEventsOnce() {
    if (eventsBound) return;
    eventsBound = true;

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => showTab(btn.dataset.adminTab));
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });

    document.getElementById('refreshAdminBtn').addEventListener('click', refreshFromServer);
    document.getElementById('addNewTestBtn').addEventListener('click', () => openTestModal(null));

    // Toggle Model-Test-only fields when switching category between model_test and milestone
    document.getElementById('testCategory').addEventListener('change', toggleCategoryFields);

    ['testDate', 'testStartTime', 'testMcqDuration', 'testWrittenDuration'].forEach((id) => {
      document.getElementById(id).addEventListener('input', updateSchedulePreview);
    });
    document.getElementById('testQuestionDriveUrl').addEventListener('input', () => updateDriveHint('testQuestionDriveUrl', 'questionDriveHint', 'Google Drive শেয়ার লিংক পেস্ট করুন (Anyone with the link: Viewer হতে হবে)'));
    document.getElementById('testSolutionDriveUrl').addEventListener('input', () => updateDriveHint('testSolutionDriveUrl', 'solutionDriveHint', 'শিক্ষার্থী Written সাবমিট করার পর সফল পেজে এই নমুনা উত্তরপত্র দেখতে পারবে'));
    document.getElementById('testForm').addEventListener('submit', handleSaveTest);

    // Submissions tab
    document.getElementById('refreshSubmissionsBtn').addEventListener('click', refreshSubmissionsOnly);
    document.getElementById('subFilterTest').addEventListener('change', renderSubmissionsTable);
    document.getElementById('subFilterPart').addEventListener('change', renderSubmissionsTable);
    document.getElementById('subSearchInput').addEventListener('input', renderSubmissionsTable);

    // Users tab
    document.getElementById('addNewUserBtn').addEventListener('click', () => openUserModal(null));
    document.getElementById('openBulkImportBtn').addEventListener('click', () => {
      document.getElementById('bulkUserTextarea').value = '';
      openModal('bulkUserModal');
    });
    document.getElementById('userSearchInput').addEventListener('input', renderUsersTable);
    document.getElementById('userForm').addEventListener('submit', handleSaveUser);
    document.getElementById('bulkUserForm').addEventListener('submit', handleBulkImportUsers);

    // Settings tab
    document.getElementById('settingsForm').addEventListener('submit', handleSaveSettings);
    document.getElementById('testApiBtn').addEventListener('click', handleTestApiUrl);
    document.getElementById('saveApiOverrideBtn').addEventListener('click', handleSaveApiOverride);
    document.getElementById('resetDemoBtn').addEventListener('click', handleResetDemo);
  }

  function showTab(tab) {
    document.getElementById('adminTestsTab').classList.toggle('hidden', tab !== 'tests');
    document.getElementById('adminSubmissionsTab').classList.toggle('hidden', tab !== 'submissions');
    document.getElementById('adminUsersTab').classList.toggle('hidden', tab !== 'users');
    document.getElementById('adminSettingsTab').classList.toggle('hidden', tab !== 'settings');

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.adminTab === tab);
    });

    if (tab === 'submissions') {
      populateSubmissionFilters();
      renderSubmissionsTable();
    }
  }

  function renderAll() {
    renderStats();
    renderTestsList();
    populateSubmissionFilters();
    renderSubmissionsTable();
    renderUsersTable();
    populateSettingsForm();
  }

  function renderStats() {
    const modelTestsCount = tests.filter((t) => t.category !== 'milestone').length;
    const studentsCount = users.filter((u) => u.role !== 'admin').length;
    const mcqSubsCount = submissions.filter((s) => s.part === 'mcq').length;
    const writtenSubsCount = submissions.filter((s) => s.part === 'written').length;

    document.getElementById('adminStatsGrid').innerHTML = `
      <div class="card stat-card">
        <div class="stat-label">মডেল টেস্ট / ঢাবি পরীক্ষা</div>
        <div class="stat-value">${modelTestsCount} <span class="muted" style="font-family:var(--font-sans);font-size:0.78rem;">(+${tests.length - modelTestsCount} ঢাবি)</span></div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">জমাকৃত উত্তরপত্র</div>
        <div class="stat-value">${submissions.length} <span class="muted" style="font-family:var(--font-sans);font-size:0.78rem;">(MCQ: ${mcqSubsCount}, W: ${writtenSubsCount})</span></div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">মোট শিক্ষার্থী</div>
        <div class="stat-value">${studentsCount}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">ডাটাবেস স্ট্যাটাস</div>
        <div class="stat-value" style="font-size:0.92rem;font-family:var(--font-sans);margin-top:8px;">
          <span class="badge ${Api.isDemoMode() ? 'badge-warn' : 'badge-live'}">${Api.isDemoMode() ? 'Demo (Local)' : 'Google Sheet Live'}</span>
        </div>
      </div>
    `;
  }

  function renderTestsList() {
    const container = document.getElementById('adminTestsList');
    if (tests.length === 0) {
      container.innerHTML = `<div class="card exam-locked-card"><h3>কোনো পরীক্ষা নেই</h3><p>"+ নতুন পরীক্ষা" বাটনে ক্লিক করে যোগ করুন।</p></div>`;
      return;
    }

    const sorted = tests.slice().sort((a, b) => {
      const ta = U.parseLocalDateTime(a.examDate, a.startTime) || 0;
      const tb = U.parseLocalDateTime(b.examDate, b.startTime) || 0;
      return ta - tb;
    });

    const now = U.nowMs();
    container.innerHTML = sorted.map((t) => {
      const state = U.getTestState(t, now);
      const isDuExam = t.category === 'milestone';
      const pdfUrl = t.questionDriveUrl || t.mcqDriveUrl || '';
      const hasPdf = Boolean(U.toDrivePreviewUrl(pdfUrl));
      const hasSol = Boolean(U.toDrivePreviewUrl(t.solutionDriveUrl || ''));

      let phaseBadge = '<span class="badge badge-subtle">Ended</span>';
      if (!t.active) phaseBadge = '<span class="badge badge-subtle">লুকানো</span>';
      else if (!isDuExam && (state.phase === 'mcq' || state.phase === 'written')) phaseBadge = '<span class="badge badge-danger">LIVE</span>';
      else if (state.phase === 'upcoming') phaseBadge = '<span class="badge badge-accent">Upcoming</span>';

      return `
        <div class="card admin-test-row ${isDuExam ? 'is-du-exam' : ''}">
          <div class="admin-test-info">
            <div class="admin-test-head">
              <span class="code-tag">${U.escapeHtml(t.code || 'FMT')}</span>
              <span class="admin-test-title">${U.escapeHtml(t.title)}</span>
              ${isDuExam ? '<span class="du-exam-tag">DU Exam (Countdown Only)</span>' : phaseBadge}
            </div>
            <div class="admin-test-meta">
              <span>${U.escapeHtml(U.formatShortDateDDMMYY(t.examDate))} (${U.escapeHtml(U.formatWeekdayShort(t.examDate))}) • ${U.escapeHtml(U.formatTimeEn(state.startMs))} – ${U.escapeHtml(U.formatTimeEn(state.examEndMs))}</span>
              ${!isDuExam ? `
                <span>Total ${state.totalExamMin}m (MCQ ${state.mcqMin}m + Written ${state.writtenMin}m)</span>
                <span class="drive-pill ${hasPdf ? 'linked' : ''}">প্রশ্ন PDF: ${hasPdf ? 'যুক্ত ✓' : 'নেই'}</span>
                <span class="drive-pill ${hasSol ? 'linked' : ''}">নমুনা উত্তরপত্র: ${hasSol ? 'যুক্ত ✓' : 'নেই'}</span>
              ` : ''}
            </div>
          </div>

          <div class="admin-test-actions">
            ${!isDuExam ? `<button type="button" class="btn btn-ghost btn-sm" data-preview-test="${U.escapeHtml(t.id)}">প্রিভিউ</button>` : ''}
            <button type="button" class="btn btn-outline btn-sm" data-edit-test="${U.escapeHtml(t.id)}">এডিট</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-delete-test="${U.escapeHtml(t.id)}">মুছুন</button>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-edit-test]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = tests.find((x) => x.id === btn.dataset.editTest);
        if (found) openTestModal(found);
      });
    });

    container.querySelectorAll('[data-delete-test]').forEach((btn) => {
      btn.addEventListener('click', () => handleDeleteTest(btn.dataset.deleteTest));
    });

    container.querySelectorAll('[data-preview-test]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (onPreviewTest) onPreviewTest(btn.dataset.previewTest);
      });
    });
  }

  function toggleCategoryFields() {
    const isDuExam = document.getElementById('testCategory').value === 'milestone';
    document.getElementById('modelTestCmsFields').classList.toggle('hidden', isDuExam);
  }

  function openTestModal(test) {
    const isEdit = Boolean(test);
    document.getElementById('testModalTitle').textContent = isEdit ? `এডিট: ${test.title}` : 'নতুন পরীক্ষা যোগ করুন';

    const nextNum = String(tests.filter((t) => t.category !== 'milestone').length + 1).padStart(2, '0');
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

    document.getElementById('testId').value = isEdit ? test.id : '';
    document.getElementById('testCategory').value = isEdit ? (test.category || 'model_test') : 'model_test';
    document.getElementById('testCode').value = isEdit ? (test.code || '') : `FMT ${nextNum}`;
    document.getElementById('testTitle').value = isEdit ? (test.title || '') : `Final Model Test ${nextNum}`;
    document.getElementById('testDate').value = isEdit ? (test.examDate || todayStr) : todayStr;
    document.getElementById('testStartTime').value = isEdit ? (test.startTime || '11:00') : '11:00';
    document.getElementById('testMcqDuration').value = isEdit ? (test.mcqDuration || 45) : 45;
    document.getElementById('testWrittenDuration').value = isEdit ? (test.writtenDuration || 45) : 45;
    document.getElementById('testQuestionDriveUrl').value = isEdit ? (test.questionDriveUrl || test.mcqDriveUrl || '') : '';
    document.getElementById('testSolutionDriveUrl').value = isEdit ? (test.solutionDriveUrl || '') : '';
    document.getElementById('testMcqFolderId').value = isEdit ? (test.mcqFolderId || '') : '';
    document.getElementById('testWrittenFolderId').value = isEdit ? (test.writtenFolderId || '') : '';
    document.getElementById('testKeepViewableAfter').checked = isEdit ? test.keepViewableAfter !== false : true;
    document.getElementById('testActive').checked = isEdit ? test.active !== false : true;

    toggleCategoryFields();
    updateSchedulePreview();
    updateDriveHint('testQuestionDriveUrl', 'questionDriveHint', 'Google Drive শেয়ার লিংক পেস্ট করুন (Anyone with the link: Viewer হতে হবে)');
    updateDriveHint('testSolutionDriveUrl', 'solutionDriveHint', 'শিক্ষার্থী Written সাবমিট করার পর সফল পেজে এই নমুনা উত্তরপত্র দেখতে পারবে');
    openModal('testModal');
  }

  function updateSchedulePreview() {
    const previewEl = document.getElementById('testSchedulePreview');
    const mockTest = {
      examDate: document.getElementById('testDate').value,
      startTime: document.getElementById('testStartTime').value,
      mcqDuration: Number(document.getElementById('testMcqDuration').value) || 45,
      writtenDuration: Number(document.getElementById('testWrittenDuration').value) || 45
    };
    const st = U.getTestState(mockTest);
    if (!st.startMs) {
      previewEl.textContent = 'তারিখ ও সময় নির্বাচন করুন।';
      return;
    }
    previewEl.textContent = `Total ${st.totalExamMin} min (${U.formatTimeEn(st.startMs)} – ${U.formatTimeEn(st.examEndMs)}) | MCQ: ${st.mcqMin} min (till ${U.formatTimeEn(st.mcqEndMs)}) | Written: ${st.writtenMin} min (till ${U.formatTimeEn(st.examEndMs)})`;
  }

  function updateDriveHint(inputId, hintId, defaultMsg) {
    const val = document.getElementById(inputId).value.trim();
    const hint = document.getElementById(hintId);
    hint.className = 'field-hint';
    if (!val) {
      hint.textContent = defaultMsg;
      return;
    }
    const fileId = U.extractDriveFileId(val);
    if (fileId) {
      hint.classList.add('ok');
      hint.textContent = `✓ সঠিক Google Drive ফাইল শনাক্ত হয়েছে (ID: ${fileId.slice(0, 12)}...)`;
    } else if (/^https?:\/\//i.test(val)) {
      hint.classList.add('ok');
      hint.textContent = '✓ সরাসরি PDF URL যুক্ত হয়েছে';
    } else {
      hint.classList.add('err');
      hint.textContent = 'একটি বৈধ https:// লিংক দিন।';
    }
  }

  async function handleSaveTest(e) {
    e.preventDefault();
    const btn = document.getElementById('saveTestBtn');
    btn.disabled = true;
    btn.textContent = 'সেভ হচ্ছে...';

    const category = document.getElementById('testCategory').value;
    const isDuExam = category === 'milestone';

    const payload = {
      id: document.getElementById('testId').value.trim() || undefined,
      code: document.getElementById('testCode').value.trim(),
      title: document.getElementById('testTitle').value.trim(),
      category,
      examDate: document.getElementById('testDate').value.trim(),
      startTime: document.getElementById('testStartTime').value.trim(),
      mcqDuration: Number(document.getElementById('testMcqDuration').value) || 45,
      writtenDuration: Number(document.getElementById('testWrittenDuration').value) || 45,
      questionDriveUrl: isDuExam ? '' : document.getElementById('testQuestionDriveUrl').value.trim(),
      solutionDriveUrl: isDuExam ? '' : document.getElementById('testSolutionDriveUrl').value.trim(),
      mcqFolderId: isDuExam ? '' : document.getElementById('testMcqFolderId').value.trim(),
      writtenFolderId: isDuExam ? '' : document.getElementById('testWrittenFolderId').value.trim(),
      keepViewableAfter: isDuExam ? true : document.getElementById('testKeepViewableAfter').checked,
      active: document.getElementById('testActive').checked
    };

    try {
      const res = await Api.saveTest(payload);
      if (!res.ok) throw new Error(res.error || 'সেভ করা যায়নি।');
      tests = res.tests || tests;
      closeModal('testModal');
      renderStats();
      renderTestsList();
      populateSubmissionFilters();
      if (onDataChanged) onDataChanged({ tests, settings });
      U.showToast('পরীক্ষার তথ্য সফলভাবে সেভ হয়েছে।', 'success');
    } catch (err) {
      U.showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'সেভ করুন';
    }
  }

  async function handleDeleteTest(id) {
    const found = tests.find((t) => t.id === id);
    if (!found) return;
    if (!window.confirm(`"${found.title}" মুছে ফেলতে চান?`)) return;

    try {
      const res = await Api.deleteTest(id);
      if (!res.ok) throw new Error(res.error || 'মুছে ফেলা যায়নি।');
      tests = res.tests || [];
      renderStats();
      renderTestsList();
      populateSubmissionFilters();
      if (onDataChanged) onDataChanged({ tests, settings });
      U.showToast('মুছে ফেলা হয়েছে।', 'success');
    } catch (err) {
      U.showToast(err.message, 'error');
    }
  }

  /* ==================== SUBMISSIONS & FOLDERS ==================== */

  function populateSubmissionFilters() {
    const select = document.getElementById('subFilterTest');
    const prev = select.value || 'all';
    const modelTestsOnly = tests.filter((t) => t.category !== 'milestone');
    select.innerHTML =
      '<option value="all">সকল মডেল টেস্ট</option>' +
      modelTestsOnly.map((t) => `<option value="${U.escapeHtml(t.id)}">${U.escapeHtml(t.code)} — ${U.escapeHtml(t.title)}</option>`).join('');
    select.value = [...select.options].some((o) => o.value === prev) ? prev : 'all';

    const rootBtn = document.getElementById('openRootDriveFolderBtn');
    if (rootFolderUrl) {
      rootBtn.href = rootFolderUrl;
      rootBtn.classList.remove('hidden');
    } else {
      rootBtn.classList.add('hidden');
    }
  }

  function renderSubmissionsTable() {
    const testFilter = document.getElementById('subFilterTest').value;
    const partFilter = document.getElementById('subFilterPart').value;
    const query = (document.getElementById('subSearchInput').value || '').trim().toLowerCase();
    const tbody = document.getElementById('adminSubmissionsTbody');

    const filtered = submissions.filter((s) => {
      if (testFilter !== 'all' && s.testId !== testFilter) return false;
      if (partFilter !== 'all' && s.part !== partFilter) return false;
      if (query) {
        return [s.name, s.username, s.roll, s.serial, s.fileName, s.testCode].some((v) =>
          String(v || '').toLowerCase().includes(query)
        );
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:26px;">এখনো কোনো উত্তরপত্র সাবমিট হয়নি।</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((s) => {
      const partLabel = s.part === 'mcq'
        ? '<span class="badge badge-accent">MCQ ফোল্ডার</span>'
        : '<span class="badge badge-live">Written ফোল্ডার</span>';
      const timeStr = s.submittedAt ? new Date(s.submittedAt).toLocaleString('bn-BD', { dateStyle: 'short', timeStyle: 'short' }) : '—';

      return `
        <tr>
          <td class="mono-cell">${U.escapeHtml(timeStr)}</td>
          <td><span class="code-tag">${U.escapeHtml(s.testCode || s.testId)}</span></td>
          <td>${partLabel}</td>
          <td>
            <strong>${U.escapeHtml(s.name || s.username)}</strong>
            <div class="muted" style="font-size:0.78rem;">Roll: ${U.escapeHtml(s.roll || '—')} • SL: ${U.escapeHtml(s.serial || '—')}</div>
          </td>
          <td>
            <code style="font-size:0.8rem;">${U.escapeHtml(s.fileName)}</code>
            ${s.fileSizeKb ? `<span class="muted" style="font-size:0.76rem;margin-left:4px;">(${s.fileSizeKb} KB)</span>` : ''}
          </td>
          <td class="text-right">
            ${s.fileUrl ? `<a class="btn btn-outline btn-sm" href="${U.escapeHtml(s.fileUrl)}" target="_blank" rel="noopener">ফাইল ↗</a>` : '<span class="muted">Demo</span>'}
            ${s.folderUrl ? `<a class="btn btn-ghost btn-sm" href="${U.escapeHtml(s.folderUrl)}" target="_blank" rel="noopener">ফোল্ডার ↗</a>` : ''}
          </td>
        </tr>
      `;
    }).join('');
  }

  async function refreshSubmissionsOnly() {
    try {
      const res = await Api.getSubmissions();
      if (!res.ok) throw new Error(res.error || 'লোড করা যায়নি।');
      submissions = res.submissions || [];
      rootFolderUrl = res.rootFolderUrl || rootFolderUrl;
      renderStats();
      populateSubmissionFilters();
      renderSubmissionsTable();
      U.showToast('সাবমিশন তালিকা আপডেট হয়েছে।', 'success');
    } catch (err) {
      U.showToast(err.message, 'error');
    }
  }

  /* ==================== USERS CRUD ==================== */

  function renderUsersTable() {
    const query = (document.getElementById('userSearchInput').value || '').trim().toLowerCase();
    const tbody = document.getElementById('adminUsersTbody');

    const filtered = users.filter((u) => {
      if (!query) return true;
      return [u.username, u.name, u.roll, u.serial].some((v) => String(v || '').toLowerCase().includes(query));
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:24px;">কোনো শিক্ষার্থী পাওয়া যায়নি।</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((u) => {
      const isAdmin = u.role === 'admin';
      const roleBadge = isAdmin
        ? '<span class="badge badge-accent">Admin (Row 1)</span>'
        : '<span class="badge badge-subtle">Student</span>';
      const statusBadge = u.status === 'inactive'
        ? '<span class="badge badge-danger">নিষ্ক্রিয়</span>'
        : '<span class="badge badge-live">সক্রিয়</span>';

      return `
        <tr>
          <td>${roleBadge}</td>
          <td class="mono-cell"><strong>${U.escapeHtml(u.username)}</strong></td>
          <td class="mono-cell">${u.passwordHashed ? '🔒 সুরক্ষিত' : U.escapeHtml(u.password)}</td>
          <td>${U.escapeHtml(u.name || '—')}</td>
          <td class="mono-cell">${U.escapeHtml(u.roll || '—')} / ${U.escapeHtml(u.serial || '—')}</td>
          <td>${statusBadge}</td>
          <td class="text-right">
            <button type="button" class="btn btn-outline btn-sm" data-edit-user="${U.escapeHtml(u.username)}">এডিট</button>
            ${!isAdmin ? `<button type="button" class="btn btn-danger-outline btn-sm" data-delete-user="${U.escapeHtml(u.username)}">মুছুন</button>` : ''}
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-edit-user]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = users.find((x) => x.username === btn.dataset.editUser);
        if (found) openUserModal(found);
      });
    });

    tbody.querySelectorAll('[data-delete-user]').forEach((btn) => {
      btn.addEventListener('click', () => handleDeleteUser(btn.dataset.deleteUser));
    });
  }

  function openUserModal(user) {
    const isEdit = Boolean(user);
    const isAdmin = isEdit && user.role === 'admin';

    document.getElementById('userModalTitle').textContent = isEdit
      ? (isAdmin ? 'এডমিন অ্যাকাউন্ট এডিট (Row 1)' : `শিক্ষার্থী এডিট: ${user.username}`)
      : 'নতুন শিক্ষার্থী যোগ করুন';

    document.getElementById('userOriginalUsername').value = isEdit ? user.username : '';
    document.getElementById('userUsername').value = isEdit ? user.username : '';
    const pwInput = document.getElementById('userPassword');
    pwInput.value = isEdit ? (user.password || '') : '';
    // সুরক্ষিত (হ্যাশ করা) পাসওয়ার্ড দেখা যায় না; খালি রাখলে আগেরটাই থাকে
    pwInput.required = !isEdit;
    pwInput.placeholder = isEdit ? 'খালি রাখলে আগের পাসওয়ার্ডই থাকবে' : 'পাসওয়ার্ড';
    document.getElementById('userName').value = isEdit ? (user.name || '') : '';
    document.getElementById('userRoll').value = isEdit ? (user.roll || '') : '';
    document.getElementById('userSerial').value = isEdit ? (user.serial || '') : '';
    document.getElementById('userStatus').value = isEdit ? (user.status || 'active') : 'active';
    document.getElementById('userStatusField').classList.toggle('hidden', isAdmin);

    openModal('userModal');
  }

  async function handleSaveUser(e) {
    e.preventDefault();
    const btn = document.getElementById('saveUserBtn');
    btn.disabled = true;
    btn.textContent = 'সেভ হচ্ছে...';

    const originalUsername = document.getElementById('userOriginalUsername').value.trim();
    const userData = {
      username: document.getElementById('userUsername').value.trim(),
      password: document.getElementById('userPassword').value.trim(),
      name: document.getElementById('userName').value.trim(),
      roll: document.getElementById('userRoll').value.trim(),
      serial: document.getElementById('userSerial').value.trim(),
      status: document.getElementById('userStatus').value
    };

    try {
      const res = await Api.saveUser(userData, originalUsername);
      if (!res.ok) throw new Error(res.error || 'সেভ করা যায়নি।');
      users = res.users || users;

      const session = Api.getSession();
      if (session && originalUsername && session.auth.username.toLowerCase() === originalUsername.toLowerCase()) {
        Api.saveSession(
          { username: userData.username, password: userData.password || session.auth.password },
          { ...session.user, username: userData.username, name: userData.name, roll: userData.roll, serial: userData.serial }
        );
      }

      closeModal('userModal');
      renderStats();
      renderUsersTable();
      U.showToast('ইউজার তথ্য সেভ হয়েছে।', 'success');
    } catch (err) {
      U.showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'সেভ করুন';
    }
  }

  async function handleBulkImportUsers(e) {
    e.preventDefault();
    const raw = document.getElementById('bulkUserTextarea').value.trim();
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const parsed = lines.map((line) => {
      const parts = line.split(',').map((p) => p.trim());
      return {
        username: parts[0] || '',
        password: parts[1] || '',
        name: parts[2] || '',
        roll: parts[3] || '',
        serial: parts[4] || ''
      };
    }).filter((u) => u.username && u.password);

    if (parsed.length === 0) {
      U.showToast('কোনো সঠিক লাইন পাওয়া যায়নি। ফরম্যাট: username, password, name, roll, serial', 'error');
      return;
    }

    const btn = document.getElementById('saveBulkUsersBtn');
    btn.disabled = true;
    btn.textContent = 'ইম্পোর্ট হচ্ছে...';

    try {
      const res = await Api.bulkAddUsers(parsed);
      if (!res.ok) throw new Error(res.error || 'ইম্পোর্ট ব্যর্থ হয়েছে।');
      users = res.users || users;
      closeModal('bulkUserModal');
      renderStats();
      renderUsersTable();
      U.showToast(`${res.added} জন শিক্ষার্থী যুক্ত হয়েছে (${res.skipped} জন বাদ পড়েছে)।`, 'success');
    } catch (err) {
      U.showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'ইম্পোর্ট করুন';
    }
  }

  async function handleDeleteUser(username) {
    if (!window.confirm(`"${username}" অ্যাকাউন্টটি মুছে ফেলতে চান?`)) return;
    try {
      const res = await Api.deleteUser(username);
      if (!res.ok) throw new Error(res.error || 'মুছে ফেলা যায়নি।');
      users = res.users || [];
      renderStats();
      renderUsersTable();
      U.showToast('শিক্ষার্থী মুছে ফেলা হয়েছে।', 'success');
    } catch (err) {
      U.showToast(err.message, 'error');
    }
  }

  /* ==================== SETTINGS & API CONNECTION ==================== */

  function populateSettingsForm() {
    document.getElementById('setCourseTitle').value = settings.courseTitle || 'TestMission DU B Final Model Test';
    document.getElementById('setSubtitle').value = settings.subtitle || '(ProjectConsistency × Finishers byTanvirTarif)';
    document.getElementById('setNotice').value = settings.notice || '';
    document.getElementById('setRootFolderId').value = settings.submissionsRootFolderId || '';
    document.getElementById('setClassroomUrl').value = settings.classroomUrl || '';
    document.getElementById('setTelegramUrl').value = settings.telegramUrl || '';
    document.getElementById('apiUrlInput').value = Api.getApiUrl();
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    const btn = document.getElementById('saveSettingsBtn');
    btn.disabled = true;
    btn.textContent = 'সেভ হচ্ছে...';

    const nextSettings = {
      courseTitle: document.getElementById('setCourseTitle').value.trim(),
      subtitle: document.getElementById('setSubtitle').value.trim(),
      notice: document.getElementById('setNotice').value.trim(),
      submissionsRootFolderId: document.getElementById('setRootFolderId').value.trim(),
      classroomUrl: document.getElementById('setClassroomUrl').value.trim(),
      telegramUrl: document.getElementById('setTelegramUrl').value.trim()
    };

    try {
      const res = await Api.saveSettings(nextSettings);
      if (!res.ok) throw new Error(res.error || 'সেভ করা যায়নি।');
      settings = res.settings || nextSettings;
      if (res.rootFolderUrl) rootFolderUrl = res.rootFolderUrl;
      populateSubmissionFilters();
      if (onDataChanged) onDataChanged({ tests, settings });
      U.showToast('সেটিংস সেভ হয়েছে।', 'success');
    } catch (err) {
      U.showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'সেটিংস সেভ করুন';
    }
  }

  async function handleTestApiUrl() {
    const url = document.getElementById('apiUrlInput').value.trim();
    const statusEl = document.getElementById('apiTestStatus');
    statusEl.className = 'alert mt-12';
    statusEl.textContent = 'কানেকশন যাচাই করা হচ্ছে...';

    try {
      const res = await Api.testConnection(url);
      if (res && res.ok) {
        statusEl.className = 'alert alert-live mt-12';
        statusEl.textContent = `✓ সফলভাবে কানেক্ট হয়েছে! সার্ভার সময়: ${new Date(res.serverTime).toLocaleString('bn-BD')}`;
      } else {
        throw new Error((res && res.error) || 'সঠিক রেসপন্স পাওয়া যায়নি।');
      }
    } catch (err) {
      statusEl.className = 'alert alert-danger mt-12';
      statusEl.textContent = `কানেকশন ব্যর্থ: ${err.message}`;
    }
  }

  function handleSaveApiOverride() {
    const url = document.getElementById('apiUrlInput').value.trim();
    Api.setApiOverride(url);
    Api.clearSession();
    U.showToast(url ? 'Google Sheet URL সেভ হয়েছে। পুনরায় লগইন করুন।' : 'ডেমো মোডে ফিরে যাওয়া হয়েছে।', 'success');
    setTimeout(() => window.location.reload(), 700);
  }

  function handleResetDemo() {
    if (!window.confirm('লোকাল ডেমো ডেটা রিসেট করতে চান?')) return;
    Api.resetDemoDb();
    U.showToast('ডেমো ডেটা রিসেট হয়েছে।', 'success');
    refreshFromServer();
  }

  async function refreshFromServer() {
    try {
      const res = await Api.getAdminData();
      if (!res.ok) throw new Error(res.error || 'ডেটা লোড ব্যর্থ হয়েছে।');
      tests = res.tests || [];
      users = res.users || [];
      submissions = res.submissions || [];
      settings = res.settings || {};
      rootFolderUrl = res.rootFolderUrl || '';
      renderAll();
      if (onDataChanged) onDataChanged({ tests, settings });
      U.showToast('সকল ডেটা আপডেট হয়েছে।', 'success');
    } catch (err) {
      U.showToast(err.message, 'error');
    }
  }

  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  return { init };
})();
