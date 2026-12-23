'use client'

import { Segmented } from '@/components/common/Segmented'
import { useTheme } from '@/components/theme/ThemeProvider'
import { ACCENTS, type Accent, type ThemePref } from '@truyenoi/api/theme'
import { cn } from '@/lib/utils'

const PREFS: { value: ThemePref; label: string }[] = [
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
  { value: 'system', label: 'Theo hệ thống' },
]

export function ThemePanel() {
  const { pref, setPref, accent, setAccent } = useTheme()
  return (
    <section aria-labelledby="giao-dien" className="mt-4 rounded-2xl border border-line bg-sf p-4 shadow-3">
      <h2 id="giao-dien" className="mb-3 text-base font-bold">Giao diện</h2>
      <div className="mb-1.5 text-xs text-mu">Chế độ</div>
      <Segmented label="Chế độ" options={PREFS} value={pref} onChange={setPref} />
      <div className="mt-4 mb-1.5 text-xs text-mu">Màu nhấn</div>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(ACCENTS) as Accent[]).map((k) => (
          <button
            key={k} type="button" aria-pressed={accent === k} onClick={() => setAccent(k)}
            className={cn('inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11', accent === k ? 'border-transparent bg-acs font-semibold text-ac' : 'border-line bg-sf text-mu shadow-1')}
          >
            {/* Raw hex on purpose: the swatch previews this accent, which is not the active theme's --ac. */}
            <span aria-hidden className="size-4 rounded-full" style={{ background: ACCENTS[k].acb }} />
            {ACCENTS[k].label}
          </button>
        ))}
      </div>
    </section>
  )
}
