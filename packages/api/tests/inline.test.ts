import { isQuote, parseInline } from '../src/inline'

// Same cases as apps/web/tests/unit/inline.test.tsx, which checks the elements the web builds from these nodes.
it('parseInline: đậm, nghiêng, lồng nhau, 5*3*2 giữ nguyên', () => {
  expect(parseInline('a **b** *c*')).toEqual(['a ', { bold: ['b'] }, ' ', { italic: ['c'] }])
  expect(parseInline('**a *b* c**')).toEqual([{ bold: ['a ', { italic: ['b'] }, ' c'] }])
  expect(parseInline('*a **b** c*')).toEqual([{ italic: ['a ', { bold: ['b'] }, ' c'] }])
  expect(parseInline('**a *b***')).toEqual([{ bold: ['a ', { italic: ['b'] }] }])
  expect(parseInline('5*3*2')).toEqual(['5*3*2'])
  expect(parseInline('a*b*c')).toEqual(['a*b*c'])
})
it('parseInline: dấu lẻ, dấu chưa đóng và HTML là chữ thường', () => {
  expect(parseInline('2 * 3')).toEqual(['2 * 3'])
  expect(parseInline('**a b')).toEqual(['**a b'])
  expect(parseInline('*a b')).toEqual(['*a b'])
  expect(parseInline('**a** *b')).toEqual([{ bold: ['a'] }, ' *b'])
  expect(parseInline('<script>x</script> **<b>y</b>**')).toEqual(['<script>x</script> ', { bold: ['<b>y</b>'] }])
  expect(parseInline('')).toEqual([])
})
it('isQuote: chỉ khi mở đầu bằng "> "', () => {
  expect(isQuote('> hi')).toBe(true)
  expect(isQuote('>hi')).toBe(false)
  expect(isQuote('a > b')).toBe(false)
})
