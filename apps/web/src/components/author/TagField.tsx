'use client'

import { X } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { tagListSchema } from '@truyenoi/api/schemas'
import type { Tag } from '@truyenoi/api/types'
import { MAX_TAGS, TAG_MAX_LEN, tagOf } from '@truyenoi/api/tags'
import { Chip } from '@/components/common/Chip'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// Free tags for a story: Enter or a comma adds what was typed; tags already in use are suggested while typing.
export function TagField({ value, onChange, error }: { value: string[]; onChange: (tags: string[]) => void; error?: string }) {
  const [text, setText] = useState('')
  const [hints, setHints] = useState<Tag[]>([])
  const full = value.length >= MAX_TAGS
  const slugs = new Set(value.map((t) => tagOf(t).slug))

  useEffect(() => {
    const q = text.trim()
    if (!q) return
    // Debounced so typing a word sends one request, not one per key.
    const timer = setTimeout(() => {
      apiFetch(`/api/v1/tags?q=${encodeURIComponent(q)}`, tagListSchema).then(setHints, () => setHints([]))
    }, 250)
    return () => clearTimeout(timer)
  }, [text])

  function add(...raws: string[]) {
    setText('')
    setHints([])
    const next = [...value]
    const seen = new Set(slugs)
    for (const raw of raws) {
      const t = tagOf(raw)
      if (!t.slug || t.name.length > TAG_MAX_LEN || seen.has(t.slug) || next.length >= MAX_TAGS) continue
      seen.add(t.slug)
      next.push(t.name)
    }
    if (next.length > value.length) onChange(next)
  }

  const shown = text.trim() ? hints.filter((h) => !slugs.has(h.slug)) : []
  return (
    <div className="grid gap-2">
      <Label htmlFor="sf-tag" className="mt-2">Tag <span className="font-normal text-mu">(tối đa {MAX_TAGS}, Enter để thêm)</span></Label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Tag đã thêm">
          {value.map((t) => (
            <li key={t} className="inline-flex items-center gap-1 rounded-full border border-bd pl-2.5 text-body">
              #{t}
              <button type="button" aria-label={`Bỏ tag ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="inline-flex size-11 items-center justify-center rounded-full text-mu hover:text-fg focus-visible:outline-2 focus-visible:outline-ac md:size-7 md:pointer-coarse:size-11">
                <X size={12} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input
        id="sf-tag" value={text} disabled={full} maxLength={TAG_MAX_LEN + 1} aria-invalid={!!error}
        placeholder={full ? `Đã đủ ${MAX_TAGS} tag` : 'Ví dụ: xuyên không'}
        onChange={(e) => {
          const x = e.target.value
          if (x.includes(',')) { add(...x.split(',')); return }
          setText(x)
          if (!x.trim()) setHints([])
        }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (text.trim()) add(text) } }}
      />
      {shown.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Gợi ý tag">
          {shown.map((h) => <Chip key={h.slug} onClick={() => add(h.name)}>#{h.name}</Chip>)}
        </div>
      )}
      {error && <p role="alert" className="text-body text-destructive">{error}</p>}
    </div>
  )
}
