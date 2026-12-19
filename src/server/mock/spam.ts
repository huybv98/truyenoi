import type { Repo } from '@/server/repo'
import { st } from './state'

export const spamMethods: Pick<Repo, 'recentUserTexts'> = {
  async recentUserTexts(userId, since) {
    return [
      ...st().comments.filter((c) => c.user.id === userId && c.createdAt >= since).map((c) => ({ kind: 'comment' as const, storyId: c.storyId, body: c.body })),
      ...st().reviews.filter((r) => r.user.id === userId && r.updatedAt >= since && r.body !== '').map((r) => ({ kind: 'review' as const, storyId: r.storyId, body: r.body })),
    ]
  },
}
