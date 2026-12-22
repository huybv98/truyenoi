// Makes the site installable (spec 2026-12-13-pwa-18) and shows push notifications (spec 2026-12-22-thong-bao-day-email).
// No fetch handler and no cache, so every request still goes to the network exactly as without a service worker.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

// Browsers revoke push from a site that receives a message and shows nothing, so a bad payload still shows a general notice.
self.addEventListener('push', (event) => {
  let p = null
  try { p = event.data ? event.data.json() : null } catch { /* not JSON */ }
  const { id, body, href, tag } = p ?? {}
  event.waitUntil(self.registration.showNotification('Truyện Ơi', {
    body: body ?? 'Bạn có thông báo mới từ Truyện Ơi.', tag, icon: '/icons/icon-192.png', data: { id, href },
  }))
})

// Own pages only; anything else opens the notifications page.
function targetOf(href) {
  let url = null
  // Not URL.canParse: push works from iOS 16.4, and Safari 16 does not have it.
  try { url = typeof href === 'string' ? new URL(href, self.location.origin) : null } catch { /* not an address */ }
  return url && url.origin === self.location.origin ? url.href : `${self.location.origin}/thong-bao`
}

async function openPage(url) {
  const [open] = await self.clients.matchAll({ type: 'window' })
  if (open) {
    // Rejects for a tab this worker does not control yet.
    try { return await (await open.navigate(url)).focus() } catch { /* open a new one */ }
  }
  return self.clients.openWindow(url)
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { id, href } = event.notification.data ?? {}
  // Marking read is a nicety; the page opens whether or not it works.
  const read = id ? fetch(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`, { method: 'PUT' }).catch(() => {}) : null
  event.waitUntil(Promise.all([read, openPage(targetOf(href))]))
})
