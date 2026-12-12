import { Eye } from '@phosphor-icons/react/dist/ssr'
import { Paragraph } from '@/components/reader/inline'
import { DEFAULT_TEXT_SETTINGS, RBG } from '@/components/reader/readerSettings'
import type { PageItem } from './PageUploader'

// Mirrors the reader's default look (same colours, font, inline renderer) so authors see what readers see.
export function ChapterPreview({ type, storyTitle, n, title, paragraphs, pages }: { type: 'text' | 'comic'; storyTitle: string; n: number; title: string; paragraphs: string[]; pages: PageItem[] }) {
  const { bg, fg } = RBG[DEFAULT_TEXT_SETTINGS.bg]
  return (
    <div>
      <p className="mb-3 flex items-center gap-2 rounded-xl bg-acs px-3 py-2 text-body text-ac"><Eye size={16} aria-hidden />Bản xem trước: người đọc sẽ thấy như thế này. Chương chưa được đăng.</p>
      {type === 'comic' ? (
        <div className="mx-auto max-w-[720px] bg-black">
          {pages.length === 0 && <p className="p-6 text-center text-sm text-white">Chưa có trang nào.</p>}
          {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimized by project rule */}
          {pages.map((p, i) => <img key={p.key} src={p.src} alt={`Trang ${i + 1}`} className="block w-full" />)}
        </div>
      ) : (
        <article className="mx-auto max-w-[720px] rounded-2xl px-5 py-6 font-serif shadow-3" style={{ background: bg, color: fg, fontSize: DEFAULT_TEXT_SETTINGS.fontSize, lineHeight: DEFAULT_TEXT_SETTINGS.lineHeight }}>
          <div className="mb-1.5 font-sans text-body opacity-60">{storyTitle}</div>
          <h2 className="mb-4 text-[1.2em] font-bold">Chương {n}: {title || '(chưa có tên chương)'}</h2>
          {paragraphs.map((p, i) => <Paragraph key={i} text={p} className="mb-[0.8em]" />)}
        </article>
      )}
    </div>
  )
}
