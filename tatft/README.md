# TATFT — Google Sheet-ভিত্তিক মানি ম্যানেজার

Monefy ধরনের ফিচার সহ একটা স্ট্যাটিক ওয়েব অ্যাপ। সব ডেটা থাকে আপনার নিজের Google Sheet-এ।

- লাইভ (ডেমো মোড): `https://tanvirtarif.com/tatft/`
- অ্যাডমিন CMS: `https://tanvirtarif.com/tatft/admin.html`
- যে প্রম্পট থেকে এটা বানানো: [PROMPT.md](PROMPT.md)

`js/config.js`-এ `apiUrl` ফাঁকা থাকলে অ্যাপ **Demo mode**-এ চলে। তখন ডেটা শুধু ওই ব্রাউজারে থাকে।
লগইন: `demo / demo123`, অ্যাডমিন: `admin / admin123`।

## ফাইল

| ফাইল | কাজ |
|---|---|
| `index.html`, `js/app.js` | ইউজার অ্যাপ: চার্ট, লিস্ট, এন্ট্রি, ট্রান্সফার, ক্যাটাগরি, অ্যাকাউন্ট, কারেন্সি, সেটিংস |
| `admin.html`, `js/admin.js` | অ্যাডমিন CMS: ড্যাশবোর্ড, ইউজার ম্যানেজমেন্ট, যেকোনো ইউজারের ডেটা এডিট, সাইট সেটিংস, লগ |
| `js/api.js` | ব্যাকএন্ডের সাথে যোগাযোগ (Apps Script, নয়তো localStorage ডেমো) |
| `js/config.js` | Apps Script Web App-এর URL |
| `apps-script/Code.gs` | Google Sheet-এর ব্যাকএন্ড |

## Google Sheet-এর সাথে যুক্ত করা (একবার করতে হবে)

1. [sheets.new](https://sheets.new) থেকে একটা নতুন Google Sheet খুলুন, নাম দিন যেমন `TATFT Data`।
2. মেনু থেকে **Extensions → Apps Script** খুলুন। `Code.gs`-এর সব লেখা মুছে [apps-script/Code.gs](apps-script/Code.gs)-এর পুরো কোড পেস্ট করে সেভ করুন।
3. উপরের ফাংশন লিস্ট থেকে `setup` বেছে **Run** চাপুন, তারপর অনুমতি দিন (Advanced → Go to project)।
   এতে `Users`, `Site`, `Categories`, `Accounts`, `Log` ট্যাব তৈরি হবে।
4. শিটে ফিরে **Users** ট্যাবের **B2** সেলে (অ্যাডমিনের পাসওয়ার্ড, শুরুতে `changeme`) নিজের পাসওয়ার্ড লিখুন। চাইলে A2-এর ইউজারনেমও বদলাতে পারেন।
   - **সারি ২ সবসময় অ্যাডমিন।** শুধু এই ইউজারই `admin.html`-এ ঢুকতে পারবেন।
   - নতুন ইউজার: Admin CMS থেকে যোগ করুন, অথবা শিটে নতুন সারিতে Username আর Password লিখুন।
   - শিটে সাধারণ টেক্সটে লেখা পাসওয়ার্ড প্রথম লগইনে নিজে থেকে হ্যাশ হয়ে যায়। মেনু **TATFT → Hash plain-text passwords** দিয়ে সাথে সাথেও করা যায়।
   - কাউকে বন্ধ করতে চাইলে **Active** কলামে `FALSE` লিখুন।
5. Apps Script-এ **Deploy → New deployment →** ধরন **Web app** বাছুন।
   - Execute as: **Me**
   - Who has access: **Anyone**

   তারপর **Deploy** চেপে `https://script.google.com/macros/s/…/exec` URL-টা কপি করুন।
6. `js/config.js`-এ URL বসান:
   ```js
   window.TATFT_CONFIG = { apiUrl: 'https://script.google.com/macros/s/XXXX/exec' };
   ```
7. GitHub-এ commit আর push করুন। কিছুক্ষণ পর সাইটে লগইন করলে ডেটা শিটে যেতে শুরু করবে।

> Code.gs বদলালে **Deploy → Manage deployments → Edit → Version: New version** দিয়ে আবার ডিপ্লয় করতে হবে। এতে URL একই থাকে।

## শিটের গঠন

- **Users**: Username | Password (হ্যাশ) | DisplayName | Active | Settings (JSON) | CreatedAt | LastLogin
- **প্রতি ইউজারের নিজের ট্যাব** (ট্যাবের নাম = ইউজারনেম): ID | Date | Type | Amount | Category | Account | ToAccount | Note | Recurring | CreatedAt | UpdatedAt
- **Categories** / **Accounts**: প্রতিটা সারিতে Username কলাম, তাই প্রত্যেকে শুধু নিজেরগুলো দেখে
- **Site**: SiteName, Announcement, DefaultCurrency, DefaultCategories, DefaultAccounts
- **Log**: লগইন আর অ্যাডমিনের কাজের রেকর্ড

শিটে সরাসরি কিছু এডিট করলে (যেমন কোনো Amount ঠিক করা) পরের সিঙ্কে অ্যাপে চলে আসে। শুধু ID কলাম বদলাবেন না।

## নিরাপত্তা

- Sheet প্রাইভেট থাকে। ব্রাউজার শুধু Apps Script URL-এর সাথে কথা বলে, আর Apps Script প্রতিটা রিকোয়েস্টে টোকেন যাচাই করে।
- পাসওয়ার্ড salt + গোপন pepper দিয়ে SHA-256 হ্যাশ করা থাকে। ব্রাউজারে শুধু ৩০ দিনের টোকেন থাকে।
- ১০ মিনিটে ৫ বার ভুল পাসওয়ার্ড দিলে সেই ইউজারনেম সাময়িক ব্লক হয়।
- অ্যাপের ভেতরের Passcode (PIN) শুধু ওই ডিভাইসের জন্য একটা লক।
- এটা ব্যক্তিগত বা ছোট দলের জন্য উপযুক্ত। অনেক ইউজার বা ব্যাংক-লেভেলের নিরাপত্তা লাগলে আসল ডাটাবেস ব্যবহার করুন।
