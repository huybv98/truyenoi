import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CHAPTER_FILE_MAX, htmlToText, parseChapterText, readChapterFile } from '@/components/author/chapterFile'

describe('parseChapterText', () => {
  it('txt có BOM và CRLF: bỏ BOM, tách đoạn, nhận tiêu đề', () => {
    expect(parseChapterText('﻿Chương 12: Gió nổi\r\n\r\nMột.\r\nHai.')).toEqual({ n: 12, title: 'Gió nổi', text: 'Một.\n\nHai.' })
  })
  it.each([
    ['CHƯƠNG 12', 12, null], ['Chương 12 – Gió nổi', 12, 'Gió nổi'], ['chương 3. Mở đầu', 3, 'Mở đầu'], ['Chương mở đầu', null, null],
  ])('dòng đầu %s', (line, n, title) => {
    const r = parseChapterText(`${line}\nNội dung`)
    expect([r.n, r.title]).toEqual([n, title])
    expect(r.text).toBe(n === null ? `${line}\n\nNội dung` : 'Nội dung')
  })
  it('dòng cảnh "* * *" giữ nguyên', () => { expect(parseChapterText('A\n* * *\nB').text).toBe('A\n\n* * *\n\nB') })
})

describe('htmlToText', () => {
  it('htmlToText: đậm, nghiêng, br, đoạn rỗng, thực thể', () => {
    expect(htmlToText('<p>Đoạn <strong>một</strong></p><p></p><p><em>hai</em> &amp; ba<br />bốn</p><p><strong></strong></p>'))
      .toBe('Đoạn **một**\n\n*hai* & ba\n\nbốn')
  })
})

describe('readChapterFile', () => {
  it('docx thật: đọc đủ đoạn, giữ đậm nghiêng, tiêu đề tách ra', async () => {
    const buf = readFileSync('tests/fixtures/chuong-12.docx')
    const r = await readChapterFile(new File([buf], 'chuong-12.docx'))
    expect(r).toEqual({ n: 12, title: 'Gió nổi', text: 'Đoạn **một** có chữ đậm\n\nĐoạn *hai* nghiêng\n\nDòng ba\n\ndòng bốn' })
  })
  it.each([
    [new File(['x'], 'a.doc'), 'Chỉ nhận tệp .txt hoặc .docx'],
    [new File([new Uint8Array(CHAPTER_FILE_MAX + 1)], 'a.txt'), 'Tệp lớn hơn 5MB'],
    [new File([new Uint8Array([0x43, 0x68, 0xff, 0x6e])], 'a.txt'), 'Tệp .txt phải lưu dạng UTF-8'],
    [new File(['khong phai zip'], 'a.docx'), 'Không đọc được tệp này'],
    [new File(['  \n\n '], 'a.TXT'), 'Tệp không có nội dung'],
  ])('tệp lỗi %#', async (f, msg) => { await expect(readChapterFile(f)).rejects.toThrow(msg) })
})
