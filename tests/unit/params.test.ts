import { decodeParam, pageParam } from '@/lib/params'

it('decodeParam giải mã %3A và trả null khi sai', () => {
  expect(decodeParam('s1%3A2')).toBe('s1:2')
  expect(decodeParam('s1:2')).toBe('s1:2')
  expect(decodeParam('%E0%A4%A')).toBeNull()
})
it('pageParam chỉ nhận số nguyên hữu hạn >= 1', () => {
  expect([undefined, '', 'abc', '0', '-3', 'Infinity', '1e999', 'NaN'].map(pageParam)).toEqual([1, 1, 1, 1, 1, 1, 1, 1])
  expect([pageParam('3'), pageParam('2.9')]).toEqual([3, 2])
})
