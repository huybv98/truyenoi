import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: ReactNode; disabled?: boolean }[]; value: T; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-lg bg-sf2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={o.disabled}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-11 flex-1 rounded-md px-1 text-body whitespace-nowrap transition-colors duration-250 ease-soft focus-visible:outline-2 focus-visible:outline-ac md:min-h-9 md:pointer-coarse:min-h-11',
            o.value === value ? 'border border-line bg-sf font-bold text-fg shadow-1' : 'font-semibold text-mu',
            o.disabled && 'opacity-60',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
