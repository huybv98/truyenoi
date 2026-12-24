import { pageList } from '../src/page-list'

describe('pageList', () => {
  it('1 2 3 … n quanh trang hiện tại', () => {
    expect(pageList(1, 10)).toEqual([1, 2, 'gap', 10])
    expect(pageList(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10])
    expect(pageList(2, 3)).toEqual([1, 2, 3])
  })
})
