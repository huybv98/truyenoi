import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Me, Role } from '@truyenoi/api/types'
import { getRepo, isMockMode } from '@/server/repo'

export const ROLE_COOKIE = 'mock_role'
const MOCK_USER_ID = 'u1'
export const COOKIE_ROLES = ['reader', 'author', 'mod', 'admin'] as const
export type MockRole = (typeof COOKIE_ROLES)[number]

// The role cookie is a mock-only login; outside mock mode it must never grant a role.
export async function getViewer(): Promise<Me | null> {
  if (!isMockMode()) return backendViewer()
  const raw = (await cookies()).get(ROLE_COOKIE)?.value
  const role = COOKIE_ROLES.find((r) => r === raw)
  if (!role) return null
  const user = await getRepo().findUser(MOCK_USER_ID)
  return user ? { id: user.id, name: user.name, email: user.email, avatarUrl: user.avatarUrl, role, showAdult: user.showAdult, readerSettings: user.readerSettings } : null
}

// Imported on demand so mock mode never loads Better Auth or reads backend env.
// The role and the ban are re-read every request, so an admin's change applies without signing out.
// disableRefresh: a Server Component cannot set the cookie, so the refresh is left to SessionRefresh in the browser.
async function backendViewer(): Promise<Me | null> {
  const { getAuth } = await import('@/server/auth')
  const s = await getAuth().api.getSession({ headers: await headers(), query: { disableRefresh: true } })
  const user = s && (await getRepo().findUser(s.user.id))
  return user && !user.bannedAt ? { id: user.id, name: user.name, email: user.email, avatarUrl: user.avatarUrl, role: user.role, showAdult: user.showAdult, readerSettings: user.readerSettings } : null
}

// Push devices hang on the session, so ending it stops them. Mock mode has no sessions; any constant will do.
export async function viewerSessionId(): Promise<string | null> {
  if (isMockMode()) return (await getViewer()) ? 'mock' : null
  const { getAuth } = await import('@/server/auth')
  return (await getAuth().api.getSession({ headers: await headers(), query: { disableRefresh: true } }))?.session.id ?? null
}

// Internal paths only. Backslash and control chars are rejected because browsers treat `/\` like `//`.
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/'
  if (next.includes('\\') || /[\u0000-\u001f\u007f]/.test(next)) return '/'
  try {
    return new URL(next, 'http://x').origin === 'http://x' ? next : '/'
  } catch {
    return '/'
  }
}

// Admin satisfies every role; other roles need an exact match.
export async function requireViewer(next: string, role: Role = 'reader'): Promise<Me> {
  const me = await getViewer()
  if (!me) redirect(`/dang-nhap?next=${encodeURIComponent(next)}`)
  if (role !== 'reader' && me.role !== role && me.role !== 'admin') redirect('/')
  return me
}
