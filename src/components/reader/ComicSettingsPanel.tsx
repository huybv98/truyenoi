'use client'

import { Segmented } from '@/components/common/Segmented'
import { cn } from '@/lib/utils'
import { CBG, type ComicSettings } from './readerSettings'

const Row = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) => (
  <div className={cn('flex items-center justify-between gap-3 py-2', className)}><span className="text-sm">{label}</span>{children}</div>
)

export function ComicSettingsPanel({ settings, onChange }: { settings: ComicSettings; onChange: (p: Partial<ComicSettings>) => void }) {
  return (
    <div>
      <Row label="Kiểu đọc">
        <div role="group" aria-label="Kiểu đọc" className="flex gap-[3px] rounded-[10px] bg-sf p-[3px]">
          <button type="button" aria-pressed className="min-h-11 rounded-lg bg-bg px-3 text-[13px] font-semibold text-ac shadow-sm focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11">Cuộn dọc</button>
          <button type="button" disabled className="min-h-11 rounded-lg px-3 text-[13px] whitespace-nowrap text-mu opacity-60 md:min-h-8 md:pointer-coarse:min-h-11">Lật trang <span className="text-[10px]">P1</span></button>
        </div>
      </Row>
      <Row label="Khoảng cách">
        <Segmented label="Khoảng cách" value={settings.gap ? 'gap' : 'tight'} onChange={(v) => onChange({ gap: v === 'gap' })}
          options={[{ value: 'tight', label: 'Liền ảnh' }, { value: 'gap', label: 'Cách nhỏ' }]} />
      </Row>
      <Row label="Chất lượng">
        <Segmented label="Chất lượng" value={settings.quality} onChange={(quality) => onChange({ quality })}
          options={[{ value: 'auto', label: 'Tự động' }, { value: 'save', label: 'Tiết kiệm' }]} />
      </Row>
      <Row label="Khung ảnh" className="max-md:hidden">
        <Segmented label="Khung ảnh" value={settings.width} onChange={(width) => onChange({ width })}
          options={[{ value: 'sm', label: 'Hẹp' }, { value: 'md', label: 'Vừa' }, { value: 'lg', label: 'Rộng' }]} />
      </Row>
      <Row label="Màu nền">
        <div className="flex gap-2">
          {(Object.keys(CBG) as ComicSettings['bg'][]).map((k) => (
            <button
              key={k} type="button" aria-label={CBG[k].name} aria-pressed={settings.bg === k} onClick={() => onChange({ bg: k })}
              style={{ background: CBG[k].bg }}
              className={cn('size-11 rounded-full border md:size-7 md:pointer-coarse:size-11 focus-visible:outline-2 focus-visible:outline-ac', settings.bg === k ? 'border-2 border-ac' : 'border-bd')}
            />
          ))}
        </div>
      </Row>
    </div>
  )
}
