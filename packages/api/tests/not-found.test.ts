import { addressWords, findSimilar } from '../src/not-found'

it('addressWords: phần cuối của địa chỉ, gạch nối thành khoảng trắng; địa chỉ mã hóa hỏng thì giữ nguyên', () => {
  expect(addressWords('/truyen/kiem-tam-van-dao-x')).toBe('kiem tam van dao x')
  expect(addressWords('kiem-tam')).toBe('kiem tam')
  expect(addressWords('/truyen/ki%E1%BA%BFm-t%C3%A2m/')).toBe('kiếm tâm')
  expect(addressWords('/truyen/100%-yeu')).toBe('100% yeu')
  expect(addressWords('/')).toBe('')
})

it('findSimilar: không thấy thì thử lại một lần, bỏ chữ cuối; một chữ thì thôi', async () => {
  const find = vi.fn(async (q: string) => (q === 'kiem tam' ? ['Kiếm Tâm'] : []))
  expect(await findSimilar('kiem tam x', find)).toEqual(['Kiếm Tâm'])
  expect(find.mock.calls).toEqual([['kiem tam x'], ['kiem tam']])
  find.mockClear()
  expect(await findSimilar('kiem tam', find)).toEqual(['Kiếm Tâm'])
  expect(await findSimilar('abc', find)).toEqual([])
  expect(find.mock.calls).toEqual([['kiem tam'], ['abc']])
})
