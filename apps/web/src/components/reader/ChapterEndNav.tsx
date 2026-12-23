import { CaretLeft, CaretRight, ChatCircle } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { Chapter } from '@truyenoi/api/types'
import { cn } from '@/lib/utils'
import { ChapterComments } from './ChapterComments'

const navBtn = 'inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-current/30 px-4 text-sm focus-visible:outline-2 focus-visible:outline-ac'

function NavLink({ href, disabled, children }: { href: string | null; disabled: string; children: React.ReactNode }) {
  return href ? <Link href={href} className={navBtn}>{children}</Link> : <button type="button" disabled className={cn(navBtn, 'opacity-40')} aria-label={disabled}>{children}</button>
}

// Web end-of-chapter block shared by the text and comic readers.
export function ChapterEndNav({ slug, chapter, isLoggedIn }: { slug: string; chapter: Chapter; isLoggedIn: boolean }) {
  return (
    <div className="mt-8 font-sans text-sm">
      <div className="flex justify-between gap-3">
        <NavLink href={chapter.prevN === null ? null : `/truyen/${slug}/chuong/${chapter.prevN}`} disabled="Chương trước"><CaretLeft size={16} aria-hidden />Chương trước</NavLink>
        <NavLink href={chapter.nextN === null ? null : `/truyen/${slug}/chuong/${chapter.nextN}`} disabled="Chương sau">Chương sau<CaretRight size={16} aria-hidden /></NavLink>
      </div>
      <Link href={`/truyen/${slug}/binh-luan?chapter=${chapter.n}`} className={cn(navBtn, 'mt-4 flex w-full justify-start')}>
        <ChatCircle size={18} aria-hidden />Bình luận chương {chapter.n} ({chapter.commentCount})
      </Link>
      <ChapterComments key={chapter.n} slug={slug} n={chapter.n} count={chapter.commentCount} loggedIn={isLoggedIn} />
    </div>
  )
}
