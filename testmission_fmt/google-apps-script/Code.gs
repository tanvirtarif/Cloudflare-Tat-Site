/**
 * TestMission DU B Final Model Test (ProjectConsistency × Finishers byTanvirTarif)
 * Google Apps Script Backend — Google Sheets + Google Drive Auto-Folder Upload (MCQ & Written)
 *
 * সেটআপ ধাপ:
 * ১. Google Sheet-এ Extensions > Apps Script খুলুন।
 * ২. এই সম্পূর্ণ কোডটি Code.gs-এ পেস্ট করে Save করুন।
 * ৩. প্রথমবার setupSheets() রান করুন (আগে Tests শিট থাকলে নতুন রুটিনের জন্য resetRoutineTests() রান করতে পারেন)।
 * ৪. Deploy > New deployment (বা Manage deployments > Edit > New version) > Web app (Execute as: Me, Who has access: Anyone)।
 * ৫. প্রাপ্ত Web App URL-টি js/config.js-এ API_URL হিসেবে বসান।
 */

const SHEET_USERS = 'Users';
const SHEET_TESTS = 'Tests';
const SHEET_SUBMISSIONS = 'Submissions';
const SHEET_SETTINGS = 'Settings';
const DEFAULT_ROOT_FOLDER_NAME = 'TestMission_DU_B_Submissions';

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Users Sheet (Row 2 = প্রথম ইউজার রো সবসময় Admin)
  let usersSheet = ss.getSheetByName(SHEET_USERS);
  if (!usersSheet) {
    usersSheet = ss.insertSheet(SHEET_USERS);
    usersSheet.appendRow(['username', 'password', 'name', 'roll', 'serial', 'status']);
    usersSheet.appendRow(['admin', 'admin123', 'Tanvir Tarif (Admin)', 'ADMIN', '000', 'active']);
    usersSheet.appendRow(['du101', '123456', 'তানভীর আহমেদ', '1001', 'S-01', 'active']);
    usersSheet.appendRow(['du102', '123456', 'নুসরাত জাহান', '1002', 'S-02', 'active']);
    styleHeaderRow_(usersSheet);
  }

  // 2. Tests Sheet (ডিসেম্বর ২০২৬-এর সম্পূর্ণ রুটিন)
  let testsSheet = ss.getSheetByName(SHEET_TESTS);
  if (!testsSheet) {
    testsSheet = ss.insertSheet(SHEET_TESTS);
    populateDefaultRoutine_(testsSheet);
  }

  // 3. Submissions Sheet
  let subSheet = ss.getSheetByName(SHEET_SUBMISSIONS);
  if (!subSheet) {
    subSheet = ss.insertSheet(SHEET_SUBMISSIONS);
    subSheet.appendRow([
      'submissionId',
      'submittedAt',
      'testId',
      'testCode',
      'username',
      'name',
      'roll',
      'serial',
      'part',
      'fileName',
      'fileId',
      'fileUrl',
      'folderUrl',
      'fileSizeKb'
    ]);
    styleHeaderRow_(subSheet);
  }

  // 4. Settings Sheet
  let settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
  if (!settingsSheet) {
    settingsSheet = ss.insertSheet(SHEET_SETTINGS);
    settingsSheet.appendRow(['key', 'value']);
    settingsSheet.appendRow(['courseTitle', 'TestMission DU B Final Model Test']);
    settingsSheet.appendRow(['subtitle', '(ProjectConsistency × Finishers byTanvirTarif)']);
    settingsSheet.appendRow(['telegramUrl', 'https://t.me/']);
    settingsSheet.appendRow(['classroomUrl', 'https://classroom.google.com/']);
    settingsSheet.appendRow(['submissionsRootFolderId', '']);
    settingsSheet.appendRow(['notice', 'সকাল ১০:৫০-এ আসন গ্রহণ ও ১০:৫৫-এ OMR পূরণ শুরু করুন। ঠিক সকাল ১১:০০টায় ৯০ মিনিটের পরীক্ষা শুরু হবে।']);
    styleHeaderRow_(settingsSheet);
  }

  getOrCreateRootSubmissionsFolder_();
}

function resetRoutineTests() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let testsSheet = ss.getSheetByName(SHEET_TESTS);
  if (!testsSheet) testsSheet = ss.insertSheet(SHEET_TESTS);
  else testsSheet.clear();
  populateDefaultRoutine_(testsSheet);
}

