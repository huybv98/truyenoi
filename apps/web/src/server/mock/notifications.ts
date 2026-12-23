import type { Notification } from '@truyenoi/api/types'

// Seed rows, shared by every mock user; per-user read state lives in the mock repo. scripts/seed.ts inserts them for the backend too.
export const mockNotifications: Notification[] = [
  { id: 'n1', kind: 'new_chapter', text: 'Mùa Hạ Năm Ấy vừa có chương 120.', href: '/truyen/mua-ha-nam-ay/chuong/120', read: false, createdAt: '2026-12-10T07:30:00Z' },
  { id: 'n2', kind: 'reply', text: 'Một độc giả đã trả lời bình luận của bạn ở Mùa Hạ Năm Ấy.', href: '/truyen/mua-ha-nam-ay/binh-luan', read: false, createdAt: '2026-12-09T20:15:00Z' },
  { id: 'n3', kind: 'new_chapter', text: 'Thành Phố Không Ngủ vừa có chương 230.', href: '/truyen/thanh-pho-khong-ngu/chuong/230', read: true, createdAt: '2026-12-08T09:00:00Z' },
  { id: 'n4', kind: 'system', text: 'Chào mừng bạn đến với Truyện Ơi. Theo dõi truyện để nhận báo chương mới.', href: '/kham-pha', read: true, createdAt: '2026-12-01T00:00:00Z' },
]
