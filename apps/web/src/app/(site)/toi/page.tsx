import { Bell, BookBookmark, PenNib, PencilLine, Question, ShieldCheck, UserCircle } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { UserAvatar } from '@/components/common/UserAvatar'
import { AdultSetting } from '@/components/me/AdultSetting'
import { NotifySettings } from '@/components/me/NotifySettings'
import { RoleSwitcher } from '@/components/me/RoleSwitcher'
import { SignOutButton } from '@/components/me/SignOutButton'
import { ThemePanel } from '@/components/me/ThemePanel'
import { isMockMode } from '@/server/repo'
import { getNotifySettings, notifyChannels } from '@/server/services/notify-settings'
import { getViewer } from '@/server/session'

export const metadata = { title: 'Tôi · Truyện Ơi', robots: { index: false, follow: false } }

const ROLE_LABEL = { reader: 'Độc giả', author: 'Tác giả', mod: 'Điều hành viên', admin: 'Quản trị viên' } as const
const ITEM = 'flex min-h-12 w-full items-center gap-3 px-4 text-base focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ac'

function Item({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return <Link href={href} className={ITEM}>{icon}{children}</Link>
}

// The login wall keeps guests out; the guest branch below is no longer reachable.
export default async function Page() {
  const viewer = await getViewer()
  const notify = viewer && (await getNotifySettings(viewer))
  return (
    <div className="container-page pb-8">
      <h1 className="sr-only">Tài khoản</h1>
      {/* Full window width on web (SiteChrome): profile and account links on the left, appearance on the right. The app keeps one column in the same order. */}
      <div className="grid gap-x-6 md:grid-cols-2 md:items-start">
        <div className="flex items-center gap-3.5 py-5">
          {viewer?.avatarUrl ? <UserAvatar name={viewer.name} url={viewer.avatarUrl} className="size-14" />
            : <div aria-hidden className="grid size-14 flex-none place-items-center rounded-full bg-acs text-xl font-bold text-ac">{viewer ? viewer.name.charAt(0).toUpperCase() : '?'}</div>}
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
        <div className="md:col-start-2 md:row-span-2 md:row-start-1">
          <ThemePanel />
          {isMockMode() && <RoleSwitcher current={viewer?.role ?? null} />}
        </div>
        {viewer && (
          <nav aria-label="Tài khoản" className="mt-4 divide-y divide-bd overflow-hidden rounded-2xl border border-line bg-sf shadow-3">
            <Item href="/toi/ho-so" icon={<UserCircle size={20} aria-hidden />}>Sửa hồ sơ</Item>
            <Item href="/tu-truyen" icon={<BookBookmark size={20} aria-hidden />}>Tủ truyện</Item>
            <Item href="/thong-bao" icon={<Bell size={20} aria-hidden />}>Thông báo</Item>
            {viewer.role === 'author' || viewer.role === 'admin' ? <Item href="/tac-gia" icon={<PencilLine size={20} aria-hidden />}>Khu tác giả</Item>
              : <Item href="/toi/dang-ky-tac-gia" icon={<PenNib size={20} aria-hidden />}>Đăng ký làm tác giả</Item>}
            {viewer.role === 'admin' && <Item href="/quan-tri" icon={<ShieldCheck size={20} aria-hidden />}>Quản trị</Item>}
            {viewer.role === 'mod' && <Item href="/quan-tri" icon={<ShieldCheck size={20} aria-hidden />}>Kiểm duyệt</Item>}
            {/* The app has no footer, so the help and policy pages are reached from here. */}
            <Item href="/thong-tin/huong-dan" icon={<Question size={20} aria-hidden />}>Trợ giúp và chính sách</Item>
            <SignOutButton backend={!isMockMode()} />
          </nav>
        )}
        {viewer && notify && <NotifySettings userId={viewer.id} email={viewer.email} initial={notify} {...notifyChannels()} />}
        {viewer && <AdultSetting initial={viewer.showAdult} />}
      </div>
    </div>
  )
}
