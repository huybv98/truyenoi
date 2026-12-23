import type { Genre, Me } from '@truyenoi/api/types'
import { norm, slugify } from '@truyenoi/api/text'
import { AppError } from '@/server/http'
import { getRepo } from '@/server/repo'
import { requireAdmin } from './admin'
import { invalid, notFound } from './shared'

const TAKEN = 'Thể loại này đã có'
const taken = () => new AppError('CONFLICT', 409, TAKEN)

function genreName(raw: string): string {
  const name = raw.trim()
  if (name.length < 2 || name.length > 40) throw invalid({ name: 'Tên thể loại dài 2–40 ký tự' })
  // The slug comes from the name; one with no letter or digit would have none.
  if (!slugify(name)) throw invalid({ name: 'Tên thể loại cần có chữ hoặc số' })
  return name
}

// Two genres whose names differ only by accents or case would look the same in every menu.
async function assertNameFree(name: string, except?: string): Promise<void> {
  if ((await getRepo().listGenres()).some((g) => g.slug !== except && norm(g.name) === norm(name))) throw taken()
}

// The slug is fixed at creation: it is in every /kham-pha?genres= link and story row, so a rename keeps it.
export async function createGenre(viewer: Me | null, raw: string): Promise<Genre> {
  requireAdmin(viewer)
  const name = genreName(raw)
  await assertNameFree(name)
  const g = { slug: slugify(name), name }
  if ((await getRepo().listGenres()).some((x) => x.slug === g.slug)) throw taken()
  await getRepo().insertGenre(g)
  return g
}

export async function renameGenre(viewer: Me | null, slug: string, raw: string): Promise<Genre> {
  requireAdmin(viewer)
  const name = genreName(raw)
  await assertNameFree(name, slug)
  if (!(await getRepo().renameGenre(slug, name))) throw notFound('Không tìm thấy thể loại')
  return { slug, name }
}

export async function reorderGenres(viewer: Me | null, slugs: string[]): Promise<void> {
  requireAdmin(viewer)
  if (!(await getRepo().reorderGenres(slugs))) throw new AppError('CONFLICT', 409, 'Danh sách thể loại đã thay đổi, tải lại trang')
}

export async function deleteGenre(viewer: Me | null, slug: string): Promise<void> {
  requireAdmin(viewer)
  const n = await getRepo().deleteGenre(slug)
  if (n === null) throw notFound('Không tìm thấy thể loại')
  if (n > 0) throw new AppError('CONFLICT', 409, `Thể loại đang có ${n} truyện`)
}
