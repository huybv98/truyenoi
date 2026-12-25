import { ApiClientError } from '../src/client'
import { commentErrorText } from '../src/comment'

it.each([
  [403, 'Bạn tạm thời không bình luận được tới 17:00 20/12/2026'],
  [400, 'Nội dung có quá nhiều đường link (tối đa 2)'],
])('%i: máy chủ nói vì sao, nên hiện đúng lời đó', (status, message) => {
  expect(commentErrorText(new ApiClientError(status, 'X', message))).toBe(message)
})

it.each([
  ['gửi quá nhanh', new ApiClientError(429, 'RATE_LIMITED', 'Bạn thao tác quá nhanh')],
  ['mất mạng', new ApiClientError(0, 'NETWORK', 'Không kết nối được máy chủ')],
  ['lỗi khác', new Error('hỏng')],
])('%s: câu chung', (_, error) => {
  expect(commentErrorText(error)).toBe('Không gửi được bình luận, vui lòng thử lại.')
})
