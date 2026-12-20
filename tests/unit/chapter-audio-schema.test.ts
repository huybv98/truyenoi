import { chapterAudioWithNavSchema } from '@/lib/api/schemas'

it('audio từ server cũ (chưa có title, prevN, nextN) vẫn đọc được với giá trị mặc định', () => {
  expect(chapterAudioWithNavSchema.parse({ n: 3, url: 'u', durationSec: 60, sizeBytes: 1, narrator: 'N' }))
    .toEqual({ n: 3, url: 'u', durationSec: 60, sizeBytes: 1, narrator: 'N', title: '', prevN: null, nextN: null })
})

it('đọc đủ trường mới', () => {
  expect(chapterAudioWithNavSchema.parse({ n: 3, url: 'u', durationSec: 60, sizeBytes: 1, narrator: 'N', title: 'T', prevN: 2, nextN: null }))
    .toMatchObject({ title: 'T', prevN: 2, nextN: null })
})
