# TestMission DU B Final Model Test — সেটআপ গাইড
**(ProjectConsistency × Finishers byTanvirTarif)**

এই পোর্টালটি সম্পূর্ণ **Google Sheets + Google Drive (অটো MCQ ও Written ফোল্ডার) + Google Apps Script** দিয়ে চলে — কোনো পেইড সার্ভার লাগে না।

---

## ধাপ ১: Google Sheet ও Apps Script সেটআপ

1. নতুন একটি **Google Sheet** তৈরি করুন (যেমন: `TestMission DU B Database`)।
2. মেনু থেকে **Extensions → Apps Script** ওপেন করুন।
3. [Code.gs](google-apps-script/Code.gs) ফাইলের সম্পূর্ণ কোড কপি করে Apps Script এডিটরে পেস্ট ও **Save (Ctrl + S)** করুন।
4. ফাংশন ড্রপডাউন থেকে **`setupSheets`** সিলেক্ট করে **Run** দিন এবং Google Sheets + Google Drive পারমিশন **Allow** করুন।
   - এতে `Users`, `Tests` (ডিসেম্বর ২০২৬-এর সম্পূর্ণ রুটিনসহ), `Submissions`, এবং `Settings` — এই ৪টি ট্যাব এবং আপনার Google Drive-এ `TestMission_DU_B_Submissions` মূল ফোল্ডার তৈরি হয়ে যাবে।
   - *(যদি আগে পুরনো `Tests` শিট তৈরি করে থাকেন, তাহলে **`resetRoutineTests`** ফাংশনটি একবার Run করলেই ডিসেম্বর ২০২৬-এর নতুন রুটিন বসে যাবে।)*
5. উপরের ডানদিক থেকে **Deploy → New deployment** (অথবা আগে ডিপ্লয় করা থাকলে **Manage deployments → Edit → New version → Deploy**) করুন:
   - **Select type:** `Web app`
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
6. প্রাপ্ত **Web app URL** কপি করে `js/config.js` ফাইলের `API_URL`-এ বসিয়ে দিন।

---

## ধাপ ২: উত্তরপত্রের আলাদা MCQ ও Written ফোল্ডার কীভাবে কাজ করে

শিক্ষার্থীরা ওয়েবসাইট থেকেই সরাসরি তাদের উত্তরপত্র আপলোড করতে পারবে। ফাইলগুলো স্বয়ংক্রিয়ভাবে আপনার Google Drive-এ এভাবে সেভ হবে:

```text
TestMission_DU_B_Submissions/     (অথবা সেটিংসে আপনার দেওয়া মূল Drive Folder)
├── FMT 01/
│   ├── MCQ/
│   │   └── 1001_তানভীর_FMT01_MCQ.pdf
│   └── Written/
│       └── 1001_তানভীর_FMT01_Written.pdf
├── FMT 02/
│   ├── MCQ/
│   └── Written/
...
```

- চাইলে এডমিন প্যানেলের **সেটিংস** ট্যাবে আপনার নিজস্ব যেকোনো Google Drive ফোল্ডারের লিংক বা ID বসাতে পারবেন।
- আবার চাইলে প্রতিটি মডেল টেস্ট এডিট করার সময় আলাদাভাবে কাস্টম `MCQ ফোল্ডার ID` ও `Written ফোল্ডার ID`ও দেওয়া যাবে।
- প্রতিটি সাবমিশনের সম্পূর্ণ লগ `Submissions` শিটে এবং এডমিন প্যানেলের **সাবমিশন ও ফোল্ডার** ট্যাবে সাথে সাথে দেখা যাবে।

---

## ধাপ ৩: প্রশ্নপত্রের সুরক্ষা ও ডুয়াল টাইমার নিয়ম

1. প্রতিটি পরীক্ষার (রুটিনের `DU IBA`, `FMT 01`–`FMT 10`, `DU A`, `DU B`) ওপর লাইভ কাউন্টডাউন চলতে থাকবে।
2. নির্ধারিত সময়ে (সকাল ১১:০০টায়) একই সাথে **৯০ মিনিটের মোট কাউন্টডাউন** (১১:০০ → ১২:৩০) এবং আলাদা **৪৫ মিনিটের MCQ কাউন্টডাউন** (১১:০০ → ১১:৪৫) শুরু হবে।
3. শিক্ষার্থী **MCQ পেপার আপলোড ও সাবমিট করার পরেই কেবল Written প্রশ্নপত্র আনলক হবে** (সার্ভার থেকেই Written PDF লিংক ততক্ষণ পর্যন্ত লুকানো থাকে)।
4. সকাল ১১:৪৫-এর পর MCQ আপলোড এবং দুপুর ১২:৪৫-এর পর Written PDF আপলোড স্বয়ংক্রিয়ভাবে বন্ধ হয়ে যাবে।
