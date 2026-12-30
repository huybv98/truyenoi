import Link from 'next/link'
import type { DuplicateCandidate } from '@truyenoi/api/types'

const LINK = 'inline-flex min-h-11 items-center font-medium focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11'

// Two stories may share a title (spec 2026-12-30-ten-nhom-dich), so this list only informs.
export function DuplicatesTable({ items }: { items: DuplicateCandidate[] }) {
  return (
    <section className="mt-5" aria-labelledby="dup-h">
      <h2 id="dup-h" className="pb-2 text-base font-bold">Truyện có thể bị trùng</h2>
      {items.length === 0 && <p className="text-sm text-mu">Không có truyện nào bị trùng.</p>}
      {items.length > 0 && (
        <>
          <p className="pb-2 text-sm text-mu">Chỉ để biết: các truyện này được phép cùng tồn tại. Cần xóa thì vào <Link href="/quan-tri/truyen" className={`${LINK} text-ac`}>Quản lý truyện</Link>.</p>
          <div className="overflow-x-auto rounded-2xl border border-line bg-sf p-2 shadow-3">
            <table className="w-full min-w-[560px] border-collapse text-left text-body">
              <thead><tr className="text-mu">{['Truyện', 'Tác giả', 'Người đăng', 'Trùng với'].map((c) => <th key={c} className="bg-sf2 px-3 py-2.5 font-semibold first:rounded-tl-xl last:rounded-tr-xl">{c}</th>)}</tr></thead>
              <tbody>
                {items.map((d) => (
                  <tr key={d.story.id} data-testid="admin-duplicate" className="border-t border-bd">
                    <td className="px-3 py-2"><Link href={`/truyen/${d.story.slug}`} className={LINK}>{d.story.title}</Link></td>
                    <td className="px-3 py-2">{d.story.author.name}</td>
                    <td className="px-3 py-2 text-mu">{d.uploader}</td>
                    <td className="px-3 py-2"><Link href={`/truyen/${d.duplicateOf.slug}`} className={LINK}>{`${d.duplicateOf.title} · ${d.duplicateOf.author.name}`}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
