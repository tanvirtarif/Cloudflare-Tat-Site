/**
 * Official Exam Guidelines & Instructions for Test Mission DU B Final Model Test
 * - renderRulesHtml(): All 3 sections (Home Rules Popup & Upcoming Exam Screen)
 * - renderExamConsentRulesHtml(): Last 2 sections only (Live Exam Entry Consent Popup)
 */
window.TMRules = (function () {
  const SECTION_PREP = `
    <section class="rules-section">
      <h3>🟥 এখনই প্রস্তুত করে রাখবে —</h3>
      <ul class="rules-list">
        <li>MCQ অংশের OMR শিটের কপি।</li>
        <li>Written অংশের OMR শিটের কপি।</li>
        <li>Written অংশের উত্তরপত্র।</li>
        <li>কালো বলপয়েন্ট কলম।</li>
        <li>স্ক্যানার অ্যাপ।</li>
        <li>এইচএসসি/সমমান রেজিস্ট্রেশন কার্ড।</li>
        <li>ঢাবি আবেদন কপি বা প্রবেশপত্র। না পেয়ে থাকলে নিজের মতো করে ৮ ডিজিটের একটি রোল নং এবং ৭ ডিজিটের একটি সিরিয়াল নং ফিক্সড করে নিবে এবং সেগুলোই OMR শিট পূরণে ব্যবহার করবে। যেমন: <strong>Roll: 19493553, Serial: 9211774</strong></li>
      </ul>
    </section>
  `;

  const SECTION_EXAM = `
    <section class="rules-section">
      <h3>🟥 এক্সামে অংশগ্রহণের নিয়ম:</h3>
      <ul class="rules-list">
        <li>মূল এক্সামের মতো গুরুত্ব সহকারে পূর্ণ প্রস্তুতি নিয়ে এক্সামে বসবে।</li>
        <li>নির্ধারিত সময়ের আগেই নিজের মতো করে পরীক্ষার পরিবেশ তৈরি করে নিবে।</li>
        <li>নিজ দায়িত্বে সম্পূর্ণ সততার সাথে এক্সাম দিবে, কোনো ধরনের অসদুপায় অবলম্বন করবে না।</li>
        <li>মোবাইল সাইলেন্ট বা Do Not Disturb মোড করে নিবে। এক্সাম ওয়েবসাইট বাদে অন্য কোনো অ্যাপ ওপেন রাখবে না।</li>
        <li>MCQ এবং Written অংশের OMR আগেই পূরণ করে রাখবে না। নির্ধারিত সময়ের ১০ মিনিট আগে আসন গ্রহণ করে MCQ এবং Written অংশের OMR পূরণ শুরু করবে।</li>
        <li>MCQ এবং Written অংশের OMR গুরুত্ব সহকারে নির্ভুল ও সঠিকভাবে সকল নিয়ম মেনে পূরণ করতে হবে।</li>
      </ul>
    </section>
  `;

  const SECTION_SUBMIT = `
    <section class="rules-section">
      <h3>🟥 সাবমিটের নিয়ম:</h3>
      <ul class="rules-list">
        <li>MCQ অংশের OMR শিট ছবি তুলে ইমেজ (jpg/jpeg/png) সাবমিট করতে পারবে, pdf ফাইলে কনভার্ট করতে হবে না।</li>
        <li>Written অংশের OMR শিট সহ উত্তরপত্রের সকল পেইজ ধারাবাহিকতা ঠিক রেখে সোজা ও স্পষ্টভাবে সিঙ্গেল pdf ফাইল আকারে সাবমিট করতে হবে। Rename করতে হবে না।</li>
        <li>নির্ধারিত সময়ের পর আর সাবমিট করা যাবে না। কাজেই সময়ের প্রতি লক্ষ্য রেখে উত্তর করা ও সাবমিট করার কাজ সম্পন্ন করতে হবে।</li>
        <li>যারা নির্ধারিত সময়ে এক্সাম দিতে পারবে না তারা চাইলে রাত ৯টা থেকে দিতে পারবে। তবে এক্ষেত্রে আমাকে আগেই জানাতে হবে।</li>
        <li>এক্সাম টাইম শেষ হওয়ার পর ওয়েবসাইটে নমুনা উত্তরপত্র দিয়ে দেওয়া হবে। সকলেই নিজ নিজ MCQ অংশের OMR শিট অনুযায়ী উত্তরপত্র মিলিয়ে নিবে এবং কোথায় কেন ভুল হলো তা সংশোধন করে নিবে। এবং Written অংশের নমুনা উত্তরের সাথে মিলিয়ে ধারণা নিয়ে নিবে।</li>
        <li>প্রশ্ন বা উত্তরে কোনো ভুল থাকলে টেলিগ্রাম গ্রুপে জানাবে।</li>
      </ul>
    </section>
  `;

  function renderRulesHtml() {
    return `
      <article class="card rules-doc">
        <div class="rules-header">
          <h2>Test Mission DU B Final Model Test</h2>
          <p>সকল পরীক্ষার্থীকে সুষ্ঠু ও নির্ভুলভাবে পরীক্ষা সম্পন্ন করার জন্য নিচের নির্দেশনাগুলো অনুসরণ করতে হবে।</p>
        </div>
        ${SECTION_PREP}
        ${SECTION_EXAM}
        ${SECTION_SUBMIT}
      </article>
    `;
  }

  function renderExamConsentRulesHtml() {
    return `
      <article class="card rules-doc">
        ${SECTION_EXAM}
        ${SECTION_SUBMIT}
      </article>
    `;
  }

  return {
    renderRulesHtml,
    renderExamConsentRulesHtml
  };
})();
