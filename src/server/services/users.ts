import type { AdminUser, Me } from '@/lib/api/types'
import { getRepo } from '@/server/repo'
import { notFound, requireSession } from './shared'

// Bootstraps the first admin (pnpm admin:grant); every later role change goes through PATCH /admin/users/{id}.
export async function grantAdmin(email: string): Promise<AdminUser> {
  const repo = getRepo()
  // Better Auth stores emails lowercased.
  const found = await repo.findUserByEmail(email.trim().toLowerCase())
  const updated = found && (await repo.updateUser(found.id, { role: 'admin' }))
  if (!updated) throw notFound('Không tìm thấy người dùng')
  return updated
}

// "Hiện truyện 18+" (spec 2026-12-13-pwa-18). No age check beyond the user's own confirmation, which the UI asks for.
export async function setShowAdult(viewer: Me | null, on: boolean): Promise<{ showAdult: boolean }> {
  const me = requireSession(viewer)
  await getRepo().setShowAdult(me.id, on)
  return { showAdult: on }
}
