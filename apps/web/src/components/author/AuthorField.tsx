import { useId } from 'react'
import { authorLabel, authorNameError } from '@truyenoi/api/author-name'
import type { StoryAuthor } from '@truyenoi/api/types'
import { Segmented } from '@/components/common/Segmented'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// Who a story is credited to: used per story and for the account's default.
export function AuthorField({ label, nameLabel = 'Tên tác giả', value, onChange, error, hint }: { label: string; nameLabel?: string; value: StoryAuthor; onChange: (a: StoryAuthor) => void; error?: string; hint?: string }) {
  const id = useId()
  const shown = value.kind === 'group' && !authorNameError(value) ? `Người đọc thấy: ${authorLabel(value)}` : ''
  return (
    <div className="grid gap-2">
      <div className="grid gap-x-4 gap-y-2 md:grid-cols-2">
        <div className="grid content-start gap-2">
          <Label>{label}</Label>
          <Segmented label={label} value={value.kind} onChange={(kind) => onChange({ ...value, kind })} options={[{ value: 'person', label: 'Cá nhân' }, { value: 'group', label: 'Nhóm' }]} />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor={id}>{nameLabel}</Label>
          {/* Longer than a name may be, so a pasted "Nhóm ..." is not cut; the length rule leaves that word out. */}
          <Input id={id} value={value.name} maxLength={60} onChange={(e) => onChange({ ...value, name: e.target.value })} aria-invalid={!!error} aria-describedby={`${id}-note`} />
        </div>
      </div>
      <div id={`${id}-note`} className="grid gap-1 text-body text-mu empty:hidden">
        {error && <p role="alert" className="text-destructive">{error}</p>}
        {shown && <p>{shown}</p>}
        {hint && <p>{hint}</p>}
      </div>
    </div>
  )
}