function populateDefaultRoutine_(testsSheet) {
  testsSheet.appendRow([
    'id',
    'code',
    'title',
    'examDate',
    'startTime',
    'mcqDuration',
    'writtenDuration',
    'questionDriveUrl',
    'solutionDriveUrl',
    'mcqFolderId',
    'writtenFolderId',
    'keepViewableAfter',
    'active',
    'category'
  ]);

  const routine = [
    ['du-iba', 'DU IBA', 'DU IBA Admission Exam', '2026-12-05', '11:00', 45, 45, '', '', '', '', true, true, 'milestone'],
    ['fmt-01', 'FMT 01', 'Final Model Test 01', '2026-12-06', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['fmt-02', 'FMT 02', 'Final Model Test 02', '2026-12-07', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['fmt-03', 'FMT 03', 'Final Model Test 03', '2026-12-08', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['fmt-04', 'FMT 04', 'Final Model Test 04', '2026-12-09', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['fmt-05', 'FMT 05', 'Final Model Test 05', '2026-12-10', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['du-a', 'DU A', 'DU A Unit Admission Exam', '2026-12-12', '11:00', 45, 45, '', '', '', '', true, true, 'milestone'],
    ['fmt-06', 'FMT 06', 'Final Model Test 06', '2026-12-13', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['fmt-07', 'FMT 07', 'Final Model Test 07', '2026-12-14', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['fmt-08', 'FMT 08', 'Final Model Test 08', '2026-12-15', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['fmt-09', 'FMT 09', 'Final Model Test 09', '2026-12-16', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['fmt-10', 'FMT 10', 'Final Model Test 10', '2026-12-17', '11:00', 45, 45, '', '', '', '', true, true, 'model_test'],
    ['du-b', 'DU B', 'DU B Unit Final Admission Exam', '2026-12-19', '11:00', 45, 45, '', '', '', '', true, true, 'milestone']
  ];

  routine.forEach(function (row) {
    row[3] = "'" + row[3];
    row[4] = "'" + row[4];
    testsSheet.appendRow(row);
  });

  styleHeaderRow_(testsSheet);
}

function styleHeaderRow_(sheet) {
  const headerRange = sheet.getRange(1, 1, 1, sheet.getLastColumn());
  headerRange.setFontWeight('bold');
  headerRange.setBackground('#1b365d');
  headerRange.setFontColor('#ffffff');
  sheet.setFrozenRows(1);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'ping';
    if (action === 'ping' || action === 'serverTime') {
      return jsonResponse_({
        ok: true,
        service: 'TestMission DU B Model Test API',
        serverTime: new Date().toISOString()
      });
    }
    return jsonResponse_({ ok: false, error: 'Invalid GET action' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action;

    if (action === 'login') {
      return jsonResponse_(handleLogin_(body.username, body.password));
    }

    const authUser = verifyCredentials_(body.auth && body.auth.username, body.auth && body.auth.password);
    if (!authUser) {
      return jsonResponse_({ ok: false, error: 'অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে পুনরায় লগইন করুন।', code: 'UNAUTHORIZED' });
    }

    if (action === 'getDashboard') {
      const subsMap = attachWrittenResults_(authUser.username, getUserSubmissionsMap_(authUser.username));
      return jsonResponse_({
        ok: true,
        serverTime: new Date().toISOString(),
        user: authUser,
        settings: readSettings_(),
        tests: readTestsForUser_(authUser, subsMap),
        mySubmissions: subsMap
      });
    }

    if (action === 'submitPaper') {
      return jsonResponse_(handleSubmitPaper_(authUser, body));
    }

    if (authUser.role !== 'admin') {
      return jsonResponse_({ ok: false, error: 'এই কাজটি শুধুমাত্র এডমিনের জন্য সংরক্ষিত।', code: 'FORBIDDEN' });
    }

    switch (action) {
      case 'getAdminData': {
        const rootFolder = getOrCreateRootSubmissionsFolder_();
        const subsMap = getUserSubmissionsMap_(authUser.username);
        return jsonResponse_({
          ok: true,
          serverTime: new Date().toISOString(),
          user: authUser,
          settings: readSettings_(),
          tests: readTests_(true),
          users: readUsers_(),
          submissions: readAllSubmissions_(),
          mySubmissions: subsMap,
          rootFolderUrl: rootFolder ? rootFolder.getUrl() : ''
        });
      }

      case 'saveTest':
        return jsonResponse_(saveTest_(body.test));

      case 'deleteTest':
        return jsonResponse_(deleteTest_(body.id));

      case 'saveUser':
        return jsonResponse_(saveUser_(body.userData, body.originalUsername));

      case 'bulkAddUsers':
        return jsonResponse_(bulkAddUsers_(body.users));

      case 'deleteUser':
        return jsonResponse_(deleteUser_(body.username));

      case 'saveSettings':
        return jsonResponse_(saveSettings_(body.settings));

      case 'getSubmissions': {
        const rootFolder = getOrCreateRootSubmissionsFolder_();
        return jsonResponse_({
          ok: true,
          submissions: readAllSubmissions_(),
          rootFolderUrl: rootFolder ? rootFolder.getUrl() : ''
        });
      }

      default:
        return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || 'সার্ভার ত্রুটি হয়েছে।' });
  }
}

/* ==================== AUTHENTICATION ==================== */

function verifyCredentials_(username, password) {
  if (!username || !password) return null;
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USERS);
  if (!sheet) throw new Error('Users শিট পাওয়া যায়নি। প্রথমে Apps Script-এ setupSheets() রান করুন।');

  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return null;

  const inputUser = String(username).trim().toLowerCase();
  const inputPass = String(password).trim();

  const firstCell = String(data[0][0] || '').trim().toLowerCase();
  const hasHeader = (firstCell === 'username' || firstCell === 'user' || firstCell === 'ইউজারনেইম');
  const startRowIndex = hasHeader ? 1 : 0;

  for (let i = startRowIndex; i < data.length; i++) {
    const row = data[i];
    const rowUser = String(row[0] || '').trim();
    const rowPass = String(row[1] || '').trim();
    const status = String(row[5] || 'active').trim().toLowerCase();

    if (!rowUser) continue;

    if (rowUser.toLowerCase() === inputUser && checkPassword_(rowPass, inputPass, sheet, i + 1)) {
      const isFirstUserRow = (i === startRowIndex);
      if (!isFirstUserRow && status === 'inactive') {
        throw new Error('আপনার অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে। এডমিনের সাথে যোগাযোগ করুন।');
      }
      return {
        username: rowUser,
        name: String(row[2] || rowUser).trim(),
        roll: String(row[3] || '').trim(),
        serial: String(row[4] || '').trim(),
        status: isFirstUserRow ? 'active' : status,
        role: isFirstUserRow ? 'admin' : 'student',
        rowNumber: i + 1
      };
    }
  }
  return null;
}

/* ==================== PASSWORD HASHING ====================
 * Users ট্যাবের password কলামে এখন পাসওয়ার্ড সরাসরি থাকে না, থাকে h$<salt>$<hash>।
 * হ্যাশে একটা গোপন "pepper" মেশানো থাকে, যেটা শিটে নয়, Script Properties-এ থাকে।
 * তাই কেউ শুধু শিট দেখলে পাসওয়ার্ড বের করতে পারবে না।
 * শিটে কেউ সাধারণ লেখায় পাসওয়ার্ড লিখলে (যেমন নতুন শিক্ষার্থী বা পাসওয়ার্ড রিসেট),
 * সেই শিক্ষার্থী প্রথমবার লগইন করলেই সেটা নিজে থেকে হ্যাশ হয়ে যায়।
 * সবগুলো একসাথে হ্যাশ করতে Apps Script থেকে hashAllPasswords() একবার রান করুন।
 */
const PASSWORD_HASH_ROUNDS = 200;

function pepper_() {
  const props = PropertiesService.getScriptProperties();
  let p = props.getProperty('PASSWORD_PEPPER');
  if (!p) {
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      p = props.getProperty('PASSWORD_PEPPER');
      if (!p) { p = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('PASSWORD_PEPPER', p); }
    } finally { lock.releaseLock(); }
  }
  return p;
}

function sha256Hex_(s) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function isHashedPassword_(v) {
  return /^h\$[0-9a-f]{16}\$[0-9a-f]{64}$/.test(String(v || ''));
}

function hashPassword_(plain, salt) {
  salt = salt || Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  const pep = pepper_();
  let h = salt + '|' + String(plain) + '|' + pep;
  for (let i = 0; i < PASSWORD_HASH_ROUNDS; i++) h = sha256Hex_(h + salt);
  return 'h$' + salt + '$' + h;
}

/** শিটে থাকা মান (হ্যাশ বা পুরোনো সাধারণ লেখা) আর দেওয়া পাসওয়ার্ড মেলে কিনা দেখে। */
function checkPassword_(stored, plain, sheet, rowNumber) {
  stored = String(stored || '').trim();
  plain = String(plain || '').trim();
  if (!stored || !plain) return false;

  if (!isHashedPassword_(stored)) {
    // পুরোনো সাধারণ লেখা: মিললে সাথে সাথে হ্যাশ করে রেখে দিই
    if (stored !== plain) return false;
    try {
      if (sheet && rowNumber) {
        const cell = sheet.getRange(rowNumber, 2);
        if (String(cell.getValue()).trim() === stored) cell.setValue(hashPassword_(plain));
      }
    } catch (e) { /* হ্যাশ করে রাখা না গেলেও লগইন আটকাবে না */ }
    return true;
  }

  // একই অনুরোধ বারবার এলে (প্রতিটি API কলে) ২০০ বার হ্যাশ না করে ক্যাশ দেখি
  const cache = CacheService.getScriptCache();
  const cacheKey = 'pw_' + sha256Hex_(stored + '|' + plain + '|' + pepper_());
  if (cache.get(cacheKey) === '1') return true;

  const salt = stored.split('$')[1];
  const ok = hashPassword_(plain, salt) === stored;
  if (ok) cache.put(cacheKey, '1', 21600);
  return ok;
}

/**
 * Users ট্যাবের সব সাধারণ-লেখা পাসওয়ার্ড একবারে হ্যাশ করে।
 * Apps Script এডিটর থেকে এই ফাংশন বেছে Run চাপুন। আগে শিটের একটা কপি রাখা ভালো।
 * বারবার চালালেও সমস্যা নেই: যেগুলো আগেই হ্যাশ করা, সেগুলো বাদ যায়।
 */
function hashAllPasswords() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USERS);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const data = sheet.getDataRange().getValues();
    const firstCell = String(data[0][0] || '').trim().toLowerCase();
    const hasHeader = (firstCell === 'username' || firstCell === 'user' || firstCell === 'ইউজারনেইম');
    const start = hasHeader ? 1 : 0;
    let n = 0;
    for (let i = start; i < data.length; i++) {
      const user = String(data[i][0] || '').trim();
      const pass = String(data[i][1] || '').trim();
      if (!user || !pass || isHashedPassword_(pass)) continue;
      sheet.getRange(i + 1, 2).setValue(hashPassword_(pass));
      n++;
    }
    Logger.log(n + ' টি পাসওয়ার্ড হ্যাশ করা হয়েছে।');
    return n;
  } finally { lock.releaseLock(); }
}

function handleLogin_(username, password) {
  const user = verifyCredentials_(username, password);
  if (!user) {
    return { ok: false, error: 'ইউজারনেইম অথবা পাসওয়ার্ড সঠিক নয়।' };
  }
  const subsMap = attachWrittenResults_(user.username, getUserSubmissionsMap_(user.username));
  return {
    ok: true,
    serverTime: new Date().toISOString(),
    user: user,
    settings: readSettings_(),
    tests: readTestsForUser_(user, subsMap),
    mySubmissions: subsMap
  };
}

/* ==================== PAPER UPLOAD TO SEPARATE MCQ / WRITTEN DRIVE FOLDERS ==================== */

function getOrCreateRootSubmissionsFolder_() {
  const settings = readSettings_();
  const configuredId = extractDriveFolderId_(settings.submissionsRootFolderId || '');
  if (configuredId) {
    try {
      return DriveApp.getFolderById(configuredId);
    } catch (e) {
      // Fallback
    }
  }
  const existing = DriveApp.getFoldersByName(DEFAULT_ROOT_FOLDER_NAME);
  if (existing.hasNext()) return existing.next();
  return DriveApp.createFolder(DEFAULT_ROOT_FOLDER_NAME);
}

function getOrCreateSubFolder_(parentFolder, name) {
  const iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(name);
}

function resolveTargetFolder_(test, part) {
  const customId = part === 'mcq'
    ? extractDriveFolderId_(test.mcqFolderId || '')
    : extractDriveFolderId_(test.writtenFolderId || '');

  if (customId) return DriveApp.getFolderById(customId);

  const root = getOrCreateRootSubmissionsFolder_();
  const safeCode = String(test.code || test.id || 'FMT').replace(/[\/\\?%*:|"<>]/g, '_').trim();
  const testFolder = getOrCreateSubFolder_(root, safeCode);
  return getOrCreateSubFolder_(testFolder, part === 'mcq' ? 'MCQ' : 'Written');
}

function handleSubmitPaper_(user, body) {
  const testId = String(body.testId || '').trim();
  const part = String(body.part || '').trim().toLowerCase();
  const base64Data = String(body.base64Data || '').trim();
  const mimeType = String(body.mimeType || 'application/pdf').trim();
  const originalFileName = String(body.fileName || 'paper.pdf').trim();

  if (!testId || (part !== 'mcq' && part !== 'written')) {
    return { ok: false, error: 'অবৈধ টেস্ট বা অংশ নির্বাচিত হয়েছে।' };
  }
  if (!base64Data) {
    return { ok: false, error: 'আপলোড করার জন্য কোনো ফাইল পাওয়া যায়নি।' };
  }

  const tests = readTests_(true);
  const test = tests.find(function (t) { return t.id === testId; });
  if (!test || test.category === 'milestone') {
    return { ok: false, error: 'মডেল টেস্টটি পাওয়া যায়নি।' };
  }

  const nowMs = Date.now();
  const times = computeTestTimes_(test);
  const existingUserSubs = getUserSubmissionsMap_(user.username);

  // Strict One-Time Submission Rule: একবার সাবমিট করলে আর পুনরায় সাবমিট করা যাবে না
  if (existingUserSubs[testId] && existingUserSubs[testId][part]) {
    return {
      ok: false,
      error: 'আপনি ইতিমধ্যেই এই অংশের উত্তরপত্র সাবমিট করেছেন। একবার সাবমিট করার পর আর পরিবর্তন বা পুনরায় আপলোড করা যাবে না।'
    };
  }

  if (user.role !== 'admin') {
    if (nowMs < times.startMs) {
      return { ok: false, error: 'পরীক্ষা এখনো শুরু হয়নি।' };
    }
    if (part === 'mcq' && nowMs > times.mcqEndMs) {
      return { ok: false, error: 'MCQ উত্তরপত্র সাবমিট করার নির্ধারিত ৪৫ মিনিট সময় শেষ হয়ে গেছে।' };
    }
    if (part === 'written') {
      if (nowMs < times.mcqEndMs && (!existingUserSubs[testId] || !existingUserSubs[testId].mcq)) {
        return { ok: false, error: 'MCQ-এর সময় শেষ হওয়ার আগে Written সাবমিট করতে প্রথমে MCQ উত্তরপত্র সাবমিট করুন।' };
      }
      if (nowMs > times.finalEndMs) {
        return { ok: false, error: 'Written PDF সাবমিট করার চূড়ান্ত সময় শেষ হয়ে গেছে।' };
      }
    }
  }

  const bytes = Utilities.base64Decode(base64Data);
  const sizeKb = Math.round(bytes.length / 1024);

  // Auto-rename cleanly: <TestCode>_<StudentRollOrCode>.<ext> (e.g., FMT01_00_TanvirTarif.pdf)
  const extMatch = originalFileName.match(/\.[a-zA-Z0-9]+$/);
  const ext = extMatch ? extMatch[0].toLowerCase() : (mimeType.indexOf('pdf') >= 0 ? '.pdf' : '.jpg');
  const codePart = String(test.code || test.id).trim().replace(/\s+/g, '');
  const studentCodePart = String(user.roll || user.username).trim().replace(/\s+/g, '_').replace(/[^a-zA-Z0-9\u0980-\u09FF_-]/g, '');
  const partTag = part === 'mcq' ? 'MCQ' : 'Written';
  const cleanFileName = codePart + '_' + (studentCodePart || 'Student') + ext;

  const targetFolder = resolveTargetFolder_(test, part);
  const blob = Utilities.newBlob(bytes, mimeType, cleanFileName);
  const createdFile = targetFolder.createFile(blob);

  // Allow student to view their own submitted answer sheet via link without Drive access error
  try {
    createdFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // Ignore if domain policy restricts link sharing
  }

  const fileId = createdFile.getId();
  const fileViewUrl = 'https://drive.google.com/file/d/' + fileId + '/view';

  const submissionRecord = {
    submissionId: 'SUB-' + Date.now(),
    submittedAt: new Date().toISOString(),
    testId: test.id,
    testCode: test.code,
    username: user.username,
    name: user.name,
    roll: user.roll,
    serial: user.serial,
    part: part,
    fileName: cleanFileName,
    fileId: fileId,
    fileUrl: fileViewUrl,
    folderUrl: targetFolder.getUrl(),
    fileSizeKb: sizeKb
  };

  let subSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SUBMISSIONS);
  if (!subSheet) {
    setupSheets();
    subSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SUBMISSIONS);
  }

  subSheet.appendRow([
    submissionRecord.submissionId,
    submissionRecord.submittedAt,
    submissionRecord.testId,
    submissionRecord.testCode,
    submissionRecord.username,
    submissionRecord.name,
    "'" + submissionRecord.roll,
    "'" + submissionRecord.serial,
    partTag,
    submissionRecord.fileName,
    submissionRecord.fileId,
    submissionRecord.fileUrl,
    submissionRecord.folderUrl,
    submissionRecord.fileSizeKb
  ]);

  const updatedSubsMap = getUserSubmissionsMap_(user.username);
  return {
    ok: true,
    serverTime: new Date().toISOString(),
    submission: submissionRecord,
    mySubmissions: updatedSubsMap,
    tests: readTestsForUser_(user, updatedSubsMap)
  };
}

function readAllSubmissions_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SUBMISSIONS);
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  const list = [];
  for (let i = data.length - 1; i >= 1; i--) {
    const r = data[i];
    if (!r[0]) continue;
    list.push({
      submissionId: String(r[0]),
      submittedAt: r[1] instanceof Date ? r[1].toISOString() : String(r[1] || ''),
      testId: String(r[2] || ''),
      testCode: String(r[3] || ''),
      username: String(r[4] || ''),
      name: String(r[5] || ''),
      roll: String(r[6] || ''),
      serial: String(r[7] || ''),
      part: String(r[8] || '').toLowerCase(),
      fileName: String(r[9] || ''),
      fileId: String(r[10] || ''),
      fileUrl: String(r[11] || ''),
      folderUrl: String(r[12] || ''),
      fileSizeKb: Number(r[13]) || 0
    });
  }
  return list;
}

function getUserSubmissionsMap_(username) {
  const all = readAllSubmissions_();
  const target = String(username || '').trim().toLowerCase();
  const map = {};
  for (let i = 0; i < all.length; i++) {
    const s = all[i];
    if (s.username.trim().toLowerCase() !== target) continue;
    if (!map[s.testId]) map[s.testId] = {};
    if (!map[s.testId][s.part]) map[s.testId][s.part] = s;
  }
  return map;
}

/* ==================== WRITTEN RESULTS (লিখিত অংশের মূল্যায়ন) ==================== */
/**
 * লিখিত খাতার নম্বর ও মন্তব্য আলাদা মার্কশিট থেকে পড়া হয়।
 * শুধু যে রো-তে "পোর্টালে দেখাও" কলামে টিক দেওয়া, সেটাই শিক্ষার্থী দেখতে পাবে।
 * মার্কশিটে দরকারি কলাম: username, testId, পোর্টালে দেখাও, মোট, যত নম্বরের মধ্যে, অবস্থা,
 * শিক্ষার্থীর জন্য মন্তব্য, প্রশ্নভিত্তিক নোট। "নাম" আর "মোট"-এর মাঝের কলামগুলো প্রশ্নভিত্তিক নম্বর।
 */
const WRITTEN_RESULTS_SPREADSHEET_ID = '1N685dBNo3yr0uMIJQX0uDRB8bY2khTLGhA6cuG5rgWA';
const WRITTEN_RESULTS_CACHE_SECONDS = 120;

function attachWrittenResults_(username, subsMap) {
  const map = subsMap || {};
  try {
    const results = getWrittenResultsForUser_(username);
    Object.keys(results).forEach(function (testId) {
      if (!map[testId]) map[testId] = {};
      map[testId].writtenResult = results[testId];
    });
  } catch (err) {
    // মার্কশিট পড়া না গেলে ড্যাশবোর্ড যেন বন্ধ না হয়
    console.error('Written results read failed: ' + err.message);
  }
  return map;
}

function getWrittenResultsForUser_(username) {
  const target = String(username || '').trim().toLowerCase();
  if (!target || !WRITTEN_RESULTS_SPREADSHEET_ID) return {};

  const cache = CacheService.getScriptCache();
  const cacheKey = 'wr_v2_' + target.replace(/[^a-z0-9_\-]/g, '_');
  const cached = cache.get(cacheKey);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) { /* পুনরায় পড়া হবে */ }
  }

  const ss = SpreadsheetApp.openById(WRITTEN_RESULTS_SPREADSHEET_ID);
  const sheet = ss.getSheets()[0];
  const data = sheet.getDataRange().getDisplayValues();
  const out = {};
  if (data.length >= 2) {
    const headers = data[0].map(function (h) { return String(h || '').trim(); });
    // হেডারের নাম বদলালেও যেন কাজ করে: বড়-ছোট হাতের অক্ষর ও ফাঁকা জায়গা উপেক্ষা করা হয়,
    // আর প্রতিটি কলামের কয়েকটি বিকল্প নাম গ্রহণ করা হয় (যেমন 'মোট' বা 'Total')।
    const norm = function (h) { return String(h || '').toLowerCase().replace(/\s+/g, ''); };
    const normHeaders = headers.map(norm);
    const idx = function () {
      for (let a = 0; a < arguments.length; a++) {
        const k = normHeaders.indexOf(norm(arguments[a]));
        if (k >= 0) return k;
      }
      return -1;
    };
    const cUser = idx('username', 'ইউজারনেম', 'user');
    const cTest = idx('testId', 'test id', 'টেস্ট আইডি');
    const cShow = idx('পোর্টালে দেখাও', 'show on portal', 'show', 'portal');
    const cName = idx('নাম', 'name', 'student name');
    const cTotal = idx('মোট', 'total', 'total marks', 'মোট নম্বর', 'প্রাপ্ত নম্বর', 'obtained');
    const cOutOf = idx('যত নম্বরের মধ্যে', 'out of', 'full marks', 'পূর্ণমান');
    const cStatus = idx('অবস্থা', 'status');
    const cFeedback = idx('শিক্ষার্থীর জন্য মন্তব্য', 'মন্তব্য', 'feedback', 'comment', 'comments');
    const cNotes = idx('প্রশ্নভিত্তিক নোট', 'question notes', 'notes');
    const cFmt = idx('FMT', 'test', 'টেস্ট');
    if (cUser < 0 || cTest < 0 || cShow < 0 || cTotal < 0) {
      console.error('Written results: দরকারি হেডার পাওয়া যায়নি', JSON.stringify({ cUser: cUser, cTest: cTest, cShow: cShow, cTotal: cTotal, headers: headers }));
    }

    if (cUser >= 0 && cTest >= 0 && cShow >= 0 && cTotal >= 0) {
      for (let i = 1; i < data.length; i++) {
        const r = data[i];
        if (String(r[cUser] || '').trim().toLowerCase() !== target) continue;
        if (String(r[cShow] || '').trim().toUpperCase() !== 'TRUE') continue;
        const status = cStatus >= 0 ? String(r[cStatus] || '').trim() : '';
        const total = String(r[cTotal] || '').trim();
        if (!total) continue;

        const marks = [];
        if (cName >= 0) {
          for (let c = cName + 1; c < cTotal; c++) {
            marks.push({ label: headers[c], value: String(r[c] || '').trim() });
          }
        }
        const testId = String(r[cTest] || '').trim();
        out[testId] = {
          testCode: cFmt >= 0 ? String(r[cFmt] || '').trim() : '',
          total: total,
          outOf: cOutOf >= 0 ? String(r[cOutOf] || '').trim() : '',
          status: status,
          isPartial: status.indexOf('আংশিক') >= 0,
          marks: marks,
          feedback: cFeedback >= 0 ? String(r[cFeedback] || '').trim() : '',
          notes: cNotes >= 0 ? String(r[cNotes] || '').trim() : ''
        };
      }
    }
  }

  try { cache.put(cacheKey, JSON.stringify(out), WRITTEN_RESULTS_CACHE_SECONDS); } catch (e) { /* বড় হলে ক্যাশ বাদ */ }
  return out;
}

