# TATFT — মানি ম্যানেজার সাইট বানানোর প্রম্পট

> নিচের পুরো ব্লকটা কপি করে যেকোনো AI কোডিং টুলে (Claude Code, Cursor, ইত্যাদি) দিলে একই ধরনের সাইট তৈরি হবে।
> এই ফোল্ডারের কোড এই প্রম্পট থেকেই বানানো নমুনা।

---

## অংশ ১: Monefy অ্যাপের স্ক্রিনশট থেকে পাওয়া ফিচার

| স্ক্রিন | ফিচার |
|---|---|
| হোম (চার্ট ভিউ) | ক্যাটাগরি অনুযায়ী খরচের ডোনাট চার্ট; চারপাশে ক্যাটাগরি আইকন আর শতাংশ; মাঝখানে আয় (সবুজ), খরচ (লাল), ক্যারি-ওভার/ব্যালান্স; আইকনে চাপলে ওই ক্যাটাগরিতে খরচ যোগ হয় |
| হোম (নিচে) | "Balance ৳…" বাটন (চাপলে লিস্ট ভিউ); বড় লাল **−** (খরচ) আর সবুজ **+** (আয়) বাটন |
| পিরিয়ড বার | উপরে মাসের নাম (November · December ·…), বাঁয়ে-ডানে সোয়াইপ করে আগের/পরের পিরিয়ড |
| লিস্ট ভিউ | ক্যাটাগরি অনুযায়ী গ্রুপ, প্রতিটায় এন্ট্রির সংখ্যার ব্যাজ আর মোট টাকা, খুললে আলাদা এন্ট্রি; উপরে "Carry over" সারি |
| বাম ড্রয়ার (ফিল্টার) | অ্যাকাউন্ট বাছাই (All accounts / একটি অ্যাকাউন্ট); Day / Week / Month / Year / All / Interval / Choose date |
| টপ বার | সার্চ, ট্রান্সফার (⇆), মেনু |
| New transfer | তারিখ, টাকার পরিমাণ (ক্যালকুলেটর কীপ্যাড সহ), নোট, কোন অ্যাকাউন্ট থেকে → কোন অ্যাকাউন্টে |
| ডান ড্রয়ার | Categories, Accounts, Currencies, Settings |
| Categories | খরচ ও আয়ের ক্যাটাগরির লিস্ট, নতুন যোগ (নাম + আইকন গ্রিড থেকে আইকন), এডিট/ডিলিট |
| Accounts | অ্যাকাউন্টের লিস্ট আর প্রতিটার বর্তমান ব্যালান্স (bKash, Cash, ব্যাংক…), নতুন যোগ |
| Currencies | মূল কারেন্সি (BDT), অন্য কারেন্সি আর রেট |
| Settings → Balance | Budget mode, Carry over, Future recurring records |
| Settings → General | Dark theme, Language, Currency, First day of week, First day of month, Passcode protection |
| Settings → অন্যান্য | Export to file, Synchronization (Google Drive/Dropbox), Synchronize, Create data backup, Restore data, Clear data |

---

## অংশ ২: মূল প্রম্পট (কপি করুন)

