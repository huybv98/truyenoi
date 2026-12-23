import { formatCount, formatDuration, initials, timeAgo } from '../src/format'

it('formatCount', () => { expect(formatCount(1200000)).toBe('1.2M'); expect(formatCount(1000000)).toBe('1M'); expect(formatCount(34000)).toBe('34k'); expect(formatCount(999)).toBe('999') })
it('formatDuration', () => { expect(formatDuration(65)).toBe('01:05'); expect(formatDuration(3723)).toBe('1:02:03') })
it('timeAgo', () => {
  const now = new Date('2026-12-10T08:00:00Z')
  expect(timeAgo('2026-12-10T07:55:00Z', now)).toBe('5 phút')
  expect(timeAgo('2026-12-10T06:00:00Z', now)).toBe('2 giờ')
  expect(timeAgo('2026-12-07T08:00:00Z', now)).toBe('3 ngày')
})

it('formatCount ngưỡng 999500', () => { expect(formatCount(999499)).toBe('999k'); expect(formatCount(999500)).toBe('1M') })
it('formatDuration biên và đầu vào xấu', () => {
  expect(formatDuration(0)).toBe('00:00'); expect(formatDuration(59)).toBe('00:59'); expect(formatDuration(3600)).toBe('1:00:00')
  expect(formatDuration(NaN)).toBe('—'); expect(formatDuration(Infinity)).toBe('—')
})
it('timeAgo đầu vào xấu', () => { expect(timeAgo('không phải ngày', new Date())).toBe('') })
it('initials chịu được khoảng trắng thừa', () => { expect(initials('Minh  An')).toBe('MA'); expect(initials('  an ')).toBe('A'); expect(initials('a b c')).toBe('AB'); expect(initials('')).toBe('') })
