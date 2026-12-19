import type { Tag } from '@/lib/api/types'
import { slugify } from '@/lib/text'

// Free tags an author adds to a story (spec 2026-12-19 B3). Shared by the story form (early feedback) and the service.
export const MAX_TAGS = 10
export const TAG_MAX_LEN = 30
const BAD_TAG = `Mỗi tag dài 1–${TAG_MAX_LEN} ký tự, có chữ hoặc số`

// One spelling per tag: trimmed, single spaces, lower case. Two names with the same slug are the same tag.
export const tagOf = (raw: string): Tag => {
  const name = raw.trim().replace(/\s+/g, ' ').toLowerCase()
  return { slug: slugify(name), name }
}

export function normalizeTags(raw: string[]): { ok: true; tags: Tag[] } | { ok: false; message: string } {
  const out = new Map<string, Tag>()
  for (const r of raw) {
    const t = tagOf(r)
    if (!t.name || t.name.length > TAG_MAX_LEN || !t.slug) return { ok: false, message: BAD_TAG }
    if (!out.has(t.slug)) out.set(t.slug, t)
  }
  if (out.size > MAX_TAGS) return { ok: false, message: `Tối đa ${MAX_TAGS} tag` }
  return { ok: true, tags: [...out.values()] }
}
