export const ZIP_MAX = 200 * 1024 * 1024

// The page uploader takes File objects with an image type, so each entry gets one from its extension.
const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }
const typeOf = (path: string) => TYPES[path.toLowerCase().match(/\.(\w+)$/)?.[1] ?? '']
// Mac zips carry resource forks under __MACOSX and hidden files like .DS_Store; neither is a page.
const isPage = (path: string) => !!typeOf(path) && !path.split('/').some((part) => part === '__MACOSX' || part.startsWith('.'))
// "2.jpg" before "10.jpg": translators number pages without leading zeros.
const byName = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' }).compare

export async function readZipPages(file: File): Promise<File[]> {
  if (file.size > ZIP_MAX) throw new Error('Tệp zip lớn hơn 200MB')
  let entries: Record<string, Uint8Array>
  try {
    const data = new Uint8Array(await file.arrayBuffer())
    // Loaded only when an author imports a zip, so the form's bundle does not carry it.
    const { unzipSync } = await import('fflate')
    // shortcut: unzips on the main thread, so a large zip freezes the page for a few seconds; move to fflate's async unzip (a Worker) if authors complain.
    entries = unzipSync(data, { filter: (f) => isPage(f.name) })
  } catch {
    throw new Error('Không đọc được tệp zip này')
  }
  const paths = Object.keys(entries).sort(byName)
  if (!paths.length) throw new Error('Tệp zip không có ảnh nào')
  return paths.map((path) => new File([entries[path].slice()], path.slice(path.lastIndexOf('/') + 1), { type: typeOf(path) }))
}
