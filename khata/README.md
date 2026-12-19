# খাতা · Khata

DailyHisab-এর সব ফিচার, কিন্তু ডাটা থাকে **Supabase**-এ (Google Sheet/Apps Script নেই) আর ডিজাইন সাদামাটা ও মিনিমাল।
লাইভ: https://khata.tanvirtarif.com · অ্যাডমিন: https://khata.tanvirtarif.com/admin.html

## কীভাবে কাজ করে
- `js/api.js` — DailyHisab-এর app.js যে কাজগুলো চায় (login, bootstrap, sync, import, admin…) সেগুলো Supabase দিয়ে করে। কোনো SDK নেই, শুধু fetch।
- `js/config.js` — Supabase URL আর **publishable key**। এ দুটো প্রকাশ্য হওয়ার জন্যই বানানো; গোপন কোনো চাবি সাইটে নেই।
- লগইন: ইউজারনেম + পাসওয়ার্ড। ভেতরে Supabase Auth-এ ইমেইল হিসেবে `ইউজারনেম@khata.tanvirtarif.com` রাখা হয় (কোনো মেইল যায় না)।
- নিরাপত্তা: সব টেবিলে Row Level Security। প্রত্যেক ইউজার শুধু নিজের সারি দেখে/বদলায়; অ্যাডমিন সব দেখে। প্রোফাইল ছাড়া কোনো লগইন (যেমন কেউ নিজে সাইন-আপ করলে) কিছুই পড়তে-লিখতে পারে না।
- ইউজার বানানো/বন্ধ/মোছা/পাসওয়ার্ড রিসেট: শুধু `kh-admin` edge function (service role কী শুধু Supabase-এর ভেতরে)।
- প্রথমবার: লগইন পেজেই "অ্যাডমিন অ্যাকাউন্ট বানান" ফর্ম আসে; একবার বানালে আর আসে না (ডাটাবেইজে একজনই অ্যাডমিন থাকতে পারে)।

## Supabase
- প্রজেক্ট: "TanvirTarif's Project" (ফ্রি প্ল্যান)। টেবিল: `kh_profiles`, `kh_categories`, `kh_accounts`, `kh_entries`, `kh_site`, `kh_log`।
- পুরো স্কিমা: [supabase/schema.sql](supabase/schema.sql), edge function: [supabase/functions/kh-admin/index.ts](supabase/functions/kh-admin/index.ts)।
- Table Editor-এ `kh_entries` খুললে সব এন্ট্রি দেখা ও বদলানো যায়।
- ফ্রি প্রজেক্ট এক সপ্তাহ চুপচাপ থাকলে থেমে যায়। এজন্য Cloudflare Worker `khata-keepalive` প্রতিদিন একবার `kh_ping` ডাকে।

## DailyHisab থেকে ডাটা আনা
DailyHisab-এ সেটিংস → ব্যাকআপ (JSON) নামান, তারপর খাতায় সেটিংস → রিস্টোর দিয়ে সেই ফাইল দিন।
