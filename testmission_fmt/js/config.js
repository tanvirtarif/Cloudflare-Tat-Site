/**
 * TestMission DU B Final Model Test (ProjectConsistency × Finishers byTanvirTarif)
 * Configuration
 *
 * আপনার Google Apps Script Web App Deploy করার পর প্রাপ্ত URL-টি নিচের API_URL-এ বসিয়ে দিন।
 * উদাহরণ:
 *   API_URL: 'https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxx/exec'
 *
 * খালি ('') রাখলে ওয়েবসাইটটি লোকাল ডেমো মোডে চলবে যাতে আপনি সব ফিচার আগে টেস্ট করতে পারেন।
 */
window.TM_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxemRJuSKhBVXAvqmbbdrVYAIP2dwE_aRpJ3lWho-aCPeEY3gzQCAcg4E-9pj4HozEv/exec',
  MAX_UPLOAD_MB: 15,
  // TestMission মডেল টেস্ট পোর্টাল (/testmission) — একই আইডি-পাসওয়ার্ড হলে দুই পোর্টালে একসাথে লগইন/লগআউট
  TESTMISSION: {
    API_URL: 'https://script.google.com/macros/s/AKfycbzogFC2qzfhTB9h9lN4ZJuyAavzYK1rGv69Xned1mTddsZ1-jxUPyFgsdJQj8YpHRkQvA/exec',
    SESSION_KEY: 'tm_session_v3',
    DRAFT_KEY: 'tm_draft_v3'
  },
  STORAGE_KEYS: {
    SESSION: 'tm_du_b_session_v3',
    DEMO_DB: 'tm_du_b_demo_db_v3',
    API_OVERRIDE: 'tm_du_b_api_override_v1'
  }
};
