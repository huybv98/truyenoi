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
        'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-body font-semibold whitespace-nowrap transition-transform duration-150 ease-spring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac active:scale-96 motion-reduce:active:scale-100 md:min-h-9 md:pointer-coarse:min-h-11',
        selected ? 'border-transparent bg-acs text-ac' : 'border-line bg-sf text-mu shadow-1',
        className,
      )}
      {...props}
    >
      {children}
      {removable && <X size={12} aria-hidden />}
    </button>
  )
}
