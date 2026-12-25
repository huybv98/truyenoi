import { json, on, requests } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import type { LibraryItem, Notification } from '@truyenoi/api/types'
import { signOut } from '@/api/auth'
import { settle } from '../lists'

export const LIBRARY = 'GET /api/v1/me/library'
export const NOTICES = 'GET /api/v1/me/notifications'
export const READ_ALL = 'PUT /api/v1/me/notifications/read'
export const READ = (id: string) => `PUT /api/v1/me/notifications/${id}/read`
export const FAILED = 'Không thực hiện được. Thử lại sau.'

export const tabOf = (url: string) => new URL(url).searchParams.get('tab')
/** Each tab of the library, as the server answers it. The objects are read at the time of the call. */
export function serveLibrary(shelves: { reading?: LibraryItem[]; following?: LibraryItem[] }): void {
  on(LIBRARY, ({ url }) => json(shelves[tabOf(url) as 'reading' | 'following'] ?? []))
}

export const notice = (n: number, own: Partial<Notification> = {}): Notification => ({
  id: `n${n}`, kind: 'reply', text: `Tin ${n}`, href: `/truyen/truyen-${n}`, read: false, createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(), ...own,
})
/** The pages of `all`, 20 to a page, with the count of the unread ones among them. `all` is read at the time of the call. */
export const noticePages = (all: () => object[]) => ({ url }: { url: string }): Response => {
  const page = Number(new URL(url).searchParams.get('page') ?? 1)
  const items = all()
  return json({
    items: items.slice((page - 1) * 20, page * 20), page, pageSize: 20, total: items.length, hasMore: page * 20 < items.length,
    unreadCount: items.filter((item) => !(item as { read?: boolean }).read).length,
  })
}
export const sent = (route: string) => requests.filter((r) => r.route === route).length

export const bell = () => screen.getByRole('button', { name: /^Thông báo(,|$)/ }).props.accessibilityLabel as string

/** The first person leaves and the second signs in on the login screen that follows. */
export async function changePerson(): Promise<void> {
  await act(async () => { await signOut() })
  await settle()
  await fireEvent.changeText(screen.getByLabelText('Email'), 'binh@example.com')
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'mat-khau')
  await fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }))
  await settle(100)
}
