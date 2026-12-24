import type { StoryDetail } from './types'

export const REVIEW_MAX = 2000

/**
 * What stands where a person's own review will be: the button to write one, the hint to read first, or nothing.
 * Guests get the button too, which leads them to sign in.
 */
export function reviewPrompt(viewer: StoryDetail['viewer']): 'write' | 'read-first' | null {
  if (!viewer || viewer.canReview) return 'write'
  // The owner can never rate their own story, so reading a chapter would not help them.
  return !viewer.isOwner && viewer.readChapter === null && viewer.listenChapter === null ? 'read-first' : null
}
