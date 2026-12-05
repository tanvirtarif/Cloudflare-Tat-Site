/**
 * Utility helpers: Drive URL parsing, Bengali date/time formatting,
 * dual 90-min total + 45-min MCQ timer engine, and file upload helpers.
 */
window.TMUtils = (function () {
  let clockOffsetMs = 0;

  function syncServerTime(isoString) {
    if (!isoString) return;
    const serverMs = Date.parse(isoString);
    if (!Number.isNaN(serverMs)) {
      clockOffsetMs = serverMs - Date.now();
    }
  }

  function nowMs() {
    return Date.now() + clockOffsetMs;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function extractDriveFileId(url) {
    if (!url) return null;
    const trimmed = String(url).trim();
    const patterns = [
      /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/,
      /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]{10,})/,
      /drive\.google\.com\/uc\?(?:[^#]*&)?id=([a-zA-Z0-9_-]{10,})/,
      /docs\.google\.com\/(?:document|presentation|spreadsheets)\/d\/([a-zA-Z0-9_-]{10,})/
    ];
    for (const re of patterns) {
      const m = trimmed.match(re);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  function toDrivePreviewUrl(url) {
    if (!url) return '';
    const trimmed = String(url).trim();
    const fileId = extractDriveFileId(trimmed);
    if (fileId) {
      return `https://drive.google.com/file/d/${fileId}/preview`;
    }
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return '';
  }

  function toDriveOpenUrl(url) {
    if (!url) return '';
    const trimmed = String(url).trim();
    const fileId = extractDriveFileId(trimmed);
    if (fileId) {
      return `https://drive.google.com/file/d/${fileId}/view`;
    }
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return '';
  }

  function parseLocalDateTime(dateStr, timeStr) {
    if (!dateStr) return NaN;
    const dParts = String(dateStr).trim().split('-').map(Number);
    if (dParts.length !== 3 || dParts.some(Number.isNaN)) return NaN;

    const tParts = String(timeStr || '11:00').trim().split(':').map(Number);
    const hours = Number.isNaN(tParts[0]) ? 11 : tParts[0];
    const mins = Number.isNaN(tParts[1]) ? 0 : tParts[1];

    return new Date(dParts[0], dParts[1] - 1, dParts[2], hours, mins, 0, 0).getTime();
  }

  /**
   * Dual Timer Engine (No Grace Time):
   * - Before startMs: `upcoming` with live countdown (`untilStartMs`)
   * - From startMs to examEndMs (mcqMin + writtenMin, configurable per test):
   *     1) Main Exam Countdown (`totalExamRemainingMs`: startMs -> examEndMs)
   *     2) Separate MCQ Countdown (`mcqRemainingMs`: startMs -> mcqEndMs)
   * - After examEndMs: `ended`
   */
  function getTestState(test, currentMs) {
    const now = currentMs != null ? currentMs : nowMs();
    const startMs = parseLocalDateTime(test.examDate, test.startTime);
    const mcqMin = Math.max(1, Number(test.mcqDuration) || 45);
    const writtenMin = Math.max(1, Number(test.writtenDuration) || 45);
    const totalExamMin = mcqMin + writtenMin;

    if (Number.isNaN(startMs)) {
      return {
        phase: 'upcoming',
        startMs: 0,
        mcqEndMs: 0,
        examEndMs: 0,
        writtenEndMs: 0,
        finalEndMs: 0,
        mcqMin,
        writtenMin,
        totalExamMin,
        untilStartMs: 0,
        mcqRemainingMs: 0,
        totalExamRemainingMs: 0,
        remainingMs: 0,
        totalExamDurationMs: totalExamMin * 60000,
        mcqDurationMs: mcqMin * 60000
      };
    }

    const mcqEndMs = startMs + mcqMin * 60 * 1000;
    const examEndMs = startMs + totalExamMin * 60 * 1000;

    const untilStartMs = Math.max(0, startMs - now);
    const mcqRemainingMs = now < startMs ? mcqMin * 60000 : Math.max(0, mcqEndMs - now);
    const totalExamRemainingMs = now < startMs ? totalExamMin * 60000 : Math.max(0, examEndMs - now);

    let phase = 'ended';
    let remainingMs = 0;

    if (now < startMs) {
      phase = 'upcoming';
      remainingMs = untilStartMs;
    } else if (now < mcqEndMs) {
      phase = 'mcq';
      remainingMs = totalExamRemainingMs;
    } else if (now < examEndMs) {
      phase = 'written';
      remainingMs = totalExamRemainingMs;
    } else {
      phase = 'ended';
      remainingMs = 0;
    }

    return {
      phase,
      startMs,
      mcqEndMs,
      examEndMs,
      writtenEndMs: examEndMs,
      finalEndMs: examEndMs,
      mcqMin,
      writtenMin,
      totalExamMin,
      untilStartMs,
      mcqRemainingMs,
      totalExamRemainingMs,
      remainingMs,
      totalExamDurationMs: totalExamMin * 60000,
      mcqDurationMs: mcqMin * 60000
    };
  }

  /**
   * Format countdown for active timers (always MM:SS, e.g. 89:45 or 44:12, or HH:MM:SS if >= 100 min)
   */
  function formatExamTimer(ms, forceMinutesOnly) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const pad = (n) => String(n).padStart(2, '0');
    if (forceMinutesOnly) {
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      return `${pad(mins)}:${pad(secs)}`;
    }
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    return `${pad(mins)}:${pad(secs)}`;
  }

  /**
   * Format full live ticking countdown with English day / days: e.g. "1 day 18:33:12" or "2 days 18:33:12"
   */
  function formatFullLiveCountdown(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (days > 0) {
      const unit = days === 1 ? 'day' : 'days';
      return `${days} ${unit} ${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }

  /**
   * English 12-hour AM/PM time format: e.g. "11:00 AM", "12:30 PM"
   */
  function formatTimeEn(epochMs) {
    if (!epochMs || Number.isNaN(epochMs)) return '--:--';
    const d = new Date(epochMs);
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${String(h12).padStart(2, '0')}:${m} ${ampm}`;
  }

  function formatTimeWithSecondsEn(epochMs) {
    if (!epochMs || Number.isNaN(epochMs)) return '--:--:--';
    const d = new Date(epochMs);
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const s = String(d.getSeconds()).padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${String(h12).padStart(2, '0')}:${m}:${s} ${ampm}`;
  }

  function formatDateBn(dateStr) {
    if (!dateStr) return 'TBD';
    const ms = parseLocalDateTime(dateStr, '12:00');
    if (Number.isNaN(ms)) return dateStr;
    try {
      return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(new Date(ms));
    } catch {
      return dateStr;
    }
  }

  /**
   * English short weekday: Sun, Mon, Tue, Wed, Thu, Fri, Sat
   */
  function formatWeekdayShort(dateStr) {
    const ms = parseLocalDateTime(dateStr, '12:00');
    if (Number.isNaN(ms)) return '';
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days[new Date(ms).getDay()] || '';
  }

  function formatShortDateDDMMYY(dateStr) {
    const p = String(dateStr || '').split('-');
    if (p.length !== 3) return dateStr || '';
    return `${p[2]}/${p[1]}/${p[0].slice(-2)}`;
  }

  function formatCompactDateDay(dateStr) {
    if (!dateStr) return '';
    const ms = parseLocalDateTime(dateStr, '12:00');
    if (Number.isNaN(ms)) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const d = new Date(ms);
    const dayNum = String(d.getDate()).padStart(2, '0');
    const mon = months[d.getMonth()] || '';
    const wd = formatWeekdayShort(dateStr);
    return `${dayNum} ${mon}, ${wd}`;
  }

  function buildSuggestedPdfName(user, test) {
    const code = String(test && test.code ? test.code : 'FMT01').trim().replace(/\s+/g, '');
    const studentCode = String(user && user.roll ? user.roll : (user && user.username ? user.username : 'Student'))
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9\u0980-\u09FF_-]/g, '');
    return `${code}_${studentCode || 'Student'}.pdf`;
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(new Error('ফাইলটি পড়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'));
      reader.readAsDataURL(file);
    });
  }

  // Official Friday off-days from the Dec 2026 routine
  const ROUTINE_OFF_DAYS = [
    { date: '2026-12-04', label: 'বিরতি (সাপ্তাহিক ছুটি)' },
    { date: '2026-12-11', label: 'বিরতি (সাপ্তাহিক ছুটি)' },
    { date: '2026-12-18', label: 'বিরতি (চূড়ান্ত প্রস্তুতি)' }
  ];

  let toastTimer = null;
  function showToast(message, type) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.className = 'toast';
    if (type === 'error') el.classList.add('toast-error');
    if (type === 'success') el.classList.add('toast-success');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 3500);
  }

  return {
    syncServerTime,
    nowMs,
    escapeHtml,
    extractDriveFileId,
    toDrivePreviewUrl,
    toDriveOpenUrl,
    parseLocalDateTime,
    getTestState,
    formatExamTimer,
    formatFullLiveCountdown,
    formatTimeBn: formatTimeEn,
    formatTimeEn,
    formatTimeWithSecondsEn,
    formatDateBn,
    formatWeekdayShort,
    formatShortDateDDMMYY,
    formatCompactDateDay,
    buildSuggestedPdfName,
    fileToBase64,
    ROUTINE_OFF_DAYS,
    showToast
  };
})();