```text
তুমি একজন সিনিয়র ফুল-স্ট্যাক ডেভেলপার। Monefy ধরনের একটা ব্যক্তিগত মানি ম্যানেজার ওয়েব অ্যাপ বানাও, যার সব ডেটা Google Sheet-এ থাকবে।
অ্যাপের নাম "TATFT"। হুবহু Monefy-র নকল কোরো না: নিজের ডিজাইন, নিজের নাম, ইমোজি বা নিজের আইকন ব্যবহার করবে।

## ১. আর্কিটেকচার (বাধ্যতামূলক)
- ফ্রন্টএন্ড: শুধু স্ট্যাটিক HTML + CSS + Vanilla JavaScript। কোনো বিল্ড স্টেপ বা npm লাগবে না, যাতে GitHub-এ
  পুশ করলেই (GitHub Pages / Cloudflare Pages) চলে। সাব-ফোল্ডারে (যেমন /tatft/) চলতে হবে, তাই সব পাথ রিলেটিভ রাখবে।
- ব্যাকএন্ড: Google Apps Script Web App (Code.gs), একটি Google Sheet-এর সাথে বাউন্ড।
  Deploy সেটিং: Execute as "Me", Who has access "Anyone"। Sheet নিজে প্রাইভেট থাকবে, কখনো পাবলিক করবে না।
- যোগাযোগ: একটাই এন্ডপয়েন্ট। fetch(POST) করবে, Content-Type "text/plain;charset=utf-8" দিয়ে, যাতে CORS
  preflight না লাগে। বডি হবে JSON: {action, token, ...payload}। রেসপন্স হবে {ok:true, data} বা {ok:false, error}।
- API URL থাকবে js/config.js ফাইলে। URL ফাঁকা থাকলে অ্যাপ "Demo mode"-এ চলবে: একই API ইন্টারফেস
  localStorage দিয়ে নকল করবে, যাতে সেটআপ ছাড়াই লাইভ ডেমো দেখা যায়।

## ২. Google Sheet-এর গঠন
- "Users" ট্যাব, কলাম: Username | Password | DisplayName | Active | Settings | CreatedAt | LastLogin
  - হেডারের পরের প্রথম সারিটা (সারি ২) সবসময় ADMIN। শুধু এই ইউজারই অ্যাডমিন CMS-এ ঢুকতে পারবে।
  - শুধু এই লিস্টের ইউজারনেম আর পাসওয়ার্ড মিললে লগইন আর সিঙ্ক হবে। অন্য কেউ কোনো ডেটা পড়তে বা লিখতে পারবে না।
  - পাসওয়ার্ড: অ্যাডমিন শিটে সাধারণ টেক্সটে পাসওয়ার্ড লিখতে পারবেন। প্রথম লগইনে (বা মেনু থেকে) সেটা নিজে থেকে
    salted SHA-256 হ্যাশে বদলে যাবে (ফরম্যাট h$salt$hash; একটা গোপন pepper থাকবে Script Properties-এ)।
  - Active কলামে FALSE/no/0 লিখলে ইউজার বন্ধ। ফাঁকা রাখলে চালু।
  - Settings কলামে ইউজারের সেটিংস JSON আকারে থাকবে।
- প্রতিটা ইউজারের এন্ট্রি থাকবে আলাদা ট্যাবে, ট্যাবের নাম হবে ইউজারনেম। কলাম:
  ID | Date | Type(expense/income/transfer) | Amount | Category | Account | ToAccount | Note | Recurring | CreatedAt | UpdatedAt
  - Date কলাম plain-text ফরম্যাটে রাখবে (yyyy-mm-dd), যাতে Sheets তারিখ বদলে না দেয়।
- "Categories" ট্যাব: Username | ID | Name | Type | Icon | Color | Order | Archived | UpdatedAt
- "Accounts" ট্যাব: Username | ID | Name | Icon | Currency | InitialBalance | IncludeInTotal | Order | Archived | UpdatedAt
- "Site" ট্যাব (Key | Value): SiteName, Announcement, DefaultCurrency, DefaultCategories(JSON), DefaultAccounts(JSON)
- "Log" ট্যাব: Time | Username | Action | Details (লগইন, অ্যাডমিনের কাজ ইত্যাদি)
- setup() ফাংশন সব ট্যাব আর হেডার বানাবে, প্রথম অ্যাডমিন সারি বসাবে, আর একটা "TATFT" কাস্টম মেনু দেবে।
- নতুন ইউজার প্রথমবার লগইন করলে তার ট্যাব নিজে থেকে তৈরি হবে, আর Site-এর ডিফল্ট ক্যাটাগরি ও অ্যাকাউন্ট বসবে।

## ৩. ব্যাকএন্ড অ্যাকশন (Code.gs)
- পাবলিক: ping, login → {token, user}। টোকেন রাখবে Script Properties-এ, মেয়াদ ৩০ দিন। লগইনে
  rate-limit থাকবে (১০ মিনিটে ৫ বার ভুল হলে ব্লক)।
- ইউজার (টোকেন লাগবে): logout, bootstrap (user, settings, site, categories, accounts, entries),
  sync {ops:[{op:"upsert"|"remove", collection:"entries"|"categories"|"accounts", items|ids}]},
  saveSettings, changePassword, importData {data, mode:"replace"|"merge"}, clearData।
- অ্যাডমিন (শুধু সারি-২-এর ইউজার): adminStats, adminUsers, adminSaveUser (নতুন ইউজার / নাম /
  পাসওয়ার্ড রিসেট / চালু-বন্ধ), adminDeleteUser (চাইলে ট্যাবসহ), adminUserData, adminSync (যেকোনো
  ইউজারের এন্ট্রি এডিট), adminSite, adminSaveSite, adminLog।
- প্রতিটা লেখার কাজ LockService দিয়ে লক করবে। প্রতিটা রিকোয়েস্টে টোকেন আর Active স্ট্যাটাস যাচাই করবে।
  একজন ইউজার শুধু নিজের ট্যাব আর নিজের Username-এর সারি ছুঁতে পারবে।
- doGet শুধু একটা health-check JSON ফেরত দেবে।

## ৪. সিঙ্ক ও অফলাইন
- লগইনের পর ডেটা localStorage-এ ক্যাশ করবে, তাই অ্যাপ খুললেই দেখা যাবে। পরে সার্ভার থেকে bootstrap করবে।
- প্রতিটা পরিবর্তন সাথে সাথে UI-তে দেখাবে (optimistic) আর একটা queue-তে জমা রাখবে। ৬০০ms debounce
  দিয়ে sync অ্যাকশনে ব্যাচ আকারে পাঠাবে। নেট না থাকলে queue জমে থাকবে, অনলাইন হলে নিজে থেকে পাঠাবে।
- হেডারে সিঙ্ক স্ট্যাটাস দেখাবে (Synced / Syncing / Offline · N pending), আর একটা "Synchronize now" বাটন থাকবে।
- কেউ সরাসরি শিটে এডিট করলেও পরের bootstrap-এ অ্যাপে চলে আসবে (শিটই আসল ডেটার উৎস)।

## ৫. ইউজার অ্যাপের ফিচার (index.html)
- মোবাইল-ফার্স্ট লেআউট, সবুজ থিম, Dark theme।
- হোম চার্ট ভিউ: SVG ডোনাট (কোনো লাইব্রেরি ছাড়া), চারপাশে ক্যাটাগরি বাবলে ইমোজি আর %, মাঝখানে আয়/খরচ/ক্যারি-ওভার।
  বাবলে চাপলে ওই ক্যাটাগরি বাছাই করা অবস্থায় খরচ যোগের ফর্ম খুলবে।
- পিরিয়ড: Day/Week/Month/Year/All/Interval/Choose date; ← → বাটন আর সোয়াইপ দিয়ে বদলানো যাবে;
  First day of week আর First day of month সেটিং মানবে।
- Balance বাটন: চার্ট ভিউ ↔ লিস্ট ভিউ। লিস্ট ভিউতে ক্যাটাগরি গ্রুপ, সংখ্যার ব্যাজ, খুললে এন্ট্রি, চাপলে এডিট।
- − / + বাটন → এন্ট্রি ফর্ম: ক্যালকুলেটর কীপ্যাড (+ − × ÷ =), ক্যাটাগরি গ্রিড, অ্যাকাউন্ট, তারিখ, নোট,
  Recurring (none/daily/weekly/monthly/yearly), ডিলিট।
- Transfer: from → to অ্যাকাউন্ট, পরিমাণ, তারিখ, নোট (আয়/খরচের হিসাবে ধরবে না)।
- বাম ড্রয়ার: অ্যাকাউন্ট ফিল্টার আর পিরিয়ড। ডান ড্রয়ার: Categories, Accounts, Currencies, Settings, (অ্যাডমিন হলে) Admin CMS, Logout।
- সার্চ: নোট, ক্যাটাগরি, অ্যাকাউন্ট বা পরিমাণ দিয়ে সব এন্ট্রিতে খুঁজবে।
- Categories: খরচ/আয় ট্যাব, যোগ/এডিট/ডিলিট, ইমোজি আইকন পিকার, রং।
- Accounts: ব্যালান্স সহ লিস্ট, যোগ/এডিট (নাম, আইকন, কারেন্সি, শুরুর ব্যালান্স, মোট হিসাবে ধরবে কি না)।
- Currencies: মূল কারেন্সি আর অতিরিক্ত কারেন্সির রেট। মোট হিসাব মূল কারেন্সিতে বদলে দেখাবে।
- Settings: Budget mode (মাসিক বাজেট, ব্যালান্সের জায়গায় "বাজেট বাকি" দেখাবে), Carry over, Future recurring records,
  Dark theme, Language (English/বাংলা), First day of week/month, Passcode (৪ ডিজিটের লোকাল PIN, হ্যাশ করে রাখবে),
  Export CSV, Backup JSON, Restore JSON, Clear data, Change password, Sync now।
- Recurring এন্ট্রি ক্লায়েন্টে ভার্চুয়াল occurrence হিসেবে দেখাবে। Future recurring বন্ধ থাকলে আজকের পরেরগুলো দেখাবে না।
- Carry over: পিরিয়ডের আগের সব নিট ব্যালান্স (আর অ্যাকাউন্টের শুরুর ব্যালান্স) ক্যারি-ওভার হিসেবে যোগ হবে।

## ৬. অ্যাডমিন CMS (admin.html)
- শুধু সারি-২-এর অ্যাডমিন লগইন করতে পারবে।
- Dashboard: মোট ইউজার, চালু ইউজার, মোট এন্ট্রি, সবার মোট আয়/খরচ, প্রতি ইউজারের সারাংশ টেবিল।
- Users: নতুন ইউজার, নাম বদল, পাসওয়ার্ড রিসেট, চালু/বন্ধ, ডিলিট (চাইলে ট্যাবসহ)। অ্যাডমিন নিজেকে বন্ধ বা ডিলিট করতে পারবে না।
- User data: যেকোনো ইউজারের এন্ট্রি দেখা, খোঁজা, এডিট, ডিলিট; ক্যাটাগরি ও অ্যাকাউন্ট দেখা; CSV export।
- Site settings: সাইটের নাম, ঘোষণা (সব ইউজারের অ্যাপে ব্যানার হিসেবে দেখাবে), ডিফল্ট কারেন্সি, ডিফল্ট ক্যাটাগরি/অ্যাকাউন্ট (JSON)।
- Activity log: শেষ ২০০টা কাজ।

## ৭. যা জমা দিতে হবে
- ফাইল: index.html, admin.html, css/style.css, js/config.js, js/api.js (remote + demo), js/app.js, js/admin.js,
  apps-script/Code.gs, README.md (বাংলায় ধাপে ধাপে সেটআপ: শিট বানানো → Apps Script → setup() চালানো →
  Deploy → URL config.js-এ বসানো → GitHub-এ পুশ)।
- নিরাপত্তা: পাসওয়ার্ড কখনো ক্লায়েন্টে সেভ করবে না, শুধু টোকেন। innerHTML-এ ইউজারের লেখা বসানোর আগে escape করবে।
  কোনো API key ফ্রন্টএন্ডে রাখবে না।
- কোড পরিষ্কার আর কমেন্ট করা থাকবে, কোনো বাইরের লাইব্রেরি লাগবে না।
```

---

## অংশ ৩: পরে যোগ করার জন্য কিছু প্রম্পট

- "PWA বানাও: manifest আর service worker যোগ করো, যাতে ফোনে অ্যাপের মতো ইনস্টল করা যায় আর অফলাইনে খোলে।"
- "প্রতিটা ক্যাটাগরির জন্য মাসিক বাজেট লিমিট আর ৮০% পার হলে সতর্কবার্তা যোগ করো।"
- "রিপোর্ট পেজ: ১২ মাসের আয়-খরচের বার চার্ট আর ক্যাটাগরির ট্রেন্ড।"
