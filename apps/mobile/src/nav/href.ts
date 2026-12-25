import { router, type Href } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { onSignOut } from '@/api/auth'
import { API_URL } from '@/api/url'

const TABS = ['/', '/truyen-tranh', '/truyen-audio', '/tu-truyen', '/toi']
/** The other screens in app/(app). Keep it in step with that folder: what is not here opens the web page. */
const SCREENS = /^\/(kham-pha|thong-bao|toi\/(ho-so|da-chan|xoa-tai-khoan)|truyen\/[\w-]+(\/(binh-luan|danh-gia)|\/(chuong|nghe)\/\d+)?)$/

const HOSTILE = /^(?!\/)|^\/\/|[\\\u0000-\u001f\u007f-\u009f]/

/**
 * Where a link from the server goes: a screen of this app, a page of our own site, or nowhere (null).
 * Not trusted: only a plain path passes, so no link can leave our origin or climb out of its folder.
 */
export function resolveHref(href: string): { kind: 'app'; path: string } | { kind: 'web'; url: string } | null {
  const path = href.split(/[?#]/, 1)[0]
  let plain: string
  try { plain = decodeURIComponent(path) } catch { return null }
  if (HOSTILE.test(href) || HOSTILE.test(plain) || plain.split('/').some((part) => part === '.' || part === '..')) return null
  return TABS.includes(path) || SCREENS.test(path) ? { kind: 'app', path: href } : { kind: 'web', url: API_URL + href }
}

let last = { href: '', at: 0 }
// The next person's first tap is not this one's second.
onSignOut(() => { last = { href: '', at: 0 } })

/**
 * Opens a link from the server, on the right screen or in the browser; a link that is not ours does nothing.
 * With 'replace' the new screen takes the place of the open one, so that going back skips that one. 'dismissTo' does the
 * same, but goes back to that screen if it is open below.
 */
export function openHref(href: string, how: 'push' | 'replace' | 'dismissTo' = 'push'): void {
  const to = resolveHref(href)
  if (!to) return
  // A quick double tap must not open it twice: each load of a chapter counts as a read.
  const now = Date.now()
  if (href === last.href && Math.abs(now - last.at) < 500) return
  last = { href, at: now }
  if (to.kind === 'web') void openBrowserAsync(to.url).catch(() => {})
  // The tabs are there already, below the open screen: go back to them instead of putting a second set on top.
  else if (TABS.includes(to.path.split(/[?#]/, 1)[0])) router.dismissTo(to.path as Href)
  else router[how](to.path as Href)
}
