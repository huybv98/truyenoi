import { X } from '@phosphor-icons/react/dist/ssr'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// `removable` adds a close icon; the whole chip stays one button.
export function Chip({ selected, removable, className, children, ...props }: ComponentProps<'button'> & { selected?: boolean; removable?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={removable && typeof children === 'string' ? `Bỏ ${children}` : undefined}
      className={cn(
        'inline-flex min-h-11 items-center gap-1 rounded-full border px-3 text-[13px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11',
        selected ? 'border-acb bg-acb text-white' : 'border-bd text-mu',
        className,
      )}
      {...props}
    >
      {children}
      {removable && <X size={12} aria-hidden />}
    </button>
  )
}