/* ==================== TESTS CRUD (HEADER-AWARE FOR BACKWARD COMPATIBILITY) ==================== */

function computeTestTimes_(test) {
  const dParts = String(test.examDate || '').split('-').map(Number);
  const tParts = String(test.startTime || '11:00').split(':').map(Number);
  const startDate = new Date(dParts[0], (dParts[1] || 1) - 1, dParts[2] || 1, tParts[0] || 11, tParts[1] || 0, 0, 0);
  const startMs = startDate.getTime();
  const mcqEndMs = startMs + (Number(test.mcqDuration) || 45) * 60000;
  const writtenEndMs = mcqEndMs + (Number(test.writtenDuration) || 45) * 60000;
  return { startMs: startMs, mcqEndMs: mcqEndMs, writtenEndMs: writtenEndMs, finalEndMs: writtenEndMs };
}

function readTestsForUser_(user, userSubsMap) {
  const all = readTests_(user.role === 'admin');
  if (user.role === 'admin') return all;

  const subs = userSubsMap || {};
  const nowMs = Date.now();
  return all.map(function (t) {
    if (t.category === 'milestone') {
      return Object.assign({}, t, { questionDriveUrl: '', solutionDriveUrl: '' });
    }
    const times = computeTestTimes_(t);
    const isEnded = nowMs >= times.finalEndMs;
    const isArchive = (isEnded && t.keepViewableAfter);
    const canSeePdf = (nowMs >= times.startMs && !isEnded) || isArchive;
    const hasWrittenSub = Boolean(subs[t.id] && subs[t.id].written);
    const canSeeSolution = hasWrittenSub || isEnded;
    return Object.assign({}, t, {
      questionDriveUrl: canSeePdf ? t.questionDriveUrl : '',
      solutionDriveUrl: canSeeSolution ? t.solutionDriveUrl : ''
    });
  });
}

