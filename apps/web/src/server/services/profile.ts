import type { Me, ProfileInput } from '@truyenoi/api/types'
import { AVATAR_SIZE } from '@/lib/upload'
import { getRepo } from '@/server/repo'
import { invalid, requireSession, requireUser } from './shared'
import { verifyNewKeys } from './uploads'

const NAME_MIN = 2
const NAME_MAX = 50

// "Sửa hồ sơ" on the Tôi screen. The display name is the account's; pen names already on stories stay as they were published.
// A new avatar is measured like a cover and must be the 256px square the browser makes; the user pays nothing for it (no quota).
export async function updateProfile(viewer: Me | null, input: ProfileInput): Promise<Me> {
  const me = requireSession(viewer)
  const user = await requireUser(me.id)
  const name = input.name?.trim()
  if (name !== undefined && (name.length < NAME_MIN || name.length > NAME_MAX)) throw invalid({ name: `Tên hiển thị dài ${NAME_MIN}–${NAME_MAX} ký tự` })
  const key = input.avatarKey
  const stored = await getRepo().findUser(user.id)
  if (key && key !== stored?.avatarKey) {
    const f = (await verifyNewKeys('avatar', [key], me.id, 'avatarKey')).get(key)
    if (f?.width !== AVATAR_SIZE || f.height !== AVATAR_SIZE) {
      // It can never be attached now, so cleanup may delete it right away.
      await getRepo().markUploads([key], 'orphaned')
      throw invalid({ avatarKey: `Ảnh đại diện phải là ảnh vuông ${AVATAR_SIZE}×${AVATAR_SIZE}` })
    }
  }
  await getRepo().updateProfile(user.id, { name, avatarKey: key === stored?.avatarKey ? undefined : key })
  const after = (await getRepo().findUser(user.id))!
  // The role stays the session's, as everywhere else (getViewer).
  return { ...me, name: after.name, avatarUrl: after.avatarUrl, showAdult: after.showAdult, readerSettings: after.readerSettings }
}
