import { fromVnInput, scheduleError, toVnInput, vnShort } from '@/lib/schedule'

const NOW = Date.parse('2026-12-13T00:00:00.000Z')

it('ô giờ đọc là giờ Việt Nam, không theo múi giờ máy', () => {
  expect(fromVnInput('2026-12-14T08:00')).toBe('2026-12-14T01:00:00.000Z')
  expect(toVnInput('2026-12-14T01:00:00.000Z')).toBe('2026-12-14T08:00')
  // 23:30 UTC is already the next day in Vietnam.
  expect(vnShort('2026-12-31T23:30:00.000Z')).toBe('06:30 01/01')
  expect(fromVnInput('')).toBeNull()
  expect(fromVnInput('ngày mai')).toBeNull()
})

it.each([
  ['x', 'Giờ hẹn không hợp lệ'],
  [new Date(NOW + 5 * 60_000 - 1).toISOString(), 'Chọn giờ sau hiện tại ít nhất 5 phút'],
  [new Date(NOW + 5 * 60_000).toISOString(), null],
  [new Date(NOW + 90 * 86_400_000).toISOString(), null],
  [new Date(NOW + 90 * 86_400_000 + 1).toISOString(), 'Chỉ hẹn trong vòng 90 ngày'],
])('giờ hẹn %s', (at, msg) => { expect(scheduleError(at, NOW)).toBe(msg) })