function readTests_(includeInactive) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_TESTS);
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  const headers = data[0].map(function (h) { return String(h || '').trim(); });
  const col = function (name, fallbackName) {
    let idx = headers.indexOf(name);
    if (idx === -1 && fallbackName) idx = headers.indexOf(fallbackName);
    return idx;
  };

  const idxId = col('id');
  const idxCode = col('code');
  const idxTitle = col('title');
  const idxDate = col('examDate');
  const idxTime = col('startTime');
  const idxMcqDur = col('mcqDuration');
  const idxWriDur = col('writtenDuration');
  const idxPdf = col('questionDriveUrl', 'mcqDriveUrl');
  const idxSolution = col('solutionDriveUrl');
  const idxMcqFolder = col('mcqFolderId');
  const idxWriFolder = col('writtenFolderId');
  const idxKeepAfter = col('keepViewableAfter');
  const idxActive = col('active');
  const idxCat = col('category');

  const tz = Session.getScriptTimeZone();
  const results = [];

  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const idVal = idxId >= 0 ? r[idxId] : r[0];
    const titleVal = idxTitle >= 0 ? r[idxTitle] : r[2];
    if (!idVal && !titleVal) continue;

    const isActive = toBool_(idxActive >= 0 ? r[idxActive] : true, true);
    if (!includeInactive && !isActive) continue;

    let examDate = idxDate >= 0 ? r[idxDate] : '';
    if (examDate instanceof Date) examDate = Utilities.formatDate(examDate, tz, 'yyyy-MM-dd');
    else examDate = String(examDate || '').trim();

    let startTime = idxTime >= 0 ? r[idxTime] : '11:00';
    if (startTime instanceof Date) startTime = Utilities.formatDate(startTime, tz, 'HH:mm');
    else startTime = String(startTime || '11:00').trim();

    results.push({
      id: String(idVal || ('fmt-' + i)).trim(),
      code: String((idxCode >= 0 ? r[idxCode] : '') || ('FMT ' + String(i).padStart(2, '0'))).trim(),
      title: String(titleVal || ('Final Model Test ' + i)).trim(),
      examDate: examDate,
      startTime: startTime,
      mcqDuration: Number(idxMcqDur >= 0 ? r[idxMcqDur] : 45) || 45,
      writtenDuration: Number(idxWriDur >= 0 ? r[idxWriDur] : 45) || 45,
      questionDriveUrl: String(idxPdf >= 0 ? (r[idxPdf] || '') : '').trim(),
      solutionDriveUrl: String(idxSolution >= 0 ? (r[idxSolution] || '') : '').trim(),
      mcqFolderId: String(idxMcqFolder >= 0 ? (r[idxMcqFolder] || '') : '').trim(),
      writtenFolderId: String(idxWriFolder >= 0 ? (r[idxWriFolder] || '') : '').trim(),
      keepViewableAfter: toBool_(idxKeepAfter >= 0 ? r[idxKeepAfter] : true, true),
      active: isActive,
      category: String((idxCat >= 0 ? r[idxCat] : 'model_test') || 'model_test').trim()
    });
  }
  return results;
}

