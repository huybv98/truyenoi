import { nearEnd, shouldQueueNext, timerExpired } from '@/listen/queue'

const playing = { timeSec: 3, durationSec: 600, nextN: 5, queued: false, timer: 'off' } as const

it('xếp chương sau ngay khi chương này phát, không đợi phút cuối', () => {
  expect(shouldQueueNext(playing)).toBe(true)
  expect(shouldQueueNext({ ...playing, timer: 30 })).toBe(true)
})

it.each([
  ['chưa phát', { timeSec: 0 }],
  ['không có chương sau', { nextN: null }],
  ['đã xếp rồi', { queued: true }],
  ['hẹn Hết chương', { timer: 'chapter' }],
] as const)('không xếp khi %s', (_, own) => expect(shouldQueueNext({ ...playing, ...own })).toBe(false))

it('phút cuối: còn dưới 60 giây', () => {
  expect(nearEnd(539, 600)).toBe(false)
  expect(nearEnd(540, 600)).toBe(false)
  expect(nearEnd(541, 600)).toBe(true)
  expect(nearEnd(1, 40)).toBe(true)
})

it('hẹn giờ hết đúng lúc đồng hồ tới mốc', () => {
  expect(timerExpired(null, 1000)).toBe(false)
  expect(timerExpired(1001, 1000)).toBe(false)
  expect(timerExpired(1000, 1000)).toBe(true)
})
