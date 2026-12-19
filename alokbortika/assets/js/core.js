/* =====================================================================
 * EduSheet Core — shared logic
 * ---------------------------------------------------------------------
 * এই একটি ফাইলই দুই জায়গায় চলে:
 *   ১) ব্রাউজারে (assets/js/core.js) — ডেমো মোডে
 *   ২) Google Apps Script-এ (backend/Core.gs) — আসল সার্ভারে
 * তাই এখানে কোনো ব্রাউজার বা Apps Script-নির্দিষ্ট কোড নেই।
 * ডাটাবেস (Google Sheet বা localStorage) একটি "db" অবজেক্ট দিয়ে আসে।
 * ===================================================================== */
var EduCore = (function () {
  'use strict';

  var VERSION = '1.1.0';

  /* ------------------------------------------------------------------
   * 1. SCHEMA — প্রতিটি শিটের কলাম ও ফিল্ডের ধরন
   * type: id, text, textarea, markdown, number, date, time, select, bool,
   *       image, url, email, tel, password, color, class, teacher, student,
   *       audience, meta
   * ------------------------------------------------------------------ */
  function L(bn, en) { return { bn: bn, en: en }; }

  var STATUS_PUB = ['published', 'draft'];
  var DAYS = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  var TABLES = {
    Notices: {
      key: 'id', prefix: 'N', perm: 'content', icon: 'bell', group: 'content',
      label: L('নোটিস', 'Notices'), sort: '-date', titleField: 'title',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'title', type: 'text', required: true, list: true, label: L('শিরোনাম', 'Title') },
        { name: 'category', type: 'select', optionsFrom: 'noticeCategories', list: true, label: L('ধরন', 'Category') },
        { name: 'date', type: 'date', def: 'today', list: true, label: L('তারিখ', 'Date') },
        { name: 'body', type: 'markdown', label: L('বিস্তারিত', 'Details') },
        { name: 'attachment', type: 'url', label: L('সংযুক্তি (PDF/ছবির লিংক)', 'Attachment link') },
        { name: 'audience', type: 'audience', def: 'all', list: true, label: L('কারা দেখবে', 'Audience') },
        { name: 'pinned', type: 'bool', list: true, label: L('উপরে পিন', 'Pinned') },
        { name: 'status', type: 'select', options: STATUS_PUB, def: 'published', list: true, label: L('অবস্থা', 'Status') },
        { name: 'createdBy', type: 'meta' },
        { name: 'updatedAt', type: 'meta' }
      ]
    },
    Posts: {
      key: 'id', prefix: 'P', perm: 'content', icon: 'news', group: 'content',
      label: L('নিউজ, ব্লগ ও ইভেন্ট', 'News, Blog & Events'), sort: '-date', titleField: 'title',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'type', type: 'select', options: ['news', 'blog', 'event'], def: 'news', list: true, label: L('ধরন', 'Type') },
        { name: 'title', type: 'text', required: true, list: true, label: L('শিরোনাম', 'Title') },
        { name: 'cover', type: 'image', label: L('কভার ছবি', 'Cover image') },
        { name: 'excerpt', type: 'textarea', label: L('সংক্ষেপ', 'Short summary') },
        { name: 'body', type: 'markdown', label: L('লেখা', 'Content') },
        { name: 'author', type: 'text', label: L('লেখক', 'Author') },
        { name: 'date', type: 'date', def: 'today', list: true, label: L('প্রকাশের তারিখ', 'Date') },
        { name: 'eventDate', type: 'date', label: L('ইভেন্টের তারিখ (শুধু ইভেন্টে)', 'Event date (events only)') },
        { name: 'eventPlace', type: 'text', label: L('ইভেন্টের স্থান', 'Event venue') },
        { name: 'tags', type: 'text', label: L('ট্যাগ (কমা দিয়ে)', 'Tags (comma separated)') },
        { name: 'featured', type: 'bool', list: true, label: L('হোমপেইজে বিশেষ', 'Featured') },
        { name: 'status', type: 'select', options: STATUS_PUB, def: 'published', list: true, label: L('অবস্থা', 'Status') },
        { name: 'createdBy', type: 'meta' },
        { name: 'updatedAt', type: 'meta' }
      ]
    },
    Pages: {
      key: 'slug', perm: 'content', icon: 'page', group: 'content',
      label: L('পেইজ', 'Pages'), sort: 'order', titleField: 'title',
      fields: [
        { name: 'slug', type: 'id', editable: true, required: true, list: true, label: L('লিংক নাম (ইংরেজিতে, যেমন about)', 'URL slug (e.g. about)') },
        { name: 'title', type: 'text', required: true, list: true, label: L('শিরোনাম', 'Title') },
        { name: 'body', type: 'markdown', label: L('লেখা', 'Content') },
        { name: 'image', type: 'image', label: L('ছবি', 'Image') },
        { name: 'inMenu', type: 'bool', def: true, list: true, label: L('মেনুতে দেখাবে', 'Show in menu') },
        { name: 'order', type: 'number', def: 10, list: true, label: L('ক্রম', 'Order') },
        { name: 'status', type: 'select', options: STATUS_PUB, def: 'published', list: true, label: L('অবস্থা', 'Status') },
        { name: 'updatedAt', type: 'meta' }
      ]
    },
    Gallery: {
      key: 'id', prefix: 'G', perm: 'content', icon: 'image', group: 'content',
      label: L('গ্যালারি', 'Gallery'), sort: '-date', titleField: 'title',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'image', type: 'image', required: true, list: true, label: L('ছবি', 'Image') },
        { name: 'title', type: 'text', list: true, label: L('ক্যাপশন', 'Caption') },
        { name: 'album', type: 'text', list: true, label: L('অ্যালবাম', 'Album') },
        { name: 'date', type: 'date', def: 'today', list: true, label: L('তারিখ', 'Date') }
      ]
    },
    Downloads: {
      key: 'id', prefix: 'D', perm: 'content', icon: 'download', group: 'content',
      label: L('ডাউনলোড', 'Downloads'), sort: '-date', titleField: 'title',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'title', type: 'text', required: true, list: true, label: L('নাম', 'Title') },
        { name: 'file', type: 'url', required: true, label: L('ফাইলের লিংক', 'File link') },
        { name: 'category', type: 'text', list: true, label: L('ধরন (যেমন সিলেবাস, ফরম)', 'Category') },
        { name: 'date', type: 'date', def: 'today', list: true, label: L('তারিখ', 'Date') }
      ]
    },
    Messages: {
      key: 'id', prefix: 'M', perm: 'content', icon: 'mail', group: 'content', noCreate: true,
      label: L('যোগাযোগ বার্তা', 'Messages'), sort: '-createdAt', titleField: 'name',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'name', type: 'text', list: true, label: L('নাম', 'Name') },
        { name: 'phone', type: 'tel', list: true, label: L('মোবাইল', 'Phone') },
        { name: 'email', type: 'email', label: L('ইমেইল', 'Email') },
        { name: 'subject', type: 'text', list: true, label: L('বিষয়', 'Subject') },
        { name: 'message', type: 'textarea', label: L('বার্তা', 'Message') },
        { name: 'createdAt', type: 'meta', list: true, label: L('সময়', 'Received') },
        { name: 'status', type: 'select', options: ['new', 'read', 'replied'], def: 'new', list: true, label: L('অবস্থা', 'Status') }
      ]
    },
    Students: {
      key: 'studentId', prefix: 'S', seq: true, perm: 'admin', icon: 'users', group: 'academic',
      label: L('শিক্ষার্থী', 'Students'), sort: 'class,roll', titleField: 'name',
      fields: [
        { name: 'studentId', type: 'id', editable: true, list: true, label: L('আইডি (খালি রাখলে নিজে তৈরি হবে)', 'Student ID (auto if blank)') },
        { name: 'roll', type: 'number', list: true, label: L('রোল', 'Roll') },
        { name: 'name', type: 'text', required: true, list: true, label: L('নাম', 'Name') },
        { name: 'nameEn', type: 'text', label: L('নাম (ইংরেজি)', 'Name (English)') },
        { name: 'class', type: 'class', required: true, list: true, label: L('শ্রেণি', 'Class') },
        { name: 'section', type: 'text', list: true, label: L('শাখা', 'Section') },
        { name: 'group', type: 'text', label: L('বিভাগ (বিজ্ঞান/মানবিক...)', 'Group') },
        { name: 'session', type: 'text', label: L('সেশন', 'Session') },
        { name: 'gender', type: 'select', options: ['male', 'female'], label: L('লিঙ্গ', 'Gender') },
        { name: 'dob', type: 'date', label: L('জন্ম তারিখ', 'Date of birth') },
        { name: 'fatherName', type: 'text', label: L('পিতার নাম', "Father's name") },
        { name: 'motherName', type: 'text', label: L('মাতার নাম', "Mother's name") },
        { name: 'guardianPhone', type: 'tel', list: true, label: L('অভিভাবকের মোবাইল', 'Guardian phone') },
        { name: 'phone', type: 'tel', label: L('শিক্ষার্থীর মোবাইল', 'Student phone') },
        { name: 'email', type: 'email', label: L('ইমেইল', 'Email') },
        { name: 'address', type: 'textarea', label: L('ঠিকানা', 'Address') },
        { name: 'photo', type: 'image', label: L('ছবি', 'Photo') },
        { name: 'admissionDate', type: 'date', label: L('ভর্তির তারিখ', 'Admission date') },
        { name: 'password', type: 'password', label: L('পাসওয়ার্ড', 'Password') },
        { name: 'status', type: 'select', options: ['active', 'inactive', 'passed', 'left'], def: 'active', list: true, label: L('অবস্থা', 'Status') }
      ]
    },
    Teachers: {
      key: 'teacherId', prefix: 'T', seq: true, perm: 'admin', icon: 'teacher', group: 'academic',
      label: L('শিক্ষক ও স্টাফ', 'Teachers & Staff'), sort: 'order', titleField: 'name',
      fields: [
        { name: 'teacherId', type: 'id', editable: true, list: true, label: L('আইডি (খালি রাখলে নিজে তৈরি হবে)', 'Teacher ID (auto if blank)') },
        { name: 'name', type: 'text', required: true, list: true, label: L('নাম', 'Name') },
        { name: 'designation', type: 'text', list: true, label: L('পদবি', 'Designation') },
        { name: 'department', type: 'text', label: L('বিভাগ', 'Department') },
        { name: 'subjects', type: 'text', list: true, label: L('বিষয়', 'Subjects') },
        { name: 'qualification', type: 'text', label: L('শিক্ষাগত যোগ্যতা', 'Qualification') },
        { name: 'phone', type: 'tel', label: L('মোবাইল', 'Phone') },
        { name: 'email', type: 'email', label: L('ইমেইল', 'Email') },
        { name: 'photo', type: 'image', label: L('ছবি', 'Photo') },
        { name: 'bio', type: 'textarea', label: L('পরিচিতি', 'Short bio') },
        { name: 'joinDate', type: 'date', label: L('যোগদান', 'Joined') },
        { name: 'showOnSite', type: 'bool', def: true, list: true, label: L('ওয়েবসাইটে দেখাবে', 'Show on website') },
        { name: 'showPhone', type: 'bool', def: false, label: L('ওয়েবসাইটে মোবাইল দেখাবে', 'Show phone on website') },
        { name: 'order', type: 'number', def: 10, label: L('ক্রম', 'Order') },
        { name: 'password', type: 'password', label: L('পাসওয়ার্ড', 'Password') },
        { name: 'status', type: 'select', options: ['active', 'inactive'], def: 'active', list: true, label: L('অবস্থা', 'Status') }
      ]
    },
    Classes: {
      key: 'id', prefix: 'C', perm: 'admin', icon: 'layers', group: 'academic',
      label: L('শ্রেণি', 'Classes'), sort: 'order', titleField: 'name',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'name', type: 'text', required: true, unique: true, list: true, label: L('শ্রেণির নাম', 'Class name') },
        { name: 'sections', type: 'text', list: true, label: L('শাখা (কমা দিয়ে, যেমন ক,খ)', 'Sections (comma separated)') },
        { name: 'classTeacherId', type: 'teacher', list: true, label: L('শ্রেণি শিক্ষক', 'Class teacher') },
        { name: 'order', type: 'number', def: 10, list: true, label: L('ক্রম', 'Order') }
      ]
    },
    Subjects: {
      key: 'id', prefix: 'SB', perm: 'admin', icon: 'book', group: 'academic',
      label: L('বিষয়', 'Subjects'), sort: 'class,order', titleField: 'name',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'class', type: 'class', required: true, list: true, label: L('শ্রেণি', 'Class') },
        { name: 'name', type: 'text', required: true, list: true, label: L('বিষয়ের নাম', 'Subject name') },
        { name: 'code', type: 'text', label: L('কোড', 'Code') },
        { name: 'fullMarks', type: 'number', def: 100, list: true, label: L('পূর্ণমান', 'Full marks') },
        { name: 'mcqMarks', type: 'number', def: 0, label: L('এর মধ্যে MCQ', 'of which MCQ') },
        { name: 'practicalMarks', type: 'number', def: 0, label: L('এর মধ্যে ব্যবহারিক', 'of which Practical') },
        { name: 'passMarks', type: 'number', def: 33, list: true, label: L('পাস নম্বর', 'Pass marks') },
        { name: 'optional', type: 'bool', def: false, label: L('ঐচ্ছিক/৪র্থ বিষয়', 'Optional (4th) subject') },
        { name: 'teacherId', type: 'teacher', list: true, label: L('বিষয় শিক্ষক', 'Subject teacher') },
        { name: 'order', type: 'number', def: 10, label: L('ক্রম', 'Order') }
      ]
    },
    Exams: {
      key: 'id', prefix: 'E', perm: 'admin', icon: 'award', group: 'results',
      label: L('পরীক্ষা', 'Exams'), sort: '-startDate', titleField: 'name',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'name', type: 'text', required: true, list: true, label: L('পরীক্ষার নাম', 'Exam name') },
        { name: 'year', type: 'text', list: true, label: L('বছর', 'Year') },
        { name: 'class', type: 'class', allowAll: true, list: true, label: L('শ্রেণি (খালি = সব শ্রেণি)', 'Class (blank = all)') },
        { name: 'startDate', type: 'date', label: L('শুরুর তারিখ', 'Start date') },
        { name: 'published', type: 'bool', def: false, list: true, label: L('ফলাফল প্রকাশিত', 'Result published') },
        { name: 'locked', type: 'bool', def: false, list: true, label: L('নম্বর এন্ট্রি বন্ধ', 'Marks entry locked') },
        { name: 'publishDate', type: 'date', label: L('প্রকাশের তারিখ', 'Publish date') },
        { name: 'note', type: 'textarea', label: L('নোট', 'Note') }
      ]
    },
    Marks: {
      key: 'id', perm: 'admin', hidden: true, group: 'results',
      label: L('নম্বর (কাঁচা ডাটা)', 'Marks (raw)'), sort: 'examId,studentId',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'examId', type: 'text', list: true, label: L('পরীক্ষা', 'Exam') },
        { name: 'studentId', type: 'student', list: true, label: L('শিক্ষার্থী', 'Student') },
        { name: 'subjectId', type: 'text', list: true, label: L('বিষয়', 'Subject') },
        { name: 'written', type: 'number', list: true, label: L('লিখিত', 'Written') },
        { name: 'mcq', type: 'number', list: true, label: L('MCQ', 'MCQ') },
        { name: 'practical', type: 'number', list: true, label: L('ব্যবহারিক', 'Practical') },
        { name: 'absent', type: 'bool', label: L('অনুপস্থিত', 'Absent') },
        { name: 'remarks', type: 'text', label: L('মন্তব্য', 'Remarks') },
        { name: 'updatedBy', type: 'meta' },
        { name: 'updatedAt', type: 'meta' }
      ]
    },
    Grades: {
      key: 'id', prefix: 'GR', perm: 'admin', icon: 'chart', group: 'results',
      label: L('গ্রেডিং পদ্ধতি', 'Grading scale'), sort: '-min', titleField: 'grade',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'min', type: 'number', required: true, list: true, label: L('সর্বনিম্ন %', 'Min %') },
        { name: 'max', type: 'number', required: true, list: true, label: L('সর্বোচ্চ %', 'Max %') },
        { name: 'grade', type: 'text', required: true, list: true, label: L('গ্রেড', 'Grade') },
        { name: 'point', type: 'number', required: true, list: true, label: L('পয়েন্ট', 'Point') },
        { name: 'remark', type: 'text', list: true, label: L('মন্তব্য', 'Remark') }
      ]
    },
    Routine: {
      key: 'id', prefix: 'R', perm: 'admin', icon: 'clock', group: 'academic',
      label: L('ক্লাস রুটিন', 'Class routine'), sort: 'class,section,dayIndex,period', titleField: 'subject',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'class', type: 'class', required: true, list: true, label: L('শ্রেণি', 'Class') },
        { name: 'section', type: 'text', list: true, label: L('শাখা', 'Section') },
        { name: 'day', type: 'select', options: DAYS, required: true, list: true, label: L('বার', 'Day') },
        { name: 'period', type: 'number', list: true, label: L('পিরিয়ড', 'Period') },
        { name: 'start', type: 'time', list: true, label: L('শুরু', 'Start') },
        { name: 'end', type: 'time', label: L('শেষ', 'End') },
        { name: 'subject', type: 'text', required: true, list: true, label: L('বিষয়', 'Subject') },
        { name: 'teacherId', type: 'teacher', list: true, label: L('শিক্ষক', 'Teacher') },
        { name: 'room', type: 'text', label: L('রুম', 'Room') }
      ]
    },
    Attendance: {
      key: 'id', perm: 'admin', hidden: true, group: 'academic',
      label: L('হাজিরা (কাঁচা ডাটা)', 'Attendance (raw)'), sort: '-date',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'date', type: 'date', list: true, label: L('তারিখ', 'Date') },
        { name: 'class', type: 'class', list: true, label: L('শ্রেণি', 'Class') },
        { name: 'section', type: 'text', list: true, label: L('শাখা', 'Section') },
        { name: 'studentId', type: 'student', list: true, label: L('শিক্ষার্থী', 'Student') },
        { name: 'status', type: 'select', options: ['P', 'A', 'L'], list: true, label: L('অবস্থা', 'Status') },
        { name: 'by', type: 'meta' }
      ]
    },
    Fees: {
      key: 'id', prefix: 'F', perm: 'admin', icon: 'wallet', group: 'academic',
      label: L('বেতন ও ফি', 'Fees'), sort: '-dueDate', titleField: 'title',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'studentId', type: 'student', required: true, list: true, label: L('শিক্ষার্থী আইডি', 'Student ID') },
        { name: 'title', type: 'text', required: true, list: true, label: L('খাত (যেমন জানুয়ারির বেতন)', 'Fee title') },
        { name: 'amount', type: 'number', required: true, list: true, label: L('টাকা', 'Amount') },
        { name: 'paid', type: 'number', def: 0, list: true, label: L('পরিশোধ', 'Paid') },
        { name: 'dueDate', type: 'date', list: true, label: L('শেষ তারিখ', 'Due date') },
        { name: 'paidDate', type: 'date', label: L('পরিশোধের তারিখ', 'Paid on') },
        { name: 'note', type: 'text', label: L('নোট', 'Note') }
      ]
    },
    Admins: {
      key: 'username', perm: 'admin', icon: 'shield', group: 'system',
      label: L('এডমিন ও এডিটর', 'Admins & editors'), sort: 'username', titleField: 'name',
      fields: [
        { name: 'username', type: 'id', editable: true, required: true, list: true, label: L('ইউজারনেম', 'Username') },
        { name: 'name', type: 'text', required: true, list: true, label: L('নাম', 'Name') },
        { name: 'role', type: 'select', options: ['admin', 'editor'], def: 'editor', list: true, label: L('ভূমিকা', 'Role') },
        { name: 'password', type: 'password', label: L('পাসওয়ার্ড', 'Password') },
        { name: 'status', type: 'select', options: ['active', 'inactive'], def: 'active', list: true, label: L('অবস্থা', 'Status') }
      ]
    },
    AuditLog: {
      key: 'id', prefix: 'L', perm: 'admin', icon: 'shield', group: 'system', readonly: true, noCreate: true,
      label: L('কার্যক্রম লগ', 'Activity log'), sort: '-time', titleField: 'action',
      fields: [
        { name: 'id', type: 'id' },
        { name: 'time', type: 'meta', list: true, label: L('সময়', 'Time') },
        { name: 'user', type: 'text', list: true, label: L('কে', 'Who') },
        { name: 'role', type: 'text', list: true, label: L('ভূমিকা', 'Role') },
        { name: 'action', type: 'text', list: true, label: L('কাজ', 'Action') },
        { name: 'target', type: 'text', list: true, label: L('কোথায়', 'Where') },
        { name: 'detail', type: 'text', label: L('বিস্তারিত', 'Details') }
      ]
    },
    Settings: {
      key: 'key', perm: 'admin', hidden: true, group: 'system',
      label: L('সেটিংস', 'Settings'), sort: '',
      fields: [
        { name: 'key', type: 'id', editable: true },
        { name: 'value', type: 'text' }
      ]
    }
  };

  /* ------------------------------------------------------------------
   * 2. SETTINGS — প্রতিষ্ঠানের সব তথ্য, রং, ফিচার (CMS-এর "সেটিংস")
   * ------------------------------------------------------------------ */
  var SETTINGS = [
    { group: 'identity', key: 'siteName', type: 'text', def: 'আপনার প্রতিষ্ঠানের নাম', label: L('প্রতিষ্ঠানের নাম', 'Institution name') },
    { group: 'identity', key: 'siteNameEn', type: 'text', def: 'Your Institution Name', label: L('প্রতিষ্ঠানের নাম (ইংরেজি)', 'Institution name (English)') },
    { group: 'identity', key: 'shortName', type: 'text', def: '', label: L('সংক্ষিপ্ত নাম', 'Short name') },
    { group: 'identity', key: 'tagline', type: 'text', def: 'জ্ঞান, নৈতিকতা ও আলোর পথে', label: L('স্লোগান', 'Tagline') },
    { group: 'identity', key: 'logo', type: 'image', def: '', label: L('লোগো', 'Logo') },
    { group: 'identity', key: 'favicon', type: 'image', def: '', label: L('ব্রাউজার আইকন', 'Favicon') },
    { group: 'identity', key: 'established', type: 'text', def: '', label: L('প্রতিষ্ঠাকাল', 'Established') },
    { group: 'identity', key: 'eiin', type: 'text', def: '', label: L('EIIN / কোড', 'EIIN / code') },
    { group: 'identity', key: 'institutionType', type: 'select', options: ['school', 'college', 'madrasa', 'coaching', 'university', 'other'], def: 'school', label: L('প্রতিষ্ঠানের ধরন', 'Institution type') },

    { group: 'theme', key: 'primaryColor', type: 'color', def: '#0f6b5c', label: L('প্রধান রং', 'Primary colour') },
    { group: 'theme', key: 'accentColor', type: 'color', def: '#c8901e', label: L('দ্বিতীয় রং', 'Accent colour') },
    { group: 'theme', key: 'heroTitle', type: 'text', def: '', label: L('হোমপেইজের বড় শিরোনাম', 'Hero title') },
    { group: 'theme', key: 'heroSubtitle', type: 'textarea', def: '', label: L('হোমপেইজের ছোট লেখা', 'Hero subtitle') },
    { group: 'theme', key: 'heroImage', type: 'image', def: '', label: L('হোমপেইজের ছবি', 'Hero image') },
    { group: 'theme', key: 'defaultLang', type: 'select', options: ['bn', 'en'], def: 'bn', label: L('ডিফল্ট ভাষা', 'Default language') },
    { group: 'theme', key: 'langSwitch', type: 'bool', def: true, label: L('ভাষা বদলের বাটন দেখাবে', 'Show language switch') },

    { group: 'contact', key: 'address', type: 'textarea', def: '', label: L('ঠিকানা', 'Address') },
    { group: 'contact', key: 'phone', type: 'text', def: '', label: L('ফোন', 'Phone') },
    { group: 'contact', key: 'email', type: 'text', def: '', label: L('ইমেইল', 'Email') },
    { group: 'contact', key: 'officeHours', type: 'text', def: '', label: L('অফিস সময়', 'Office hours') },
    { group: 'contact', key: 'mapEmbed', type: 'url', def: '', label: L('গুগল ম্যাপ embed লিংক', 'Google Maps embed URL') },
    { group: 'contact', key: 'facebook', type: 'url', def: '', label: L('ফেসবুক', 'Facebook') },
    { group: 'contact', key: 'youtube', type: 'url', def: '', label: L('ইউটিউব', 'YouTube') },
    { group: 'contact', key: 'whatsapp', type: 'text', def: '', label: L('হোয়াটসঅ্যাপ নম্বর', 'WhatsApp number') },

    { group: 'content', key: 'aboutShort', type: 'textarea', def: '', label: L('সংক্ষিপ্ত পরিচিতি (হোমপেইজে)', 'Short about (home page)') },
    { group: 'content', key: 'headName', type: 'text', def: '', label: L('প্রধানের নাম', 'Head of institution') },
    { group: 'content', key: 'headTitle', type: 'text', def: 'প্রধান শিক্ষক', label: L('প্রধানের পদবি', 'Head title') },
    { group: 'content', key: 'headPhoto', type: 'image', def: '', label: L('প্রধানের ছবি', 'Head photo') },
    { group: 'content', key: 'headMessage', type: 'markdown', def: '', label: L('প্রধানের বাণী', 'Message from the head') },
    { group: 'content', key: 'noticeCategories', type: 'text', def: 'সাধারণ,পরীক্ষা,ভর্তি,ছুটি,ফলাফল,অনুষ্ঠান', label: L('নোটিসের ধরনগুলো (কমা দিয়ে)', 'Notice categories (comma separated)') },
    { group: 'content', key: 'tickerText', type: 'text', def: '', label: L('চলমান লেখা (খালি = সর্বশেষ নোটিস)', 'Scrolling text (blank = latest notices)') },
    { group: 'content', key: 'footerText', type: 'text', def: '', label: L('ফুটারের লেখা', 'Footer text') },
    { group: 'content', key: 'statStudents', type: 'text', def: '', label: L('শিক্ষার্থী সংখ্যা (খালি = নিজে গুনবে)', 'Student count (blank = auto)') },
    { group: 'content', key: 'statTeachers', type: 'text', def: '', label: L('শিক্ষক সংখ্যা (খালি = নিজে গুনবে)', 'Teacher count (blank = auto)') },
    { group: 'content', key: 'statPassRate', type: 'text', def: '', label: L('পাসের হার (যেমন ৯৮%)', 'Pass rate (e.g. 98%)') },

    { group: 'results', key: 'publicResults', type: 'bool', def: true, label: L('ওয়েবসাইটে সবাই রেজাল্ট দেখতে পারবে', 'Public result check') },
    { group: 'results', key: 'resultVerify', type: 'select', options: ['none', 'dob', 'phone'], def: 'none', label: L('রেজাল্ট দেখতে অতিরিক্ত যাচাই', 'Extra check for public results') },
    { group: 'results', key: 'showMerit', type: 'bool', def: true, label: L('মেধাক্রম দেখাবে', 'Show merit position') },
    { group: 'results', key: 'meritScope', type: 'select', options: ['class', 'section'], def: 'class', label: L('মেধাক্রম হিসাব', 'Merit position within') },
    { group: 'results', key: 'gpaMax', type: 'number', def: 5, label: L('সর্বোচ্চ GPA', 'Maximum GPA') },

    { group: 'features', key: 'enableNews', type: 'bool', def: true, label: L('নিউজ', 'News') },
    { group: 'features', key: 'enableBlog', type: 'bool', def: true, label: L('ব্লগ', 'Blog') },
    { group: 'features', key: 'enableEvents', type: 'bool', def: true, label: L('ইভেন্ট', 'Events') },
    { group: 'features', key: 'enableGallery', type: 'bool', def: true, label: L('গ্যালারি', 'Gallery') },
    { group: 'features', key: 'enableDownloads', type: 'bool', def: true, label: L('ডাউনলোড', 'Downloads') },
    { group: 'features', key: 'enableTeachers', type: 'bool', def: true, label: L('শিক্ষক তালিকা', 'Teachers page') },
    { group: 'features', key: 'enableContactForm', type: 'bool', def: true, label: L('যোগাযোগ ফর্ম', 'Contact form') },
    { group: 'features', key: 'studentLogin', type: 'bool', def: true, label: L('শিক্ষার্থী লগইন', 'Student login') },
    { group: 'features', key: 'teacherLogin', type: 'bool', def: true, label: L('শিক্ষক লগইন', 'Teacher login') },
    { group: 'features', key: 'showFees', type: 'bool', def: true, label: L('শিক্ষার্থী ড্যাশবোর্ডে ফি', 'Fees on student dashboard') },
    { group: 'features', key: 'showAttendance', type: 'bool', def: true, label: L('হাজিরা', 'Attendance') },
    { group: 'features', key: 'admissionOpen', type: 'bool', def: false, label: L('হোমপেইজে "ভর্তি চলছে" দেখাবে', 'Show "Admission open" banner') },
    { group: 'features', key: 'admissionLink', type: 'text', def: '', label: L('ভর্তির লিংক বা পেইজ (যেমন #/page/admission)', 'Admission link') }
  ];

  var SETTINGS_GROUPS = {
    identity: L('পরিচিতি', 'Identity'),
    theme: L('ডিজাইন ও ভাষা', 'Design & language'),
    contact: L('যোগাযোগ', 'Contact'),
    content: L('হোমপেইজের লেখা', 'Home page content'),
    results: L('রেজাল্ট', 'Results'),
    features: L('ফিচার চালু/বন্ধ', 'Features on/off')
  };

  // বাংলাদেশের প্রচলিত গ্রেডিং (Grades শিটে বদলানো যায়)
  var DEFAULT_GRADES = [
    { id: 'GR1', min: 80, max: 100, grade: 'A+', point: 5, remark: 'Outstanding' },
    { id: 'GR2', min: 70, max: 79.99, grade: 'A', point: 4, remark: 'Excellent' },
    { id: 'GR3', min: 60, max: 69.99, grade: 'A-', point: 3.5, remark: 'Very good' },
    { id: 'GR4', min: 50, max: 59.99, grade: 'B', point: 3, remark: 'Good' },
    { id: 'GR5', min: 40, max: 49.99, grade: 'C', point: 2, remark: 'Satisfactory' },
    { id: 'GR6', min: 33, max: 39.99, grade: 'D', point: 1, remark: 'Pass' },
    { id: 'GR7', min: 0, max: 32.99, grade: 'F', point: 0, remark: 'Fail' }
  ];

  /* ------------------------------------------------------------------
   * 3. UTILITIES
   * ------------------------------------------------------------------ */
  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';
  function toAsciiDigits(s) {
    return String(s == null ? '' : s).replace(/[০-৯]/g, function (d) { return String(BN_DIGITS.indexOf(d)); });
  }
  function str(v) { return v == null ? '' : String(v).trim(); }
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = toAsciiDigits(v).replace(/,/g, '').trim();
    if (s === '') return null;
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }
  function bool(v) {
    if (v === true || v === false) return v;
    var s = str(v).toLowerCase();
    return s === 'true' || s === 'yes' || s === '1' || s === 'y' || s === 'হ্যাঁ' || s === 'on' || s === 'checked';
  }
  function lc(v) { return str(v).toLowerCase(); }
  function same(a, b) { return lc(a) === lc(b); }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function todayISO(nowIso) { return String(nowIso || new Date().toISOString()).slice(0, 10); }
  function round(n, d) { var p = Math.pow(10, d || 0); return Math.round(n * p) / p; }
  function normDate(v) {
    var s = toAsciiDigits(str(v));
    if (!s) return '';
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + '-' + pad(m[2], 2) + '-' + pad(m[3], 2);
    m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/); // dd/mm/yyyy
    if (m) return m[3] + '-' + pad(m[2], 2) + '-' + pad(m[1], 2);
    return s;
  }
  // নিরাপদ random: ব্রাউজারে crypto, Apps Script-এ Code.gs থেকে setRandom দিয়ে Utilities.getUuid
  var randomHook = null;
  function rand01() {
    if (randomHook) return randomHook();
    try {
      var c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : null;
      if (c) { var a = new Uint32Array(1); c.getRandomValues(a); return a[0] / 4294967296; }
    } catch (e) { /* পুরনো ব্রাউজার */ }
    return Math.random();
  }
  function setRandom(fn) { randomHook = typeof fn === 'function' ? fn : null; }
  function randomString(len, rnd) {
    var chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    var out = '';
    for (var i = 0; i < len; i++) out += chars.charAt(Math.floor((rnd ? rnd() : rand01()) * chars.length));
    return out;
  }
  function randomDigits(len, rnd) {
    var out = '';
    for (var i = 0; i < len; i++) out += Math.floor((rnd ? rnd() : rand01()) * 10);
    if (out.charAt(0) === '0') out = '1' + out.slice(1);
    return out;
  }

  /* SHA-256 (pure JS) — পাসওয়ার্ড সুরক্ষিত রাখতে */
  function sha256(ascii) {
    function rightRotate(value, amount) { return (value >>> amount) | (value << (32 - amount)); }
    var maxWord = Math.pow(2, 32);
    var result = '';
    var words = [];
    var bytes = utf8Bytes(ascii);
    var asciiBitLength = bytes.length * 8;
    var hash = sha256.h = sha256.h || [];
    var k = sha256.k = sha256.k || [];
    var primeCounter = k.length;
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (var i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    hash = hash.slice(0, 8);
    bytes.push(0x80);
    while (bytes.length % 64 - 56) bytes.push(0);
    for (i = 0; i < bytes.length; i++) {
      var j = bytes[i];
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((asciiBitLength / maxWord) | 0);
    words[words.length] = (asciiBitLength);
    for (j = 0; j < words.length;) {
      var w = words.slice(j, j += 16);
      var oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] +
          (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
            w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
        var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }
  function utf8Bytes(s) {
    var out = [];
    s = String(s);
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        var c2 = s.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00); i++; }
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  /* পাসওয়ার্ড hash:
   *  h2$<rounds>$<salt>$<hex>  — নতুন; Apps Script-এ Google-এর নিজস্ব SHA-256 দিয়ে আরও বেশি রাউন্ড
   *  h1$<salt>$<hex>           — পুরনো (১২০ রাউন্ড); লগইনের সময় নিজে থেকেই h2-তে বদলে যায় */
  var H1_ROUNDS = 120, H2_ROUNDS = 1000, H2_ROUNDS_NATIVE = 2500, MAX_ROUNDS = 20000, BULK_ROUNDS = 200;
  var digestHook = null;
  function setDigest(fn) { digestHook = typeof fn === 'function' ? fn : null; }
  function digest(s) { return digestHook ? digestHook(s) : sha256(s); }
  function defaultRounds() { return digestHook ? H2_ROUNDS_NATIVE : H2_ROUNDS; }
  function hashV1(pw, salt) {
    var h = salt + ':' + pw;
    for (var i = 0; i < H1_ROUNDS; i++) h = digest(salt + h);
    return 'h1$' + salt + '$' + h;
  }
  function hashPassword(pw, salt, rounds) {
    salt = salt || randomString(16);
    rounds = Math.min(MAX_ROUNDS, Math.max(1, Math.floor(rounds || defaultRounds())));
    var h = salt + ':' + pw;
    for (var i = 0; i < rounds; i++) h = digest(salt + h);
    return 'h2$' + rounds + '$' + salt + '$' + h;
  }
  function isHashed(v) { v = str(v); return /^h1\$[^$]+\$[0-9a-f]{64}$/.test(v) || /^h2\$\d{1,5}\$[^$]+\$[0-9a-f]{64}$/.test(v); }
  function needsRehash(v) { v = str(v); return !isHashed(v) || v.indexOf('h1$') === 0; }
  function safeEqual(a, b) { // সময়-নিরপেক্ষ তুলনা
    a = String(a); b = String(b);
    var diff = a.length ^ b.length;
    for (var i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    return diff === 0;
  }
  function checkPassword(input, stored) {
    stored = str(stored);
    input = toAsciiDigits(str(input));
    if (!stored || !input) return false;
    if (stored.indexOf('h2$') === 0 && isHashed(stored)) {
      var p = stored.split('$'), rounds = parseInt(p[1], 10);
      if (!(rounds >= 1 && rounds <= MAX_ROUNDS)) return false;
      return safeEqual(hashPassword(input, p[2], rounds), stored);
    }
    if (stored.indexOf('h1$') === 0 && isHashed(stored)) return safeEqual(hashV1(input, stored.split('$')[1]), stored);
    return safeEqual(toAsciiDigits(stored), input); // শিটে সাধারণ লেখা পাসওয়ার্ড (প্রথম লগইনে hash হয়ে যাবে)
  }
  function pwVersion(stored) { stored = str(stored); return stored ? stored.slice(-12) : '-'; }
  function minPasswordLen(table) { return table === 'Admins' ? 8 : 6; }

  function tableDef(name) {
    var t = TABLES[name];
    if (!t) throw err('অজানা টেবিল: ' + name, 'BAD_TABLE');
    return t;
  }
  function headers(name) { return tableDef(name).fields.map(function (f) { return f.name; }); }
  function err(msg, code) { var e = new Error(msg); e.code = code || 'ERROR'; return e; }

  function sortRows(rows, spec) {
    if (!spec) return rows;
    var keys = spec.split(',').map(function (k) {
      k = k.trim();
      return { name: k.replace(/^-/, ''), desc: k.charAt(0) === '-' };
    });
    return rows.slice().sort(function (a, b) {
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var x = a[k.name], y = b[k.name];
        if (k.name === 'dayIndex') { x = DAYS.indexOf(a.day); y = DAYS.indexOf(b.day); }
        var nx = num(x), ny = num(y);
        var c;
        if (nx !== null && ny !== null && !/^\d{4}-\d{2}/.test(String(x))) c = nx - ny;
        else c = str(x).localeCompare(str(y), undefined, { numeric: true });
        if (c !== 0) return k.desc ? -c : c;
      }
      return 0;
    });
  }

  function cleanRow(table, input, existing, ctx) {
    var t = tableDef(table);
    var out = {};
    t.fields.forEach(function (f) {
      var has = Object.prototype.hasOwnProperty.call(input, f.name);
      var v = has ? input[f.name] : (existing ? existing[f.name] : undefined);
      if (!has && !existing && f.def !== undefined) v = f.def === 'today' ? (ctx.today || todayISO(ctx.now)) : f.def;
      switch (f.type) {
        case 'number': v = num(v); v = v === null ? '' : v; break;
        case 'bool': v = bool(v); break;
        case 'date': v = normDate(v); break;
        case 'password':
          if (has && str(input[f.name]) !== '') {
            if (isHashed(input[f.name])) v = str(input[f.name]);
            else {
              var plainPw = toAsciiDigits(str(input[f.name]));
              if (plainPw.length < minPasswordLen(table)) throw err('পাসওয়ার্ড কমপক্ষে ' + minPasswordLen(table) + ' অক্ষরের হতে হবে।', 'VALIDATION');
              v = hashPassword(plainPw, null, ctx && ctx.bulk ? BULK_ROUNDS : null);
            }
          }
          else v = existing ? existing[f.name] : '';
          break;
        default: v = v == null ? '' : (typeof v === 'string' ? v.trim() : v);
      }
      out[f.name] = v;
    });
    t.fields.forEach(function (f) {
      if (f.required && str(out[f.name]) === '' && f.name !== t.key) {
        throw err((f.label ? f.label.bn : f.name) + ' — এই ঘরটি পূরণ করা জরুরি।', 'VALIDATION');
      }
    });
    return out;
  }

  function stripSecrets(table, row) {
    var t = tableDef(table);
    var o = {};
    for (var k in row) o[k] = row[k];
    t.fields.forEach(function (f) {
      if (f.type === 'password') { o._hasPassword = !!str(row[f.name]); o[f.name] = ''; }
    });
    return o;
  }

  /* ------------------------------------------------------------------
   * 4. CONTEXT — প্রতি রিকোয়েস্টে ডাটা একবার পড়া
   * ------------------------------------------------------------------ */
  function makeCtx(db) {
    var memo = {};
    var ctx = {
      db: db,
      now: db.now ? db.now() : new Date().toISOString(),
      today: db.today ? db.today() : null,
      read: function (table) {
        if (!memo[table]) memo[table] = (db.read(table) || []).map(function (r) { return r; });
        return memo[table];
      },
      invalidate: function (table) { delete memo[table]; },
      settings: function () {
        if (memo._settings) return memo._settings;
        var o = {};
        SETTINGS.forEach(function (s) { o[s.key] = s.def; });
        ctx.read('Settings').forEach(function (r) {
          var k = str(r.key); if (!k) return;
          var def = null;
          SETTINGS.forEach(function (s) { if (s.key === k) def = s; });
          var v = r.value;
          if (def && def.type === 'bool') v = bool(v);
          else if (def && def.type === 'number') { v = num(v); if (v === null) v = def.def; }
          else v = v == null ? '' : String(v);
          o[k] = v;
        });
        memo._settings = o;
        return o;
      },
      uuid: function () { return db.uuid ? db.uuid() : (randomString(8) + '-' + randomString(8) + '-' + randomString(8) + '-' + randomString(8)); }
    };
    return ctx;
  }

  function newKey(ctx, table, row) {
    var t = tableDef(table);
    var rows = ctx.read(table);
    if (t.seq) {
      var prefix = t.prefix + (table === 'Students' ? (ctx.today || todayISO(ctx.now)).slice(0, 4) : '');
      var max = 0;
      rows.forEach(function (r) {
        var k = str(r[t.key]);
        if (k.indexOf(prefix) === 0) { var n = parseInt(k.slice(prefix.length), 10); if (n > max) max = n; }
      });
      return prefix + pad(max + 1, 3);
    }
    var key;
    do { key = (t.prefix || 'X') + Date.now().toString(36).slice(-5) + randomString(3); }
    while (rows.some(function (r) { return str(r[t.key]) === key; }));
    return key;
  }

  function saveRow(ctx, table, input, user) {
    var t = tableDef(table);
    var rows = ctx.read(table);
    var keyVal = str(input[t.key]);
    var origKey = str(input._originalKey || keyVal);
    var existing = null;
    if (origKey) rows.forEach(function (r) { if (str(r[t.key]) === origKey) existing = r; });
    if (existing && keyVal && keyVal !== origKey) throw err('আইডি বদলানো যায় না। নতুন একটা তৈরি করে পুরনোটা মুছে দিন।', 'VALIDATION');
    if (!existing && keyVal && t.fields[0].type === 'id' && !t.fields[0].editable) {
      // নতুন রেকর্ডে অটো আইডি ফিল্ড — মান দেওয়া থাকলে সেটাই রাখি (ইমপোর্টের জন্য)
    }
    var row = cleanRow(table, input, existing, ctx);
    if (!str(row[t.key])) row[t.key] = existing ? existing[t.key] : newKey(ctx, table, row);
    if (t.key === 'slug') row.slug = lc(row.slug).replace(/[^a-z0-9\-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!existing && rows.some(function (r) { return same(r[t.key], row[t.key]); })) {
      throw err('এই আইডি (' + row[t.key] + ') আগে থেকেই আছে।', 'DUPLICATE');
    }
    t.fields.forEach(function (f) {
      if (f.unique) {
        rows.forEach(function (r) {
          if (r !== existing && same(r[f.name], row[f.name])) throw err('"' + row[f.name] + '" নামে আগে থেকেই আছে।', 'DUPLICATE');
        });
      }
    });
    if (row.hasOwnProperty('updatedAt')) row.updatedAt = ctx.now;
    if (row.hasOwnProperty('createdBy') && !str(row.createdBy)) row.createdBy = user ? user.name : '';
    if (table === 'Messages' && !str(row.createdAt)) row.createdAt = ctx.now;
    ctx.db.upsert(table, t.key, row);
    ctx.invalidate(table);
    return row;
  }

  /* ------------------------------------------------------------------
   * 5. RESULT ENGINE — রেজাল্ট হিসাব
   * ------------------------------------------------------------------ */
  function gradeScale(ctx) {
    var rows = ctx.read('Grades').filter(function (g) { return str(g.grade) !== ''; });
    if (!rows.length) rows = DEFAULT_GRADES;
    return rows.map(function (g) {
      return { min: num(g.min) || 0, max: num(g.max), grade: str(g.grade), point: num(g.point) || 0, remark: str(g.remark) };
    }).sort(function (a, b) { return b.min - a.min; });
  }
  function gradeForPct(scale, pct) {
    for (var i = 0; i < scale.length; i++) if (pct >= scale[i].min - 1e-9) return scale[i];
    return scale[scale.length - 1];
  }
  function gradeForGpa(scale, gpa) {
    var sorted = scale.slice().sort(function (a, b) { return b.point - a.point; });
    for (var i = 0; i < sorted.length; i++) if (gpa >= sorted[i].point - 1e-9) return sorted[i];
    return sorted[sorted.length - 1];
  }
  function failGrade(scale) {
    var g = scale.slice().sort(function (a, b) { return a.point - b.point; })[0];
    return g || { grade: 'F', point: 0 };
  }

  function subjectsForClass(ctx, cls) {
    return sortRows(ctx.read('Subjects').filter(function (s) { return same(s.class, cls); }), 'order,name');
  }

  function examAppliesTo(exam, cls) { return !str(exam.class) || same(exam.class, cls); }

  /** একটি পরীক্ষায় একটি শ্রেণির সব শিক্ষার্থীর ফল (মেধাক্রমসহ) */
  function computeClassResults(ctx, exam, cls) {
    var st = ctx.settings();
    var scale = gradeScale(ctx);
    var F = failGrade(scale);
    var gpaMax = num(st.gpaMax) || 5;
    var subjects = subjectsForClass(ctx, cls);
    var students = ctx.read('Students').filter(function (s) { return same(s.class, cls) && lc(s.status) !== 'left'; });
    var marks = ctx.read('Marks').filter(function (m) { return same(m.examId, exam.id); });
    var idx = {};
    marks.forEach(function (m) {
      var k = lc(m.studentId);
      (idx[k] = idx[k] || {})[lc(m.subjectId)] = m;
    });
    var results = [];
    students.forEach(function (s) {
      var sm = idx[lc(s.studentId)];
      if (!sm) return; // এই পরীক্ষায় কোনো নম্বর নেই
      var rows = [], totalObt = 0, totalFull = 0, gpSum = 0, gpCount = 0, bonus = 0, failed = false, missing = 0;
      subjects.forEach(function (su) {
        var m = sm[lc(su.id)];
        var full = num(su.fullMarks) || 100;
        var mcqMax = num(su.mcqMarks) || 0, prMax = num(su.practicalMarks) || 0;
        var w = m ? num(m.written) : null, q = m ? num(m.mcq) : null, p = m ? num(m.practical) : null;
        var absent = !m || bool(m.absent) || (w === null && q === null && p === null);
        if (!m) missing++;
        var total = absent ? 0 : (w || 0) + (q || 0) + (p || 0);
        var pct = full ? total / full * 100 : 0;
        var g = absent ? F : gradeForPct(scale, pct);
        var pass = num(su.passMarks);
        if (!absent && pass !== null && total < pass) g = F;
        var isOpt = bool(su.optional);
        var row = {
          subjectId: su.id, subject: su.name, code: str(su.code), fullMarks: full,
          mcqMax: mcqMax, practicalMax: prMax, writtenMax: full - mcqMax - prMax,
          written: w, mcq: q, practical: p, total: absent ? null : round(total, 2),
          absent: absent, grade: g.grade, point: g.point, optional: isOpt,
          remarks: m ? str(m.remarks) : ''
        };
        rows.push(row);
        totalObt += absent ? 0 : total;
        totalFull += full;
        if (isOpt) { bonus += Math.max(0, g.point - 2); }
        else { gpSum += g.point; gpCount++; if (g.point <= F.point + 1e-9) failed = true; }
      });
      var gpa = 0;
      if (!failed && gpCount) gpa = Math.min(gpaMax, (gpSum + bonus) / gpCount);
      var gpaWithout = (!failed && gpCount) ? Math.min(gpaMax, gpSum / gpCount) : 0;
      var lg = failed ? F : gradeForGpa(scale, gpa);
      results.push({
        studentId: s.studentId, name: s.name, nameEn: str(s.nameEn), roll: s.roll, class: s.class, section: str(s.section),
        group: str(s.group), photo: str(s.photo),
        subjects: rows, totalMarks: round(totalObt, 2), fullMarks: totalFull,
        percentage: totalFull ? round(totalObt / totalFull * 100, 2) : 0,
        gpa: round(gpa, 2), gpaWithoutOptional: round(gpaWithout, 2), grade: lg.grade,
        passed: !failed, failedCount: rows.filter(function (r) { return !r.optional && r.point <= F.point + 1e-9; }).length,
        incomplete: missing, position: null
      });
    });
    // মেধাক্রম
    var scopeSection = st.meritScope === 'section';
    var groups = {};
    results.forEach(function (r) { var g = scopeSection ? lc(r.section) : '_'; (groups[g] = groups[g] || []).push(r); });
    Object.keys(groups).forEach(function (g) {
      var list = groups[g].sort(function (a, b) {
        if (a.passed !== b.passed) return a.passed ? -1 : 1;
        if (b.gpa !== a.gpa) return b.gpa - a.gpa;
        if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
        return (num(a.roll) || 0) - (num(b.roll) || 0);
      });
      var pos = 0, prev = null;
      list.forEach(function (r, i) {
        var sig = r.passed + '|' + r.gpa + '|' + r.totalMarks;
        if (sig !== prev) { pos = i + 1; prev = sig; }
        r.position = pos;
        r.outOf = list.length;
      });
    });
    results.sort(function (a, b) { return (a.position - b.position) || ((num(a.roll) || 0) - (num(b.roll) || 0)); });
    var passCount = results.filter(function (r) { return r.passed; }).length;
    return {
      exam: publicExam(exam), class: cls, subjects: subjects.map(function (s) { return { id: s.id, name: s.name, fullMarks: num(s.fullMarks) || 100, optional: bool(s.optional) }; }),
      results: results,
      summary: {
        examinees: results.length, passed: passCount, failed: results.length - passCount,
        passRate: results.length ? round(passCount / results.length * 100, 1) : 0,
        gradeCounts: results.reduce(function (o, r) { o[r.grade] = (o[r.grade] || 0) + 1; return o; }, {})
      }
    };
  }

  function publicExam(e) {
    return { id: e.id, name: e.name, year: str(e.year), class: str(e.class), startDate: str(e.startDate), published: bool(e.published), locked: bool(e.locked), publishDate: str(e.publishDate), note: str(e.note) };
  }

  function findExam(ctx, id) {
    var ex = null;
    ctx.read('Exams').forEach(function (e) { if (same(e.id, id)) ex = e; });
    if (!ex) throw err('পরীক্ষাটি পাওয়া যায়নি।', 'NOT_FOUND');
    return ex;
  }
  function findStudent(ctx, id) {
    var s = null;
    ctx.read('Students').forEach(function (r) { if (same(r.studentId, id)) s = r; });
    return s;
  }
  function findTeacher(ctx, id) {
    var t = null;
    ctx.read('Teachers').forEach(function (r) { if (same(r.teacherId, id)) t = r; });
    return t;
  }

  function studentResult(ctx, exam, student) {
    var cr = computeClassResults(ctx, exam, student.class);
    var r = null;
    cr.results.forEach(function (x) { if (same(x.studentId, student.studentId)) r = x; });
    if (!r) return null;
    var st = ctx.settings();
    var out = JSON.parse(JSON.stringify(r));
    out.exam = cr.exam;
    if (!st.showMerit) { out.position = null; out.outOf = null; }
    out.classSummary = { examinees: cr.summary.examinees, passRate: cr.summary.passRate };
    return out;
  }

  /* ------------------------------------------------------------------
   * 6. AUTH — লগইন ও সেশন
   * ------------------------------------------------------------------ */
  var SESSION_SECONDS = 6 * 60 * 60;

  function login(ctx, body) {
    var role = lc(body.role);
    var id = toAsciiDigits(str(body.id));
    var pw = str(body.password);
    var st = ctx.settings();
    if (!id || !pw) throw err('আইডি ও পাসওয়ার্ড দুটোই লিখুন।', 'VALIDATION');
    var failKey = 'fail:' + role + ':' + lc(id);
    var fails = num(ctx.db.cacheGet(failKey)) || 0;
    if (fails >= 8) throw err('অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।', 'LOCKED');

    var user = null, rec = null;
    if (role === 'student') {
      if (!st.studentLogin) throw err('শিক্ষার্থী লগইন এখন বন্ধ আছে।', 'DISABLED');
      rec = findStudent(ctx, id);
      if (rec && checkPassword(pw, rec.password)) {
        if (lc(rec.status) === 'inactive' || lc(rec.status) === 'left') throw err('আপনার অ্যাকাউন্ট নিষ্ক্রিয়। অফিসে যোগাযোগ করুন।', 'INACTIVE');
        user = { role: 'student', id: rec.studentId, name: rec.name };
      }
    } else if (role === 'teacher') {
      if (!st.teacherLogin) throw err('শিক্ষক লগইন এখন বন্ধ আছে।', 'DISABLED');
      rec = findTeacher(ctx, id);
      if (rec && checkPassword(pw, rec.password)) {
        if (lc(rec.status) === 'inactive') throw err('আপনার অ্যাকাউন্ট নিষ্ক্রিয়। এডমিনের সাথে যোগাযোগ করুন।', 'INACTIVE');
        user = { role: 'teacher', id: rec.teacherId, name: rec.name };
      }
    } else if (role === 'admin') {
      ctx.read('Admins').forEach(function (a) { if (same(a.username, id)) rec = a; });
      if (rec && checkPassword(pw, rec.password)) {
        if (lc(rec.status) === 'inactive') throw err('এই অ্যাকাউন্ট নিষ্ক্রিয়।', 'INACTIVE');
        user = { role: lc(rec.role) === 'editor' ? 'editor' : 'admin', id: rec.username, name: rec.name };
      }
    } else throw err('ভুল লগইন ধরন।', 'VALIDATION');

    if (!user) {
      ctx.db.cachePut(failKey, String(fails + 1), 900);
      if (role === 'admin') audit(ctx, { name: str(body.id).slice(0, 40), role: 'admin' }, 'ভুল পাসওয়ার্ডে লগইনের চেষ্টা', 'এডমিন লগইন', fails + 1 >= 8 ? 'অ্যাকাউন্ট ১৫ মিনিটের জন্য আটকানো হলো' : (fails + 1) + ' বার ভুল');
      throw err('আইডি অথবা পাসওয়ার্ড সঠিক নয়।', 'BAD_LOGIN');
    }
    ctx.db.cacheRemove(failKey);
    // সাধারণ লেখা বা পুরনো ধরনের পাসওয়ার্ড থাকলে লগইনের সময়েই নতুন নিয়মে সুরক্ষিত (hash) করে রাখি
    var storedPw = rec ? str(rec.password) : '';
    if (rec && needsRehash(rec.password)) {
      try {
        var table = role === 'student' ? 'Students' : role === 'teacher' ? 'Teachers' : 'Admins';
        var copy = {}; for (var k in rec) copy[k] = rec[k];
        copy.password = hashPassword(toAsciiDigits(pw));
        ctx.db.upsert(table, tableDef(table).key, copy);
        ctx.invalidate(table);
        storedPw = copy.password;
      } catch (e) { /* hash করা না গেলেও লগইন চলবে */ }
    }
    var token = ctx.uuid().replace(/-/g, '') + randomString(16);
    user.exp = Date.parse(ctx.now) + SESSION_SECONDS * 1000;
    user.pwv = pwVersion(storedPw);
    if (user.role === 'admin' || user.role === 'editor') audit(ctx, user, 'লগইন', 'এডমিন প্যানেল', '');
    ctx.db.cachePut('sess:' + token, JSON.stringify(user), SESSION_SECONDS);
    return { ok: true, token: token, user: { role: user.role, id: user.id, name: user.name } };
  }

  function userRecord(ctx, role, id) {
    var rec = null;
    if (role === 'student') rec = findStudent(ctx, id);
    else if (role === 'teacher') rec = findTeacher(ctx, id);
    else ctx.read('Admins').forEach(function (a) { if (same(a.username, id)) rec = a; });
    return rec;
  }
  function sessionUser(ctx, token) {
    token = str(token);
    if (!token || token.length < 20 || token.length > 120) return null;
    var raw = ctx.db.cacheGet('sess:' + token);
    if (!raw) return null;
    var u;
    try { u = JSON.parse(raw); } catch (e) { return null; }
    if (!u || (u.exp && Date.parse(ctx.now) > u.exp)) return null;
    // অ্যাকাউন্ট নিষ্ক্রিয় হলে বা পাসওয়ার্ড বদলালে পুরনো সেশন সাথে সাথে বাতিল
    var rec = userRecord(ctx, u.role === 'editor' ? 'admin' : u.role, u.id);
    if (!rec) return null;
    var stt = lc(rec.status || 'active');
    if (stt === 'inactive' || stt === 'left') return null;
    if (u.role === 'admin' || u.role === 'editor') { var nowRole = lc(rec.role) === 'editor' ? 'editor' : 'admin'; if (nowRole !== u.role) return null; }
    if (u.pwv && u.pwv !== pwVersion(rec.password)) return null;
    return u;
  }

  /* কার্যক্রম লগ — কে, কখন, কী বদলাল (শুধু এডমিন দেখতে পারে) */
  function audit(ctx, user, action, target, detail) {
    try {
      if (!ctx.db || !ctx.db.upsert) return;
      ctx.db.upsert('AuditLog', 'id', {
        id: 'L' + Date.now().toString(36) + randomString(5), time: ctx.now, user: str(user && (user.name || user.id)).slice(0, 80),
        role: str(user && user.role), action: action, target: str(target).slice(0, 120), detail: str(detail).slice(0, 300)
      });
    } catch (e) { /* লগ লিখতে না পারলেও মূল কাজ থামবে না */ }
  }

  function requireRole(user, roles) {
    if (!user) throw err('লগইনের মেয়াদ শেষ। আবার লগইন করুন।', 'UNAUTHORIZED');
    if (roles.indexOf(user.role) < 0) throw err('এই কাজের অনুমতি আপনার নেই।', 'FORBIDDEN');
  }
  function canTable(user, table) {
    var t = tableDef(table);
    if (user.role === 'admin') return true;
    if (user.role === 'editor') return t.perm === 'content';
    return false;
  }

  /* ------------------------------------------------------------------
   * 7. PUBLIC DATA
   * ------------------------------------------------------------------ */
  function isPublished(r) { return lc(r.status || 'published') === 'published'; }

  function publicData(ctx) {
    var st = ctx.settings();
    var notices = sortRows(ctx.read('Notices').filter(function (n) {
      return isPublished(n) && (lc(n.audience || 'all') === 'all');
    }), '-date');
    notices.sort(function (a, b) { return (bool(b.pinned) ? 1 : 0) - (bool(a.pinned) ? 1 : 0); });
    var posts = sortRows(ctx.read('Posts').filter(isPublished), '-date');
    var pages = sortRows(ctx.read('Pages').filter(isPublished), 'order');
    var teachers = sortRows(ctx.read('Teachers').filter(function (t) { return bool(t.showOnSite) && lc(t.status) !== 'inactive'; }), 'order,name')
      .map(function (t) {
        return { teacherId: t.teacherId, name: t.name, designation: str(t.designation), department: str(t.department), subjects: str(t.subjects), qualification: str(t.qualification), photo: str(t.photo), bio: str(t.bio), email: str(t.email), phone: bool(t.showPhone) ? str(t.phone) : '' };
      });
    var exams = sortRows(ctx.read('Exams').filter(function (e) { return bool(e.published); }), '-startDate').map(publicExam);
    var classes = sortRows(ctx.read('Classes'), 'order').map(function (c) { return { name: c.name, sections: str(c.sections) }; });
    var activeStudents = ctx.read('Students').filter(function (s) { return lc(s.status || 'active') === 'active'; }).length;
    var activeTeachers = ctx.read('Teachers').filter(function (t) { return lc(t.status || 'active') === 'active'; }).length;
    return {
      ok: true, version: VERSION, settings: st,
      notices: notices.slice(0, 200).map(function (n) { return { id: n.id, title: n.title, category: str(n.category), date: str(n.date), body: str(n.body), attachment: str(n.attachment), pinned: bool(n.pinned) }; }),
      posts: posts.slice(0, 200).map(function (p) { return { id: p.id, type: lc(p.type || 'news'), title: p.title, cover: str(p.cover), excerpt: str(p.excerpt), body: str(p.body), author: str(p.author), date: str(p.date), eventDate: str(p.eventDate), eventPlace: str(p.eventPlace), tags: str(p.tags), featured: bool(p.featured) }; }),
      pages: pages.map(function (p) { return { slug: p.slug, title: p.title, body: str(p.body), image: str(p.image), inMenu: bool(p.inMenu), order: num(p.order) || 0 }; }),
      teachers: teachers,
      gallery: sortRows(ctx.read('Gallery'), '-date').map(function (g) { return { id: g.id, image: str(g.image), title: str(g.title), album: str(g.album), date: str(g.date) }; }),
      downloads: sortRows(ctx.read('Downloads'), '-date').map(function (d) { return { id: d.id, title: d.title, file: str(d.file), category: str(d.category), date: str(d.date) }; }),
      exams: exams, classes: classes,
      stats: { students: str(st.statStudents) || activeStudents, teachers: str(st.statTeachers) || activeTeachers, classes: classes.length, passRate: str(st.statPassRate) }
    };
  }

  function publicResult(ctx, body) {
    var st = ctx.settings();
    if (!st.publicResults) throw err('ওয়েবসাইটে রেজাল্ট দেখা এখন বন্ধ আছে। শিক্ষার্থী লগইন করে দেখুন।', 'DISABLED');
    var exam = findExam(ctx, body.examId);
    if (!bool(exam.published)) throw err('এই পরীক্ষার ফল এখনো প্রকাশিত হয়নি।', 'NOT_PUBLISHED');
    var q = toAsciiDigits(str(body.studentId));
    var student = null;
    if (q) student = findStudent(ctx, q);
    if (!student && str(body.roll)) {
      var roll = toAsciiDigits(str(body.roll)), cls = str(body.class), sec = str(body.section);
      ctx.read('Students').forEach(function (s) {
        if (same(s.class, cls) && toAsciiDigits(str(s.roll)) === roll && (!sec || same(s.section, sec)) && lc(s.status) !== 'left') student = s;
      });
    }
    if (!student) throw err('এই তথ্যে কোনো শিক্ষার্থী পাওয়া যায়নি।', 'NOT_FOUND');
    if (!examAppliesTo(exam, student.class)) throw err('এই পরীক্ষাটি এই শ্রেণির জন্য নয়।', 'NOT_FOUND');
    if (st.resultVerify === 'dob' || st.resultVerify === 'phone') {
      // একই শিক্ষার্থীর জন্য বারবার আন্দাজে চেষ্টা আটকাতে: ১৫ মিনিটে ৬ বার ভুল হলে বন্ধ
      var rvKey = 'rv:' + lc(student.studentId);
      var rvFails = num(ctx.db.cacheGet ? ctx.db.cacheGet(rvKey) : 0) || 0;
      if (rvFails >= 6) throw err('অনেকবার ভুল তথ্য দেওয়া হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।', 'LOCKED');
      var okVerify;
      if (st.resultVerify === 'dob') okVerify = !!str(student.dob) && normDate(body.verify) === normDate(student.dob);
      else {
        var v = toAsciiDigits(str(body.verify)).replace(/\D/g, '');
        var phones = [student.guardianPhone, student.phone].map(function (p) { return toAsciiDigits(str(p)).replace(/\D/g, ''); }).filter(Boolean);
        okVerify = v.length >= 4 && phones.some(function (p) { return p.slice(-4) === v.slice(-4); });
      }
      if (!okVerify) {
        if (ctx.db.cachePut) ctx.db.cachePut(rvKey, String(rvFails + 1), 900);
        throw err(st.resultVerify === 'dob' ? 'জন্ম তারিখ মেলেনি।' : 'মোবাইল নম্বরের শেষ ৪ সংখ্যা মেলেনি।', 'VERIFY');
      }
    }
    var r = studentResult(ctx, exam, student);
    if (!r) throw err('এই পরীক্ষায় এই শিক্ষার্থীর কোনো ফল পাওয়া যায়নি।', 'NOT_FOUND');
    r.fatherName = str(student.fatherName); r.motherName = str(student.motherName); r.session = str(student.session);
    return { ok: true, result: r };
  }

  function audienceMatch(aud, role, cls) {
    aud = lc(aud || 'all');
    if (aud === 'all') return true;
    if (aud === 'students') return role === 'student';
    if (aud === 'teachers') return role === 'teacher';
    if (aud.indexOf('class:') === 0) return role === 'student' && same(aud.slice(6), cls);
    return false;
  }
  function noticesFor(ctx, role, cls) {
    var list = ctx.read('Notices').filter(function (n) { return isPublished(n) && audienceMatch(n.audience, role, cls); });
    list = sortRows(list, '-date');
    list.sort(function (a, b) { return (bool(b.pinned) ? 1 : 0) - (bool(a.pinned) ? 1 : 0); });
    return list.slice(0, 60).map(function (n) { return { id: n.id, title: n.title, category: str(n.category), date: str(n.date), body: str(n.body), attachment: str(n.attachment), pinned: bool(n.pinned), audience: str(n.audience), createdBy: str(n.createdBy) }; });
  }

  /* ------------------------------------------------------------------
   * 8. DASHBOARDS
   * ------------------------------------------------------------------ */
  function studentDash(ctx, user) {
    var st = ctx.settings();
    var s = findStudent(ctx, user.id);
    if (!s) throw err('শিক্ষার্থীর তথ্য পাওয়া যায়নি।', 'NOT_FOUND');
    var profile = stripSecrets('Students', s); delete profile.password;
    var exams = sortRows(ctx.read('Exams').filter(function (e) { return bool(e.published) && examAppliesTo(e, s.class); }), '-startDate');
    var results = [];
    exams.forEach(function (e) { var r = studentResult(ctx, e, s); if (r) results.push(r); });
    var routine = sortRows(ctx.read('Routine').filter(function (r) {
      return same(r.class, s.class) && (!str(r.section) || !str(s.section) || same(r.section, s.section));
    }), 'dayIndex,period,start').map(function (r) { return routineOut(ctx, r); });
    var att = null;
    if (st.showAttendance) {
      var recs = sortRows(ctx.read('Attendance').filter(function (a) { return same(a.studentId, s.studentId); }), '-date');
      var c = { P: 0, A: 0, L: 0 };
      recs.forEach(function (a) { var k = str(a.status).toUpperCase(); if (c[k] !== undefined) c[k]++; });
      var total = c.P + c.A + c.L;
      att = { present: c.P, absent: c.A, late: c.L, total: total, rate: total ? round((c.P + c.L) / total * 100, 1) : null, recent: recs.slice(0, 30).map(function (a) { return { date: str(a.date), status: str(a.status).toUpperCase() }; }) };
    }
    var fees = null;
    if (st.showFees) {
      var fr = sortRows(ctx.read('Fees').filter(function (f) { return same(f.studentId, s.studentId); }), '-dueDate');
      var due = 0, paid = 0;
      fees = fr.map(function (f) {
        var a = num(f.amount) || 0, p = num(f.paid) || 0;
        due += Math.max(0, a - p); paid += p;
        return { id: f.id, title: f.title, amount: a, paid: p, due: Math.max(0, a - p), dueDate: str(f.dueDate), paidDate: str(f.paidDate), note: str(f.note), status: p >= a ? 'paid' : (p > 0 ? 'partial' : 'due') };
      });
      fees = { items: fees, totalDue: due, totalPaid: paid };
    }
    var cls = null;
    ctx.read('Classes').forEach(function (c) { if (same(c.name, s.class)) cls = c; });
    var ct = cls && str(cls.classTeacherId) ? findTeacher(ctx, cls.classTeacherId) : null;
    return {
      ok: true, profile: profile, results: results, routine: routine, attendance: att, fees: fees,
      notices: noticesFor(ctx, 'student', s.class),
      classTeacher: ct ? { name: ct.name, designation: str(ct.designation), phone: str(ct.phone), photo: str(ct.photo) } : null,
      subjects: subjectsForClass(ctx, s.class).map(function (su) { var t = str(su.teacherId) ? findTeacher(ctx, su.teacherId) : null; return { name: su.name, code: str(su.code), teacher: t ? t.name : '' }; })
    };
  }

  function routineOut(ctx, r) {
    var t = str(r.teacherId) ? findTeacher(ctx, r.teacherId) : null;
    return { id: r.id, class: r.class, section: str(r.section), day: r.day, period: num(r.period), start: str(r.start), end: str(r.end), subject: r.subject, teacher: t ? t.name : '', teacherId: str(r.teacherId), room: str(r.room) };
  }

  function teacherScope(ctx, user) {
    var subs = ctx.read('Subjects').filter(function (s) { return same(s.teacherId, user.id); });
    var ctClasses = ctx.read('Classes').filter(function (c) { return same(c.classTeacherId, user.id); }).map(function (c) { return c.name; });
    var classes = {};
    subs.forEach(function (s) { classes[lc(s.class)] = s.class; });
    ctClasses.forEach(function (c) { classes[lc(c)] = c; });
    return { subjects: subs, classTeacherOf: ctClasses, classes: Object.keys(classes).map(function (k) { return classes[k]; }) };
  }

  function canMarks(ctx, user, subject) {
    if (user.role === 'admin') return true;
    if (user.role !== 'teacher') return false;
    if (same(subject.teacherId, user.id)) return true;
    return ctx.read('Classes').some(function (c) { return same(c.name, subject.class) && same(c.classTeacherId, user.id); });
  }
  function canClass(ctx, user, cls) {
    if (user.role === 'admin') return true;
    if (user.role !== 'teacher') return false;
    var sc = teacherScope(ctx, user);
    return sc.classes.some(function (c) { return same(c, cls); });
  }

  function teacherDash(ctx, user) {
    var t = findTeacher(ctx, user.id);
    if (!t) throw err('শিক্ষকের তথ্য পাওয়া যায়নি।', 'NOT_FOUND');
    var profile = stripSecrets('Teachers', t); delete profile.password;
    var sc = teacherScope(ctx, user);
    // শ্রেণি শিক্ষক হলে ঐ শ্রেণির সব বিষয়েও নম্বর দিতে পারবেন
    var subjMap = {};
    sc.subjects.forEach(function (s) { subjMap[s.id] = s; });
    sc.classTeacherOf.forEach(function (cn) { subjectsForClass(ctx, cn).forEach(function (s) { subjMap[s.id] = s; }); });
    var subjects = sortRows(Object.keys(subjMap).map(function (k) { return subjMap[k]; }), 'class,order').map(function (s) {
      return { id: s.id, name: s.name, class: s.class, fullMarks: num(s.fullMarks) || 100, mine: same(s.teacherId, user.id) };
    });
    var exams = sortRows(ctx.read('Exams').filter(function (e) {
      return !str(e.class) || sc.classes.some(function (c) { return same(c, e.class); });
    }), '-startDate').map(publicExam);
    var routine = sortRows(ctx.read('Routine').filter(function (r) { return same(r.teacherId, user.id); }), 'dayIndex,period,start').map(function (r) { return routineOut(ctx, r); });
    var classInfo = sc.classes.map(function (cn) {
      var c = null; ctx.read('Classes').forEach(function (x) { if (same(x.name, cn)) c = x; });
      var count = ctx.read('Students').filter(function (s) { return same(s.class, cn) && lc(s.status || 'active') === 'active'; }).length;
      return { name: cn, sections: c ? str(c.sections) : '', students: count, classTeacher: sc.classTeacherOf.some(function (x) { return same(x, cn); }) };
    });
    var myNotices = sortRows(ctx.read('Notices').filter(function (n) { return same(n.createdBy, t.name) && lc(n.audience).indexOf('class:') === 0; }), '-date').slice(0, 30);
    return { ok: true, profile: profile, subjects: subjects, exams: exams, routine: routine, classes: classInfo, notices: noticesFor(ctx, 'teacher', ''), myNotices: myNotices };
  }

  function studentsOf(ctx, cls, section) {
    return sortRows(ctx.read('Students').filter(function (s) {
      return same(s.class, cls) && (!str(section) || same(s.section, section)) && lc(s.status || 'active') !== 'left' && lc(s.status) !== 'inactive';
    }), 'section,roll').map(function (s) { return { studentId: s.studentId, roll: s.roll, name: s.name, section: str(s.section) }; });
  }

  function marksSheet(ctx, user, body) {
    var exam = findExam(ctx, body.examId);
    var subject = null;
    ctx.read('Subjects').forEach(function (s) { if (same(s.id, body.subjectId)) subject = s; });
    if (!subject) throw err('বিষয়টি পাওয়া যায়নি।', 'NOT_FOUND');
    if (!canMarks(ctx, user, subject)) throw err('এই বিষয়ে নম্বর দেওয়ার অনুমতি আপনার নেই।', 'FORBIDDEN');
    if (!examAppliesTo(exam, subject.class)) throw err('এই পরীক্ষা এই শ্রেণির জন্য নয়।', 'VALIDATION');
    var marks = {};
    ctx.read('Marks').forEach(function (m) { if (same(m.examId, exam.id) && same(m.subjectId, subject.id)) marks[lc(m.studentId)] = m; });
    var full = num(subject.fullMarks) || 100, mq = num(subject.mcqMarks) || 0, pr = num(subject.practicalMarks) || 0;
    return {
      ok: true, exam: publicExam(exam),
      subject: { id: subject.id, name: subject.name, class: subject.class, fullMarks: full, mcqMax: mq, practicalMax: pr, writtenMax: full - mq - pr, passMarks: num(subject.passMarks) },
      rows: studentsOf(ctx, subject.class, body.section).map(function (s) {
        var m = marks[lc(s.studentId)];
        return { studentId: s.studentId, roll: s.roll, name: s.name, section: s.section, written: m ? num(m.written) : null, mcq: m ? num(m.mcq) : null, practical: m ? num(m.practical) : null, absent: m ? bool(m.absent) : false, remarks: m ? str(m.remarks) : '' };
      })
    };
  }

  function saveMarks(ctx, user, body) {
    var sheet = marksSheet(ctx, user, body); // অনুমতি যাচাই
    var exam = findExam(ctx, body.examId);
    if (bool(exam.locked) && user.role !== 'admin') throw err('এই পরীক্ষার নম্বর এন্ট্রি বন্ধ করা হয়েছে।', 'LOCKED');
    var sub = sheet.subject;
    var allowed = {};
    sheet.rows.forEach(function (r) { allowed[lc(r.studentId)] = true; });
    var out = [];
    (body.rows || []).forEach(function (r) {
      if (!allowed[lc(r.studentId)]) return;
      var w = num(r.written), q = num(r.mcq), p = num(r.practical);
      if (w !== null && (w < 0 || w > sub.writtenMax)) throw err('রোল ' + (r.roll || r.studentId) + ': লিখিত নম্বর ০ থেকে ' + sub.writtenMax + ' এর মধ্যে হতে হবে।', 'VALIDATION');
      if (q !== null && (q < 0 || q > sub.mcqMax)) throw err('রোল ' + (r.roll || r.studentId) + ': MCQ নম্বর ০ থেকে ' + sub.mcqMax + ' এর মধ্যে হতে হবে।', 'VALIDATION');
      if (p !== null && (p < 0 || p > sub.practicalMax)) throw err('রোল ' + (r.roll || r.studentId) + ': ব্যবহারিক নম্বর ০ থেকে ' + sub.practicalMax + ' এর মধ্যে হতে হবে।', 'VALIDATION');
      out.push({
        id: exam.id + '|' + r.studentId + '|' + sub.id, examId: exam.id, studentId: r.studentId, subjectId: sub.id,
        written: w === null ? '' : w, mcq: q === null ? '' : q, practical: p === null ? '' : p,
        absent: bool(r.absent), remarks: str(r.remarks), updatedBy: user.name, updatedAt: ctx.now
      });
    });
    if (ctx.db.upsertMany) ctx.db.upsertMany('Marks', 'id', out);
    else out.forEach(function (row) { ctx.db.upsert('Marks', 'id', row); });
    ctx.invalidate('Marks');
    return { ok: true, saved: out.length };
  }

  function attendanceSheet(ctx, user, body) {
    if (!canClass(ctx, user, body.class)) throw err('এই শ্রেণির হাজিরা নেওয়ার অনুমতি আপনার নেই।', 'FORBIDDEN');
    var date = normDate(body.date) || (ctx.today || todayISO(ctx.now));
    var recs = {};
    ctx.read('Attendance').forEach(function (a) { if (str(a.date) === date) recs[lc(a.studentId)] = str(a.status).toUpperCase(); });
    return { ok: true, date: date, class: body.class, section: str(body.section), rows: studentsOf(ctx, body.class, body.section).map(function (s) { s.status = recs[lc(s.studentId)] || ''; return s; }) };
  }
  function saveAttendance(ctx, user, body) {
    var sheet = attendanceSheet(ctx, user, body);
    var allowed = {};
    sheet.rows.forEach(function (r) { allowed[lc(r.studentId)] = r; });
    var out = [];
    (body.rows || []).forEach(function (r) {
      var s = allowed[lc(r.studentId)]; if (!s) return;
      var status = str(r.status).toUpperCase();
      if (['P', 'A', 'L'].indexOf(status) < 0) return;
      out.push({ id: sheet.date + '|' + s.studentId, date: sheet.date, class: body.class, section: s.section, studentId: s.studentId, status: status, by: user.name });
    });
    if (ctx.db.upsertMany) ctx.db.upsertMany('Attendance', 'id', out);
    else out.forEach(function (row) { ctx.db.upsert('Attendance', 'id', row); });
    ctx.invalidate('Attendance');
    return { ok: true, saved: out.length };
  }

  function teacherNotice(ctx, user, body) {
    var n = body.notice || {};
    var cls = str(n.class);
    if (!canClass(ctx, user, cls)) throw err('শুধু নিজের শ্রেণির জন্য নোটিস দিতে পারবেন।', 'FORBIDDEN');
    if (body.remove) {
      var ex = null;
      ctx.read('Notices').forEach(function (r) { if (same(r.id, n.id)) ex = r; });
      if (!ex || !same(ex.createdBy, user.name)) throw err('শুধু নিজের দেওয়া নোটিস মুছতে পারবেন।', 'FORBIDDEN');
      ctx.db.remove('Notices', 'id', ex.id);
      return { ok: true };
    }
    var row = saveRow(ctx, 'Notices', { title: n.title, body: n.body, category: n.category || '', date: (ctx.today || todayISO(ctx.now)), audience: 'class:' + cls, status: 'published', attachment: n.attachment || '' }, user);
    return { ok: true, notice: row };
  }

  /* ------------------------------------------------------------------
   * 9. ADMIN
   * ------------------------------------------------------------------ */
  function adminStats(ctx) {
    var students = ctx.read('Students');
    var byClass = {};
    students.forEach(function (s) { if (lc(s.status || 'active') === 'active') byClass[s.class] = (byClass[s.class] || 0) + 1; });
    var msgs = sortRows(ctx.read('Messages'), '-createdAt');
    return {
      ok: true,
      counts: {
        students: students.filter(function (s) { return lc(s.status || 'active') === 'active'; }).length,
        teachers: ctx.read('Teachers').filter(function (t) { return lc(t.status || 'active') === 'active'; }).length,
        classes: ctx.read('Classes').length,
        notices: ctx.read('Notices').length,
        posts: ctx.read('Posts').length,
        exams: ctx.read('Exams').length,
        publishedExams: ctx.read('Exams').filter(function (e) { return bool(e.published); }).length,
        newMessages: msgs.filter(function (m) { return lc(m.status || 'new') === 'new'; }).length,
        noPassword: students.filter(function (s) { return lc(s.status || 'active') === 'active' && !str(s.password); }).length
      },
      byClass: byClass,
      recentMessages: msgs.slice(0, 5).map(function (m) { return { id: m.id, name: m.name, subject: str(m.subject), createdAt: str(m.createdAt), status: str(m.status) }; }),
      exams: sortRows(ctx.read('Exams'), '-startDate').slice(0, 6).map(publicExam)
    };
  }

  function lookups(ctx) {
    return {
      classes: sortRows(ctx.read('Classes'), 'order').map(function (c) { return { id: c.id, name: c.name, sections: str(c.sections) }; }),
      teachers: sortRows(ctx.read('Teachers'), 'order,name').map(function (t) { return { id: t.teacherId, name: t.name }; }),
      exams: sortRows(ctx.read('Exams'), '-startDate').map(publicExam),
      subjects: sortRows(ctx.read('Subjects'), 'class,order').map(function (s) { return { id: s.id, name: s.name, class: s.class, teacherId: str(s.teacherId) }; })
    };
  }

  function genPasswords(ctx, body) {
    var table = body.target === 'teachers' ? 'Teachers' : 'Students';
    var t = tableDef(table);
    var rows = ctx.read(table).filter(function (r) {
      if (lc(r.status || 'active') !== 'active') return false;
      if (body.class && table === 'Students' && !same(r.class, body.class)) return false;
      if (body.onlyMissing && str(r.password)) return false;
      if (body.ids && body.ids.length && body.ids.map(lc).indexOf(lc(r[t.key])) < 0) return false;
      return true;
    });
    var list = [], updates = [];
    rows.forEach(function (r) {
      var pw = randomDigits(6);
      var copy = {}; for (var k in r) copy[k] = r[k];
      copy.password = hashPassword(pw, null, BULK_ROUNDS);
      updates.push(copy);
      list.push({ id: r[t.key], name: r.name, class: str(r.class), section: str(r.section), roll: str(r.roll), password: pw });
    });
    if (ctx.db.upsertMany) ctx.db.upsertMany(table, t.key, updates);
    else updates.forEach(function (u) { ctx.db.upsert(table, t.key, u); });
    ctx.invalidate(table);
    return { ok: true, list: list };
  }

  function bulkImport(ctx, user, body) {
    var table = body.table;
    if (!canTable(user, table) || tableDef(table).readonly || table === 'Settings') throw err('অনুমতি নেই।', 'FORBIDDEN');
    var rows = body.rows || [];
    ctx.bulk = true;
    if (rows.length > 3000) throw err('একবারে সর্বোচ্চ ৩০০০ সারি ইমপোর্ট করা যায়।', 'VALIDATION');
    var t = tableDef(table);
    var existing = {};
    ctx.read(table).forEach(function (r) { existing[lc(r[t.key])] = r; });
    var out = [], errors = [], created = 0, updated = 0;
    rows.forEach(function (input, i) {
      try {
        var k = str(input[t.key]);
        var ex = k ? existing[lc(k)] : null;
        var row = cleanRow(table, input, ex, ctx);
        if (!str(row[t.key])) {
          row[t.key] = newKey(ctx, table, row);
          ctx.read(table).push(row); // পরের অটো আইডি যেন আলাদা হয়
        }
        if (row.hasOwnProperty('updatedAt')) row.updatedAt = ctx.now;
        existing[lc(row[t.key])] = row;
        if (ex) updated++; else created++;
        out.push(row);
      } catch (e) { errors.push('সারি ' + (i + 2) + ': ' + e.message); }
    });
    if (errors.length && !body.skipErrors) return { ok: false, error: 'ইমপোর্টে সমস্যা আছে, কিছুই সেভ হয়নি।', errors: errors.slice(0, 30) };
    if (ctx.db.upsertMany) ctx.db.upsertMany(table, t.key, out);
    else out.forEach(function (r) { ctx.db.upsert(table, t.key, r); });
    ctx.invalidate(table);
    return { ok: true, created: created, updated: updated, errors: errors.slice(0, 30) };
  }

  function saveSettings(ctx, body) {
    var s = body.settings || {};
    var rows = [];
    var known = {};
    SETTINGS.forEach(function (x) { known[x.key] = x; });
    Object.keys(s).forEach(function (k) {
      if (!/^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(k) || !known[k]) return;
      var v = s[k];
      if (typeof v === 'string' && v.length > 1200000) throw err('"' + known[k].label.bn + '" অনেক বড় হয়ে গেছে।', 'VALIDATION');
      if (known[k].type === 'color' && v && !/^#[0-9a-fA-F]{3,8}$/.test(String(v))) throw err('রং #RRGGBB আকারে দিন।', 'VALIDATION');
      if (typeof v === 'boolean') v = v ? 'TRUE' : 'FALSE';
      rows.push({ key: k, value: v == null ? '' : String(v) });
    });
    if (ctx.db.upsertMany) ctx.db.upsertMany('Settings', 'key', rows);
    else rows.forEach(function (r) { ctx.db.upsert('Settings', 'key', r); });
    ctx.invalidate('Settings');
    return { ok: true, saved: rows.length };
  }

  /* ------------------------------------------------------------------
   * 10. MAIN HANDLER — সব রিকোয়েস্ট এখানে আসে
   * ------------------------------------------------------------------ */
  var WRITE_ACTIONS = ['save', 'remove', 'bulkImport', 'saveSettings', 'genPasswords', 'saveMarks', 'saveAttendance', 'teacherNotice', 'contact', 'publishExam', 'changePassword', 'setupDemo'];

  function handle(db, req) {
    var ctx = makeCtx(db);
    req = req || {};
    var action = str(req.action);
    try {
      var res = route(ctx, action, req);
      if (WRITE_ACTIONS.indexOf(action) >= 0 && db.cacheRemove) db.cacheRemove('public');
      if (res && res.ok !== false && ctx.user) auditAction(ctx, action, req, res);
      return res;
    } catch (e) {
      return { ok: false, error: e.message || String(e), code: e.code || 'ERROR' };
    }
  }

  var AUDIT_LABEL = {
    save: 'সেভ', remove: 'মুছে ফেলা', bulkImport: 'ইমপোর্ট', saveSettings: 'সেটিংস বদল', genPasswords: 'পাসওয়ার্ড তৈরি',
    saveMarks: 'নম্বর এন্ট্রি', saveAttendance: 'হাজিরা', teacherNotice: 'শ্রেণির নোটিস', publishExam: 'ফল প্রকাশ/লক', changePassword: 'নিজের পাসওয়ার্ড বদল', upload: 'ফাইল আপলোড'
  };
  function auditAction(ctx, action, req, res) {
    if (!AUDIT_LABEL[action]) return;
    var target = '', detail = '';
    if (action === 'save' || action === 'remove') {
      var t = TABLES[req.table];
      target = (t ? t.label.bn : req.table);
      var row = res.row || req.row || {};
      detail = action === 'remove' ? str(req.key) : (str(row[t && t.titleField] || '') || str(row[t && t.key] || ''));
      if (req.table === 'Students' || req.table === 'Teachers' || req.table === 'Admins') detail = str(row[t.key] || req.key) + (row.name ? ' — ' + row.name : '');
    } else if (action === 'bulkImport') { target = TABLES[req.table] ? TABLES[req.table].label.bn : ''; detail = 'নতুন ' + (res.created || 0) + ', আপডেট ' + (res.updated || 0); }
    else if (action === 'saveSettings') { detail = Object.keys(req.settings || {}).slice(0, 12).join(', '); }
    else if (action === 'genPasswords') { target = req.target === 'teachers' ? 'শিক্ষক' : 'শিক্ষার্থী'; detail = (res.list || []).length + ' জন' + (req.class ? ' — ' + req.class : ''); }
    else if (action === 'saveMarks') { target = str(req.examId); detail = str(req.subjectId) + ' — ' + (res.saved || 0) + ' জন'; }
    else if (action === 'saveAttendance') { target = str(req.class); detail = str(req.date) + ' — ' + (res.saved || 0) + ' জন'; }
    else if (action === 'publishExam') { target = str(req.examId); detail = (req.hasOwnProperty('published') ? (req.published ? 'প্রকাশ' : 'প্রকাশ বাতিল') : '') + (req.hasOwnProperty('locked') ? (req.locked ? ' লক' : ' লক খোলা') : ''); }
    else if (action === 'teacherNotice') { target = 'class:' + str(req.notice && req.notice.class); detail = str(req.notice && req.notice.title); }
    else if (action === 'upload') { detail = str(req.name).slice(0, 80); }
    audit(ctx, ctx.user, AUDIT_LABEL[action], target, detail);
  }

  function route(ctx, action, req) {
    var user;
    switch (action) {
      case 'ping': return { ok: true, version: VERSION, time: ctx.now };
      case 'public': {
        var cached = ctx.db.cacheGet ? ctx.db.cacheGet('public') : null;
        if (cached) { try { return JSON.parse(cached); } catch (e) { /* পুনরায় তৈরি */ } }
        var data = publicData(ctx);
        if (ctx.db.cachePut) ctx.db.cachePut('public', JSON.stringify(data), 300);
        return data;
      }
      case 'result': return publicResult(ctx, req);
      case 'contact': {
        var st = ctx.settings();
        if (!st.enableContactForm) throw err('যোগাযোগ ফর্ম বন্ধ আছে।', 'DISABLED');
        if (str(req.website)) return { ok: true }; // স্প্যাম বট
        if (!str(req.name) || !str(req.message)) throw err('নাম ও বার্তা লিখুন।', 'VALIDATION');
        if (str(req.message).length > 3000) throw err('বার্তা অনেক বড় হয়ে গেছে।', 'VALIDATION');
        var bucket = 'contact:' + ctx.now.slice(0, 15);
        var count = num(ctx.db.cacheGet(bucket)) || 0;
        if (count > 20) throw err('এখন অনেক বার্তা আসছে, কিছুক্ষণ পর চেষ্টা করুন।', 'RATE');
        ctx.db.cachePut(bucket, String(count + 1), 900);
        saveRow(ctx, 'Messages', { name: str(req.name).slice(0, 80), phone: str(req.phone).slice(0, 30), email: str(req.email).slice(0, 80), subject: str(req.subject).slice(0, 120), message: str(req.message), status: 'new' }, null);
        return { ok: true };
      }
      case 'login': return login(ctx, req);
      case 'logout': if (req.token && ctx.db.cacheRemove) ctx.db.cacheRemove('sess:' + req.token); return { ok: true };
    }

    user = sessionUser(ctx, req.token);
    if (!user) throw err('লগইনের মেয়াদ শেষ। আবার লগইন করুন।', 'UNAUTHORIZED');
    ctx.user = user;

    switch (action) {
      case 'me': return { ok: true, user: { role: user.role, id: user.id, name: user.name } };
      case 'changePassword': {
        var table = user.role === 'student' ? 'Students' : user.role === 'teacher' ? 'Teachers' : 'Admins';
        var t = tableDef(table), rec = null;
        ctx.read(table).forEach(function (r) { if (same(r[t.key], user.id)) rec = r; });
        if (!rec || !checkPassword(req.oldPassword, rec.password)) throw err('বর্তমান পাসওয়ার্ড সঠিক নয়।', 'VALIDATION');
        var np = toAsciiDigits(str(req.newPassword));
        var minLen = minPasswordLen(table);
        if (np.length < minLen) throw err('নতুন পাসওয়ার্ড কমপক্ষে ' + minLen + ' অক্ষরের হতে হবে।', 'VALIDATION');
        if (np.length > 128) throw err('পাসওয়ার্ড অনেক বড় হয়ে গেছে।', 'VALIDATION');
        if (same(np, user.id) || /^(\d)\1+$/.test(np) || ['123456', '12345678', 'password', 'admin123', '654321'].indexOf(lc(np)) >= 0) throw err('এই পাসওয়ার্ড সহজে আন্দাজ করা যায়। আরেকটু কঠিন পাসওয়ার্ড দিন।', 'VALIDATION');
        if (checkPassword(np, rec.password)) throw err('নতুন পাসওয়ার্ড আগেরটার মতো হতে পারবে না।', 'VALIDATION');
        var copy = {}; for (var k in rec) copy[k] = rec[k];
        copy.password = hashPassword(np);
        ctx.db.upsert(table, t.key, copy);
        ctx.invalidate(table);
        // অন্য সব ডিভাইসের সেশন বাতিল হবে; এই সেশন চালু থাকবে
        user.pwv = pwVersion(copy.password);
        var left = Math.max(60, Math.floor(((user.exp || 0) - Date.parse(ctx.now)) / 1000));
        ctx.db.cachePut('sess:' + str(req.token), JSON.stringify(user), Math.min(SESSION_SECONDS, left));
        return { ok: true };
      }
      case 'studentDash': requireRole(user, ['student']); return studentDash(ctx, user);
      case 'teacherDash': requireRole(user, ['teacher']); return teacherDash(ctx, user);
      case 'marksSheet': requireRole(user, ['teacher', 'admin']); return marksSheet(ctx, user, req);
      case 'saveMarks': requireRole(user, ['teacher', 'admin']); return saveMarks(ctx, user, req);
      case 'attendanceSheet': requireRole(user, ['teacher', 'admin']); return attendanceSheet(ctx, user, req);
      case 'saveAttendance': requireRole(user, ['teacher', 'admin']); return saveAttendance(ctx, user, req);
      case 'teacherNotice': requireRole(user, ['teacher']); return teacherNotice(ctx, user, req);
      case 'classResults': {
        requireRole(user, ['admin', 'teacher']);
        var exam = findExam(ctx, req.examId);
        if (user.role === 'teacher' && !canClass(ctx, user, req.class)) throw err('এই শ্রেণির ফল দেখার অনুমতি নেই।', 'FORBIDDEN');
        return merge({ ok: true }, computeClassResults(ctx, exam, req.class));
      }
    }

    // এডমিন/এডিটর
    requireRole(user, ['admin', 'editor']);
    switch (action) {
      case 'adminStats': return adminStats(ctx);
      case 'lookups': return merge({ ok: true }, lookups(ctx));
      case 'list': {
        if (!canTable(user, req.table)) throw err('অনুমতি নেই।', 'FORBIDDEN');
        var def = tableDef(req.table);
        var rows = sortRows(ctx.read(req.table), def.sort).map(function (r) { return stripSecrets(req.table, r); });
        return { ok: true, table: req.table, rows: rows };
      }
      case 'save': {
        if (!canTable(user, req.table) || req.table === 'Settings' || tableDef(req.table).readonly) throw err('অনুমতি নেই।', 'FORBIDDEN');
        if (req.table === 'Admins' && same(req.row && req.row._originalKey, user.id) && lc(req.row.status) === 'inactive') throw err('নিজের অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না।', 'VALIDATION');
        var saved = saveRow(ctx, req.table, req.row || {}, user);
        return { ok: true, row: stripSecrets(req.table, saved) };
      }
      case 'remove': {
        if (!canTable(user, req.table) || req.table === 'Settings' || tableDef(req.table).readonly) throw err('অনুমতি নেই।', 'FORBIDDEN');
        var td = tableDef(req.table);
        if (req.table === 'Admins' && same(req.key, user.id)) throw err('নিজের অ্যাকাউন্ট মুছে ফেলা যাবে না।', 'VALIDATION');
        if (req.table === 'Admins') {
          var admins = ctx.read('Admins').filter(function (a) { return lc(a.role) !== 'editor' && lc(a.status || 'active') === 'active' && !same(a.username, req.key); });
          if (!admins.length) throw err('অন্তত একজন সক্রিয় এডমিন রাখতে হবে।', 'VALIDATION');
        }
        ctx.db.remove(req.table, td.key, req.key);
        ctx.invalidate(req.table);
        return { ok: true };
      }
      case 'bulkImport': return bulkImport(ctx, user, req);
      case 'upload': {
        if (!ctx.db.uploadFile) throw err('ছবি আপলোড এই সার্ভারে চালু নেই। ছবির লিংক দিন।', 'DISABLED');
        var data = str(req.data).replace(/^data:[^,]*,/, '');
        if (data.length > 5600000) throw err('ফাইল অনেক বড় (সর্বোচ্চ ৪ MB)।', 'VALIDATION');
        // SVG নেওয়া হয় না (ভেতরে স্ক্রিপ্ট থাকতে পারে); ফাইলের শুরুর বাইট দেখে আসল ধরন মেলানো হয়
        var MAGIC = { 'image/png': 'iVBORw0KG', 'image/jpeg': '/9j/', 'image/jpg': '/9j/', 'image/gif': 'R0lGOD', 'image/webp': 'UklGR', 'application/pdf': 'JVBERi0' };
        var mime = lc(req.mime);
        if (!MAGIC[mime]) throw err('শুধু ছবি (PNG, JPG, GIF, WebP) বা PDF আপলোড করা যায়।', 'VALIDATION');
        if (data.indexOf(MAGIC[mime]) !== 0) throw err('ফাইলের ধরন মেলেনি। আসল ছবি বা PDF দিন।', 'VALIDATION');
        var fname = str(req.name).replace(/[^\w.\-\u0980-\u09FF ]+/g, '_').slice(0, 80) || 'file';
        return { ok: true, url: ctx.db.uploadFile(fname, mime === 'image/jpg' ? 'image/jpeg' : mime, data) };
      }
    }

    requireRole(user, ['admin']);
    switch (action) {
      case 'saveSettings': return saveSettings(ctx, req);
      case 'genPasswords': return genPasswords(ctx, req);
      case 'publishExam': {
        var ex = findExam(ctx, req.examId);
        var row = {}; for (var kk in ex) row[kk] = ex[kk];
        if (req.hasOwnProperty('published')) { row.published = !!req.published; if (row.published && !str(row.publishDate)) row.publishDate = (ctx.today || todayISO(ctx.now)); }
        if (req.hasOwnProperty('locked')) row.locked = !!req.locked;
        ctx.db.upsert('Exams', 'id', row);
        ctx.invalidate('Exams');
        return { ok: true, exam: publicExam(row) };
      }
      case 'examOverview': {
        // প্রতিটি শ্রেণি ও বিষয়ে কতজনের নম্বর দেওয়া হয়েছে
        var e2 = findExam(ctx, req.examId);
        var marks = ctx.read('Marks').filter(function (m) { return same(m.examId, e2.id); });
        var count = {};
        marks.forEach(function (m) { count[lc(m.subjectId)] = (count[lc(m.subjectId)] || 0) + 1; });
        var classes = sortRows(ctx.read('Classes'), 'order').filter(function (c) { return examAppliesTo(e2, c.name); });
        return {
          ok: true, exam: publicExam(e2),
          classes: classes.map(function (c) {
            var n = studentsOf(ctx, c.name, '').length;
            return {
              name: c.name, students: n,
              subjects: subjectsForClass(ctx, c.name).map(function (s) {
                var t = str(s.teacherId) ? findTeacher(ctx, s.teacherId) : null;
                return { id: s.id, name: s.name, teacher: t ? t.name : '', entered: count[lc(s.id)] || 0, total: n };
              })
            };
          })
        };
      }
    }
    throw err('অজানা কাজ: ' + action, 'BAD_ACTION');
  }

  function merge(a, b) { for (var k in b) a[k] = b[k]; return a; }

  /** নতুন শিটে প্রয়োজনীয় শুরুর ডাটা */
  function starterRows() {
    return {
      Settings: SETTINGS.map(function (s) { return { key: s.key, value: typeof s.def === 'boolean' ? (s.def ? 'TRUE' : 'FALSE') : s.def }; }),
      Grades: DEFAULT_GRADES.slice(),
      Admins: [{ username: 'admin', name: 'Administrator', role: 'admin', password: 'admin123', status: 'active' }],
      Pages: [
        { slug: 'about', title: 'আমাদের সম্পর্কে', body: 'এখানে প্রতিষ্ঠানের ইতিহাস, লক্ষ্য ও উদ্দেশ্য লিখুন। CMS → পেইজ থেকে বদলানো যায়।', image: '', inMenu: true, order: 1, status: 'published', updatedAt: '' },
        { slug: 'admission', title: 'ভর্তি তথ্য', body: '## ভর্তি প্রক্রিয়া\n\nভর্তির নিয়ম, ফি ও প্রয়োজনীয় কাগজপত্রের তালিকা এখানে লিখুন।', image: '', inMenu: true, order: 2, status: 'published', updatedAt: '' }
      ]
    };
  }

  return {
    VERSION: VERSION, TABLES: TABLES, SETTINGS: SETTINGS, SETTINGS_GROUPS: SETTINGS_GROUPS, DAYS: DAYS,
    DEFAULT_GRADES: DEFAULT_GRADES,
    handle: handle, headers: headers, tableDef: tableDef, starterRows: starterRows,
    hashPassword: hashPassword, checkPassword: checkPassword, isHashed: isHashed, needsRehash: needsRehash, sha256: sha256,
    setDigest: setDigest, setRandom: setRandom,
    util: { num: num, bool: bool, str: str, normDate: normDate, toAsciiDigits: toAsciiDigits, sortRows: sortRows, same: same, lc: lc }
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = EduCore;
