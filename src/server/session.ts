import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Me, Role } from '@/lib/api/types'
import { getRepo, isMockMode } from '@/server/repo'

export const ROLE_COOKIE = 'mock_role'
const MOCK_USER_ID = 'u1'
export const COOKIE_ROLES = ['reader', 'author', 'admin'] as const
export type MockRole = (typeof COOKIE_ROLES)[number]

// The role cookie is a mock-only login; outside mock mode it must never grant a role.
export async function getViewer(): Promise<Me | null> {
  if (!isMockMode()) return null
  const raw = (await cookies()).get(ROLE_COOKIE)?.value
  const role = COOKIE_ROLES.find((r) => r === raw)
  if (!role) return null
  const user = await getRepo().findUser(MOCK_USER_ID)
  return user ? { id: user.id, name: user.name, email: user.email, avatarUrl: null, role } : null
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
