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

// Author ids derive from the pen name; seed data and new stories share this rule. A name with no Latin letter has no slug, so it
// stands for itself: two such authors must not share one id.
export const authorRefOf = (name: string): AuthorRef => ({ id: 'a-' + (slugify(name) || norm(name)), name })
