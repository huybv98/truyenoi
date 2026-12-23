import { MAX_TAGS, normalizeTags, tagOf } from '../src/tags'

it('chuẩn hóa: cắt khoảng trắng, gộp khoảng trắng, chữ thường; slug không dấu', () => {
  expect(tagOf('  Xuyên   Không ')).toEqual({ slug: 'xuyen-khong', name: 'xuyên không' })
  expect(tagOf('Hệ Thống')).toEqual({ slug: 'he-thong', name: 'hệ thống' })
})
it('bỏ tag trùng slug, giữ thứ tự nhập', () => {
  expect(normalizeTags(['Hài hước', 'hai huoc', 'Nữ cường'])).toEqual({ ok: true, tags: [{ slug: 'hai-huoc', name: 'hài hước' }, { slug: 'nu-cuong', name: 'nữ cường' }] })
})
it('từ chối tag rỗng, dài quá 30 ký tự, không có chữ hay số, và quá 10 tag', () => {
  const err = { ok: false, message: 'Mỗi tag dài 1–30 ký tự, có chữ hoặc số' }
  expect(normalizeTags(['  '])).toEqual(err)
  expect(normalizeTags(['x'.repeat(31)])).toEqual(err)
  expect(normalizeTags(['!!!'])).toEqual(err)
  expect(normalizeTags(Array.from({ length: MAX_TAGS + 1 }, (_, i) => `tag ${i}`))).toEqual({ ok: false, message: 'Tối đa 10 tag' })
  expect(normalizeTags(Array.from({ length: MAX_TAGS }, (_, i) => `tag ${i}`)).ok).toBe(true)
})
