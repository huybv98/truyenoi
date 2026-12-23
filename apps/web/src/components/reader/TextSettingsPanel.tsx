'use client'

import { Segmented } from '@/components/common/Segmented'
import { cn } from '@/lib/utils'
import type { TextSettings } from '@truyenoi/api/types'
import { clampFontSize, RBG } from '@truyenoi/api/reader-settings'

const Row = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) => (
  <div className={cn('flex items-center justify-between gap-3 py-2', className)}><span className="text-sm">{label}</span>{children}</div>
)
const step = 'flex size-11 items-center justify-center rounded-lg border border-bd font-semibold focus-visible:outline-2 focus-visible:outline-ac md:size-8 md:pointer-coarse:size-11'

export function TextSettingsPanel({ settings, onChange }: { settings: TextSettings; onChange: (p: Partial<TextSettings>) => void }) {
  return (
    <div>
      <Row label="Cỡ chữ">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Giảm cỡ chữ" onClick={() => onChange({ fontSize: clampFontSize(settings.fontSize - 1) })} className={step}>A−</button>
          <span className="w-7 text-center tabular-nums" aria-live="polite">{settings.fontSize}</span>
          <button type="button" aria-label="Tăng cỡ chữ" onClick={() => onChange({ fontSize: clampFontSize(settings.fontSize + 1) })} className={step}>A+</button>
        </div>
      </Row>
      <Row label="Phông">
        <Segmented label="Phông" value={settings.font} onChange={(font) => onChange({ font })} options={[{ value: 'serif', label: 'Có chân' }, { value: 'sans', label: 'Không chân' }]} />
      </Row>
      <Row label="Giãn dòng">
        <Segmented label="Giãn dòng" value={String(settings.lineHeight)} onChange={(v) => onChange({ lineHeight: Number(v) as TextSettings['lineHeight'] })}
          options={[{ value: '1.5', label: 'Hẹp' }, { value: '1.8', label: 'Vừa' }, { value: '2.1', label: 'Rộng' }]} />
      </Row>
      <Row label="Khung đọc" className="max-md:hidden">
        <Segmented label="Khung đọc" value={settings.width} onChange={(width) => onChange({ width })}
          options={[{ value: 'sm', label: 'Hẹp' }, { value: 'md', label: 'Vừa' }, { value: 'lg', label: 'Rộng' }, { value: 'full', label: 'Toàn màn' }]} />
      </Row>
      <Row label="Màu nền">
        <div className="flex gap-2">
          {(Object.keys(RBG) as TextSettings['bg'][]).map((k) => (
            <button
              key={k} type="button" aria-label={RBG[k].name} aria-pressed={settings.bg === k} onClick={() => onChange({ bg: k })}
              style={{ background: RBG[k].bg }}
              className={cn('size-11 rounded-full border md:size-7 md:pointer-coarse:size-11 focus-visible:outline-2 focus-visible:outline-ac', settings.bg === k ? 'border-2 border-ac' : 'border-bd')}
            />
          ))}
        </div>
      </Row>
    </div>
  )
}
