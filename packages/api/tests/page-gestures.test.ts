import { describe, expect, it } from 'vitest'
import { NO_ZOOM, clampPan, lift, mid, pinchTo, swipeStep, tapStep, zoomAt, zoomByTap } from '../src/page-gestures'

const W = 300, H = 400

describe('zoomAt và clampPan', () => {
  it('giữ điểm neo đứng yên', () => {
    const z = zoomAt({ s: 1, x: 0, y: 0 }, 2, 100, 100, W, H)
    expect(z).toEqual({ s: 2, x: -100, y: -100 })
    // The content point under (100, 100) is still (100 - x) / s = 100.
    const z2 = zoomAt(z, 3, 100, 100, W, H)
    expect((100 - z2.x) / z2.s).toBeCloseTo(100)
  })
  it('kẹp trong 1–4×, về 1× thì về gốc', () => {
    expect(zoomAt({ s: 1, x: 0, y: 0 }, 9, 0, 0, W, H).s).toBe(4)
    const back = zoomAt({ s: 2, x: -100, y: -100 }, 0.5, 50, 50, W, H)
    expect(back.s).toBe(1)
    expect(Math.abs(back.x) + Math.abs(back.y)).toBe(0)
  })
  it('không kéo ảnh ra ngoài khung', () => {
    expect(clampPan({ s: 2, x: 50, y: -999 }, W, H)).toEqual({ s: 2, x: 0, y: -400 })
  })
})

describe('cử chỉ trên trang tranh', () => {
  it('chụm phóng quanh điểm giữa hai ngón và đi theo điểm giữa', () => {
    const a = { x: 100, y: 200 }, b = { x: 200, y: 200 }
    const from = { d: 100, s: 1, m: mid(a, b) }
    expect(pinchTo(NO_ZOOM, from, { x: 50, y: 200 }, { x: 250, y: 200 }, W, H)).toEqual({ s: 2, x: -150, y: -200 })
    // The same distance 20 px further left: the content comes along.
    expect(pinchTo({ s: 2, x: -150, y: -200 }, { d: 100, s: 1, m: { x: 150, y: 200 } }, { x: 30, y: 200 }, { x: 230, y: 200 }, W, H).x).toBe(-170)
    // Two fingers reported at one point: no division by zero.
    expect(pinchTo(NO_ZOOM, { d: 0, s: 1, m: a }, a, a, W, H)).toEqual({ s: 1, x: 0, y: 0 })
  })
  it('chạm đúp: 2× tại chỗ chạm, chạm đúp lần nữa về 1×', () => {
    expect(zoomByTap(NO_ZOOM, { x: 100, y: 100 }, W, H)).toEqual({ s: 2, x: -100, y: -100 })
    expect(zoomByTap({ s: 3, x: -100, y: -100 }, { x: 100, y: 100 }, W, H)).toEqual(NO_ZOOM)
  })
  it('nhấc ngón: dưới 10px là chạm, ngang từ 50px là vuốt, đang phóng hoặc kéo dọc thì không là gì', () => {
    const at = (x: number, y: number) => ({ x, y })
    expect(lift(at(100, 100), at(106, 107), 1)).toBe('tap')
    expect(lift(at(100, 100), at(106, 108), 1)).toBeNull()
    expect(lift(at(100, 100), at(149, 100), 1)).toBeNull()
    expect(lift(at(100, 100), at(150, 100), 1)).toBe('swipe')
    expect(lift(at(100, 100), at(50, 149), 1)).toBe('swipe')
    expect(lift(at(100, 100), at(50, 150), 1)).toBeNull()
    expect(lift(at(100, 100), at(10, 100), 1.5)).toBeNull()
    expect(lift(at(100, 100), at(101, 100), 2)).toBe('tap')
  })
  it('một phần ba hai bên lật trang, phần giữa thì không; phải sang trái đảo cả chạm lẫn vuốt', () => {
    expect([0, 0.33, 0.34, 0.66, 0.67, 1].map((f) => tapStep(f, false))).toEqual([-1, -1, 0, 0, 1, 1])
    expect([0.1, 0.5, 0.9].map((f) => tapStep(f, true))).toEqual([1, 0, -1])
    expect([swipeStep(-60, false), swipeStep(60, false), swipeStep(-60, true), swipeStep(60, true)]).toEqual([1, -1, -1, 1])
  })
})
