import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'

// ios-install: Safari on iPhone and iPad offers push only to a site opened from the home screen.
export type PushState = 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on'

// Which account turned push on in this browser, so another account signing in here does not inherit it.
const OWNER_KEY = 'push-user'
const API = '/api/v1/me/push'

// iPadOS reports itself as a Mac; a Mac has no touch screen.
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isSupported = () => 'serviceWorker' in navigator && Boolean(window.PushManager) && Boolean(window.Notification)
const manager = async () => (await navigator.serviceWorker.ready).pushManager

// Storage can be blocked; push then works but is not re-tied to the next session.
const owner = {
  get: () => { try { return localStorage.getItem(OWNER_KEY) } catch { return null } },
  set: (id: string) => { try { localStorage.setItem(OWNER_KEY, id) } catch {} },
  clear: () => { try { localStorage.removeItem(OWNER_KEY) } catch {} },
}

const register = (sub: PushSubscription) => apiFetch(API, z.undefined(), { method: 'PUT', body: JSON.stringify(sub.toJSON()) })

// The server is told first, while the endpoint is still known. If that fails the browser side still ends, and the push service
// answers "gone" to the next send, which makes the server drop the row.
async function drop(sub: PushSubscription): Promise<void> {
  await apiFetch(API, z.undefined(), { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {})
  await sub.unsubscribe()
  owner.clear()
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(base64url.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
}

// Push services refuse messages signed with any other key, so after the server's key changes the old subscription is dead.
// Browsers that do not tell the key get the benefit of the doubt.
function madeWith(sub: PushSubscription, publicKey: string): boolean {
  const key = sub.options?.applicationServerKey
  return !key || new Uint8Array(key).join() === keyBytes(publicKey).join()
}

export async function readPushState(publicKey: string, userId: string): Promise<PushState> {
  if (isIos() && !matchMedia('(display-mode: standalone)').matches) return 'ios-install'
  if (!isSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted' || owner.get() !== userId) return 'off'
  const sub = await (await manager()).getSubscription()
  return sub && madeWith(sub, publicKey) ? 'on' : 'off'
}

// Call from a click: browsers show the permission prompt only on a user gesture.
export async function enablePush(publicKey: string, userId: string): Promise<PushState> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off'
  const pm = await manager()
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }
  const sub = await pm.subscribe(options).catch(async (e: unknown) => {
    // A subscription made with an older server key blocks a new one until it is removed.
    const old = await pm.getSubscription()
    if (!old) throw e
    await old.unsubscribe()
    return pm.subscribe(options)
  })
  try {
    await register(sub)
  } catch (e) {
    await sub.unsubscribe()
    throw e
  }
  owner.set(userId)
  return 'on'
}

export async function disablePush(): Promise<void> {
  const sub = await (await manager()).getSubscription()
  if (sub) await drop(sub)
}

// Module state lasts one page load; signing in and out both reload the page, so a new session always syncs again.
let synced: string | null = null

// Ties this browser's subscription to the current session (the server dropped it with the last one), or ends it when a
// different account is signed in. Silent: the user did not ask for anything here.
export async function syncPush(userId: string): Promise<void> {
  if (synced === userId || owner.get() === null || !isSupported()) return
  synced = userId
  try {
    const sub = await (await manager()).getSubscription()
    if (!sub) return
    if (owner.get() === userId) await register(sub)
    else await drop(sub)
  } catch {}
}