function saveTest_(test) {
  if (!test || !test.title) return { ok: false, error: 'পরীক্ষার নাম আবশ্যক।' };

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_TESTS);
  let data = sheet.getDataRange().getValues();
  let headers = data[0].map(function (h) { return String(h || '').trim(); });

  // Auto-append solutionDriveUrl column if upgrading an older existing sheet!
  if (headers.indexOf('solutionDriveUrl') === -1) {
    const newCol = headers.length + 1;
    sheet.getRange(1, newCol).setValue('solutionDriveUrl').setFontWeight('bold').setBackground('#1b365d').setFontColor('#ffffff');
    headers.push('solutionDriveUrl');
    data = sheet.getDataRange().getValues();
  }

  const id = String(test.id || ('fmt-' + Date.now())).trim();

  const fieldMap = {
    id: id,
    code: String(test.code || '').trim(),
    title: String(test.title || '').trim(),
    syllabus: '',
    examDate: "'" + String(test.examDate || '').trim(),
    startTime: "'" + String(test.startTime || '11:00').trim(),
    mcqDuration: Number(test.mcqDuration) || 45,
    writtenDuration: Number(test.writtenDuration) || 45,
    writtenGrace: 0,
    questionDriveUrl: String(test.questionDriveUrl || '').trim(),
    solutionDriveUrl: String(test.solutionDriveUrl || '').trim(),
    mcqDriveUrl: String(test.questionDriveUrl || '').trim(),
    writtenDriveUrl: '',
    mcqFolderId: String(test.mcqFolderId || '').trim(),
    writtenFolderId: String(test.writtenFolderId || '').trim(),
    lockWrittenUntilMcqEnds: false,
    keepViewableAfter: Boolean(test.keepViewableAfter),
    active: Boolean(test.active),
    category: String(test.category || 'model_test').trim()
  };

  const rowValues = headers.map(function (h) {
    return Object.prototype.hasOwnProperty.call(fieldMap, h) ? fieldMap[h] : '';
  });

  let updatedRow = -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === id) {
      updatedRow = i + 1;
      break;
    }
  }

  if (updatedRow > 0) {
    sheet.getRange(updatedRow, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }

  return { ok: true, tests: readTests_(true) };
}

