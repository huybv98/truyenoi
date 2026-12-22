import { noticeText } from '@/lib/notice-text'

const href = '/truyen/mua-ha/chuong/3'
it('truyện thường: giữ nguyên chữ và link', () => {
  expect(noticeText({ kind: 'new_chapter', text: 'Mùa Hạ vừa có chương 3.', href, storyVisible: true })).toEqual({ text: 'Mùa Hạ vừa có chương 3.', emailHref: href })
})
it.each([
  ['new_chapter', 'Truyện bạn theo dõi vừa có chương mới.'],
  ['reply', 'Có người trả lời bình luận của bạn.'],
  ['system', 'Bạn có thông báo mới từ Truyện Ơi.'],
] as const)('không được lộ tên truyện: %s dùng câu chung, link email là trang thông báo', (kind, text) => {
  expect(noticeText({ kind, text: 'Mùa Hạ …', href, storyVisible: false })).toEqual({ text, emailHref: '/thong-bao' })
})
