'use client'

import { CaretLeft } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { Dialog } from 'radix-ui'
import { useCallback, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { DOUBLE_TAP_HINT } from '@truyenoi/api/reader'
import { safeGet, safeSet } from '@/lib/storage'
import { useMediaQuery } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'
import { BottomTools } from './BottomTools'
import { ToolRail } from './ToolRail'
import { useDoubleTap } from './useDoubleTap'

export interface ToolItem { key: string; label: string; icon: ReactNode; onSelect(): void }

const HINT_KEY = 'truyen-reader-hint'
// Page mode taps differently, so readers who saw the double-tap hint still get its own hint once.
const PAGE_HINT_KEY = 'truyen-reader-hint-page'

// Floating card next to the rail on web, bottom sheet on app. A modal Radix dialog: focus is trapped inside,
// Escape or an outside click closes it, and focus returns to the control that opened it.
export function ReaderPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  // There is no Dialog.Trigger (the tools live elsewhere), so remember the opener ourselves; Radix would otherwise drop focus on body.
  const contentRef = useRef<HTMLDivElement>(null)
  const [opener] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null))
  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-black/40 md:bg-transparent" />
        <Dialog.Content
          ref={contentRef} tabIndex={-1} aria-modal="true" aria-describedby={undefined}
          // Default autofocus would pick the first input (TOC jump), popping the virtual keyboard over the sheet.
          onOpenAutoFocus={(e) => { e.preventDefault(); contentRef.current?.focus() }}
          onCloseAutoFocus={(e) => { e.preventDefault(); opener?.focus() }}
          className="fixed inset-x-0 bottom-0 z-40 max-h-[80dvh] overflow-y-auto rounded-t-3xl border border-line bg-sf p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-fg shadow-3 outline-none md:inset-x-auto md:top-1/2 md:right-20 md:bottom-auto md:w-80 md:-translate-y-1/2 md:rounded-2xl md:pb-4"
        >
          <Dialog.Title className="mb-2 font-bold">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

// `children` as a function means the child owns taps (comic page mode) and gets the bar toggle; `footer` sits above the tools.
export function ReaderShell({ title, progressText, backHref, tools, panels, bg, fg, footer, children }: {
  title: string; progressText: string; backHref: string; tools: ToolItem[]; panels: ReactNode; bg: string; fg: string
  footer?: ReactNode; children: ReactNode | ((toggleBars: () => void) => ReactNode)
}) {
  const isWeb = useMediaQuery('(min-width: 768px)')
  const [bars, setBars] = useState(false)
  const paged = typeof children === 'function'
  const hintKey = paged ? PAGE_HINT_KEY : HINT_KEY
  // Server snapshot is "seen" so the hint never renders before hydration.
  const seen = useSyncExternalStore(() => () => {}, () => safeGet(hintKey) === '1', () => true)
  const [dismissed, setDismissed] = useState(false)
  const hint = !seen && !dismissed
  const toggle = useCallback(() => {
    setBars((b) => !b); setDismissed(true); safeSet(hintKey, '1')
  }, [hintKey])
  const onClick = useDoubleTap(toggle)

  // App bars slide away but stay focusable; focus-within brings them back for keyboard users.
  const hide = (dir: string) => cn('transition-transform duration-200', !bars && !isWeb && `${dir} focus-within:translate-y-0`)
  return (
    <div className="relative flex h-full flex-col overflow-hidden" style={{ background: bg, color: fg }}>
      <header className={cn('absolute inset-x-0 top-0 z-10 flex items-center gap-1 px-2 md:static', hide('-translate-y-full'))} style={{ background: bg }}>
        <Link href={backHref} aria-label="Quay lại" className="flex size-11 flex-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ac md:size-10 md:pointer-coarse:size-11">
          <CaretLeft size={20} aria-hidden />
        </Link>
        <div className="min-w-0 flex-1 truncate py-2 text-sm font-semibold">{title}</div>
      </header>
      <div
        data-testid="reader-body" data-reader-body
        onClick={isWeb || paged ? undefined : onClick}
        className="min-h-0 flex-1 overflow-y-auto"
        style={{ scrollbarGutter: 'stable both-edges' }}
      >
        {paged ? children(toggle) : children}
      </div>
      {isWeb && footer && (
        <footer className="flex items-center gap-4 px-6 py-2 text-xs" style={{ background: bg }}>
          <span className="whitespace-nowrap opacity-70">{progressText}</span>
          <div className="mx-auto w-full max-w-xl">{footer}</div>
        </footer>
      )}
      {isWeb ? <ToolRail tools={tools} bg={bg} fg={fg} /> : (
        // Spec C 6.8: a floating bar 16px off the edges; it keeps the reading background so it never glares over a dark page.
        // md:hidden: before hydration a desktop also renders this bar (isWeb is still false); CSS hides it so nothing clicks it.
        <footer className={cn('absolute inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-10 rounded-2xl border border-current/15 shadow-3 md:hidden', hide('translate-y-[calc(100%+2rem+env(safe-area-inset-bottom))]'))} style={{ background: bg }}>
          {footer && <div className="px-5 pt-4">{footer}</div>}
          <BottomTools tools={tools} progressText={progressText} />
        </footer>
      )}
      {hint && !bars && !isWeb && (
        <div className="pointer-events-none absolute bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1.5 text-xs whitespace-nowrap text-white">{paged ? 'Chạm hai bên để lật trang, chạm giữa để mở menu' : DOUBLE_TAP_HINT}</div>
      )}
      {panels}
    </div>
  )
}