function deleteTest_(id) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_TESTS);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(id).trim()) {
      sheet.deleteRow(i + 1);
      return { ok: true, tests: readTests_(true) };
    }
  }
  return { ok: false, error: 'পরীক্ষাটি পাওয়া যায়নি।' };
}

/* ==================== USERS CRUD ==================== */

function readUsers_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USERS);
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  const firstCell = String(data[0][0] || '').trim().toLowerCase();
  const hasHeader = (firstCell === 'username' || firstCell === 'user' || firstCell === 'ইউজারনেইম');
  const startRowIndex = hasHeader ? 1 : 0;

  const users = [];
  for (let i = startRowIndex; i < data.length; i++) {
    const r = data[i];
    if (!String(r[0] || '').trim()) continue;
    const isAdmin = (i === startRowIndex);
    users.push({
      username: String(r[0] || '').trim(),
      // হ্যাশ করা পাসওয়ার্ড কাউকে পাঠানো হয় না; পুরোনো সাধারণ লেখা থাকলে এডমিন দেখতে পান
      password: isHashedPassword_(r[1]) ? '' : String(r[1] || '').trim(),
      passwordHashed: isHashedPassword_(r[1]),
      name: String(r[2] || '').trim(),
      roll: String(r[3] || '').trim(),
      serial: String(r[4] || '').trim(),
      status: isAdmin ? 'active' : String(r[5] || 'active').trim(),
      role: isAdmin ? 'admin' : 'student'
    });
  }
  return users;
}

