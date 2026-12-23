import { AppError } from '@truyenoi/api/errors'
import { getRepo } from '@/server/repo'

const WINDOW_MS = 10 * 60_000
const MAX_LINKS = 2
// One match per link: "https://www.x" is a single link, not two.
const LINK = /\b(?:https?:\/\/|www\.)\S+/gi

const refuse = (message: string) => new AppError('VALIDATION_ERROR', 400, message, { body: message })

// Anti-spam for comments and review texts (spec 2026-12-19 D2). `body` is already trimmed. reviewStoryId: the story whose
// review is being saved, so keeping the same text while changing the stars is not a repeat.
export async function assertNotSpam(userId: string, body: string, reviewStoryId?: string): Promise<void> {
  if ((body.match(LINK) ?? []).length > MAX_LINKS) throw refuse(`Nội dung có quá nhiều đường link (tối đa ${MAX_LINKS})`)
  const since = new Date(Date.now() - WINDOW_MS).toISOString()
  const recent = await getRepo().recentUserTexts(userId, since)
  if (recent.some((t) => t.body === body && !(t.kind === 'review' && t.storyId === reviewStoryId))) throw refuse('Bạn vừa gửi nội dung này, hãy viết nội dung khác')
}
