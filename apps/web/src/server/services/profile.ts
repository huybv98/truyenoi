import { nameError } from '@truyenoi/api/account'
import { authorLabel, authorNameError, parseAuthorLabel } from '@truyenoi/api/author-name'
import type { Me, ProfileInput, StoryAuthor } from '@truyenoi/api/types'
import { AVATAR_SIZE } from '@truyenoi/api/upload'
import { getRepo } from '@/server/repo'
import { invalid, requireSession, requireUser } from './shared'
import { verifyNewKeys } from './uploads'

// "Sửa hồ sơ" on the Tôi screen. The display name is the account's; pen names already on stories stay as they were published.
// A new avatar is measured like a cover and must be the 256px square the browser makes; the user pays nothing for it (no quota).
export async function updateProfile(viewer: Me | null, input: ProfileInput): Promise<Me> {
  const me = requireSession(viewer)
  const user = await requireUser(me.id)
  const name = input.name?.trim()
  const nameErr = name !== undefined && nameError(name)
  const authorErr = input.author && authorNameError(input.author)
  if (nameErr || authorErr) throw invalid({ ...(nameErr && { name: nameErr }), ...(authorErr && { author: authorErr }) })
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
  await getRepo().updateProfile(user.id, { name, avatarKey: key === stored?.avatarKey ? undefined : key, authorName: input.author && authorLabel(input.author) })
  const after = (await getRepo().findUser(user.id))!
  // The role stays the session's, as everywhere else (getViewer).
  return { ...me, name: after.name, avatarUrl: after.avatarUrl, showAdult: after.showAdult, readerSettings: after.readerSettings }
}

// The author new stories start from; null until the account sets one.
export async function getSavedAuthor(viewer: Me | null): Promise<StoryAuthor | null> {
  const name = (await getRepo().findUser(requireSession(viewer).id))?.authorName
  return name ? parseAuthorLabel(name) : null
}