function saveUser_(userData, originalUsername) {
  if (!userData || !userData.username) {
    return { ok: false, error: 'ইউজারনেইম এবং পাসওয়ার্ড আবশ্যক।' };
  }
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USERS);
  const data = sheet.getDataRange().getValues();

  const firstCell = String(data[0][0] || '').trim().toLowerCase();
  const hasHeader = (firstCell === 'username' || firstCell === 'user' || firstCell === 'ইউজারনেইম');
  const startRowIndex = hasHeader ? 1 : 0;

  const targetUser = String(originalUsername || userData.username).trim().toLowerCase();
  const newUserLower = String(userData.username).trim().toLowerCase();

  let foundRow = -1;
  for (let i = startRowIndex; i < data.length; i++) {
    const existing = String(data[i][0] || '').trim().toLowerCase();
    if (existing === targetUser && foundRow === -1) foundRow = i + 1;
    else if (existing === newUserLower) return { ok: false, error: 'এই ইউজারনেইমটি ইতিমধ্যেই ব্যবহৃত হচ্ছে।' };
  }

  // পাসওয়ার্ড খালি রেখে এডিট করলে আগেরটাই থাকে; নতুন দিলে হ্যাশ করে রাখা হয়
  const newPass = String(userData.password || '').trim();
  let storedPass;
  if (newPass) storedPass = isHashedPassword_(newPass) ? newPass : hashPassword_(newPass);
  else if (foundRow > 0) storedPass = String(data[foundRow - 1][1] || '').trim();
  if (!storedPass) return { ok: false, error: 'নতুন শিক্ষার্থীর জন্য পাসওয়ার্ড আবশ্যক।' };

  const rowValues = [
    String(userData.username).trim(),
    isHashedPassword_(storedPass) ? storedPass : "'" + storedPass,
    String(userData.name || '').trim(),
    "'" + String(userData.roll || '').trim(),
    "'" + String(userData.serial || '').trim(),
    String(userData.status || 'active').trim()
  ];

  if (foundRow > 0) sheet.getRange(foundRow, 1, 1, rowValues.length).setValues([rowValues]);
  else sheet.appendRow(rowValues);

  return { ok: true, users: readUsers_() };
}

