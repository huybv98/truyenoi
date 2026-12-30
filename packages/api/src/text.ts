import type { AuthorRef } from './types'

// Strip Vietnamese diacritics so search and slugs ignore accents and case.
export function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function slugify(s: string): string {
  return norm(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Author ids derive from the pen name; seed data and new stories share this rule. A slug drops letters outside a-z, so a name that
// has any stands for itself: "Nhóm 墨香" and "Nhóm 天蚕" must not share one id.
export function authorRefOf(name: string): AuthorRef {
  const plain = norm(name)
  const slug = /[^\P{L}a-z]/u.test(plain) ? '' : slugify(name)
  return { id: 'a-' + (slug || plain), name }
}
