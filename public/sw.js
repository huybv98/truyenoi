// Installability only (spec 2026-12-13-pwa-18): no fetch handler and no cache, so every request still goes to the network
// exactly as without a service worker. Offline reading is P2.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
