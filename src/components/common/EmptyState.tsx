import type { Icon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'

export function EmptyState({ icon: IconCmp, title, children }: { icon?: Icon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      {IconCmp && <IconCmp size={40} className="text-mu" aria-hidden />}
      <p className="text-[15px] text-mu">{title}</p>
      {children}
    </div>
  )
}
