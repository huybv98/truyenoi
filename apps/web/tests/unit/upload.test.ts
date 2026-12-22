import { validateUpload } from '@/lib/upload'

it('audio 31MB bị từ chối', () => { expect(validateUpload('audio', 'audio/mpeg', 31 * 1024 ** 2, 1024 ** 3)).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' }) })
it('vượt hạn mức', () => { expect(validateUpload('audio', 'audio/mpeg', 10 * 1024 ** 2, 5 * 1024 ** 2)).toMatchObject({ ok: false, code: 'QUOTA_EXCEEDED' }) })
it('ảnh trang phải là webp', () => { expect(validateUpload('page', 'image/png', 1000, 1e9).ok).toBe(false) })
it('banner: WebP tối đa 1MB', () => {
  expect(validateUpload('banner', 'image/webp', 900 * 1024, 1e9).ok).toBe(true)
  expect(validateUpload('banner', 'image/webp', 1024 ** 2 + 1, 1e9)).toMatchObject({ ok: false, message: 'Tệp tối đa 1MB' })
  expect(validateUpload('banner', 'image/png', 1000, 1e9)).toMatchObject({ ok: false, message: 'Ảnh phải là WebP' })
})
it('avatar: WebP tối đa 100KB', () => {
  expect(validateUpload('avatar', 'image/webp', 100 * 1024, Infinity).ok).toBe(true)
  expect(validateUpload('avatar', 'image/webp', 100 * 1024 + 1, Infinity)).toMatchObject({ ok: false, message: 'Tệp tối đa 100KB' })
  expect(validateUpload('avatar', 'image/jpeg', 1000, Infinity)).toMatchObject({ ok: false, message: 'Ảnh phải là WebP' })
})
