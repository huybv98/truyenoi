import '../server'
import { API_URL } from '@/api/url'
import { resolveHref } from '@/nav/href'

const app = (path: string) => ({ kind: 'app', path })
const web = (path: string) => ({ kind: 'web', url: `${API_URL}${path}` })

it('resolveHref: /truyen/a, /truyen/a/chuong/3, /truyen/a/binh-luan, /thong-bao, /tu-truyen là app', () => {
  for (const path of [
    '/truyen/a', '/truyen/a/chuong/3', '/truyen/a/binh-luan', '/truyen/a/danh-gia', '/thong-bao', '/tu-truyen',
    '/', '/kham-pha', '/truyen/kiem-tam-van-dao-2/nghe/12', '/truyen-tranh', '/truyen-audio', '/toi', '/toi/ho-so', '/toi/da-chan', '/toi/xoa-tai-khoan',
  ]) expect(resolveHref(path)).toEqual(app(path))
})

it('resolveHref: giữ nguyên phần sau dấu ? và #', () => {
  for (const path of ['/truyen/a?mode=listen', '/truyen/a/chuong/3?tiep=1', '/kham-pha?list=rank&sort=views&period=week', '/kham-pha?q=ki%E1%BA%BFm', '/truyen/a/binh-luan#c1'])
    expect(resolveHref(path)).toEqual(app(path))
})

it('resolveHref: /tac-gia, /quan-tri, /thong-tin/bao-mat là web', () => {
  for (const path of [
    '/tac-gia', '/quan-tri', '/thong-tin/bao-mat',
    '/tac-gia/truyen/s1?baoloi=c1', '/toi/dang-ky-tac-gia', '/dang-nhap', '/quen-mat-khau', '/dang-ky', '/truyen/a/chuong/x', '/truyen/a/b/c', '/khong-co',
  ]) expect(resolveHref(path)).toEqual(web(path))
})

it('resolveHref: //evil.com, https://evil.com, javascript:, /truyen/../x là null', () => {
  for (const href of [
    '//evil.com', 'https://evil.com', 'javascript:alert(1)', '/truyen/../x',
    '', 'truyen/a', ' /truyen/a', 'truyenoi://truyen/a', `${API_URL}/truyen/a`, 'intent://x#Intent;end',
    // Browsers read "\" as "/" and drop tabs and newlines.
    '/\\evil.com', '\\\\evil.com', '/\t/evil.com', '/\n/evil.com', '/truyen/a\u0000', '/truyen/a?x=\r\n', '/truyen/a\u007f', '/truyen/a\u0085',
    '/..', '/truyen/..', '/truyen/a/..?x=1', '/truyen/./a', '/truyen/%2e%2e/x', '/truyen/.%2E/x', '/%2e%2e',
    '/%2fevil.com', '/%5cevil.com', '/truyen/a%2f..%2fb', '/truyen/a%00', '/truyen/%', '/truyen/%zz',
  ]) expect([href, resolveHref(href)]).toEqual([href, null])
})