function bulkAddUsers_(usersList) {
  if (!Array.isArray(usersList) || usersList.length === 0) return { ok: false, error: 'কোনো ইউজার ডেটা পাওয়া যায়নি।' };
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USERS);
  const existingData = sheet.getDataRange().getValues();
  const existingSet = {};
  for (let i = 0; i < existingData.length; i++) existingSet[String(existingData[i][0] || '').trim().toLowerCase()] = true;

  let added = 0;
  let skipped = 0;
  const rowsToAdd = [];

  for (let i = 0; i < usersList.length; i++) {
    const u = usersList[i];
    const uname = String(u.username || '').trim();
    const pass = String(u.password || '').trim();
    if (!uname || !pass || existingSet[uname.toLowerCase()]) { skipped++; continue; }
    existingSet[uname.toLowerCase()] = true;
    rowsToAdd.push([uname, hashPassword_(pass), String(u.name || '').trim(), "'" + String(u.roll || '').trim(), "'" + String(u.serial || '').trim(), 'active']);
    added++;
  }

  if (rowsToAdd.length > 0) sheet.getRange(sheet.getLastRow() + 1, 1, rowsToAdd.length, 6).setValues(rowsToAdd);
  return { ok: true, added: added, skipped: skipped, users: readUsers_() };
}

function deleteUser_(username) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_USERS);
  const data = sheet.getDataRange().getValues();
  const firstCell = String(data[0][0] || '').trim().toLowerCase();
  const hasHeader = (firstCell === 'username' || firstCell === 'user' || firstCell === 'ইউজারনেইম');
  const startRowIndex = hasHeader ? 1 : 0;

  for (let i = startRowIndex; i < data.length; i++) {
    if (String(data[i][0] || '').trim().toLowerCase() === String(username).trim().toLowerCase()) {
      if (i === startRowIndex) return { ok: false, error: 'প্রথম রো-এর এডমিন অ্যাকাউন্ট মুছে ফেলা যাবে না।' };
      sheet.deleteRow(i + 1);
      return { ok: true, users: readUsers_() };
    }
  }
  return { ok: false, error: 'ইউজার পাওয়া যায়নি।' };
}

/* ==================== SETTINGS ==================== */

function readSettings_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SETTINGS);
  const defaults = {
    courseTitle: 'TestMission DU B Final Model Test',
    subtitle: '(ProjectConsistency × Finishers byTanvirTarif)',
    telegramUrl: '',
    classroomUrl: '',
    submissionsRootFolderId: '',
    notice: ''
  };
  if (!sheet) return defaults;

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    const k = String(data[i][0] || '').trim();
    if (k) defaults[k] = String(data[i][1] || '').trim();
  }
  return defaults;
}

function saveSettings_(settingsObj) {
  if (!settingsObj) return { ok: false, error: 'কোনো সেটিংস ডেটা নেই।' };
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SETTINGS);
  const data = sheet.getDataRange().getValues();

  Object.keys(settingsObj).forEach(function (key) {
    let found = -1;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0] || '').trim() === key) { found = i + 1; break; }
    }
    if (found > 0) sheet.getRange(found, 2).setValue(String(settingsObj[key] || '').trim());
    else sheet.appendRow([key, String(settingsObj[key] || '').trim()]);
  });

  const rootFolder = getOrCreateRootSubmissionsFolder_();
  return { ok: true, settings: readSettings_(), rootFolderUrl: rootFolder ? rootFolder.getUrl() : '' };
}

/* ==================== HELPERS ==================== */

function extractDriveFolderId_(input) {
  const str = String(input || '').trim();
  if (!str) return '';
  const m = str.match(/folders\/([a-zA-Z0-9_-]{10,})/);
  if (m && m[1]) return m[1];
  const m2 = str.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (m2 && m2[1]) return m2[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(str)) return str;
  return '';
}

function toBool_(val, fallback) {
  if (val === true || val === 'TRUE' || val === 'true' || val === 1 || val === '1') return true;
  if (val === false || val === 'FALSE' || val === 'false' || val === 0 || val === '0') return false;
  return fallback;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
