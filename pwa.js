/* Only in the installable version: keeps the game on the phone, offers to install it, and says when a new version is ready. The title screen draws the buttons. */
(() => {
  const A = window.bellApp = { note: '', canInstall: false, canUpdate: false, install() { if (!ask) return; const a = ask; ask = null; set({ canInstall: false }); a.prompt(); }, update() { if (!reg || !reg.waiting) return; wanted = true; reg.waiting.postMessage('use the new version'); } };
  let ask = null, reg = null, wanted = false; const set = o => { Object.assign(A, o); const ui = window.G && window.G.uiRef; if (ui && ui.open === 'title') ui.title(); };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; set({ canInstall: true }); }); addEventListener('appinstalled', () => { ask = null; set({ canInstall: false }); });
  // The phone's back button closes the open screen, or pauses the fight, before it leaves the game.
  const atTitle = () => !window.G || !G.uiRef || G.uiRef.open === 'title'; let held = !!(history.state && history.state.bell); addEventListener('pointerup', () => setTimeout(() => { if (!held && !atTitle()) { history.pushState({ bell: 1 }, ''); held = true; } }, 400)); addEventListener('popstate', () => { held = false; if (!atTitle()) G.uiRef.back(); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});   // asks that the save is not cleared when space runs low
  const SW = navigator.serviceWorker, LATER = 'Not stored for offline play yet. Open it again on a good connection.'; if (!SW) return; const first = !SW.controller;
  if (first) A.note = 'Storing the game for offline play'; SW.addEventListener('controllerchange', () => { if (wanted) location.reload(); });
  SW.register('sw.js', { scope: './', updateViaCache: 'none' }).then(r => {
    reg = r; const offer = () => { if (r.waiting && SW.controller) set({ canUpdate: true }); }, follow = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed') offer(); if (w.state === 'activated' && first) set({ note: 'Ready to play offline' }); if (w.state === 'redundant' && first && !r.active) set({ note: LATER }); });
    if (r.active && first && !r.installing) set({ note: 'Ready to play offline' }); offer(); follow(r.installing); r.addEventListener('updatefound', () => follow(r.installing)); document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => { if (first) set({ note: LATER }); });
})();
