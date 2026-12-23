import { missingFields } from '../src/contract'

it('trường thêm mới trong phản hồi không tính là lệch', () => {
  expect(missingFields({ a: 1 }, { a: 1, b: 2 })).toEqual([])
})
it('thiếu trường hoặc khác kiểu JSON thì nêu đường dẫn', () => {
  expect(missingFields({ a: 1 }, {})).toEqual(['a'])
  expect(missingFields({ a: 1 }, { a: '1' })).toEqual(['a'])
  expect(missingFields({ a: {} }, { a: [] })).toEqual(['a'])
  expect(missingFields({ a: 1 }, [])).toEqual(['(root)'])
})
it('null ở một bên khớp mọi kiểu, nhưng trường vẫn phải có', () => {
  expect(missingFields({ a: null }, { a: {} })).toEqual([])
  expect(missingFields({ a: 1 }, { a: null })).toEqual([])
  expect(missingFields({ a: null }, {})).toEqual(['a'])
})
it('mảng: so phần tử đầu của mẫu với mọi phần tử của phản hồi', () => {
  expect(missingFields({ l: [{ x: 1 }] }, { l: [{ x: 1 }, {}] })).toEqual(['l.1.x'])
  expect(missingFields([{ x: 1 }], [{}])).toEqual(['0.x'])
  expect(missingFields({ l: [] }, { l: [1] })).toEqual([])
})
