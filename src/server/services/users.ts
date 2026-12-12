import type { AdminUser } from '@/lib/api/types'
import { getRepo } from '@/server/repo'
import { notFound } from './shared'

// Bootstraps the first admin (pnpm admin:grant); every later role change goes through PATCH /admin/users/{id}.
export async function grantAdmin(email: string): Promise<AdminUser> {
  const repo = getRepo()
  // Better Auth stores emails lowercased.
  const found = await repo.findUserByEmail(email.trim().toLowerCase())
  const updated = found && (await repo.updateUser(found.id, { role: 'admin' }))
  if (!updated) throw notFound('Không tìm thấy người dùng')
  return updated
}
