import { centreSquare } from '../src/upload'

it('ảnh ngang, ảnh dọc và ảnh vuông đều lấy ô vuông lớn nhất ở giữa', () => {
  expect(centreSquare(400, 300)).toEqual({ x: 50, y: 0, side: 300 })
  expect(centreSquare(300, 401)).toEqual({ x: 0, y: 51, side: 300 })
  expect(centreSquare(256, 256)).toEqual({ x: 0, y: 0, side: 256 })
})
it('ô vuông không bao giờ ra ngoài ảnh, cả khi phần thừa là số lẻ', () => {
  for (const [w, h] of [[301, 300], [300, 301], [1, 2]]) {
    const { x, y, side } = centreSquare(w, h)
    expect(x + side).toBeLessThanOrEqual(w)
    expect(y + side).toBeLessThanOrEqual(h)
  }
})
