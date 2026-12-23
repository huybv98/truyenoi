import { BookOpen } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { EmptyState } from '@/components/common/EmptyState'
import { Cover } from '@/components/story/Cover'
import { Button } from '@/components/ui/button'
import type { LibraryItem } from '@truyenoi/api/types'

const TYPE = { text: 'Tiểu thuyết', comic: 'Truyện tranh' } as const
const STATUS = { ongoing: 'Đang ra', completed: 'Hoàn thành' } as const

export type Shelf = 'reading' | 'following'

// Whole row is one link (spec 6.10): no buttons, no arrows, no time. `kind` picks the progress bar or the new-chapter tag.
export function LibraryRow({ item: { story, readChapter, newChapters }, kind }: { item: LibraryItem; kind: Shelf }) {
  const pct = readChapter !== null && story.chapterCount > 0 ? Math.min(100, Math.round((readChapter / story.chapterCount) * 100)) : 0
  return (
    <Link
      data-testid="library-row"
      href={`/truyen/${story.slug}`}
      className="group flex min-h-11 gap-3 rounded-2xl border border-line bg-sf p-3 shadow-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac"
    >
      <Cover src={story.coverUrl} adult={story.adult} className="h-24 w-[72px] flex-none rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
        <div className="truncate text-base leading-snug font-bold">{story.title}</div>
        <div className="truncate text-xs text-mu">{TYPE[story.type]} · {STATUS[story.status]}</div>
        {kind === 'reading' ? (
          <>
            <div className="text-xs text-mu">Đang đọc: {readChapter ?? 0}/{story.chapterCount} chương</div>
            <div className="h-1 overflow-hidden rounded-full bg-sf2" aria-hidden><div className="h-full bg-ac" style={{ width: `${pct}%` }} /></div>
          </>
        ) : newChapters > 0 ? (
          <span className="w-fit rounded-full bg-acs px-2 py-0.5 text-xs font-semibold text-ac">{newChapters} chương mới</span>
        ) : (
          <div className="text-xs text-mu">Mới nhất: chương {story.chapterCount}</div>
        )}
      </div>
    </Link>
  )
}

export function LibraryList({ items, tab }: { items: LibraryItem[]; tab: Shelf }) {
  if (items.length === 0) return (
    <EmptyState icon={BookOpen} title={tab === 'reading' ? 'Chưa đọc truyện nào.' : 'Chưa theo dõi truyện nào.'}>
      <Button asChild variant="outline"><Link href="/kham-pha">Khám phá truyện</Link></Button>
    </EmptyState>
  )
  return (
    <ul className="flex flex-col gap-3 pt-4">
      {items.map((it) => <li key={it.story.id}><LibraryRow item={it} kind={tab} /></li>)}
    </ul>
  )
}
