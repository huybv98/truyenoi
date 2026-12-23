'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import type { Genre, Me } from '@truyenoi/api/types'
import { cn } from '@/lib/utils'
import { BottomNav, activeNavKey } from './BottomNav'
import { Footer } from './Footer'
import { Header } from './Header'
import { UnreadProvider } from './unread'

// Sub-screen titles for the app header; null means a main screen.
export function screenTitle(pathname: string): string | null {
  if (pathname.startsWith('/truyen')) return pathname.endsWith('/binh-luan') ? 'Bình luận' : pathname.endsWith('/danh-gia') ? 'Đánh giá' : 'Trang truyện'
  if (pathname === '/dang-nhap') return 'Đăng nhập'
  if (pathname === '/dang-ky') return 'Đăng ký'
  if (pathname === '/quen-mat-khau') return 'Quên mật khẩu'
  if (pathname.startsWith('/tac-gia')) return 'Khu tác giả'
  if (pathname.startsWith('/quan-tri')) return 'Quản trị'
  if (pathname === '/thong-bao') return 'Thông báo'
  if (pathname === '/toi/dang-ky-tac-gia') return 'Đăng ký tác giả'
  if (pathname === '/toi/ho-so') return 'Sửa hồ sơ'
  return null
}

const MAIN_SCREENS = ['/', '/kham-pha', '/tu-truyen', '/toi']

// Owner's call (2026-12-13): these screens use the whole window width, not the 1120px reading column.
const isWideScreen =(pathname: string) => /^\/(tac-gia|quan-tri)(\/|$)/.test(pathname) || pathname === '/thong-bao' || pathname === '/toi'

export function SiteChrome({ viewer, genres, unread, contactEmail, children }: { viewer: Me | null; genres: Genre[]; unread: number; contactEmail: string | null; children: ReactNode }) {
  const pathname = usePathname()
  const sp = useSearchParams()
  const title = screenTitle(pathname)
  const qs = sp.toString()
  return (
    // display: contents keeps header, page and footer as flex children of body; the variable reaches every container-page inside.
    <UnreadProvider count={unread}>
    <div className={cn('contents', isWideScreen(pathname) && '[--page-max:none]')}>
      <Header variant={title ? 'sub' : 'main'} title={title ?? undefined} viewer={viewer} genres={genres} path={qs ? `${pathname}?${qs}` : pathname} />
      {/* The layout owns the one main landmark, so pages, 404 and error screens never nest a second one. */}
      <main className="flex-1">{children}</main>
      {/* The author and admin workspaces are tools, not a reading page: no marketing footer (its copy also collides with the quota labels). */}
      {!pathname.startsWith('/tac-gia') && !pathname.startsWith('/quan-tri') && <Footer contactEmail={contactEmail} />}
      {MAIN_SCREENS.includes(pathname) && <BottomNav active={activeNavKey(pathname, sp)} />}
    </div>
    </UnreadProvider>
  )
}
