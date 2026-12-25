import { CBG, DIRECTION_CHOICES, GAP_CHOICES, MODE_CHOICES, QUALITY_CHOICES } from '@truyenoi/api/reader-settings'
import type { ComicSettings } from '@truyenoi/api/types'
import { Segmented } from '@/ui/Segmented'
import { Sheet } from '@/ui/Sheet'
import { BackgroundRow, Choices, Row } from './SettingRows'

/** "Cài đặt đọc" of a comic. The width of the pictures is for wide screens only, so it is not offered here. */
export function ComicSettingsSheet({ open, onClose, settings, onChange }: { open: boolean; onClose: () => void; settings: ComicSettings; onChange: (patch: Partial<ComicSettings>) => void }) {
  return (
    <Sheet open={open} title="Cài đặt đọc" onClose={onClose}>
      <Row label="Kiểu đọc">
        <Choices><Segmented label="Kiểu đọc" options={MODE_CHOICES} value={settings.mode} onChange={(mode) => onChange({ mode })} /></Choices>
      </Row>
      {settings.mode === 'page' ? (
        <Row label="Hướng đọc">
          <Choices><Segmented label="Hướng đọc" options={DIRECTION_CHOICES} value={settings.direction} onChange={(direction) => onChange({ direction })} /></Choices>
        </Row>
      ) : (
        <Row label="Khoảng cách">
          <Choices><Segmented label="Khoảng cách" options={GAP_CHOICES} value={settings.gap ? 'gap' : 'tight'} onChange={(value) => onChange({ gap: value === 'gap' })} /></Choices>
        </Row>
      )}
      <Row label="Chất lượng">
        <Choices><Segmented label="Chất lượng" options={QUALITY_CHOICES} value={settings.quality} onChange={(quality) => onChange({ quality })} /></Choices>
      </Row>
      <BackgroundRow colours={CBG} value={settings.bg} onChange={(bg) => onChange({ bg })} />
    </Sheet>
  )
}
