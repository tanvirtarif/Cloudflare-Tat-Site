/* temporary design preview only: give the demo backend a session for the sample user before app.js boots */
(function () {
  if (localStorage.getItem('pv_token') && localStorage.getItem('dh_user')) return;
  // seed by touching an action that runs seedDb synchronously inside the demo store
  var db = null;
  try { db = JSON.parse(localStorage.getItem('pv_demo_db')); } catch (e) {}
  if (!db) {
    // demo backend seeds lazily; call a sync seed through ping and reload once it is stored
    window.DH_API.call('ping').then(function () { location.reload(); });
    throw new Error('seeding preview');
  }
  db.sessions['pvtok'] = 'demo';
  localStorage.setItem('pv_demo_db', JSON.stringify(db));
  localStorage.setItem('pv_token', 'pvtok');
  localStorage.setItem('dh_user', 'demo');
})();
