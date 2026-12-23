'use client'

import { Segmented } from '@/components/common/Segmented'
import { cn } from '@/lib/utils'
import type { ComicSettings } from '@truyenoi/api/types'
import { CBG } from '@truyenoi/api/reader-settings'

const Row = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) => (
  <div className={cn('flex items-center justify-between gap-3 py-2', className)}><span className="text-sm">{label}</span>{children}</div>
)

export function ComicSettingsPanel({ settings, onChange }: { settings: ComicSettings; onChange: (p: Partial<ComicSettings>) => void }) {
  const paged = settings.mode === 'page'
  return (
    <div>
      <Row label="Kiểu đọc">
        <Segmented label="Kiểu đọc" value={settings.mode} onChange={(mode) => onChange({ mode })}
          options={[{ value: 'scroll', label: 'Cuộn dọc' }, { value: 'page', label: 'Lật trang' }]} />
      </Row>
      {paged ? (
        <Row label="Hướng đọc">
          <Segmented label="Hướng đọc" value={settings.direction} onChange={(direction) => onChange({ direction })}
            options={[{ value: 'ltr', label: 'Trái → phải' }, { value: 'rtl', label: 'Phải → trái' }]} />
        </Row>
      ) : (
        // A page always fits the screen, so gap and frame width only matter when scrolling.
        <Row label="Khoảng cách">
          <Segmented label="Khoảng cách" value={settings.gap ? 'gap' : 'tight'} onChange={(v) => onChange({ gap: v === 'gap' })}
            options={[{ value: 'tight', label: 'Liền ảnh' }, { value: 'gap', label: 'Cách nhỏ' }]} />
        </Row>
      )}
      <Row label="Chất lượng">
        <Segmented label="Chất lượng" value={settings.quality} onChange={(quality) => onChange({ quality })}
          options={[{ value: 'auto', label: 'Tự động' }, { value: 'save', label: 'Tiết kiệm' }]} />
      </Row>
      {!paged && (
        <Row label="Khung ảnh" className="max-md:hidden">
          <Segmented label="Khung ảnh" value={settings.width} onChange={(width) => onChange({ width })}
            options={[{ value: 'sm', label: 'Hẹp' }, { value: 'md', label: 'Vừa' }, { value: 'lg', label: 'Rộng' }]} />
        </Row>
      )}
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
