import type { Notification } from '@truyenoi/api/types'

// storyVisible: href opens a story that still exists and is not 18+. Only then may its title leave the site.
export interface NoticeSource { kind: Notification['kind']; text: string; href: string; storyVisible: boolean }

const GENERIC: Record<Notification['kind'], string> = {
  new_chapter: 'Truyện bạn theo dõi vừa có chương mới.',
  reply: 'Có người trả lời bình luận của bạn.',
  system: 'Bạn có thông báo mới từ Truyện Ơi.',
}

// What push and email may show: a lock screen or an inbox can be seen by others. A story's slug is its title, so where others
// can read the link (an email prints it; Expo, Google and Apple see a push to the app) a hidden story links to the
// notifications page instead.
export function noticeText(n: NoticeSource): { text: string; publicHref: string } {
  return n.storyVisible ? { text: n.text, publicHref: n.href } : { text: GENERIC[n.kind], publicHref: '/thong-bao' }
}
