export const CHAPTER_FILE_MAX = 5 * 1024 * 1024
// Importing many chapters: one file may hold a whole book.
export const BULK_FILE_MAX = 20 * 1024 * 1024

// text holds paragraphs joined by a blank line, the same shape as the form's content box.
export interface ParsedChapter { n: number | null; title: string | null; text: string }

const HEADING = /^chương\s+(\d+)\s*(?:[:.\-–—]\s*(.*))?$/iu
// Wrappers whose children are paragraphs; anything else is read as one run of inline text.
const CONTAINERS = new Set(['BODY', 'DIV', 'SECTION', 'ARTICLE', 'UL', 'OL', 'BLOCKQUOTE'])
// Images and tables have no place in a text chapter.
const DROPPED = new Set(['IMG', 'TABLE', 'SCRIPT', 'STYLE'])
// mammoth appends footnotes and endnotes as list items and links to them inline as "[1]"; neither is chapter text.
const NOTE = /^#?(?:foot|end)note-/
const isNote = (el: Element) => (el.tagName === 'LI' && NOTE.test(el.id)) || (el.tagName === 'A' && NOTE.test(el.getAttribute('href') ?? ''))

export const splitParagraphs = (t: string) => t.split(/\n+/).map((x) => x.trim()).filter(Boolean)

const linesOf = (raw: string) => splitParagraphs(raw.replace(/^﻿/, '').replace(/\r/g, ''))
// Some Vietnamese keyboards type decomposed accents; compare the heading in composed form. Authors often
// bold the heading by hand in Word, so emphasis markers are ignored on that line.
const headingOf = (line: string | undefined) => line?.normalize('NFC').replace(/\*+/g, '').trim().match(HEADING)

export function parseChapterText(raw: string): ParsedChapter {
  const lines = linesOf(raw)
  const m = headingOf(lines[0])
  if (!m) return { n: null, title: null, text: lines.join('\n\n') }
  return { n: Number(m[1]), title: m[2]?.trim() || null, text: lines.slice(1).join('\n\n') }
}

// Every heading line starts a chapter; text before the first heading (or a file with none) is one chapter without a number.
export function splitChapters(raw: string): ParsedChapter[] {
  const out: { n: number | null; title: string | null; lines: string[] }[] = []
  for (const line of linesOf(raw)) {
    const m = headingOf(line)
    if (m) out.push({ n: Number(m[1]), title: m[2]?.trim() || null, lines: [] })
    else {
      if (!out.length) out.push({ n: null, title: null, lines: [] })
      out[out.length - 1].lines.push(line)
    }
  }
  return out.map(({ lines, ...c }) => ({ ...c, text: lines.join('\n\n') }))
}

// Wraps each line separately and keeps edge spaces outside, so a <br> or a trailing space inside bold
// does not leave markers the reader cannot pair; empty runs get no markers at all.
const mark = (s: string, m: string) => s.split('\n').map((line) => {
  const [, lead, core, tail] = line.match(/^(\s*)(.*?)(\s*)$/)!
  return core ? `${lead}${m}${core}${m}${tail}` : line
}).join('\n')

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\s+/g, ' ')
  if (!(node instanceof Element) || DROPPED.has(node.tagName) || isNote(node)) return ''
  if (node.tagName === 'BR') return '\n'
  const inner = Array.from(node.childNodes, inline).join('')
  if (node.tagName === 'STRONG' || node.tagName === 'B') return mark(inner, '**')
  if (node.tagName === 'EM' || node.tagName === 'I') return mark(inner, '*')
  return inner
}

function blocks(node: Node, out: string[]): void {
  for (const child of Array.from(node.childNodes)) {
    if (child instanceof Element && CONTAINERS.has(child.tagName)) blocks(child, out)
    else out.push(inline(child))
  }
}

export function htmlToText(html: string): string {
  const out: string[] = []
  blocks(new DOMParser().parseFromString(html, 'text/html').body, out)
  return splitParagraphs(out.join('\n')).join('\n\n')
}

// The file's text: a .txt as decoded, a .docx converted to the content box's markup. Throws Error with a Vietnamese message.
export async function fileText(file: File, max: number): Promise<string> {
  const ext = file.name.toLowerCase().match(/\.(txt|docx)$/)?.[1]
  if (!ext) throw new Error('Chỉ nhận tệp .txt hoặc .docx')
  if (file.size > max) throw new Error(`Tệp lớn hơn ${max / 1024 / 1024}MB`)
  // The browser's own read error is English and says nothing an author can act on.
  const buf = await file.arrayBuffer().catch(() => { throw new Error('Không đọc được tệp này') })
  if (ext === 'txt') {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch { throw new Error('Tệp .txt phải lưu dạng UTF-8') }
  } else {
    let html: string
    try {
      // Loaded only for .docx so the form's bundle does not carry the converter.
      const mammoth = (await import('mammoth')).default
      // Bundlers pick mammoth's browser build, which reads arrayBuffer; its Node build (unit tests) reads buffer.
      const input = { arrayBuffer: buf, buffer: buf }
      html = (await mammoth.convertToHtml(input)).value
    } catch { throw new Error('Không đọc được tệp này') }
    return htmlToText(html)
  }
}

export async function readChapterFile(file: File): Promise<ParsedChapter> {
  const parsed = parseChapterText(await fileText(file, CHAPTER_FILE_MAX))
  if (!parsed.text) throw new Error('Tệp không có nội dung')
  return parsed
}
