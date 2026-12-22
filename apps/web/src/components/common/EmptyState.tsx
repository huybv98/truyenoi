import type { Icon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'

export function EmptyState({ icon: IconCmp, title, children }: { icon?: Icon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {IconCmp && (
        <span aria-hidden className="flex size-14 items-center justify-center rounded-2xl bg-acs text-ac">
          <IconCmp size={28} />
        </span>
      )}
      <p className="text-base font-bold">{title}</p>
      {children}
    </div>
  )
}
