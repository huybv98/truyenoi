import { Bell, BookBookmark, PencilLine, ShieldCheck, SignOut } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { signOut } from '@/app/(site)/auth-actions'
import { RoleSwitcher } from '@/components/me/RoleSwitcher'
import { ThemePanel } from '@/components/me/ThemePanel'
import { isMockMode } from '@/server/repo'
import { getViewer } from '@/server/session'

export const metadata = { title: 'Tôi · Truyện Ơi', robots: { index: false, follow: false } }

const ROLE_LABEL = { reader: 'Độc giả', author: 'Tác giả', mod: 'Điều hành viên', admin: 'Quản trị viên' } as const
const ITEM = 'flex min-h-12 w-full items-center gap-3 px-4 text-base focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ac'

function Item({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return <Link href={href} className={ITEM}>{icon}{children}</Link>
}

// Guests get the theme panel and a login button; the e2e opens /toi signed out.
export default async function Page() {
  const viewer = await getViewer()
  return (
    <main className="container-page pb-8">
      <div className="max-w-xl">
        <div className="flex items-center gap-3.5 py-5">
          <div aria-hidden className="grid size-14 flex-none place-items-center rounded-full bg-acs text-xl font-bold text-ac">{viewer ? viewer.name.charAt(0).toUpperCase() : '?'}</div>
          {viewer ? (
            <div className="min-w-0">
              <div className="truncate text-lg font-bold">{viewer.name}</div>
              <div className="truncate text-sm text-mu">{viewer.email}</div>
              <div className="mt-0.5 text-xs text-ac">{ROLE_LABEL[viewer.role]}</div>
            </div>
          ) : (
            <Link href="/dang-nhap?next=/toi" className="inline-flex min-h-11 items-center rounded-lg bg-acb px-5 font-bold text-white shadow-btn focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac">Đăng nhập</Link>
          )}
        </div>
        <ThemePanel />
        {isMockMode() && <RoleSwitcher current={viewer?.role ?? null} />}
        {viewer && (
          <nav aria-label="Tài khoản" className="mt-4 divide-y divide-bd overflow-hidden rounded-2xl border border-line bg-sf shadow-3">
            <Item href="/tu-truyen" icon={<BookBookmark size={20} aria-hidden />}>Tủ truyện</Item>
            <Item href="/thong-bao" icon={<Bell size={20} aria-hidden />}>Thông báo <span className="text-xs text-mu">(P1)</span></Item>
            {(viewer.role === 'author' || viewer.role === 'admin') && <Item href="/tac-gia" icon={<PencilLine size={20} aria-hidden />}>Khu tác giả</Item>}
            {viewer.role === 'admin' && <Item href="/quan-tri" icon={<ShieldCheck size={20} aria-hidden />}>Quản trị</Item>}
            <form action={signOut}>
              <button type="submit" className={`${ITEM} text-left`}><SignOut size={20} aria-hidden />Đăng xuất</button>
            </form>
          </nav>
        )}
      </div>
    </main>
  )
}
