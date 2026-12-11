import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: ReactNode; disabled?: boolean }[]; value: T; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-[3px] rounded-[10px] bg-sf p-[3px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={o.disabled}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-11 flex-1 rounded-lg px-1 text-[13px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11',
            o.value === value ? 'bg-bg font-semibold text-ac shadow-sm' : 'text-mu',
            o.disabled && 'opacity-60',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
