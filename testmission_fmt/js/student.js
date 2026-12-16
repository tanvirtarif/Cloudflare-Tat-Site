/**
 * Student Portal & Exam Room Controller
 * - Highlighted Rules popup button right below Notice Banner
 * - Closest / Live exam spotlight + single-row chronological routine list
 * - English weekdays (Sun..Sat), AM/PM times, day/days, Time Left / MCQ Left (No Grace Time)
 * - Live remaining exam countdown highlighted in crisp Crimson Red
 * - Warning popups at 30 min, 15 min, and 5 min remaining for BOTH MCQ and Written
 * - Strict One-Time Submission + Auto-Rename into MCQ & Written Google Drive folders
 * - Dedicated Submission Success Page right after Written submit with Sample Answer PDF viewer
 */
window.TMStudent = (function () {
  const U = window.TMUtils;
  const Api = window.TMApi;

  const UPLOAD_ICON_SVG = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
      <polyline points="17 8 12 3 7 8"></polyline>
      <line x1="12" y1="3" x2="12" y2="15"></line>
    </svg>
  `;

  const FILE_CHECK_SVG = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
      <polyline points="14 2 14 8 20 8"></polyline>
      <polyline points="9 15 11 17 15 13"></polyline>
    </svg>
  `;

  const LOCK_ICON_SVG = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
      <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
    </svg>
  `;

  const SUCCESS_CHECK_SVG = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12"></polyline>
    </svg>
  `;

  const MCQ_WARNING_MILESTONES_MIN = [30, 15, 5];
  const WRITTEN_WARNING_MILESTONES_MIN = [30, 15, 10, 5];

  let currentUser = null;
  let currentSettings = {};
  let allTests = [];
  let mySubmissions = {};

  let openTestId = null;
  let consentedTestId = null;
  let pendingConsentTestId = null;
  let viewingQuestionAfterComplete = false;
  let showingSolutionViewer = false;
  let lastRenderedSignature = null;
  let tickTimer = null;
  let isSyncingStart = false;

  // Warning milestone tracking per exam session
  let shownWarnings = new Set();
  let shownPreExamOmrWarnings = new Set();
  let prevUntilStartMap = {};
  let prevMcqRemSec = null;
  let prevTotalRemSec = null;

  function init(user, settings, tests, submissionsMap) {
    currentUser = user;
    currentSettings = settings || {};
    allTests = Array.isArray(tests) ? tests : [];
    mySubmissions = submissionsMap || {};

    bindEventsOnce();
    renderRulesModals();
    renderDashboardHeader();
    seedPreExamCountdownMap();
    showDashboardView();
    startTicker();
  }

  function seedPreExamCountdownMap() {
    const now = U.nowMs();
    allTests.forEach((t) => {
      if (t.category === 'milestone' || t.active === false) return;
      const st = U.getTestState(t, now);
      if (st.phase === 'upcoming') {
        prevUntilStartMap[t.id] = Math.ceil(st.untilStartMs / 1000);
      }
    });
  }

  function updateData(user, settings, tests, submissionsMap) {
    currentUser = user;
    currentSettings = settings || {};
    allTests = Array.isArray(tests) ? tests : [];
    if (submissionsMap) mySubmissions = submissionsMap;

    renderDashboardHeader();
    if (openTestId) {
      const test = allTests.find((t) => t.id === openTestId);
      if (test && test.category !== 'milestone') renderExamWorkspace(test);
      else exitExamRoom();
    } else {
      renderDashboardList();
    }
  }

  function pushModalHistory(modalId) {
    if (!window.history.state || window.history.state.tmModal !== modalId) {
      window.history.pushState({ tmView: openTestId ? 'exam' : 'dashboard', testId: openTestId, tmModal: modalId }, '', window.location.hash || '#dashboard');
    }
  }

  let eventsBound = false;
  function bindEventsOnce() {
    if (eventsBound) return;
    eventsBound = true;

    document.getElementById('openRulesPopupBtn').addEventListener('click', () => {
      document.getElementById('rulesViewModalBody').scrollTop = 0;
      document.getElementById('rulesViewModal').classList.remove('hidden');
      pushModalHistory('rulesViewModal');
    });

    document.getElementById('exitExamBtn').addEventListener('click', handleInAppBack);

    const agreeCb = document.getElementById('rulesAgreeCheckbox');
    const proceedBtn = document.getElementById('rulesConsentProceedBtn');

    agreeCb.addEventListener('change', () => {
      proceedBtn.disabled = !agreeCb.checked;
    });

    proceedBtn.addEventListener('click', () => {
      if (!agreeCb.checked || !pendingConsentTestId) return;
      const targetId = pendingConsentTestId;
      pendingConsentTestId = null;
      consentedTestId = targetId;
      document.getElementById('rulesConsentModal').classList.add('hidden');
      enterExamRoomDirectly(targetId, true);
    });
  }

  function handleInAppBack() {
    if (viewingQuestionAfterComplete && openTestId) {
      viewingQuestionAfterComplete = false;
      const t = allTests.find((x) => x.id === openTestId);
      if (t) renderExamWorkspace(t);
      if (window.history.state && window.history.state.tmView === 'exam-question') {
        window.history.replaceState({ tmView: 'exam', testId: openTestId }, '', `#exam-${openTestId}`);
      }
      return;
    }
    exitExamRoom(false);
  }

  function handlePopState(state) {
    if (!openTestId) return false;
    // Going back from Question view to Completed/Sample Answer page
    if (viewingQuestionAfterComplete && (!state || state.tmView !== 'exam-question')) {
      viewingQuestionAfterComplete = false;
      const t = allTests.find((x) => x.id === openTestId);
      if (t) renderExamWorkspace(t);
      return true;
    }
    // Going back from Exam Room to Dashboard
    if (!state || (state.tmView !== 'exam' && state.tmView !== 'exam-question')) {
      exitExamRoom(true);
      return true;
    }
    return false;
  }

  function startTicker() {
    stopTicker();
    tickTimer = setInterval(() => {
      if (openTestId) {
        const test = allTests.find((t) => t.id === openTestId);
        if (test) updateExamLiveTick(test);
      } else {
        updateDashboardLiveTick();
      }
    }, 1000);
  }

  function stopTicker() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function showDashboardView() {
    openTestId = null;
    consentedTestId = null;
    viewingQuestionAfterComplete = false;
    showingSolutionViewer = false;
    document.getElementById('examRoomView').classList.add('hidden');
    document.getElementById('studentTestsView').classList.remove('hidden');
    renderDashboardList();
  }

  function renderRulesModals() {
    document.getElementById('rulesViewModalBody').innerHTML = window.TMRules.renderRulesHtml();
    document.getElementById('rulesConsentBody').innerHTML = window.TMRules.renderExamConsentRulesHtml();
  }

  function renderDashboardHeader() {
    const noticeEl = document.getElementById('studentNoticeBanner');
    if (currentSettings.notice && currentSettings.notice.trim()) {
      noticeEl.textContent = currentSettings.notice.trim();
      noticeEl.classList.remove('hidden');
    } else {
      noticeEl.classList.add('hidden');
    }

    const linksEl = document.getElementById('studentQuickLinks');
    const links = [];
    if (currentSettings.classroomUrl) {
      links.push(`<a class="btn btn-outline btn-sm" href="${U.escapeHtml(currentSettings.classroomUrl)}" target="_blank" rel="noopener">Classroom ↗</a>`);
    }
    if (currentSettings.telegramUrl) {
      links.push(`<a class="btn btn-outline btn-sm" href="${U.escapeHtml(currentSettings.telegramUrl)}" target="_blank" rel="noopener">Telegram ↗</a>`);
    }
    linksEl.innerHTML = links.join('');

    const strip = document.getElementById('studentIdStrip');
    const displayName = currentUser.name || currentUser.username || 'Student';
    const initials = displayName.trim().slice(0, 1).toUpperCase();
    strip.innerHTML = `
      <span class="student-avatar-circle" aria-hidden="true">${U.escapeHtml(initials)}</span>
      <div class="student-profile-info">
        <span class="student-profile-name">${U.escapeHtml(displayName)}</span>
        <div class="student-profile-badges">
          ${currentUser.roll ? `<span class="student-id-pill">Code: ${U.escapeHtml(currentUser.roll)}</span>` : ''}
          ${currentUser.serial ? `<span class="student-id-pill pill-serial">Serial: ${U.escapeHtml(currentUser.serial)}</span>` : ''}
          ${!currentUser.roll && !currentUser.serial ? `<span class="student-id-pill">Code: ${U.escapeHtml(currentUser.username)}</span>` : ''}
        </div>
      </div>
    `;
  }

  function formatMinutesTimerHtml(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const unit = totalSec <= 60 ? 'Minute' : 'Minutes';
    return `${U.formatExamTimer(ms, true)}<span class="timer-unit">${unit}</span>`;
  }

  function formatStaticMinutesHtml(min) {
    const unit = min === 1 ? 'Minute' : 'Minutes';
    return `${String(min).padStart(2, '0')}:00<span class="timer-unit">${unit}</span>`;
  }

  function formatRowCountdownHtml(state, isSubmitted) {
    if (state.phase === 'upcoming') {
      return `
        <span class="cd-status-label status-upcoming">Time Left</span>
        <span class="cd-main-val">${U.escapeHtml(U.formatFullLiveCountdown(state.untilStartMs))}</span>
      `;
    }
    if (state.phase === 'mcq' || state.phase === 'written') {
      return `
        <span class="cd-status-label status-live">Live now</span>
        <span class="cd-main-val">${formatMinutesTimerHtml(state.totalExamRemainingMs)}</span>
      `;
    }
    return `
      <span class="cd-status-label status-ended">Ended</span>
      ${isSubmitted ? '<span class="cd-main-val cd-submitted">Submitted ✓</span>' : ''}
    `;
  }

  function pickSpotlightExam(sortedTests, now) {
    if (!sortedTests.length) return null;
    const live = sortedTests.find((t) => {
      if (t.category === 'milestone') return false;
      const p = U.getTestState(t, now).phase;
      return p === 'mcq' || p === 'written';
    });
    if (live) return live;

    const upcoming = sortedTests.find((t) => U.getTestState(t, now).phase === 'upcoming');
    return upcoming || null;
  }

  function renderDashboardList() {
    const visible = allTests
      .filter((t) => t.active !== false)
      .slice()
      .sort((a, b) => {
        const ta = U.parseLocalDateTime(a.examDate, a.startTime) || 0;
        const tb = U.parseLocalDateTime(b.examDate, b.startTime) || 0;
        return ta - tb;
      });

    const now = U.nowMs();
    const spotlight = pickSpotlightExam(visible, now);
    renderSpotlightCard(spotlight, now);

    const listEl = document.getElementById('examRoutineList');
    if (visible.length === 0) {
      listEl.innerHTML = `<div class="card exam-locked-card"><h3>Exam not found!</h3><p>পরবর্তী নোটিসের জন্য অপেক্ষা করুন।</p></div>`;
      return;
    }

    listEl.innerHTML = visible.map((test) => {
      const state = U.getTestState(test, now);
      const isDuExam = test.category === 'milestone';
      const isLive = !isDuExam && (state.phase === 'mcq' || state.phase === 'written');
      const isEnded = state.phase === 'ended';
      const subs = mySubmissions[test.id] || {};
      const isSubmitted = Boolean(subs.written);

      const compactDateDay = U.formatCompactDateDay(test.examDate);
      const startTimeStr = U.formatTimeEn(state.startMs);

      return `
        <div class="exam-row ${isDuExam ? 'is-du-exam' : ''} ${isLive ? 'is-live' : ''} ${isEnded ? 'is-ended' : ''}" data-exam-row="${U.escapeHtml(test.id)}">
          <div class="exam-row-code-tile">
            <span>${U.escapeHtml(test.code || 'FMT')}</span>
          </div>
          <div class="exam-row-content">
            <div class="exam-row-info">
              <span class="exam-row-name">${U.escapeHtml(test.title)}</span>
              <span class="exam-row-schedule">${U.escapeHtml(compactDateDay)} • ${U.escapeHtml(startTimeStr)}</span>
              ${subs.writtenResult ? `<span class="wr-row-badge">লিখিত ফলাফল: ${U.escapeHtml(subs.writtenResult.total)}${subs.writtenResult.outOf ? '/' + U.escapeHtml(subs.writtenResult.outOf) : ''}</span>` : ''}
            </div>
            <div class="exam-row-right-col">
              <div class="exam-row-cd" data-row-cd="${U.escapeHtml(test.id)}">${formatRowCountdownHtml(state, isSubmitted)}</div>
              ${isDuExam
                ? '<span class="du-exam-tag">DU Exam</span>'
                : `<button type="button" class="btn-enter-box ${isLive ? 'enter-live' : (isEnded ? 'enter-ended' : 'enter-default')}" data-enter-test="${U.escapeHtml(test.id)}">Enter →</button>`}
            </div>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-enter-test]').forEach((btn) => {
      btn.addEventListener('click', () => handleEnterTestClick(btn.dataset.enterTest));
    });
  }

  function renderSpotlightCard(test, now) {
    const container = document.getElementById('nextExamSpotlight');
    if (!test) {
      container.classList.add('hidden');
      container.innerHTML = '';
      return;
    }

    const st = U.getTestState(test, now);
    const isDuExam = test.category === 'milestone';
    const isLive = !isDuExam && (st.phase === 'mcq' || st.phase === 'written');
    const compactDateDay = U.formatCompactDateDay(test.examDate);
    const startTimeStr = U.formatTimeEn(st.startMs);

    const timerLabel = isLive ? 'Live now' : 'Time left';
    const timerValHtml = isLive
      ? formatMinutesTimerHtml(st.totalExamRemainingMs)
      : U.escapeHtml(U.formatFullLiveCountdown(st.untilStartMs));

    container.classList.remove('hidden');
    container.innerHTML = `
      <div class="spotlight-card ${isLive ? 'is-live' : ''} ${isDuExam ? 'is-du-exam' : ''}" data-spotlight-id="${U.escapeHtml(test.id)}">
        <div class="spotlight-left">
          <div class="spotlight-eyebrow">
            <span class="badge ${isLive ? 'badge-danger' : (isDuExam ? 'badge-warn' : 'badge-accent')}">
              ${isLive ? 'LIVE NOW' : (isDuExam ? 'UPCOMING DU EXAM' : 'NEXT EXAM')}
            </span>
            <span class="code-tag">${U.escapeHtml(test.code)}</span>
          </div>
          <div class="spotlight-title">${U.escapeHtml(test.title)}</div>
          <div class="spotlight-meta">${U.escapeHtml(compactDateDay)} • ${U.escapeHtml(startTimeStr)}</div>
        </div>

        <div class="spotlight-right">
          <div class="spotlight-timer-block">
            <span class="spotlight-timer-label" id="spotlightTimerLabel">${timerLabel}</span>
            <span class="spotlight-timer-value" id="spotlightTimerValue">${timerValHtml}</span>
          </div>
          ${isDuExam
            ? '<span class="du-exam-tag">DU Exam</span>'
            : `<button type="button" class="btn ${isLive ? 'btn-live' : 'btn-primary'}" data-spotlight-enter="${U.escapeHtml(test.id)}">Enter →</button>`}
        </div>
      </div>
    `;

    const enterBtn = container.querySelector('[data-spotlight-enter]');
    if (enterBtn) {
      enterBtn.addEventListener('click', () => handleEnterTestClick(enterBtn.dataset.spotlightEnter));
    }
  }

  function updateDashboardLiveTick() {
    const now = U.nowMs();
    allTests.forEach((test) => {
      const state = U.getTestState(test, now);
      checkPreExamOmrWarning(test, state);

      const cdEl = document.querySelector(`[data-row-cd="${CSS.escape(test.id)}"]`);
      if (!cdEl) return;
      const subs = mySubmissions[test.id] || {};
      cdEl.innerHTML = formatRowCountdownHtml(state, Boolean(subs.written));

      const rowEl = document.querySelector(`[data-exam-row="${CSS.escape(test.id)}"]`);
      if (rowEl) {
        const isLiveNow = test.category !== 'milestone' && (state.phase === 'mcq' || state.phase === 'written');
        const isEndedNow = state.phase === 'ended';
        rowEl.classList.toggle('is-ended', isEndedNow);
        rowEl.classList.toggle('is-live', isLiveNow);
        const enterBtn = rowEl.querySelector('.btn-enter-box');
        if (enterBtn) {
          enterBtn.classList.toggle('enter-live', isLiveNow);
          enterBtn.classList.toggle('enter-ended', !isLiveNow && isEndedNow);
          enterBtn.classList.toggle('enter-default', !isLiveNow && !isEndedNow);
        }
      }
    });

    const spotEl = document.querySelector('[data-spotlight-id]');
    if (spotEl) {
      const t = allTests.find((x) => x.id === spotEl.dataset.spotlightId);
      if (t) {
        const st = U.getTestState(t, now);
        const lbl = document.getElementById('spotlightTimerLabel');
        const val = document.getElementById('spotlightTimerValue');
        const isLive = t.category !== 'milestone' && (st.phase === 'mcq' || st.phase === 'written');
        if (lbl && val) {
          lbl.textContent = isLive ? 'Live now' : 'Time left';
          val.innerHTML = isLive
            ? formatMinutesTimerHtml(st.totalExamRemainingMs)
            : U.escapeHtml(U.formatFullLiveCountdown(st.untilStartMs));
        }
      }
    }
  }

  /* ==================== ENTER CLICK -> RULES CONSENT POPUP OR SUCCESS/COUNTDOWN ==================== */

  function handleEnterTestClick(testId) {
    const test = allTests.find((t) => t.id === testId);
    if (!test || test.category === 'milestone') return;

    const subs = mySubmissions[test.id] || {};
    // If already submitted Written, go directly to Submission Success & Sample Answer Page!
    if (subs.written) {
      consentedTestId = test.id;
      viewingQuestionAfterComplete = false;
      showingSolutionViewer = false;
      enterExamRoomDirectly(testId);
      return;
    }

    const st = U.getTestState(test);
    if (st.phase === 'upcoming' && currentUser.role !== 'admin') {
      consentedTestId = null;
      enterExamRoomDirectly(testId);
      return;
    }

    // Once exam time has ended, go straight to the Exam Ended & Sample Answer Sheet view (no rules popup needed)
    if (st.phase === 'ended' && currentUser.role !== 'admin') {
      consentedTestId = test.id;
      viewingQuestionAfterComplete = false;
      showingSolutionViewer = false;
      enterExamRoomDirectly(testId);
      return;
    }

    openRulesConsentModal(test);
  }

  function openRulesConsentModal(test) {
    pendingConsentTestId = test.id;
    const agreeCb = document.getElementById('rulesAgreeCheckbox');
    const proceedBtn = document.getElementById('rulesConsentProceedBtn');
    agreeCb.checked = false;
    proceedBtn.disabled = true;

    document.getElementById('rulesConsentExamSub').textContent = `${test.code} — ${test.title}`;
    document.getElementById('rulesConsentBody').scrollTop = 0;
    document.getElementById('rulesConsentModal').classList.remove('hidden');
    pushModalHistory('rulesConsentModal');
  }

  function openExamRoom(testId) {
    handleEnterTestClick(testId);
  }

  function enterExamRoomDirectly(testId, replaceModalState) {
    const test = allTests.find((t) => t.id === testId);
    if (!test || test.category === 'milestone') return;

    openTestId = testId;
    lastRenderedSignature = null;
    viewingQuestionAfterComplete = false;
    showingSolutionViewer = false;

    shownWarnings = new Set();
    const initialSt = U.getTestState(test);
    prevMcqRemSec = Math.ceil(initialSt.mcqRemainingMs / 1000);
    prevTotalRemSec = Math.ceil(initialSt.totalExamRemainingMs / 1000);

    document.getElementById('studentTestsView').classList.add('hidden');
    document.getElementById('examRoomView').classList.remove('hidden');

    document.getElementById('examRoomCode').textContent = test.code || 'FMT';
    document.getElementById('examRoomTitle').textContent = test.title;

    // Push or replace browser history so pressing phone/browser Back returns to Dashboard instead of leaving site!
    const nextState = { tmView: 'exam', testId: test.id };
    if (replaceModalState && window.history.state && window.history.state.tmModal) {
      window.history.replaceState(nextState, '', `#exam-${test.id}`);
    } else if (!window.history.state || window.history.state.tmView !== 'exam' || window.history.state.testId !== test.id) {
      window.history.pushState(nextState, '', `#exam-${test.id}`);
    }

    renderExamWorkspace(test);
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (initialSt.phase === 'upcoming' && initialSt.untilStartMs > 0 && initialSt.untilStartMs <= 15 * 60 * 1000 && !shownPreExamOmrWarnings.has(test.id)) {
      shownPreExamOmrWarnings.add(test.id);
      triggerPreExamOmrPopup(test);
    }
  }

  function exitExamRoom(fromPopState) {
    openTestId = null;
    consentedTestId = null;
    viewingQuestionAfterComplete = false;
    showingSolutionViewer = false;
    lastRenderedSignature = null;
    showDashboardView();

    if (!fromPopState && window.history.state && (window.history.state.tmView === 'exam' || window.history.state.tmView === 'exam-question')) {
      window.history.replaceState({ tmView: 'dashboard' }, '', '#dashboard');
    }
  }

  async function syncFreshExamData() {
    if (isSyncingStart) return;
    isSyncingStart = true;
    try {
      const res = await Api.getDashboard();
      if (res && res.ok) {
        allTests = res.tests || allTests;
        mySubmissions = res.mySubmissions || mySubmissions;
        const t = allTests.find((x) => x.id === openTestId);
        if (t) renderExamWorkspace(t);
      }
    } catch {
      // ignore transient error
    } finally {
      isSyncingStart = false;
    }
  }

  /* ==================== 30m / 15m / 5m TIME WARNING POPUPS (MCQ & WRITTEN) ==================== */

  function playSubtleAlertBeep() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch {
      // Ignore if browser blocks audio before interaction
    }
  }

  function triggerPreExamOmrPopup(test) {
    const badgeEl = document.getElementById('timeWarningBadge');
    const titleEl = document.getElementById('timeWarningTitle');
    const msgEl = document.getElementById('timeWarningMessage');

    badgeEl.textContent = 'পরীক্ষা শুরু হতে আর মাত্র ১৫ মিনিট সময় বাকি আছে';
    titleEl.textContent = 'OMR পূরণ শুরু করুন!';
    const rollInfo = currentUser && currentUser.roll ? `রোল নং: ${currentUser.roll}` : '';
    const serialInfo = currentUser && currentUser.serial ? `সিরিয়াল নং: ${currentUser.serial}` : '';
    const idSummary = [rollInfo, serialInfo].filter(Boolean).join(', ');
    msgEl.textContent = `${test.code} (${test.title}) শুরু হতে আর মাত্র ১৫ মিনিট বাকি! নির্ধারিত স্থানে বসে ${idSummary ? `আপনার (${idSummary}) অনুযায়ী ` : ''}OMR শিটের তথ্য পূরণ শুরু করুন।`;

    document.getElementById('timeWarningModal').classList.remove('hidden');
    pushModalHistory('timeWarningModal');
    playSubtleAlertBeep();
  }

  function checkPreExamOmrWarning(test, state) {
    if (!test || test.category === 'milestone' || test.active === false) return;
    if (state.phase !== 'upcoming') {
      prevUntilStartMap[test.id] = 0;
      return;
    }
    const currSec = Math.ceil(state.untilStartMs / 1000);
    const prevSec = prevUntilStartMap[test.id];
    const threshold = 15 * 60;
    if (prevSec != null && prevSec > threshold && currSec <= threshold && !shownPreExamOmrWarnings.has(test.id)) {
      shownPreExamOmrWarnings.add(test.id);
      triggerPreExamOmrPopup(test);
    }
    prevUntilStartMap[test.id] = currSec;
  }

  function triggerTimeWarningPopup(part, minutesLeft) {
    const badgeEl = document.getElementById('timeWarningBadge');
    const titleEl = document.getElementById('timeWarningTitle');
    const msgEl = document.getElementById('timeWarningMessage');

    if (part === 'mcq') {
      if (minutesLeft === 5) {
        badgeEl.textContent = 'FINAL WARNING • MCQ 5 MIN LEFT';
        titleEl.textContent = 'MCQ অংশ সাবমিশনের আর মাত্র ৫ মিনিট বাকি!';
        msgEl.textContent = 'এখনই লেখা বন্ধ করে সাবমিশন প্রক্রিয়া শুরু করুন। নির্ধারিত সময় শেষ হলে আর সাবমিট করা যাবে না।';
      } else {
        badgeEl.textContent = `MCQ WARNING • ${minutesLeft} MIN LEFT`;
        titleEl.textContent = `MCQ অংশের আর মাত্র ${minutesLeft} মিনিট বাকি!`;
        msgEl.textContent = `আপনার MCQ উত্তরপত্র সাবমিট করার জন্য আর মাত্র ${minutesLeft} মিনিট সময় বাকি আছে। নির্ধারিত সময়ের মধ্যেই OMR পূরণ করে সাবমিশনের জন্য প্রস্তুত থাকুন। নির্ধারিত সময় শেষ হলে আর সাবমিট করা যাবে না।`;
      }
    } else {
      if (minutesLeft === 10) {
        badgeEl.textContent = 'FINAL WARNING • WRITTEN 10 MIN LEFT';
        titleEl.textContent = 'Written অংশ সাবমিশনের আর মাত্র ১০ মিনিট বাকি!';
        msgEl.textContent = 'এখনই লেখা বন্ধ করে সাবমিশন প্রক্রিয়া শুরু করুন। OMR শিট সহ সকল পৃষ্ঠার ধারাবাহিকতা ঠিক রেখে সোজা ও স্পষ্টভাবে সিঙ্গেল PDF আকারে সাবমিট করুন। নির্ধারিত সময় শেষ হলে আর সাবমিট করা যাবে না।';
      } else if (minutesLeft === 5) {
        badgeEl.textContent = 'URGENT • WRITTEN 5 MIN LEFT';
        titleEl.textContent = 'Written অংশ সাবমিশনের আর মাত্র ৫ মিনিট বাকি!';
        msgEl.textContent = 'এখনই লেখা বন্ধ করে সাবমিশন প্রক্রিয়া শুরু করুন। OMR শিট সহ সকল পৃষ্ঠার ধারাবাহিকতা ঠিক রেখে সোজা ও স্পষ্টভাবে সিঙ্গেল PDF আকারে সাবমিট করুন। নির্ধারিত সময় শেষ হলে আর সাবমিট করা যাবে না।';
      } else {
        badgeEl.textContent = `WRITTEN WARNING • ${minutesLeft} MIN LEFT`;
        titleEl.textContent = `Written অংশের আর মাত্র ${minutesLeft} মিনিট বাকি!`;
        msgEl.textContent = `পরীক্ষা শেষ হতে আর মাত্র ${minutesLeft} মিনিট সময় বাকি আছে। সময়মতো সাবমিশন নিশ্চিত করুন। নির্ধারিত সময় শেষ হলে আর সাবমিট করা যাবে না।`;
      }
    }

    document.getElementById('timeWarningModal').classList.remove('hidden');
    pushModalHistory('timeWarningModal');
    playSubtleAlertBeep();
  }

  function checkTimeWarningMilestones(test, state, subs) {
    const currMcqSec = Math.ceil(state.mcqRemainingMs / 1000);
    const currTotalSec = Math.ceil(state.totalExamRemainingMs / 1000);

    if (consentedTestId === test.id && !subs.written && (state.phase === 'mcq' || state.phase === 'written')) {
      // 1. MCQ Warnings: 30 min, 15 min, and 5 min (Final Warning)
      if (!subs.mcq && state.phase === 'mcq' && prevMcqRemSec !== null) {
        for (const m of MCQ_WARNING_MILESTONES_MIN) {
          const threshold = m * 60;
          const key = `mcq-${m}`;
          if (state.mcqMin > m && !shownWarnings.has(key) && prevMcqRemSec > threshold && currMcqSec <= threshold) {
            shownWarnings.add(key);
            triggerTimeWarningPopup('mcq', m);
            break;
          }
        }
      }

      // 2. Written Warnings: 30 min, 15 min, 10 min (Final Warning), and 5 min
      if ((subs.mcq || state.phase === 'written') && prevTotalRemSec !== null) {
        for (const m of WRITTEN_WARNING_MILESTONES_MIN) {
          const threshold = m * 60;
          const key = `written-${m}`;
          if (state.totalExamMin > m && !shownWarnings.has(key) && prevTotalRemSec > threshold && currTotalSec <= threshold) {
            shownWarnings.add(key);
            triggerTimeWarningPopup('written', m);
            break;
          }
        }
      }
    }

    prevMcqRemSec = currMcqSec;
    prevTotalRemSec = currTotalSec;
  }

  function updateExamLiveTick(test) {
    const state = U.getTestState(test);
    const subs = mySubmissions[test.id] || {};
    const hasConsent = consentedTestId === test.id;
    const sig = `${state.phase}|${Boolean(subs.mcq)}|${Boolean(subs.written)}|${hasConsent}|${viewingQuestionAfterComplete}|${showingSolutionViewer}`;

    updateDualTimerHeader(test, state, subs);
    checkPreExamOmrWarning(test, state);
    checkTimeWarningMilestones(test, state, subs);

    const bigCd = document.getElementById('upcomingBigCountdown');
    if (bigCd && state.phase === 'upcoming') {
      bigCd.textContent = U.formatFullLiveCountdown(state.untilStartMs);
    }

    const mcqCardTimer = document.getElementById('mcqCardLiveTimer');
    if (mcqCardTimer) {
      mcqCardTimer.innerHTML = state.phase === 'upcoming'
        ? formatStaticMinutesHtml(state.mcqMin)
        : formatMinutesTimerHtml(state.mcqRemainingMs);
    }

    const writtenCardTimer = document.getElementById('writtenCardLiveTimer');
    if (writtenCardTimer) {
      writtenCardTimer.innerHTML = state.phase === 'upcoming'
        ? formatStaticMinutesHtml(state.writtenMin)
        : formatMinutesTimerHtml(state.totalExamRemainingMs);
    }

    if (lastRenderedSignature && lastRenderedSignature !== sig) {
      const prevPhase = lastRenderedSignature.split('|')[0];
      if (prevPhase === 'upcoming' && state.phase !== 'upcoming') {
        U.showToast('পরীক্ষা শুরু হয়েছে! নিয়মাবলিতে সম্মত হয়ে প্রশ্নপত্র দেখুন।', 'success');
        syncFreshExamData();
      } else if (prevPhase !== 'ended' && state.phase === 'ended') {
        U.showToast('পরীক্ষার সময় শেষ হয়েছে! নমুনা উত্তরপত্র দেখুন।');
        viewingQuestionAfterComplete = false;
        showingSolutionViewer = false;
        syncFreshExamData();
      }
      renderExamWorkspace(test);
    }
  }

  function updateDualTimerHeader(test, state, subs) {
    const totalBox = document.getElementById('totalTimerBox');
    const totalLabel = document.getElementById('totalTimerLabel');
    const totalVal = document.getElementById('totalTimerValue');

    const mcqBox = document.getElementById('mcqTimerBox');
    const mcqLabel = document.getElementById('mcqTimerLabel');
    const mcqVal = document.getElementById('mcqTimerValue');

    const fill = document.getElementById('examProgressFill');
    const alertBox = document.getElementById('examAlertBox');

    totalBox.className = 'exam-timer-box';
    mcqBox.className = 'exam-timer-box exam-timer-sub';
    fill.className = 'exam-progress-fill';
    alertBox.className = 'alert hidden';

    if (subs.written) {
      totalLabel.textContent = 'Exam Status';
      totalVal.textContent = 'Submitted ✓';
      totalBox.classList.add('timer-live');

      mcqBox.classList.add('hidden');
      fill.style.width = '100%';
      fill.classList.add('live');
      return;
    }

    if (state.phase === 'upcoming') {
      totalLabel.textContent = 'Starts in';
      totalVal.textContent = U.formatFullLiveCountdown(state.untilStartMs);
      mcqBox.classList.add('hidden');
      fill.style.width = '0%';
      return;
    }

    if (state.phase === 'mcq' || state.phase === 'written') {
      const elapsedTotal = state.totalExamDurationMs - state.totalExamRemainingMs;
      const pct = Math.min(100, Math.max(0, (elapsedTotal / state.totalExamDurationMs) * 100));
      fill.style.width = `${pct.toFixed(1)}%`;

      // Top box: Main Total Exam Countdown with compact Minute(s) unit (Red)
      totalLabel.textContent = 'Time Left';
      totalVal.innerHTML = formatMinutesTimerHtml(state.totalExamRemainingMs);
      totalBox.classList.add('timer-danger');
      fill.classList.add('danger');

      // Show MCQ timer directly underneath ONLY while MCQ is still active & not yet submitted;
      // Once MCQ is submitted or its timer ends, hide the secondary timer cleanly!
      if (!subs.mcq && state.mcqRemainingMs > 0) {
        mcqLabel.textContent = 'MCQ Time Left';
        mcqVal.innerHTML = formatMinutesTimerHtml(state.mcqRemainingMs);
        mcqBox.classList.add('timer-danger');
        if (state.mcqRemainingMs <= 5 * 60 * 1000) {
          alertBox.className = 'alert alert-danger';
          alertBox.textContent = 'MCQ সাবমিশনের ৫ মিনিটের কম বাকি! এখনই লেখা বন্ধ করে সাবমিশন প্রক্রিয়া শুরু করুন।';
        }
      } else {
        mcqBox.classList.add('hidden');
        if (state.totalExamRemainingMs <= 10 * 60 * 1000) {
          alertBox.className = 'alert alert-danger';
          alertBox.textContent = 'Written সাবমিশনের ১০ মিনিটের কম বাকি! এখনই লেখা বন্ধ করে সাবমিশন প্রক্রিয়া শুরু করুন।';
        }
      }
      return;
    }

    totalLabel.textContent = 'Exam Ended';
    totalVal.innerHTML = '00:00<span class="timer-unit">Minutes</span>';
    mcqBox.classList.add('hidden');
    fill.style.width = '100%';
  }

  /* ==================== STUDENT'S OWN SUBMITTED PAPER VIEWER MODAL ==================== */

  function openSubmittedPaperModal(subRecord, partTitle) {
    if (!subRecord) return;
    const titleEl = document.getElementById('submittedPaperModalTitle');
    const bodyEl = document.getElementById('submittedPaperViewerBody');
    const tabLink = document.getElementById('submittedPaperOpenTabLink');

    titleEl.textContent = `${partTitle} — আমার জমাকৃত উত্তরপত্র`;

    const rawUrl = subRecord.fileUrl || (subRecord.fileId && !String(subRecord.fileId).startsWith('demo-')
      ? `https://drive.google.com/file/d/${subRecord.fileId}/view`
      : '');
    const previewUrl = rawUrl.startsWith('data:') ? rawUrl : U.toDrivePreviewUrl(rawUrl);
    const openUrl = rawUrl.startsWith('data:') ? '' : U.toDriveOpenUrl(rawUrl);

    if (openUrl) {
      tabLink.href = openUrl;
      tabLink.classList.remove('hidden');
    } else {
      tabLink.classList.add('hidden');
    }

    if (previewUrl) {
      if (rawUrl.startsWith('data:image/')) {
        bodyEl.innerHTML = `<div style="text-align:center;"><img src="${previewUrl}" alt="${U.escapeHtml(partTitle)}" style="max-width:100%;max-height:70dvh;border-radius:6px;" /></div>`;
      } else {
        bodyEl.innerHTML = `
          <div class="pdf-frame-wrap" style="height:68dvh;min-height:380px;">
            <iframe class="pdf-iframe" src="${U.escapeHtml(previewUrl)}" allow="autoplay" title="Submitted Answer Sheet"></iframe>
          </div>
        `;
      }
    } else {
      bodyEl.innerHTML = `<div class="info-note">উত্তরপত্রটির প্রিভিউ লিংক পাওয়া যায়নি।</div>`;
    }

    document.getElementById('submittedPaperModal').classList.remove('hidden');
    pushModalHistory('submittedPaperModal');
  }

  /* ==================== SUBMISSION SUCCESS / EXAM ENDED & DIRECT SAMPLE ANSWER PAGE ==================== */

  /* ==================== WRITTEN RESULT (লিখিত অংশের মূল্যায়ন) ==================== */

  function renderWrittenResultCard(result) {
    if (!result || !result.total) return '';
    const nl2br = (txt) => U.escapeHtml(txt || '').replace(/\n/g, '<br>');
    const marks = (result.marks || []).filter((m) => m && m.label);
    const marksHtml = marks.length ? `
      <div class="wr-marks-grid">
        ${marks.map((m) => `
          <div class="wr-mark-cell ${/মোট|total/i.test(m.label) ? 'is-subtotal' : ''}">
            <span class="wr-mark-label">${U.escapeHtml(m.label)}</span>
            <span class="wr-mark-value">${m.value !== '' ? U.escapeHtml(m.value) : '—'}</span>
          </div>
        `).join('')}
      </div>
    ` : '';

    return `
      <div class="written-result-card">
        <div class="wr-head">
          <h4>লিখিত অংশের মূল্যায়ন</h4>
          <div class="wr-total">
            <span class="wr-total-num">${U.escapeHtml(result.total)}</span>
            ${result.outOf ? `<span class="wr-total-outof">/ ${U.escapeHtml(result.outOf)}</span>` : ''}
          </div>
        </div>
        ${result.isPartial ? `<div class="info-note wr-partial-note">খাতার কিছু অংশ পড়া যায়নি, তাই যতটুকু পড়া গেছে তার উপর নম্বর দেওয়া হয়েছে।</div>` : ''}
        ${marksHtml}
        ${result.feedback ? `
          <div class="wr-section">
            <div class="wr-section-title">মন্তব্য</div>
            <p class="wr-feedback">${nl2br(result.feedback)}</p>
          </div>
        ` : ''}
        ${result.notes ? `
          <details class="wr-section wr-notes">
            <summary class="wr-section-title">প্রশ্নভিত্তিক বিস্তারিত</summary>
            <p class="wr-feedback">${nl2br(result.notes)}</p>
          </details>
        ` : ''}
      </div>
    `;
  }

  function renderSubmissionSuccessPage(container, test, subs, isTimeEndedWithoutSubmit) {
    const mcqSub = subs.mcq || null;
    const writtenSub = subs.written || null;
    const solutionUrl = test.solutionDriveUrl || '';
    const solutionPreview = U.toDrivePreviewUrl(solutionUrl);
    const solutionOpen = U.toDriveOpenUrl(solutionUrl);
    const hasQuestionPdf = Boolean(test.keepViewableAfter && U.toDrivePreviewUrl(test.questionDriveUrl || test.mcqDriveUrl || ''));

    const heroBadge = isTimeEndedWithoutSubmit
      ? '<span class="badge badge-danger" style="margin-bottom:4px;">ENDED</span>'
      : '<span class="badge badge-live" style="margin-bottom:4px;">SUBMITTED</span>';
    const heroTitle = isTimeEndedWithoutSubmit
      ? 'পরীক্ষার নির্ধারিত সময় শেষ হয়েছে'
      : 'উত্তরপত্র সাবমিট সম্পন্ন';

    const renderPartReceiptBox = (label, subObj, btnId) => {
      if (subObj) {
        const subTime = subObj.submittedAt ? U.formatTimeWithSecondsEn(Date.parse(subObj.submittedAt)) : '';
        return `
          <div class="receipt-pair-box is-done">
            <div class="receipt-pair-head">
              <span class="receipt-check-badge" aria-hidden="true">✓</span>
              <strong>${label}</strong>
            </div>
            <div class="receipt-pair-time">${U.escapeHtml(subTime)}</div>
            <button type="button" class="btn btn-outline btn-sm receipt-view-btn" id="${btnId}">সাবমিটকৃত ${label} উত্তরপত্র দেখুন</button>
          </div>
        `;
      }
      return `
        <div class="receipt-pair-box is-missing">
          <div class="receipt-pair-head">
            <strong>${label}</strong>
          </div>
          <div class="receipt-pair-time muted">সাবমিট হয়নি</div>
        </div>
      `;
    };

    container.innerHTML = `
      <div class="completed-page-wrap">
        <div class="completed-hero-card" ${isTimeEndedWithoutSubmit ? 'style="border-color:var(--border-strong);border-top-color:var(--danger);"' : ''}>
          <div class="completed-hero-top">
            <div class="completed-hero-left">
              ${!isTimeEndedWithoutSubmit ? `<div class="completed-check-circle">${SUCCESS_CHECK_SVG}</div>` : ''}
              <div>
                ${heroBadge}
                <h3>${heroTitle}</h3>
              </div>
            </div>
            ${hasQuestionPdf ? `<div class="completed-hero-right"><button type="button" class="btn btn-question-highlight-lg" id="viewQuestionFromDoneBtn">প্রশ্নপত্র দেখুন →</button></div>` : ''}
          </div>

          <div class="completed-receipts-grid">
            ${renderPartReceiptBox('MCQ', mcqSub, 'viewSubmittedMcqBtn')}
            ${renderPartReceiptBox('Written', writtenSub, 'viewSubmittedWrittenBtn')}
          </div>
        </div>

        ${renderWrittenResultCard(subs.writtenResult)}

        <!-- Direct Embedded Sample Answer Preview with Compact Same-Line Full Screen & New Tab Buttons -->
        <div class="solution-section-card">
          <div class="solution-header">
            <h4>নমুনা উত্তরপত্র</h4>
            ${(solutionOpen || solutionPreview) ? `
              <div class="solution-pdf-actions">
                ${solutionPreview ? `<button type="button" class="btn btn-outline btn-xs" id="toggleFullscreenPdfBtn">ফুল স্ক্রিন</button>` : ''}
                ${solutionOpen ? `<a class="btn btn-outline btn-xs" href="${U.escapeHtml(solutionOpen)}" target="_blank" rel="noopener">নতুন ট্যাবে খুলুন ↗</a>` : ''}
              </div>
            ` : ''}
          </div>

          ${solutionPreview
            ? renderPdfContainerHtml(solutionPreview, '')
            : `<div class="info-note">এই মডেল টেস্টের নমুনা উত্তরপত্র এখনো যুক্ত করা হয়নি।</div>`}
        </div>
      </div>
    `;

    const viewQBtn = document.getElementById('viewQuestionFromDoneBtn');
    if (viewQBtn) {
      viewQBtn.addEventListener('click', () => {
        viewingQuestionAfterComplete = true;
        window.history.pushState({ tmView: 'exam-question', testId: test.id }, '', `#exam-${test.id}-question`);
        renderExamWorkspace(test);
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
    }

    const viewMcqBtn = document.getElementById('viewSubmittedMcqBtn');
    if (viewMcqBtn && mcqSub) {
      viewMcqBtn.addEventListener('click', () => openSubmittedPaperModal(mcqSub, 'MCQ'));
    }

    const viewWrittenBtn = document.getElementById('viewSubmittedWrittenBtn');
    if (viewWrittenBtn && writtenSub) {
      viewWrittenBtn.addEventListener('click', () => openSubmittedPaperModal(writtenSub, 'Written'));
    }

    bindPdfFullscreen();
  }

  /* ==================== UNIFIED SINGLE-PDF + STRICT ONE-TIME UPLOAD WORKSPACE ==================== */

  function renderExamWorkspace(test) {
    const state = U.getTestState(test);
    const subs = mySubmissions[test.id] || {};
    const hasConsent = consentedTestId === test.id;
    lastRenderedSignature = `${state.phase}|${Boolean(subs.mcq)}|${Boolean(subs.written)}|${hasConsent}|${viewingQuestionAfterComplete}|${showingSolutionViewer}`;

    updateDualTimerHeader(test, state, subs);

    const workspace = document.getElementById('examWorkspace');
    const isAdmin = currentUser.role === 'admin';

    // 0. If Written has been submitted -> Dedicated Submission Success & Sample Answer Page!
    if (subs.written && !viewingQuestionAfterComplete) {
      renderSubmissionSuccessPage(workspace, test, subs, false);
      return;
    }

    // 0b. If Exam Time has Ended (even without Written submission) -> Show Exam Ended + Sample Answer Button!
    if (state.phase === 'ended' && !isAdmin && !viewingQuestionAfterComplete) {
      renderSubmissionSuccessPage(workspace, test, subs, true);
      return;
    }

    // 1. Upcoming -> Large Countdown View + Full Exam Rules displayed right below!
    if (state.phase === 'upcoming' && !isAdmin) {
      workspace.innerHTML = `
        <div class="card exam-locked-card">
          <span class="badge badge-accent mb-12">Time Left</span>
          <h3>${U.escapeHtml(test.title)}</h3>
          <p>${U.escapeHtml(U.formatCompactDateDay(test.examDate))} • ${U.escapeHtml(U.formatTimeEn(state.startMs))}</p>
          <div id="upcomingBigCountdown" class="big-countdown">${U.formatFullLiveCountdown(state.untilStartMs)}</div>
          <p class="muted">নির্দিষ্ট সময়ের ১০ মিনিট পূর্বেই আসন গ্রহণ নিশ্চিত করুন এবং OMR শিটের নির্ধারিত স্থানে নিয়মানুযায়ী আপনার রোল নং, সিরিয়াল নং সহ অন্যান্য তথ্য সঠিক ও নির্ভুলভাবে পূরণ শুরু করুন। নির্ধারিত সময়ে প্রশ্নপত্র দেখতে পারবেন।</p>
        </div>
        <div class="upcoming-rules-wrap">${window.TMRules.renderRulesHtml()}</div>
      `;
      return;
    }

    // 2. Require Rules Consent before viewing PDF (during active exam)
    if (!hasConsent) {
      workspace.innerHTML = `
        <div class="card exam-locked-card">
          <span class="badge badge-danger mb-12">LIVE NOW</span>
          <h3>প্রশ্নপত্র দেখতে নিয়মাবলিতে সম্মতি দিন</h3>
          <p>নিয়মাবলিতে সম্মতি প্রদান করলেই প্রশ্নপত্র এবং সাবমিশন অপশন ওপেন হবে।</p>
          <button type="button" class="btn btn-live" id="openConsentNowBtn">নিয়মাবলি দেখুন ও সম্মতি দিন →</button>
        </div>
      `;
      document.getElementById('openConsentNowBtn').addEventListener('click', () => openRulesConsentModal(test));
      return;
    }

    const pdfUrl = test.questionDriveUrl || test.mcqDriveUrl || '';
    const previewUrl = U.toDrivePreviewUrl(pdfUrl);
    const openUrl = U.toDriveOpenUrl(pdfUrl);
    const mcqSub = subs.mcq || null;
    const writtenSub = subs.written || null;

    // Strict One-Time Submission + Auto-unlock Written once MCQ is submitted OR MCQ time finishes!
    const canUploadMcq = !mcqSub && (isAdmin || (state.phase === 'mcq' && state.mcqRemainingMs > 0));
    const writtenUnlocked = Boolean(mcqSub) || state.phase === 'written';
    const canUploadWritten = !writtenSub && writtenUnlocked && (isAdmin || state.phase === 'mcq' || state.phase === 'written');

    const autoMcqName = U.buildSuggestedPdfName(currentUser, test, 'MCQ');
    const autoWrittenName = U.buildSuggestedPdfName(currentUser, test, 'Written');

    workspace.innerHTML = `
      ${(writtenSub || (state.phase === 'ended' && !isAdmin)) ? `
        <div class="alert ${writtenSub ? 'alert-live' : 'alert-warn'}" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span>${writtenSub ? 'আপনার উত্তরপত্র সফলভাবে সাবমিট হয়ে গেছে।' : 'পরীক্ষার নির্ধারিত সময় শেষ হয়েছে।'}</span>
          <button type="button" class="btn btn-live btn-sm" id="backToSuccessPageBtn">← নমুনা উত্তরপত্র দেখুন</button>
        </div>
      ` : ''}

      ${state.phase === 'upcoming' && isAdmin ? `<div class="alert alert-warn">এডমিন প্রিভিউ মোড: নির্ধারিত সময়ের আগেই আপনি প্রশ্নপত্র ও আপলোড বক্স দেখতে পাচ্ছেন।</div>` : ''}

      <!-- Unified Question Paper PDF (Clean header without exam time/marks clutter) -->
      <div class="card exam-toolbar">
        <div class="exam-toolbar-info">
          <strong>প্রশ্নপত্র</strong>
        </div>
        <div class="exam-toolbar-actions">
          ${openUrl ? `<a class="btn btn-outline btn-sm" href="${U.escapeHtml(openUrl)}" target="_blank" rel="noopener">নতুন ট্যাবে PDF ↗</a>` : ''}
          ${previewUrl ? `<button type="button" class="btn btn-outline btn-sm" id="toggleFullscreenPdfBtn">ফুলস্ক্রিন</button>` : ''}
        </div>
      </div>

      ${renderPdfContainerHtml(previewUrl, 'এই মডেল টেস্টের প্রশ্নপত্র এখনো যুক্ত করা হয়নি।')}

      <!-- Prominent Sequential Submission Section -->
      <section class="submission-stack" aria-label="উত্তরপত্র সাবমিশন">
        <div class="submission-section-heading">
          <h3>উত্তরপত্র সাবমিশন</h3>
          <span class="muted">সতর্কতা: কেবল একবারই সাবমিট করা যাবে। তাই চূড়ান্ত নিশ্চিত হয়ে সাবমিট করুন।</span>
        </div>

        <!-- MCQ SUBMISSION -->
        <div class="submit-step-card ${mcqSub ? 'step-done' : 'step-active'}">
          <div class="submit-step-head">
            <div class="submit-step-title-row">
              <span class="step-bullet-dot ${mcqSub ? 'is-done' : ''}" aria-hidden="true">${mcqSub ? '✓' : ''}</span>
              <h4>MCQ উত্তরপত্র সাবমিশন</h4>
            </div>
            <span class="badge ${mcqSub ? 'badge-live' : (canUploadMcq ? 'badge-danger' : 'badge-subtle')}">
              ${mcqSub ? 'Submitted ✓' : (canUploadMcq ? 'Open' : 'Closed')}
            </span>
          </div>

          ${!mcqSub && (state.phase === 'mcq' || (state.phase === 'upcoming' && isAdmin)) ? `
            <div class="mcq-upload-countdown-bar">
              <span class="mcq-upload-countdown-label">MCQ Submission Time Left</span>
              <span class="mcq-upload-countdown-time" id="mcqCardLiveTimer">${state.phase === 'upcoming' ? formatStaticMinutesHtml(state.mcqMin) : formatMinutesTimerHtml(state.mcqRemainingMs)}</span>
            </div>
          ` : ''}

          ${mcqSub ? `
            <div class="upload-receipt">
              <div>
                <strong>✓ MCQ সাবমিট সম্পন্ন</strong>
                <div class="upload-receipt-meta">সময়: ${U.formatTimeWithSecondsEn(Date.parse(mcqSub.submittedAt))}</div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" id="viewInlineMcqPaperBtn">সাবমিটকৃত MCQ উত্তরপত্র দেখুন</button>
            </div>
          ` : (canUploadMcq ? `
            <label class="upload-dropzone" id="mcqDropzone" for="mcqFileInput">
              <input type="file" id="mcqFileInput" accept=".pdf,application/pdf,image/jpeg,image/png" />
              <div class="upload-icon-circle" id="mcqDropIcon">${UPLOAD_ICON_SVG}</div>
              <div class="upload-dropzone-cta" id="mcqDropCta">এখানে ক্লিক করে MCQ উত্তরপত্র সিলেক্ট করুন</div>
              <div class="upload-dropzone-sub" id="mcqDropSub">নির্ধারিত ফরম্যাট অনুযায়ী ফাইল সিলেক্ট করুন • সর্বোচ্চ ${window.TM_CONFIG.MAX_UPLOAD_MB} MB</div>
            </label>
            <div class="upload-action-footer upload-action-end">
              <button type="button" class="btn btn-live btn-submit-lg" id="uploadMcqBtn">MCQ উত্তরপত্র সাবমিট করুন</button>
            </div>
          ` : `<div class="alert alert-danger">${U.escapeHtml(U.formatTimeEn(state.mcqEndMs))}-এর পর আর MCQ উত্তরপত্র সাবমিট করা যাবে না।</div>`)}
        </div>

        <!-- WRITTEN SUBMISSION (Directly underneath MCQ — LOCKED until MCQ succeeds or MCQ time ends!) -->
        <div class="submit-step-card ${writtenSub ? 'step-done' : (writtenUnlocked ? 'step-active' : 'step-locked')}">
          <div class="submit-step-head">
            <div class="submit-step-title-row">
              <span class="step-bullet-dot ${writtenSub ? 'is-done' : (!writtenUnlocked ? 'is-locked' : '')}" aria-hidden="true">${writtenSub ? '✓' : ''}</span>
              <h4>Written উত্তরপত্র সাবমিশন</h4>
            </div>
            <span class="badge ${writtenSub ? 'badge-live' : (writtenUnlocked ? (canUploadWritten ? 'badge-accent' : 'badge-danger') : 'badge-subtle')}">
              ${writtenSub ? 'Submitted ✓' : (writtenUnlocked ? (canUploadWritten ? 'Open' : 'Closed') : 'Locked')}
            </span>
          </div>

          ${!writtenUnlocked ? `
            <div class="locked-upload-banner">
              <div class="lock-icon-box">${LOCK_ICON_SVG}</div>
              <div>
                <strong>Written সাবমিশন লকড!</strong>
                <div class="muted" style="font-size:0.86rem;margin-top:2px;">উপরে MCQ উত্তরপত্র সাবমিট করলে অথবা MCQ-এর নির্ধারিত সময় শেষ হলে Written সাবমিট করার অপশন আনলক হবে।</div>
              </div>
            </div>
          ` : (writtenSub ? `
            <div class="upload-receipt">
              <div>
                <strong>✓ Written সাবমিট সম্পন্ন</strong>
                <div class="upload-receipt-meta">সময়: ${U.formatTimeWithSecondsEn(Date.parse(writtenSub.submittedAt))}</div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" id="viewInlineWrittenPaperBtn">সাবমিটকৃত Written উত্তরপত্র দেখুন</button>
            </div>
          ` : (canUploadWritten ? `
            <div class="mcq-upload-countdown-bar">
              <span class="mcq-upload-countdown-label">Written Submission Time Left</span>
              <span class="mcq-upload-countdown-time" id="writtenCardLiveTimer">${state.phase === 'upcoming' ? formatStaticMinutesHtml(state.writtenMin) : formatMinutesTimerHtml(state.totalExamRemainingMs)}</span>
            </div>
            <label class="upload-dropzone" id="writtenDropzone" for="writtenFileInput">
              <input type="file" id="writtenFileInput" accept=".pdf,application/pdf" />
              <div class="upload-icon-circle" id="writtenDropIcon">${UPLOAD_ICON_SVG}</div>
              <div class="upload-dropzone-cta" id="writtenDropCta">এখানে ক্লিক করে Written ফাইল সিলেক্ট করুন</div>
              <div class="upload-dropzone-sub" id="writtenDropSub">সব পাতা ধারাবাহিকভাবে সাজানো সিঙ্গেল PDF ফাইল দিন • সর্বোচ্চ ${window.TM_CONFIG.MAX_UPLOAD_MB} MB</div>
            </label>
            <div class="upload-action-footer upload-action-end">
              <button type="button" class="btn btn-live btn-submit-lg" id="uploadWrittenBtn">Written সাবমিট করুন</button>
            </div>
          ` : `<div class="alert alert-danger">${U.escapeHtml(U.formatTimeEn(state.examEndMs))}-এর পর আর Written খাতা সাবমিট করা যাবে না।</div>`))}
        </div>
      </section>
    `;

    bindPdfFullscreen();
    bindDropzone('mcqDropzone', 'mcqFileInput', 'mcqDropIcon', 'mcqDropCta', 'mcqDropSub');
    bindDropzone('writtenDropzone', 'writtenFileInput', 'writtenDropIcon', 'writtenDropCta', 'writtenDropSub');

    const backDoneBtn = document.getElementById('backToSuccessPageBtn');
    if (backDoneBtn) {
      backDoneBtn.addEventListener('click', handleInAppBack);
    }

    const uploadMcqBtn = document.getElementById('uploadMcqBtn');
    if (uploadMcqBtn) {
      uploadMcqBtn.addEventListener('click', () => handlePaperUpload(test, 'mcq', 'mcqFileInput', uploadMcqBtn));
    }

    const uploadWrittenBtn = document.getElementById('uploadWrittenBtn');
    if (uploadWrittenBtn) {
      uploadWrittenBtn.addEventListener('click', () => handlePaperUpload(test, 'written', 'writtenFileInput', uploadWrittenBtn));
    }

    const viewInlineMcqBtn = document.getElementById('viewInlineMcqPaperBtn');
    if (viewInlineMcqBtn && mcqSub) {
      viewInlineMcqBtn.addEventListener('click', () => openSubmittedPaperModal(mcqSub, 'MCQ'));
    }

    const viewInlineWrittenBtn = document.getElementById('viewInlineWrittenPaperBtn');
    if (viewInlineWrittenBtn && writtenSub) {
      viewInlineWrittenBtn.addEventListener('click', () => openSubmittedPaperModal(writtenSub, 'Written'));
    }
  }

  function bindDropzone(zoneId, inputId, iconId, ctaId, subId) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    if (!zone || !input) return;

    const showFileState = (file) => {
      if (!file) return;
      zone.classList.add('has-file');
      document.getElementById(iconId).innerHTML = FILE_CHECK_SVG;
      document.getElementById(ctaId).textContent = `Selected: ${file.name}`;
      const sizeStr = file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
      document.getElementById(subId).textContent = `Size: ${sizeStr} • ফাইল বদলাতে চাইলে আবার ক্লিক করুন`;
    };

    input.addEventListener('change', () => {
      if (input.files && input.files[0]) showFileState(input.files[0]);
    });

    ['dragenter', 'dragover'].forEach((evt) => {
      zone.addEventListener(evt, (e) => {
        e.preventDefault();
        zone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      zone.addEventListener(evt, () => zone.classList.remove('is-dragover'));
    });
  }

  async function handlePaperUpload(test, part, inputId, btn) {
    const input = document.getElementById(inputId);
    const file = input && input.files && input.files[0];
    if (!file) {
      U.showToast('প্রথমে আপলোড বক্সে ক্লিক করে আপনার ফাইলটি সিলেক্ট করুন।', 'error');
      return;
    }

    const maxBytes = (window.TM_CONFIG.MAX_UPLOAD_MB || 15) * 1024 * 1024;
    if (file.size > maxBytes) {
      U.showToast(`ফাইলের সাইজ ${window.TM_CONFIG.MAX_UPLOAD_MB} MB-এর কম হতে হবে।`, 'error');
      return;
    }

    if (part === 'written' && !/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      U.showToast('Written অংশের জন্য একটিমাত্র PDF ফাইল আপলোড করুন।', 'error');
      return;
    }

    const partLabel = part === 'mcq' ? 'MCQ উত্তরপত্র' : 'Written উত্তরপত্র';
    if (!window.confirm(`আপনি কি নিশ্চিতভাবে "${file.name}" ফাইলটি ${partLabel} হিসেবে সাবমিট করতে চান? একবার সাবমিট হয়ে গেলে আর পরিবর্তন করা যাবে না।`)) {
      return;
    }

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'আপলোড হচ্ছে...';

    try {
      const base64Data = await U.fileToBase64(file);
      const res = await Api.submitPaper({
        testId: test.id,
        part,
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        base64Data
      });

      if (!res || !res.ok) {
        throw new Error((res && res.error) || 'ফাইল আপলোড ব্যর্থ হয়েছে।');
      }

      mySubmissions = res.mySubmissions || mySubmissions;
      if (Array.isArray(res.tests)) allTests = res.tests;

      const freshTest = allTests.find((t) => t.id === test.id) || test;

      if (part === 'mcq') {
        U.showToast('MCQ উত্তরপত্র সাবমিট হয়েছে!', 'success');
      } else {
        // Written submitted -> Navigate directly to Submission Success & Sample Answer Page!
        viewingQuestionAfterComplete = false;
        showingSolutionViewer = false;
        U.showToast('Written উত্তরপত্র সফলভাবে সাবমিট হয়েছে!', 'success');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      renderExamWorkspace(freshTest);
    } catch (err) {
      U.showToast(err.message || 'আপলোড করতে সমস্যা হয়েছে।', 'error');
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  function renderPdfContainerHtml(previewUrl, emptyMsg) {
    if (!previewUrl) {
      return `
        <div class="card exam-locked-card">
          <h3>ফাইল এখনো যুক্ত করা হয়নি</h3>
          <p>${U.escapeHtml(emptyMsg)}</p>
        </div>
      `;
    }
    return `
      <div id="pdfFrameWrap" class="pdf-frame-wrap">
        <button type="button" id="closeFullscreenPdfBtn" class="btn btn-primary btn-sm pdf-fullscreen-close hidden">
          ফুলস্ক্রিন বন্ধ করুন ×
        </button>
        <iframe class="pdf-iframe" src="${U.escapeHtml(previewUrl)}" allow="autoplay" title="PDF Viewer"></iframe>
      </div>
    `;
  }

  function bindPdfFullscreen() {
    const toggleBtn = document.getElementById('toggleFullscreenPdfBtn');
    const closeBtn = document.getElementById('closeFullscreenPdfBtn');
    const wrap = document.getElementById('pdfFrameWrap');
    if (!toggleBtn || !wrap) return;

    const setFs = (on) => {
      wrap.classList.toggle('is-fullscreen', on);
      if (closeBtn) closeBtn.classList.toggle('hidden', !on);
      document.body.style.overflow = on ? 'hidden' : '';
      if (on) {
        window.history.pushState({ tmView: openTestId ? 'exam' : 'dashboard', testId: openTestId, tmFullscreen: true }, '', window.location.hash || '#dashboard');
      } else if (window.history.state && window.history.state.tmFullscreen) {
        window.history.back();
      }
    };

    toggleBtn.addEventListener('click', () => setFs(true));
    if (closeBtn) closeBtn.addEventListener('click', () => setFs(false));
  }

  return {
    init,
    updateData,
    stopTicker,
    openExamRoom,
    handlePopState
  };
})();
