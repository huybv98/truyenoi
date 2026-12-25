import { isAccent, isThemePref, THEME_CHOICES, THEME_PREFS } from '../src/theme'

it('màu nhấn: chỉ nhận màu có trong bảng, không nhận tên có sẵn của mọi object', () => {
  expect(isAccent('emerald')).toBe(true)
  for (const v of ['toString', 'constructor', '__proto__', 'red', null, 1]) expect(isAccent(v)).toBe(false)
})
it('các lựa chọn chế độ đủ mọi giá trị hợp lệ', () => {
  expect(THEME_CHOICES.map((c) => c.value)).toEqual(THEME_PREFS)
  expect(THEME_CHOICES.every((c) => isThemePref(c.value))).toBe(true)
})
