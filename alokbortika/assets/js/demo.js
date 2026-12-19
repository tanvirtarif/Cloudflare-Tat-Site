/* =====================================================================
 * EduSheet Demo — Google Sheet ছাড়াই পুরো সাইট চালানোর ডেমো ডাটা
 * config.js-এ API_URL খালি থাকলে সাইট এই ডেমো মোডে চলে।
 * ডেমোর সব পরিবর্তন শুধু এই ব্রাউজারে (localStorage) থাকে।
 * ===================================================================== */
var EduDemo = (function () {
  'use strict';
  var STORE_KEY = 'alokbortika-demo-v2';

  function prng(seed) { // ছোট, নির্দিষ্ট random — প্রতিবার একই ডেমো ডাটা
    return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  function svgImage(a, b, label) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect width="800" height="520" fill="url(#g)"/><g fill="#fff" opacity=".14"><circle cx="640" cy="90" r="160"/><circle cx="120" cy="470" r="200"/></g><g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="10" stroke-linejoin="round"><path d="M300 330 400 250l100 80"/><path d="M330 330v-60M470 330v-60M300 330h200"/><path d="M400 250v-50l40 14-40 14"/></g><text x="400" y="420" font-family="sans-serif" font-size="34" fill="#fff" fill-opacity=".9" text-anchor="middle">' + label + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function seed() {
    var rnd = prng(20261219);
    var pick = function (arr) { return arr[Math.floor(rnd() * arr.length)]; };
    var core = EduCore;
    // ছবিগুলো assets/img ফোল্ডারে রাখা SVG (আসল প্রতিষ্ঠান CMS থেকে নিজেদের ছবি দেবে)
    var art = { logo: 'assets/img/logo.svg', scene: function (k) { return 'assets/img/' + k + '.svg'; } };
    var data = core.starterRows();
    var today = new Date();
    var iso = function (d) { return d.toISOString().slice(0, 10); };
    var daysAgo = function (n) { var d = new Date(today.getTime() - n * 86400000); return iso(d); };
    var daysAhead = function (n) { return iso(new Date(today.getTime() + n * 86400000)); };
    var year = String(today.getFullYear());
    var bnYear = year.replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'.charAt(+d); });
    var demoPhone = function () { return '01000' + String(Math.floor(rnd() * 1e6)).padStart(6, '0'); }; // ০১০০ নম্বর বাংলাদেশে চালু নেই — তাই কারো আসল নম্বর নয়

    var set = {
      siteName: 'আলোকবর্তিকা মডেল স্কুল অ্যান্ড কলেজ', siteNameEn: 'Alokbortika Model School & College', shortName: 'AMSC',
      tagline: 'জ্ঞানের আলোয় আলোকিত আগামী', established: '২০০৪', eiin: '১২৩৪৫৬', institutionType: 'college',
      logo: art.logo, favicon: art.logo,
      primaryColor: '#22306b', accentColor: '#e3a13b',
      heroTitle: 'প্রতিটি শিক্ষার্থীর হাতে জ্ঞানের আলো',
      heroSubtitle: 'ষষ্ঠ শ্রেণি থেকে উচ্চ মাধ্যমিক পর্যন্ত অভিজ্ঞ শিক্ষক, নিয়মিত মূল্যায়ন আর অভিভাবকের সাথে প্রতিদিনের যোগাযোগ। ফলাফল, হাজিরা, রুটিন আর বেতনের হিসাব এক জায়গায়।',
      heroImage: art.scene('campus'),
      address: 'প্লট ২৪, লেকভিউ সড়ক, শিক্ষানগর, ঢাকা ১২৩০', phone: '০১০০০-১২৩৪৫৬', email: 'info@alokbortika.edu.bd', officeHours: 'শনি–বৃহস্পতিবার, সকাল ৭:৩০ – বিকাল ৪:০০',
      facebook: 'https://facebook.com/', youtube: 'https://youtube.com/', whatsapp: '',
      aboutShort: '২০০৪ সালে একটি ছোট ভাড়া বাড়িতে ৬০ জন শিক্ষার্থী নিয়ে যাত্রা শুরু। আজ নিজস্ব ক্যাম্পাসে বিজ্ঞানাগার, কম্পিউটার ল্যাব, সমৃদ্ধ পাঠাগার আর খেলার মাঠসহ আমরা শিক্ষার্থীদের পড়াশোনার পাশাপাশি নৈতিকতা, সৃজনশীলতা ও নেতৃত্ব গড়ে তুলি।',
      headName: 'ড. মাহফুজা নাসরীন', headTitle: 'অধ্যক্ষ',
      headMessage: 'প্রিয় শিক্ষার্থী ও অভিভাবক,\n\nভালো ফলাফল আমাদের লক্ষ্যের একটা অংশ মাত্র। আমরা চাই প্রতিটি শিক্ষার্থী প্রশ্ন করতে শিখুক, অন্যকে সম্মান করুক এবং নিজের মেধাকে দেশের কাজে লাগাক।\n\nএই ওয়েবসাইটে অভিভাবকেরা সন্তানের ফলাফল, হাজিরা ও বেতনের হিসাব যেকোনো সময় দেখতে পারবেন। কোনো পরামর্শ থাকলে **যোগাযোগ** পাতা থেকে আমাদের লিখুন।\n\nআসুন, একসাথে আলোকিত আগামী গড়ি।',
      footerText: 'জ্ঞান, শৃঙ্খলা, দেশপ্রেম', statStudents: '১২৪০', statTeachers: '৫৮', statPassRate: '৯৯.২%', admissionOpen: true, admissionLink: '#/page/admission',
      tickerText: '', resultVerify: 'none', noticeCategories: 'সাধারণ,পরীক্ষা,ভর্তি,ছুটি,ফলাফল,অনুষ্ঠান,বৃত্তি'
    };
    data.Settings.forEach(function (r) { if (set.hasOwnProperty(r.key)) { r.value = typeof set[r.key] === 'boolean' ? (set[r.key] ? 'TRUE' : 'FALSE') : set[r.key]; } });
    data.Admins[0].name = 'প্রশাসনিক কর্মকর্তা';
    data.Admins.push({ username: 'editor', name: 'অফিস সহকারী (ওয়েবসাইট)', role: 'editor', password: 'editor123', status: 'active' });

    var teacherList = [
      ['ড. মাহফুজা নাসরীন', 'অধ্যক্ষ', 'প্রশাসন', 'পদার্থবিজ্ঞান', 'পিএইচডি (পদার্থবিজ্ঞান), এম.এসসি'],
      ['মো. সাইফুল ইসলাম', 'উপাধ্যক্ষ', 'প্রশাসন', 'গণিত', 'এম.এসসি (গণিত), বি.এড'],
      ['রাশেদা পারভীন', 'সিনিয়র শিক্ষক', 'বিজ্ঞান', 'রসায়ন', 'এম.এসসি (রসায়ন)'],
      ['কামরুল হাসান তালুকদার', 'সিনিয়র শিক্ষক', 'বিজ্ঞান', 'জীববিজ্ঞান', 'এম.এসসি (প্রাণিবিদ্যা), বি.এড'],
      ['সুমাইয়া তাবাসসুম', 'সহকারী শিক্ষক', 'ভাষা', 'English', 'এম.এ (ইংরেজি), সিইএলটা'],
      ['আনোয়ার হোসেন', 'সহকারী শিক্ষক', 'ভাষা', 'বাংলা', 'এম.এ (বাংলা), বি.এড'],
      ['নুসরাত জাহান মিম', 'সহকারী শিক্ষক', 'গণিত', 'গণিত, উচ্চতর গণিত', 'বি.এসসি (অনার্স), এম.এসসি (ফলিত গণিত)'],
      ['মাওলানা আব্দুল্লাহ আল মামুন', 'সহকারী শিক্ষক', 'ধর্ম', 'ইসলাম ও নৈতিক শিক্ষা', 'কামিল (হাদিস), এম.এ'],
      ['তাহমিনা আক্তার', 'সহকারী শিক্ষক', 'সামাজিক বিজ্ঞান', 'বাংলাদেশ ও বিশ্বপরিচয়', 'এম.এস.এস (সমাজবিজ্ঞান)'],
      ['ইঞ্জি. রাকিবুল হক', 'আইসিটি শিক্ষক', 'আইসিটি', 'তথ্য ও যোগাযোগ প্রযুক্তি', 'বি.এসসি (সিএসই)'],
      ['ফারহানা ইসলাম', 'সহকারী শিক্ষক', 'বিজ্ঞান', 'বিজ্ঞান', 'এম.এসসি (উদ্ভিদবিদ্যা)'],
      ['মো. জাকির হোসেন', 'শারীরিক শিক্ষা শিক্ষক', 'সহশিক্ষা', 'শারীরিক শিক্ষা', 'বি.পি.এড'],
      ['শাহনাজ বেগম', 'সহকারী শিক্ষক', 'ভাষা', 'English', 'এম.এ (ইংরেজি সাহিত্য)'],
      ['অমিত কুমার দাস', 'প্রভাষক', 'বিজ্ঞান', 'পদার্থবিজ্ঞান', 'এম.এসসি (পদার্থবিজ্ঞান)']
    ];
    var bios = [
      'শিক্ষকতায় ২০ বছরের বেশি অভিজ্ঞতা। বিজ্ঞান শিক্ষায় হাতে-কলমে শেখার পক্ষে কাজ করেন।',
      'গণিত অলিম্পিয়াড ক্লাবের তত্ত্বাবধায়ক। কঠিন অঙ্ক সহজ করে বোঝাতে পছন্দ করেন।',
      'বিজ্ঞান ক্লাবের সমন্বয়ক। শিক্ষার্থীদের নিয়ে নিয়মিত পরীক্ষাগারে প্রকল্প করেন।',
      'বিতর্ক ও ভাষা ক্লাবের দায়িত্বে আছেন।'
    ];
    data.Teachers = teacherList.map(function (t, i) {
      return {
        teacherId: 'T' + ('00' + (i + 1)).slice(-3), name: t[0], designation: t[1], department: t[2], subjects: t[3], qualification: t[4],
        phone: demoPhone(), email: '', photo: '', bio: bios[i % bios.length], joinDate: daysAgo(400 + Math.floor(rnd() * 5000)),
        showOnSite: true, showPhone: false, order: i + 1, password: '123456', status: 'active'
      };
    });

    var classes = [
      { id: 'C6', name: 'ষষ্ঠ শ্রেণি', sections: 'ক,খ', classTeacherId: 'T006', order: 6 },
      { id: 'C7', name: 'সপ্তম শ্রেণি', sections: 'ক,খ', classTeacherId: 'T005', order: 7 },
      { id: 'C8', name: 'অষ্টম শ্রেণি', sections: 'ক', classTeacherId: 'T009', order: 8 },
      { id: 'C9', name: 'নবম শ্রেণি (বিজ্ঞান)', sections: 'ক', classTeacherId: 'T007', order: 9 },
      { id: 'C10', name: 'দশম শ্রেণি (বিজ্ঞান)', sections: 'ক', classTeacherId: 'T003', order: 10 },
      { id: 'C11', name: 'একাদশ শ্রেণি (বিজ্ঞান)', sections: 'ক', classTeacherId: 'T014', order: 11 }
    ];
    data.Classes = classes;

    // [নাম, কোড, শিক্ষক, পূর্ণমান, MCQ, ব্যবহারিক, ঐচ্ছিক]
    var junior = [['বাংলা', '101', 'T006', 100, 30, 0], ['English', '107', 'T005', 100, 0, 0], ['গণিত', '109', 'T007', 100, 30, 0], ['বিজ্ঞান', '127', 'T011', 100, 30, 0],
      ['বাংলাদেশ ও বিশ্বপরিচয়', '150', 'T009', 100, 30, 0], ['ইসলাম ও নৈতিক শিক্ষা', '111', 'T008', 100, 30, 0], ['তথ্য ও যোগাযোগ প্রযুক্তি', '154', 'T010', 50, 25, 0]];
    var ssc = [['বাংলা', '101', 'T006', 100, 30, 0], ['English', '107', 'T013', 100, 0, 0], ['গণিত', '109', 'T007', 100, 30, 0], ['পদার্থবিজ্ঞান', '136', 'T014', 100, 25, 25],
      ['রসায়ন', '137', 'T003', 100, 25, 25], ['জীববিজ্ঞান', '138', 'T004', 100, 25, 25], ['তথ্য ও যোগাযোগ প্রযুক্তি', '154', 'T010', 50, 25, 0], ['উচ্চতর গণিত', '126', 'T002', 100, 25, 25, true]];
    var hsc = [['বাংলা', '101', 'T006', 100, 30, 0], ['English', '107', 'T005', 100, 0, 0], ['তথ্য ও যোগাযোগ প্রযুক্তি', '275', 'T010', 100, 25, 25], ['পদার্থবিজ্ঞান', '174', 'T014', 100, 25, 25],
      ['রসায়ন', '176', 'T003', 100, 25, 25], ['জীববিজ্ঞান', '178', 'T004', 100, 25, 25], ['উচ্চতর গণিত', '265', 'T002', 100, 25, 25, true]];
    data.Subjects = [];
    classes.forEach(function (c) {
      var list = c.id === 'C11' ? hsc : (c.id === 'C9' || c.id === 'C10') ? ssc : junior;
      list.forEach(function (s, i) {
        data.Subjects.push({ id: c.id + '-' + s[1], class: c.name, name: s[0], code: s[1], fullMarks: s[3], mcqMarks: s[4], practicalMarks: s[5], passMarks: Math.round(s[3] * 0.33), optional: !!s[6], teacherId: s[2], order: i + 1 });
      });
    });

    var boys = ['আরিয়ান', 'সাদমান', 'তাহমিদ', 'রাফসান', 'নাফিস', 'আবরার', 'ইশতিয়াক', 'জুবায়ের', 'ফাইয়াজ', 'রিয়াদ', 'সামিন', 'মুনতাসির', 'আদনান', 'শাহরিয়ার', 'তাওসিফ', 'অর্ণব'];
    var girls = ['নুসরাত', 'তাসনিম', 'সাদিয়া', 'মাহিয়া', 'ফাইরুজ', 'রাইসা', 'আনিকা', 'জান্নাতুল', 'সুমাইয়া', 'লামিয়া', 'নাবিলা', 'মারিয়াম', 'তাহিয়া', 'ইশরাত', 'অদিতি', 'প্রমা'];
    var last = ['ইসলাম', 'রহমান', 'হোসেন', 'আহমেদ', 'চৌধুরী', 'হক', 'খান', 'সরকার', 'আক্তার', 'মাহমুদ', 'তালুকদার', 'ভূঁইয়া'];
    var fathers = ['মো. জাহাঙ্গীর আলম', 'মো. কামরুজ্জামান', 'আব্দুল কাদির', 'মো. শফিকুল ইসলাম', 'নূরুল আমিন', 'মো. রফিকুল হক', 'আবু তাহের', 'সুব্রত দাস'];
    var mothers = ['রাশিদা বেগম', 'শাহনাজ পারভীন', 'নাজমা আক্তার', 'ফেরদৌসী বেগম', 'রোকসানা খাতুন', 'সালমা বেগম', 'মিতা রানী দাস'];
    var areas = ['উত্তরা, ঢাকা', 'শিক্ষানগর, ঢাকা', 'দক্ষিণখান, ঢাকা', 'টঙ্গী, গাজীপুর', 'খিলক্ষেত, ঢাকা'];
    data.Students = [];
    var seq = 0;
    classes.forEach(function (c) {
      var lvl = parseInt(c.id.slice(1), 10);
      c.sections.split(',').forEach(function (sec) {
        for (var r = 1; r <= 12; r++) {
          seq++;
          var female = rnd() < 0.5;
          var born = new Date(today.getFullYear() - (6 + lvl), Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 27));
          data.Students.push({
            studentId: 'S' + year + ('00' + seq).slice(-3), roll: r, name: (female ? pick(girls) : pick(boys)) + ' ' + pick(last), nameEn: '',
            class: c.name, section: sec, group: lvl >= 9 ? 'বিজ্ঞান' : '', session: lvl === 11 ? year + '-' + (+year + 1) : year, gender: female ? 'female' : 'male',
            dob: iso(born), fatherName: pick(fathers), motherName: pick(mothers), guardianPhone: demoPhone(), phone: '', email: '',
            address: pick(areas), photo: '', admissionDate: year + '-01-0' + (1 + Math.floor(rnd() * 8)), password: '123456', status: 'active'
          });
        }
      });
    });

    data.Exams = [
      { id: 'E-T1', name: 'প্রথম সাময়িক পরীক্ষা ' + bnYear, year: year, class: '', startDate: year + '-03-15', published: true, locked: true, publishDate: year + '-04-02', note: '' },
      { id: 'E-HY', name: 'অর্ধবার্ষিক পরীক্ষা ' + bnYear, year: year, class: '', startDate: year + '-06-10', published: true, locked: true, publishDate: year + '-07-05', note: '' },
      { id: 'E-AN', name: 'বার্ষিক পরীক্ষা ' + bnYear, year: year, class: '', startDate: year + '-11-20', published: true, locked: false, publishDate: daysAgo(2), note: 'ফলাফল প্রকাশিত। পুনঃনিরীক্ষার আবেদন ২৬ ডিসেম্বর পর্যন্ত।' },
      { id: 'E-TS', name: 'নির্বাচনী পরীক্ষা ' + bnYear + ' (দশম)', year: year, class: 'দশম শ্রেণি (বিজ্ঞান)', startDate: daysAgo(8), published: false, locked: false, publishDate: '', note: 'নম্বর এন্ট্রি চলছে' }
    ];

    data.Marks = [];
    var ability = {};
    data.Students.forEach(function (s) { ability[s.studentId] = 0.48 + rnd() * 0.5; });
    data.Exams.forEach(function (e) {
      data.Students.forEach(function (s) {
        if (e.class && e.class !== s.class) return;
        data.Subjects.filter(function (su) { return su.class === s.class; }).forEach(function (su, idx) {
          if (e.id === 'E-TS' && idx > 3) return; // নির্বাচনীর কিছু বিষয়ের নম্বর এখনো বাকি
          var a = Math.max(0.2, Math.min(0.99, ability[s.studentId] + (rnd() - 0.5) * 0.22 + (e.id === 'E-AN' ? 0.03 : 0)));
          var mcqMax = su.mcqMarks, prMax = su.practicalMarks, wMax = su.fullMarks - mcqMax - prMax;
          data.Marks.push({
            id: e.id + '|' + s.studentId + '|' + su.id, examId: e.id, studentId: s.studentId, subjectId: su.id,
            written: Math.round(wMax * Math.min(1, a + (rnd() - 0.5) * 0.1)), mcq: mcqMax ? Math.round(mcqMax * Math.min(1, a + rnd() * 0.08)) : '',
            practical: prMax ? Math.round(prMax * Math.min(1, a + 0.15)) : '', absent: false, remarks: '', updatedBy: 'ডেমো', updatedAt: ''
          });
        });
      });
    });

    var N = function (id, title, cat, ago, body, extra) {
      var n = { id: id, title: title, category: cat, date: daysAgo(ago), body: body, attachment: '', audience: 'all', pinned: false, status: 'published', createdBy: 'প্রশাসনিক কর্মকর্তা', updatedAt: '' };
      for (var k in (extra || {})) n[k] = extra[k];
      return n;
    };
    data.Notices = [
      N('N1', 'বার্ষিক পরীক্ষা ' + bnYear + '-এর ফলাফল প্রকাশিত হয়েছে', 'ফলাফল', 2, 'ষষ্ঠ থেকে একাদশ শ্রেণির বার্ষিক পরীক্ষার ফলাফল প্রকাশ করা হয়েছে। শিক্ষার্থীরা ওয়েবসাইটের **ফলাফল** পাতা থেকে রোল দিয়ে অথবা নিজের ড্যাশবোর্ডে লগইন করে মার্কশিট দেখতে ও প্রিন্ট করতে পারবে।\n\nপুনঃনিরীক্ষার আবেদন ২৬ ডিসেম্বরের মধ্যে অফিসে জমা দিতে হবে।', { pinned: true }),
      N('N2', 'শীতকালীন ছুটি: ২১ ডিসেম্বর থেকে ৩১ ডিসেম্বর', 'ছুটি', 3, 'শীতকালীন অবকাশ উপলক্ষে ২১ ডিসেম্বর থেকে ৩১ ডিসেম্বর পর্যন্ত প্রতিষ্ঠান বন্ধ থাকবে। ছুটির মধ্যে অফিস সকাল ৯টা থেকে দুপুর ১টা পর্যন্ত খোলা থাকবে।'),
      N('N3', 'নতুন শিক্ষাবর্ষে ষষ্ঠ ও একাদশ শ্রেণিতে ভর্তি চলছে', 'ভর্তি', 5, 'ভর্তি ফরম অফিস থেকে অথবা ওয়েবসাইটের **ডাউনলোড** পাতা থেকে নেওয়া যাবে। ভর্তি পরীক্ষা ৫ জানুয়ারি সকাল ১০টায়।\n\n- ষষ্ঠ শ্রেণি: ১২০টি আসন\n- একাদশ (বিজ্ঞান): ৮০টি আসন', { pinned: true }),
      N('N4', 'বার্ষিক পুরস্কার বিতরণী ও সাংস্কৃতিক অনুষ্ঠান', 'অনুষ্ঠান', 6, 'আগামী ২০ ডিসেম্বর সকাল ১০টায় প্রতিষ্ঠানের মিলনায়তনে বার্ষিক পুরস্কার বিতরণী অনুষ্ঠিত হবে। অভিভাবকদের আমন্ত্রণ জানানো হচ্ছে।'),
      N('N5', 'মহান বিজয় দিবস উদ্‌যাপন', 'অনুষ্ঠান', 9, '১৬ ডিসেম্বর সকাল ৮টায় জাতীয় পতাকা উত্তোলন, শহীদ মিনারে পুষ্পস্তবক অর্পণ ও আলোচনা সভা অনুষ্ঠিত হবে। সকল শিক্ষার্থীর উপস্থিতি বাধ্যতামূলক।'),
      N('N6', 'দশম শ্রেণির নির্বাচনী পরীক্ষার রুটিন', 'পরীক্ষা', 14, 'নির্বাচনী পরীক্ষার রুটিন ডাউনলোড পাতায় দেওয়া হয়েছে। প্রবেশপত্র ছাড়া কাউকে পরীক্ষায় বসতে দেওয়া হবে না।'),
      N('N7', 'মেধাবৃত্তির জন্য আবেদন আহ্বান', 'বৃত্তি', 18, 'বার্ষিক পরীক্ষায় জিপিএ ৫.০০ পাওয়া এবং আর্থিকভাবে অসচ্ছল শিক্ষার্থীরা প্রতিষ্ঠানের নিজস্ব মেধাবৃত্তির জন্য আবেদন করতে পারবে। আবেদন ফরম অফিসে পাওয়া যাবে।'),
      N('N8', 'অভিভাবক সমাবেশ: শনিবার সকাল ১০টা', 'সাধারণ', 21, 'ষষ্ঠ থেকে দশম শ্রেণির অভিভাবকদের নিয়ে সমাবেশ। শ্রেণি শিক্ষকের সাথে সন্তানের অগ্রগতি নিয়ে আলাদা কথা বলার সুযোগ থাকবে।'),
      N('N9', 'শিক্ষকদের জন্য: নির্বাচনী পরীক্ষার নম্বর ২২ ডিসেম্বরের মধ্যে দিন', 'পরীক্ষা', 1, 'নিজের ড্যাশবোর্ডের **নম্বর এন্ট্রি** অংশ থেকে নম্বর দিন। Excel থেকে সরাসরি পেস্ট করা যায়।', { audience: 'teachers' }),
      N('N10', 'ষষ্ঠ শ্রেণি: বিজ্ঞান মেলার প্রকল্প জমা রবিবারের মধ্যে', 'সাধারণ', 1, 'প্রকল্পের নাম ও দলের সদস্যদের তালিকা শ্রেণি শিক্ষকের কাছে জমা দাও।', { audience: 'class:ষষ্ঠ শ্রেণি', createdBy: 'আনোয়ার হোসেন' }),
      N('N11', 'ডিসেম্বর মাসের বেতন ১০ তারিখের মধ্যে পরিশোধের অনুরোধ', 'সাধারণ', 12, 'বেতন অফিসে অথবা বিকাশ/নগদের মাধ্যমে পরিশোধ করা যাবে। পরিশোধের হিসাব শিক্ষার্থীর ড্যাশবোর্ডে দেখা যাবে।', { audience: 'students' })
    ];

    var P = function (id, type, title, kind, excerpt, body, author, ago, extra) {
      var p = { id: id, type: type, title: title, cover: art.scene(kind), excerpt: excerpt, body: body, author: author, date: daysAgo(ago), eventDate: '', eventPlace: '', tags: '', featured: false, status: 'published', createdBy: 'প্রশাসনিক কর্মকর্তা', updatedAt: '' };
      for (var k in (extra || {})) p[k] = extra[k];
      return p;
    };
    data.Posts = [
      P('P1', 'news', 'জাতীয় বিজ্ঞান মেলায় আমাদের দলের দ্বিতীয় স্থান', 'lab', 'দশম শ্রেণির তিন শিক্ষার্থীর "বৃষ্টির পানি পরিশোধন যন্ত্র" প্রকল্প জাতীয় পর্যায়ে দ্বিতীয় হয়েছে।',
        'দশম শ্রেণির তিন শিক্ষার্থীর তৈরি **বৃষ্টির পানি পরিশোধন যন্ত্র** জাতীয় বিজ্ঞান মেলায় দ্বিতীয় স্থান পেয়েছে।\n\nকম খরচে গ্রামের বাড়িতে নিরাপদ পানির ব্যবস্থা করা যায় কিনা, সেই প্রশ্ন থেকেই প্রকল্পের শুরু। তিন মাস ধরে বিদ্যালয়ের বিজ্ঞানাগারে কাজ করেছে দলটি, পথ দেখিয়েছেন রসায়নের শিক্ষক রাশেদা পারভীন।\n\nআমরা দলের সদস্যদের অভিনন্দন জানাই।', 'অফিস', 4, { featured: true, tags: 'বিজ্ঞান,অর্জন' }),
      P('P2', 'event', 'বার্ষিক ক্রীড়া প্রতিযোগিতা ' + bnYear, 'sports', 'দৌড়, লং জাম্প, ফুটবল আর দাবা নিয়ে তিন দিনের আয়োজন।',
        'সকল শ্রেণির শিক্ষার্থীদের অংশগ্রহণে তিন দিনব্যাপী বার্ষিক ক্রীড়া প্রতিযোগিতা অনুষ্ঠিত হবে।\n\n- ১০০ ও ২০০ মিটার দৌড়\n- লং জাম্প ও হাই জাম্প\n- আন্তঃশ্রেণি ফুটবল\n- দাবা ও ক্যারম\n\nনাম জমা দিতে শ্রেণি শিক্ষকের সাথে যোগাযোগ করো।', 'ক্রীড়া বিভাগ', 7, { eventDate: daysAhead(16), eventPlace: 'প্রতিষ্ঠানের মাঠ', tags: 'খেলাধুলা' }),
      P('P3', 'blog', 'পরীক্ষার আগে পড়া মনে রাখার ৬টি উপায়', 'library', 'কম সময়ে বেশি মনে রাখতে কিছু বিজ্ঞানসম্মত পদ্ধতি, যা আমাদের শিক্ষকেরা ক্লাসে ব্যবহার করেন।',
        '## ১. ছোট ছোট ভাগে পড়ো\n\n২৫ মিনিট পড়ে ৫ মিনিট বিরতি নাও।\n\n## ২. নিজেকে প্রশ্ন করো\n\nপড়া শেষে বই বন্ধ করে নিজের ভাষায় উত্তর বলার চেষ্টা করো।\n\n## ৩. বিগত বছরের প্রশ্ন সমাধান করো\n\nপ্রশ্নের ধরন বুঝলে প্রস্তুতি গোছানো হয়।\n\n- পর্যাপ্ত ঘুমাও\n- পড়ার সময় মোবাইল দূরে রাখো\n- সপ্তাহে একদিন রিভিশন দাও', 'সুমাইয়া তাবাসসুম', 11, { tags: 'পড়াশোনা' }),
      P('P4', 'news', 'নতুন কম্পিউটার ল্যাবে ৪০টি কম্পিউটার', 'computer', 'শিক্ষার্থীরা এখন সপ্তাহে দুই দিন হাতে-কলমে প্রোগ্রামিং শিখছে।',
        'অভিভাবক ও প্রাক্তন শিক্ষার্থীদের সহযোগিতায় নতুন কম্পিউটার ল্যাব চালু হয়েছে। ষষ্ঠ থেকে একাদশ শ্রেণির শিক্ষার্থীরা পালা করে সপ্তাহে দুই দিন ল্যাবে ক্লাস করছে।\n\nল্যাবে স্ক্র্যাচ, পাইথন আর অফিস অ্যাপ্লিকেশনের কোর্স চলছে।', 'অফিস', 24, { featured: true, tags: 'আইসিটি' }),
      P('P5', 'news', 'আন্তঃস্কুল বিতর্ক প্রতিযোগিতায় চ্যাম্পিয়ন', 'debate', 'জেলা পর্যায়ের বিতর্ক প্রতিযোগিতায় আমাদের দল চ্যাম্পিয়ন হয়েছে।',
        '"প্রযুক্তি শিশুদের সামাজিক করে তুলছে" বিষয়ে বিপক্ষ দল হিসেবে যুক্তি দিয়ে আমাদের শিক্ষার্থীরা চূড়ান্ত পর্বে জয় পেয়েছে। শ্রেষ্ঠ বক্তার পুরস্কারও পেয়েছে আমাদের একাদশ শ্রেণির এক শিক্ষার্থী।', 'বিতর্ক ক্লাব', 31, { tags: 'সহশিক্ষা' }),
      P('P6', 'event', 'বার্ষিক পুরস্কার বিতরণী ও সাংস্কৃতিক সন্ধ্যা', 'prize', 'বছরের সেরা ফলাফল ও সহশিক্ষায় কৃতী শিক্ষার্থীদের সম্মাননা।',
        'বার্ষিক পরীক্ষা, বিজ্ঞান মেলা, বিতর্ক ও ক্রীড়ায় কৃতী শিক্ষার্থীদের পুরস্কার দেওয়া হবে। শেষে থাকবে শিক্ষার্থীদের পরিবেশনায় সাংস্কৃতিক অনুষ্ঠান।', 'অফিস', 6, { eventDate: daysAhead(1), eventPlace: 'প্রতিষ্ঠানের মিলনায়তন', tags: 'অনুষ্ঠান' }),
      P('P7', 'blog', 'সন্তানের পড়াশোনায় অভিভাবক কীভাবে পাশে থাকবেন', 'plant', 'প্রতিদিন ১৫ মিনিটের আলাপও সন্তানের পড়াশোনায় বড় পরিবর্তন আনতে পারে।',
        'সন্তানের দিনের ক্লাস নিয়ে প্রতিদিন অল্প সময় কথা বলুন। ফলাফল নয়, চেষ্টার প্রশংসা করুন।\n\nএই ওয়েবসাইটে লগইন করে সন্তানের হাজিরা, ফলাফল ও বেতনের হিসাব নিয়মিত দেখুন, আর কোনো প্রশ্ন থাকলে শ্রেণি শিক্ষকের সাথে কথা বলুন।', 'ড. মাহফুজা নাসরীন', 40, { tags: 'অভিভাবক' })
    ];

    data.Pages = [
      { slug: 'about', title: 'আমাদের সম্পর্কে', image: art.scene('campus'), inMenu: true, order: 1, status: 'published', updatedAt: '',
        body: '## আমাদের যাত্রা\n\n২০০৪ সালে স্থানীয় শিক্ষানুরাগীদের উদ্যোগে একটি ভাড়া বাড়িতে ৬০ জন শিক্ষার্থী নিয়ে আলোকবর্তিকা মডেল স্কুলের যাত্রা শুরু হয়। ২০১২ সালে উচ্চ মাধ্যমিক শাখা চালু হয়ে প্রতিষ্ঠানটি স্কুল অ্যান্ড কলেজে উন্নীত হয়।\n\n## লক্ষ্য\n\n- মানসম্মত ও আনন্দময় শিক্ষা\n- নৈতিক মূল্যবোধ ও দেশপ্রেম\n- প্রযুক্তিনির্ভর আধুনিক শিক্ষা ব্যবস্থাপনা\n\n## অর্জন\n\n- টানা ১০ বছর এসএসসি ও এইচএসসিতে ৯৮%-এর বেশি পাসের হার\n- জাতীয় বিজ্ঞান মেলা ও বিতর্কে একাধিক পুরস্কার\n- জেলার শ্রেষ্ঠ প্রতিষ্ঠান হিসেবে সম্মাননা' },
      { slug: 'admission', title: 'ভর্তি তথ্য', image: '', inMenu: true, order: 2, status: 'published', updatedAt: '',
        body: '## যেসব শ্রেণিতে ভর্তি চলছে\n\n- ষষ্ঠ শ্রেণি: পঞ্চম শ্রেণি পাস (১২০টি আসন)\n- একাদশ শ্রেণি (বিজ্ঞান): এসএসসিতে ন্যূনতম জিপিএ ৪.৫০ (৮০টি আসন)\n\n## প্রয়োজনীয় কাগজপত্র\n\n1. জন্ম নিবন্ধনের সত্যায়িত কপি\n2. আগের প্রতিষ্ঠানের ছাড়পত্র ও নম্বরপত্র\n3. দুই কপি পাসপোর্ট সাইজ ছবি\n4. অভিভাবকের জাতীয় পরিচয়পত্রের কপি\n\n## গুরুত্বপূর্ণ তারিখ\n\n- ফরম বিতরণ: চলছে\n- ভর্তি পরীক্ষা: ৫ জানুয়ারি, সকাল ১০টা\n- ফলাফল: ৭ জানুয়ারি, এই ওয়েবসাইটে\n\nবিস্তারিত জানতে অফিস সময়ে যোগাযোগ করুন।' },
      { slug: 'facilities', title: 'সুযোগ-সুবিধা', image: art.scene('lab'), inMenu: true, order: 3, status: 'published', updatedAt: '',
        body: '## বিজ্ঞানাগার\n\nপদার্থ, রসায়ন ও জীববিজ্ঞানের জন্য আলাদা সুসজ্জিত পরীক্ষাগার।\n\n## কম্পিউটার ল্যাব\n\n৪০টি কম্পিউটার ও উচ্চগতির ইন্টারনেট।\n\n## পাঠাগার\n\n৮ হাজারের বেশি বই, পত্রিকা ও সাময়িকী।\n\n## অন্যান্য\n\n- বিশাল খেলার মাঠ\n- সিসি ক্যামেরা নিরাপত্তা\n- নিজস্ব পরিবহন\n- ছাত্রীদের জন্য আলাদা কমনরুম' },
      { slug: 'governing-body', title: 'পরিচালনা পর্ষদ', image: '', inMenu: false, order: 4, status: 'published', updatedAt: '',
        body: '- **সভাপতি:** অধ্যাপক এ. কে. এম. মোস্তফা\n- **সদস্য সচিব:** ড. মাহফুজা নাসরীন (অধ্যক্ষ)\n- **অভিভাবক প্রতিনিধি:** মো. হাবিবুর রহমান\n- **শিক্ষক প্রতিনিধি:** রাশেদা পারভীন\n\n*এটি ডেমো সাইট, তাই এই তালিকার সব নাম নমুনা।*' }
    ];

    data.Gallery = [
      ['বার্ষিক ক্রীড়া', 'sports', 'অনুষ্ঠান'], ['বিজ্ঞান মেলা', 'lab', 'অর্জন'], ['পুরস্কার বিতরণী', 'prize', 'অনুষ্ঠান'], ['বিজয় দিবস', 'minar', 'জাতীয় দিবস'],
      ['কম্পিউটার ল্যাব', 'computer', 'ক্যাম্পাস'], ['শিক্ষা সফর', 'tour', 'অনুষ্ঠান'], ['বৃক্ষরোপণ', 'plant', 'ক্যাম্পাস'], ['পাঠাগার', 'library', 'ক্যাম্পাস'],
      ['সাংস্কৃতিক সন্ধ্যা', 'stage', 'অনুষ্ঠান'], ['বিতর্ক উৎসব', 'debate', 'অর্জন'], ['আমাদের ক্যাম্পাস', 'campus', 'ক্যাম্পাস']
    ].map(function (g, i) { return { id: 'G' + (i + 1), image: art.scene(g[1]), title: g[0], album: g[2], date: daysAgo(5 + i * 9) }; });

    // ডেমোর ফাইলগুলো এই সাইটের ভেতরের নমুনা পাতা, যাতে কোনো অচেনা ওয়েবসাইটে না যায়
    data.Downloads = [
      { id: 'D1', title: 'ভর্তি ফরম (ষষ্ঠ ও একাদশ)', file: '#/page/admission', category: 'ফরম', date: daysAgo(5) },
      { id: 'D2', title: 'দশম শ্রেণির নির্বাচনী পরীক্ষার রুটিন', file: '#/notice/N6', category: 'রুটিন', date: daysAgo(14) },
      { id: 'D3', title: 'বার্ষিক শিক্ষাপঞ্জি ' + bnYear, file: '#/notices', category: 'শিক্ষাপঞ্জি', date: daysAgo(330) },
      { id: 'D4', title: 'মেধাবৃত্তির আবেদন ফরম', file: '#/notice/N7', category: 'ফরম', date: daysAgo(18) }
    ];

    data.Routine = [];
    var times = [['07:45', '08:30'], ['08:30', '09:15'], ['09:15', '10:00'], ['10:30', '11:15'], ['11:15', '12:00'], ['12:00', '12:45']];
    classes.forEach(function (c) {
      var subs = data.Subjects.filter(function (s) { return s.class === c.name; });
      c.sections.split(',').forEach(function (sec, si) {
        ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'].forEach(function (d, di) {
          times.forEach(function (t, p) {
            var s = subs[(p + di + si) % subs.length];
            data.Routine.push({ id: 'R' + c.id + sec + di + p, class: c.name, section: c.sections.indexOf(',') >= 0 ? sec : '', day: d, period: p + 1, start: t[0], end: t[1], subject: s.name, teacherId: s.teacherId, room: '' + (100 * Math.min(4, Math.ceil(parseInt(c.id.slice(1), 10) / 3)) + parseInt(c.id.slice(1), 10) + si) });
          });
        });
      });
    });

    data.Attendance = [];
    for (var d = 1; d <= 26; d++) {
      var dt = new Date(today.getTime() - d * 86400000);
      if (dt.getDay() === 5) continue; // শুক্রবার
      data.Students.forEach(function (s) {
        var x = rnd() - (ability[s.studentId] - 0.7) * 0.15;
        data.Attendance.push({ id: iso(dt) + '|' + s.studentId, date: iso(dt), class: s.class, section: s.section, studentId: s.studentId, status: x < 0.88 ? 'P' : x < 0.95 ? 'L' : 'A', by: 'ডেমো' });
      });
    }

    data.Fees = [];
    data.Students.forEach(function (s) {
      var lvl = parseInt((classes.filter(function (c) { return c.name === s.class; })[0] || { id: 'C6' }).id.slice(1), 10);
      var amt = lvl >= 11 ? 2200 : lvl >= 9 ? 1800 : 1500;
      ['অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'].forEach(function (m, i) {
        var paid = i < 2 || rnd() < 0.45;
        data.Fees.push({ id: 'F' + s.studentId + i, studentId: s.studentId, title: m + ' মাসের বেতন', amount: amt, paid: paid ? amt : 0, dueDate: year + '-' + (10 + i) + '-10', paidDate: paid ? year + '-' + (10 + i) + '-0' + (3 + i) : '', note: '' });
      });
      if (lvl === 10) data.Fees.push({ id: 'F' + s.studentId + 'X', studentId: s.studentId, title: 'নির্বাচনী পরীক্ষার ফি', amount: 800, paid: rnd() < 0.6 ? 800 : 0, dueDate: daysAgo(10), paidDate: '', note: '' });
    });

    data.Messages = [
      { id: 'M1', name: 'রহিমা খাতুন', phone: '01000555111', email: '', subject: 'ভর্তি সংক্রান্ত', message: 'আমার মেয়েকে ষষ্ঠ শ্রেণিতে ভর্তি করাতে চাই। ভর্তি পরীক্ষার সিলেবাস কোথায় পাব?', createdAt: new Date(today.getTime() - 5 * 3600000).toISOString(), status: 'new' },
      { id: 'M2', name: 'আব্দুল মালেক', phone: '01000555222', email: '', subject: 'বেতন', message: 'বিকাশে বেতন দিলে রসিদ কীভাবে পাব?', createdAt: new Date(today.getTime() - 30 * 3600000).toISOString(), status: 'new' },
      { id: 'M3', name: 'সেলিনা পারভীন', phone: '01000555333', email: '', subject: 'পরিবহন', message: 'উত্তরা ১১ নম্বর সেক্টর থেকে স্কুলবাস যায় কি?', createdAt: new Date(today.getTime() - 80 * 3600000).toISOString(), status: 'read' }
    ];

    // কার্যক্রম লগের কয়েকটা নমুনা সারি
    var hrsAgo = function (h) { return new Date(today.getTime() - h * 3600000).toISOString(); };
    data.AuditLog = [
      ['L1', 50, 'প্রশাসনিক কর্মকর্তা', 'admin', 'ফল প্রকাশ/লক', 'E-AN', 'প্রকাশ'],
      ['L2', 49, 'প্রশাসনিক কর্মকর্তা', 'admin', 'সেভ', 'নোটিস', 'বার্ষিক পরীক্ষা ' + bnYear + '-এর ফলাফল প্রকাশিত হয়েছে'],
      ['L3', 30, 'আনোয়ার হোসেন', 'teacher', 'শ্রেণির নোটিস', 'class:ষষ্ঠ শ্রেণি', 'ষষ্ঠ শ্রেণি: বিজ্ঞান মেলার প্রকল্প জমা রবিবারের মধ্যে'],
      ['L4', 26, 'অফিস সহকারী (ওয়েবসাইট)', 'editor', 'সেভ', 'নিউজ, ব্লগ ও ইভেন্ট', 'জাতীয় বিজ্ঞান মেলায় আমাদের দলের দ্বিতীয় স্থান'],
      ['L5', 20, 'নুসরাত জাহান মিম', 'teacher', 'নম্বর এন্ট্রি', 'E-TS', 'C10-109 — ১২ জন'],
      ['L6', 6, 'office', 'admin', 'ভুল পাসওয়ার্ডে লগইনের চেষ্টা', 'এডমিন লগইন', '১ বার ভুল']
    ].map(function (r) { return { id: r[0], time: hrsAgo(r[1]), user: r[2], role: r[3], action: r[4], target: r[5], detail: r[6] }; });

    return data;
  }

  /* ---------- ব্রাউজারে localStorage-ভিত্তিক ডাটাবেস ---------- */
  function MemoryDB(storage) {
    var state = null;
    function load() {
      if (state) return state;
      try { state = JSON.parse(storage.getItem(STORE_KEY) || 'null'); } catch (e) { state = null; }
      if (!state || !state.tables) state = { tables: seed(), cache: {} };
      return state;
    }
    function save() { try { storage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage পূর্ণ */ } }
    function copy(o) { return JSON.parse(JSON.stringify(o)); }
    return {
      read: function (t) { return copy(load().tables[t] || []); },
      upsert: function (t, key, row) {
        var rows = load().tables[t] = load().tables[t] || [];
        var i = -1;
        for (var j = 0; j < rows.length; j++) if (String(rows[j][key]).toLowerCase() === String(row[key]).toLowerCase()) { i = j; break; }
        if (i >= 0) rows[i] = copy(row); else rows.push(copy(row));
        save();
      },
      upsertMany: function (t, key, list) {
        var rows = load().tables[t] = load().tables[t] || [];
        var idx = {};
        rows.forEach(function (r, i) { idx[String(r[key]).toLowerCase()] = i; });
        list.forEach(function (row) {
          var k = String(row[key]).toLowerCase();
          if (idx.hasOwnProperty(k)) rows[idx[k]] = copy(row); else { idx[k] = rows.length; rows.push(copy(row)); }
        });
        save();
      },
      remove: function (t, key, val) {
        var s = load();
        s.tables[t] = (s.tables[t] || []).filter(function (r) { return String(r[key]).toLowerCase() !== String(val).toLowerCase(); });
        save();
      },
      cacheGet: function (k) {
        var c = load().cache[k];
        if (!c) return null;
        if (c.exp < Date.now()) { delete load().cache[k]; return null; }
        return c.v;
      },
      cachePut: function (k, v, sec) {
        if (k === 'public') return; // ডেমোতে সবসময় টাটকা ডাটা
        load().cache[k] = { v: v, exp: Date.now() + sec * 1000 }; save();
      },
      cacheRemove: function (k) { delete load().cache[k]; save(); },
      now: function () { return new Date().toISOString(); },
      today: function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); },
      uploadFile: function (name, mime, base64) {
        if (base64.length > 900000) throw new Error('ডেমোতে ৬০০ KB-এর ছোট ছবি দিন। আসল সাইটে ৪ MB পর্যন্ত চলবে।');
        return 'data:' + mime + ';base64,' + base64;
      }
    };
  }

  function memoryStorage() {
    var m = {};
    return { getItem: function (k) { return m.hasOwnProperty(k) ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } };
  }

  var db = null;
  function getDB() {
    if (!db) {
      var storage;
      try { storage = window.localStorage; storage.setItem('__t', '1'); storage.removeItem('__t'); } catch (e) { storage = memoryStorage(); }
      db = MemoryDB(storage);
    }
    return db;
  }

  return {
    seed: seed, MemoryDB: MemoryDB, memoryStorage: memoryStorage,
    call: function (req) { return EduCore.handle(getDB(), req); },
    reset: function () { try { window.localStorage.removeItem(STORE_KEY); } catch (e) { } db = null; },
    logins: [
      { role: 'admin', id: 'admin', password: 'admin123', label: { bn: 'এডমিন', en: 'Admin' } },
      { role: 'admin', id: 'editor', password: 'editor123', label: { bn: 'এডিটর', en: 'Editor' } },
      { role: 'teacher', id: 'T006', password: '123456', label: { bn: 'শিক্ষক', en: 'Teacher' } },
      { role: 'student', id: 'S' + new Date().getFullYear() + '001', password: '123456', label: { bn: 'শিক্ষার্থী', en: 'Student' } }
    ]
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = EduDemo;
