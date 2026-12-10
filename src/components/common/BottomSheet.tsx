'use client'

import type { ReactNode } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useMediaQuery } from '@/lib/use-media-query'

// Bottom sheet below 768px, centered dialog from 768px.
export function BottomSheet({ open, onOpenChange, title, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; title?: string; children: ReactNode
}) {
  const isWeb = useMediaQuery('(min-width: 768px)')
  const heading = title ?? 'Bảng chọn'
  const titleClass = title ? undefined : 'sr-only'
  return isWeb ? (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle className={titleClass}>{heading}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  ) : (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" aria-describedby={undefined} className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-[env(safe-area-inset-bottom)]">
        <SheetHeader><SheetTitle className={titleClass}>{heading}</SheetTitle></SheetHeader>
        <div className="px-4 pb-4">{children}</div>
      </SheetContent>
    </Sheet>
  )
}
