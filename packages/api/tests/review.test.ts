import { reviewPrompt } from '../src/review'
import type { StoryDetail } from '../src/types'

const viewer: NonNullable<StoryDetail['viewer']> = { following: false, readChapter: null, listenChapter: null, listenPositionSec: null, readOffset: null, readPage: null, review: null, canReview: false, isOwner: false }

it('reviewPrompt: khách và người được chấm thấy nút, chưa đọc chương nào thấy lời nhắc, tác giả không thấy gì', () => {
  expect(reviewPrompt(null)).toBe('write')
  expect(reviewPrompt({ ...viewer, readChapter: 1, canReview: true })).toBe('write')
  expect(reviewPrompt(viewer)).toBe('read-first')
  expect(reviewPrompt({ ...viewer, isOwner: true })).toBeNull()
  expect(reviewPrompt({ ...viewer, readChapter: 1, isOwner: true })).toBeNull()
  // Has read, and the server still refuses: "read a chapter first" would be wrong.
  expect(reviewPrompt({ ...viewer, listenChapter: 2 })).toBeNull()
})
