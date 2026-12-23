'use client'

import { MagnifyingGlass, User, X } from '@phosphor-icons/react'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'
import { authorRefSchema, paginated, storySummarySchema } from '@truyenoi/api/schemas'
import type { AuthorRef, StorySummary } from '@truyenoi/api/types'
import { cn } from '@/lib/utils'

const DEBOUNCE_MS = 250
const MIN_CHARS = 2
const storiesSchema = paginated(storySummarySchema)
const authorsSchema = z.array(authorRefSchema)

interface Option { key: string; label: string; href: string; story?: StorySummary; author?: AuthorRef }

const ibtn = 'inline-flex size-11 items-center justify-center rounded-lg text-fg hover:bg-sf2 focus-visible:outline-2 focus-visible:outline-ac md:size-9 md:pointer-coarse:size-11'
const exploreHref = (q: string) => `/kham-pha?q=${encodeURIComponent(q)}`

// Header search: a dropdown under the header on web, a full-screen layer on the app. ARIA combobox with list autocomplete (APG):
// focus stays in the input, arrows move aria-activedescendant through the listbox.
export function HeaderSearch() {
  const router = useRouter()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [found, setFound] = useState<{ q: string; stories: StorySummary[]; authors: AuthorRef[] } | null>(null)
  const [active, setActive] = useState(-1)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const q = text.trim()

  useEffect(() => {
    if (q.length < MIN_CHARS) return
    const ac = new AbortController()
    const timer = setTimeout(() => {
      const enc = encodeURIComponent(q)
      Promise.all([
        apiFetch(`/api/v1/stories?q=${enc}&pageSize=5`, storiesSchema, { signal: ac.signal }),
        apiFetch(`/api/v1/authors?q=${enc}`, authorsSchema, { signal: ac.signal }),
      ]).then(([s, a]) => { if (!ac.signal.aborted) { setFound({ q, stories: s.items.slice(0, 5), authors: a.slice(0, 3) }); setActive(-1) } }, () => {})
    }, DEBOUNCE_MS)
    return () => { clearTimeout(timer); ac.abort() }
  }, [q])

  // Close on a press outside the panel (web dropdown); the app layer covers the screen, so only its close button closes it.
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !panel.current?.contains(e.target) && !button.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // Results of an older query stay hidden while the new one loads, so a stale list is never chosen.
  const shown = found && q.length >= MIN_CHARS && found.q === q ? found : null
  const options: Option[] = shown ? [
    ...shown.stories.map((s) => ({ key: `s-${s.id}`, label: s.title, href: `/truyen/${s.slug}`, story: s })),
    ...shown.authors.map((a) => ({ key: `a-${a.id}`, label: a.name, href: `/kham-pha?author=${encodeURIComponent(a.name)}`, author: a })),
    { key: 'all', label: 'Xem tất cả kết quả', href: exploreHref(q) },
  ] : []
  const optId = (i: number) => `${id}-opt-${i}`

  const close = () => { setOpen(false); setActive(-1); button.current?.focus() }
  const go = (href: string) => { setOpen(false); setActive(-1); router.push(href) }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); close() } else if (e.key === 'ArrowDown' && options.length) {
      e.preventDefault(); setActive((i) => (i + 1) % options.length)
    } else if (e.key === 'ArrowUp' && options.length) {
      e.preventDefault(); setActive((i) => (i <= 0 ? options.length - 1 : i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (active >= 0 && options[active]) go(options[active].href)
      else if (q) go(exploreHref(q))
    }
  }

  return (
    <>
      <button ref={button} type="button" aria-label="Tìm kiếm" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={ibtn}>
        <MagnifyingGlass size={22} aria-hidden />
      </button>
      {open && (
        <div ref={panel} className="fixed inset-0 z-40 overflow-y-auto bg-sf md:absolute md:inset-x-0 md:top-full md:bottom-auto md:max-h-[70dvh] md:border-b md:border-bd md:shadow-3">
          <div className="container-page py-2">
            <div className="flex items-center gap-2">
              <MagnifyingGlass size={20} aria-hidden className="flex-none text-mu" />
              <input
                autoFocus type="text" value={text} placeholder="Tìm truyện, tác giả…" aria-label="Tìm truyện, tác giả"
                role="combobox" aria-autocomplete="list" aria-expanded={options.length > 0} aria-controls={`${id}-list`}
                aria-activedescendant={active >= 0 ? optId(active) : undefined}
                onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-bd bg-sf px-3.5 text-base focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ac md:text-sm"
              />
              <button type="button" aria-label="Đóng tìm kiếm" onClick={close} className={ibtn}><X size={20} aria-hidden /></button>
            </div>
            <ul id={`${id}-list`} role="listbox" aria-label="Gợi ý tìm kiếm" hidden={options.length === 0} className="mt-2">
              {options.map((o, i) => (
                <li
                  key={o.key} id={optId(i)} role="option" aria-selected={i === active}
                  // pointerdown would blur the input first; the click still fires.
                  onMouseDown={(e) => e.preventDefault()} onClick={() => go(o.href)} onMouseEnter={() => setActive(i)}
                  className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5', i === active && 'bg-sf2', o.key === 'all' && 'font-semibold text-ac')}
                >
                  {o.story && (
                    // eslint-disable-next-line @next/next/no-img-element -- images are unoptimized by project rule
                    <img src={o.story.coverUrl} alt="" width={32} height={44} className="h-11 w-8 flex-none rounded object-cover" />
                  )}
                  {o.author && <User size={20} aria-hidden className="flex-none text-mu" />}
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.story && <span className="text-xs text-mu">{o.story.author.name}</span>}
                  {o.author && <span className="text-xs text-mu">Tác giả</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
