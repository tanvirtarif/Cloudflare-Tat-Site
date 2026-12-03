/**
 * Official Exam Guidelines & Instructions for TestMission DU B Final Model Test
 */
window.TMRules = (function () {
  function renderRulesHtml() {
    return `
      <article class="card rules-doc">
        <div class="rules-header">
          <h2>TestMission DU B Final Model Test</h2>
          <p>পরীক্ষায় অংশগ্রহণের নিয়মাবলি ও করণীয় — সিরিজে অংশগ্রহণকারী সকল পরীক্ষার্থীকে সুষ্ঠু ও নির্ভুলভাবে পরীক্ষা সম্পন্ন করার জন্য নিচের নির্দেশনাগুলো কঠোরভাবে অনুসরণ করতে হবে।</p>
        </div>

        <section class="rules-section">
          <h3>১. পরীক্ষার মাধ্যম ও সময়সূচি</h3>
          <div class="rules-timeline">
            <div class="timeline-step">
              <div class="timeline-time">সকাল ১০:৫০</div>
              <div class="timeline-label">আসন গ্রহণ</div>
              <div class="timeline-desc">পরীক্ষা শুরুর ১০ মিনিট আগে প্রস্তুতি</div>
            </div>
            <div class="timeline-step">
              <div class="timeline-time">সকাল ১০:৫৫</div>
              <div class="timeline-label">OMR পূরণ শুরু</div>
              <div class="timeline-desc">Roll No. ও Serial No. নির্ভুলভাবে পূরণ</div>
            </div>
            <div class="timeline-step">
              <div class="timeline-time">১১:০০ – ১১:৪৫</div>
              <div class="timeline-label">MCQ অংশ (৪৫ মিনিট)</div>
              <div class="timeline-desc">১১:৪৫-এর মধ্যে MCQ উত্তরপত্র সাবমিট</div>
            </div>
            <div class="timeline-step">
              <div class="timeline-time">১১:৪৫ – ১২:৪৫</div>
              <div class="timeline-label">Written ও PDF সাবমিশন</div>
              <div class="timeline-desc">১২:৩০ পর্যন্ত লেখা, ১২:৪৫-এর মধ্যে PDF জমা</div>
            </div>
          </div>

          <ul class="rules-list">
            <li><strong>প্ল্যাটফর্ম:</strong> সকল মডেল টেস্ট Google Classroom-এর নির্ধারিত সেকশনে অনুষ্ঠিত হবে। প্রয়োজনীয় নোটিস ও নির্দেশনা নির্ধারিত টেলিগ্রাম গ্রুপে দেওয়া হবে।</li>
            <li><strong>সময়:</strong> সকাল ১১:০০টা থেকে দুপুর ১২:৩০টা (মোট ৯০ মিনিট)।</li>
            <li><strong>MCQ অংশ:</strong> সকাল ১১:৪৫ মিনিটের মধ্যে MCQ অংশের উত্তরপত্র সাবমিট করতে হবে।</li>
            <li><strong>Written অংশ:</strong> কেবল MCQ অংশ সাবমিট করা সাপেক্ষে Written অংশের উত্তর লেখা শুরু করা যাবে এবং নির্ধারিত সময় দুপুর ১২:৪৫ মিনিটের মধ্যেই যথানিয়মে সাবমিট করতে হবে।</li>
            <li><strong>সতর্কতা:</strong> নির্ধারিত সময় অতিক্রম হলে উত্তরপত্র জমা নেওয়া হবে না।</li>
          </ul>
        </section>

        <section class="rules-section">
          <h3>২. পরীক্ষার প্রস্তুতি ও প্রয়োজনীয় উপকরণ</h3>
          <ul class="rules-list">
            <li><strong>শিট ও খাতা প্রস্তুত রাখা:</strong> MCQ OMR Sheet, Written OMR Sheet এবং লিখিত উত্তরপত্রের নির্ধারিত পেইজগুলোর প্রতিটি অন্তত ১৫ কপি করে প্রিন্ট/ফটোকপি করে রাখতে হবে। লিখিত অংশের জন্য নির্ধারিত ফরম্যাট অনুযায়ী নিজের খাতাও ব্যবহার করা যাবে।</li>
            <li><strong>লেখার সামগ্রী:</strong> কালো বলপয়েন্ট কলম (OMR ও লিখিত অংশের জন্য উপযোগী) এবং স্মার্টফোন/স্ক্যানার অ্যাপ (পরিষ্কার ছবি বা PDF তৈরির জন্য) প্রস্তুত রাখতে হবে।</li>
          </ul>
        </section>

        <section class="rules-section">
          <h3>৩. পরীক্ষার ধাপসমূহ ও সাবমিশন নিয়ম</h3>
          <ul class="rules-list">
            <li>পরীক্ষা চলাকালীন নিরিবিলি ও নির্বিঘ্ন পরিবেশ নিশ্চিত করতে হবে, যেন পূর্ণ মনোযোগ দিয়ে পরীক্ষা দেওয়া যায়।</li>
            <li><strong>আসন গ্রহণ (সকাল ১০:৫০ মিনিট):</strong> রুটিন অনুযায়ী পরীক্ষা শুরুর অন্তত ১০ মিনিট আগে পরীক্ষার স্থানে বসতে হবে।</li>
            <li><strong>OMR পূরণ শুরু (১০:৫৫টা):</strong> ঠিক ১০:৫৫ মিনিট থেকে প্রদত্ত রোল নং (Roll No.) এবং সিরিয়াল নং (Serial No.) অনুযায়ী OMR শিটের প্রাথমিক তথ্য নির্ভুলভাবে পূরণ করতে হবে।</li>
            <li><strong>প্রশ্ন প্রকাশ (সকাল ১১:০০টা):</strong> নির্ধারিত Telegram গ্রুপ/ওয়েবসাইট/গুগল Classroom-এ প্রশ্ন লাইভ করা হবে।</li>
            <li><strong>MCQ উত্তর ও সাবমিশন (সকাল ১১:৪৫ মিনিটের মধ্যে):</strong> প্রথমে MCQ অংশের OMR উত্তরপত্র পূরণ করতে হবে। পূরণকৃত OMR শিটের সোজা, স্পষ্ট ও ছায়ামুক্ত ছবি তুলে PDF ফাইল আকারে নির্ধারিত স্থানে সাবমিট করতে হবে। প্রযোজ্য ক্ষেত্রে নির্ধারিত ওয়েবসাইট/ফর্মের অংশগুলো OMR-এর সাথে মিলিয়ে পূরণ করতে হবে। সকাল ১১:৪৫ মিনিটের পর আর MCQ উত্তরপত্র জমা নেওয়া হবে না।</li>
            <li><strong>Written উত্তর ও PDF সাবমিশন:</strong> MCQ সাবমিট করার পর Written অংশের উত্তর খাতায় লিখতে হবে। লেখা শেষে Written OMR শিট ও লিখিত উত্তরপত্রের পাতাগুলো পৃষ্ঠার ধারাবাহিকতা (Page Order) ঠিক রেখে, সোজা ও স্পষ্টভাবে স্ক্যান/ছবি তুলে একটিমাত্র <strong>Single PDF</strong> ফাইলে রূপান্তর করতে হবে। ফাইলটির নামকরণ স্পষ্ট রাখতে হবে (যেমন: <code>Roll_Name_FMT01.pdf</code>)। নির্ধারিত সময়ের পর (দুপুর ১২:৪৫ মিনিটের পর) কোনো Written খাতা গ্রহণ করা হবে না।</li>
          </ul>
        </section>

        <section class="rules-section">
          <h3>৪. শৃঙ্খলা, মূল্যায়ন ও পুরস্কার</h3>
          <ul class="rules-list">
            <li>নির্ধারিত সময়ের মধ্যে নিজ দায়িত্বে পরীক্ষা সম্পন্ন করতে হবে। অসদুপায় বা নিয়ম ভঙ্গ করা যাবে না।</li>
            <li>অস্পষ্ট ছবি, উল্টো বা এলোমেলো পৃষ্ঠা, একাধিক আলাদা ফাইল অথবা ভুল রোল/সিরিয়াল নং ব্যবহার করা যাবে না।</li>
          </ul>
          <div class="rules-tip-box">
            <strong>পরামর্শ:</strong> পরীক্ষার শেষ মুহূর্তে নেটওয়ার্ক বা স্ক্যানিংয়ের চাপ এড়াতে MCQ শেষ হওয়ার ৫ মিনিট আগেই ছবি তোলা ও আপলোড শুরু করুন, এবং Written অংশের ক্ষেত্রে সাবমিশনের শেষ সময়ের অন্তত ১০ মিনিট আগে PDF তৈরি করে আপলোড সম্পন্ন করুন।
          </div>
        </section>
      </article>
    `;
  }

  return { renderRulesHtml };
})();
