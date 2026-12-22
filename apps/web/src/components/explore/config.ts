// Kept out of the 'use client' files: a Server Component cannot read values exported from them.
export type View = 'list' | 'grid'
export const PAGE_SIZE: Record<View, number> = { list: 20, grid: 24 }
