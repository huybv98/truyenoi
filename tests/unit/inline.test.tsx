import { renderToStaticMarkup } from 'react-dom/server'
import { Paragraph } from '@/components/reader/inline'

const html = (t: string) => renderToStaticMarkup(<Paragraph text={t} className="x" />)

it('đậm và nghiêng', () => { expect(html('a **b** *c*')).toBe('<p class="x">a <strong>b</strong> <em>c</em></p>') })
it('trích dẫn', () => { expect(html('> hi')).toMatch(/^<blockquote class="x [^"]+">hi<\/blockquote>$/) })
it('HTML là chữ thường', () => { expect(html('<script>x</script> **<b>y</b>**')).toBe('<p class="x">&lt;script&gt;x&lt;/script&gt; <strong>&lt;b&gt;y&lt;/b&gt;</strong></p>') })
it('dấu sao lẻ giữ nguyên', () => { expect(html('2 * 3')).toBe('<p class="x">2 * 3</p>') })
it('dấu lồng nhau', () => {
  expect(html('**a *b* c**')).toBe('<p class="x"><strong>a <em>b</em> c</strong></p>')
  expect(html('*a **b** c*')).toBe('<p class="x"><em>a <strong>b</strong> c</em></p>')
  expect(html('**a *b***')).toBe('<p class="x"><strong>a <em>b</em></strong></p>')
})
it('dấu sao giữa chữ và số là chữ thường', () => {
  expect(html('5*3*2')).toBe('<p class="x">5*3*2</p>')
  expect(html('a*b*c')).toBe('<p class="x">a*b*c</p>')
})
it('dấu chưa đóng giữ nguyên', () => {
  expect(html('**a b')).toBe('<p class="x">**a b</p>')
  expect(html('*a b')).toBe('<p class="x">*a b</p>')
  expect(html('**a** *b')).toBe('<p class="x"><strong>a</strong> *b</p>')
})
