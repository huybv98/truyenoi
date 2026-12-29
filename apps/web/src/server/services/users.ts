import type { AdminUser, Me, ReaderSettings } from '@truyenoi/api/types'
import { getRepo } from '@/server/repo'
import { notFound, requireSession } from './shared'

// Bootstraps the first admin (pnpm admin:grant); every later role change goes through PATCH /admin/users/{id}.
export async function grantAdmin(email: string): Promise<AdminUser> {
  const repo = getRepo()
  // Better Auth stores emails lowercased.
  const found = await repo.findUserByEmail(email.trim().toLowerCase())
  const updated = found && (await repo.updateUser(found.id, { role: 'admin' }))
  if (!updated) throw notFound('Không tìm thấy người dùng')
  if (updated.bannedAt) console.warn('This account is banned and still cannot sign in. Another admin has to lift the ban in /quan-tri.')
  return updated
}

// "Hiện truyện 18+" (spec 2026-12-13-pwa-18). No age check beyond the user's own confirmation, which the UI asks for.
export async function setShowAdult(viewer: Me | null, on: boolean): Promise<{ showAdult: boolean }> {
  const me = requireSession(viewer)
  await getRepo().setShowAdult(me.id, on)
  return { showAdult: on }
}

// Last write wins by the device's edit time (spec 2026-12-13-dong-bo-cai-dat-doc). A time ahead of the server is pulled back to now,
// so a device whose clock runs fast cannot lock every other device out.
// shortcut: a device whose clock runs slow can still lose a newer edit; move to server-assigned versions if that shows up.
export async function saveReaderSettings(viewer: Me | null, s: ReaderSettings): Promise<ReaderSettings> {
  const me = requireSession(viewer)
  const at = (t: string) => new Date(Math.min(Date.parse(t), Date.now())).toISOString()
  return getRepo().saveReaderSettings(me.id, {
    ...s, updatedAt: at(s.updatedAt),
    ...(s.textUpdatedAt !== undefined && { textUpdatedAt: at(s.textUpdatedAt) }),
    ...(s.comicUpdatedAt !== undefined && { comicUpdatedAt: at(s.comicUpdatedAt) }),
  })
}
