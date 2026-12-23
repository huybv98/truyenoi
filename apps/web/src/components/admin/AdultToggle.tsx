'use client'

import { useState } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { storyDetailSchema } from '@truyenoi/api/schemas'
import { Checkbox } from '@/components/ui/checkbox'

// Lets an admin mark a story 18+ while reviewing it, when its author forgot (spec 2026-12-13-pwa-18). Goes through the author
// PATCH, which admins may call on any story, so there is no admin-only endpoint for one flag.
export function AdultToggle({ id, title, initial }: { id: string; title: string; initial: boolean }) {
  const [on, setOn] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function save(next: boolean) {
    setBusy(true)
    setErr('')
    try {
      await apiFetch(`/api/v1/author/stories/${encodeURIComponent(id)}`, storyDetailSchema, { method: 'PATCH', body: JSON.stringify({ adult: next }) })
      setOn(next)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusy(false) }
  }

  return (
    // The cell is the 44px touch target; the box alone is too small to tap.
    <label className="flex min-h-11 cursor-pointer items-center gap-2 md:min-h-9 md:pointer-coarse:min-h-11">
      <Checkbox aria-label={`18+: ${title}`} checked={on} disabled={busy} onCheckedChange={(x) => void save(x === true)} />
      {err && <span role="alert" className="text-body whitespace-normal text-destructive">{err}</span>}
    </label>
  )
}
