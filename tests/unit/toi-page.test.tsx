import { renderToStaticMarkup } from 'react-dom/server'

const h = vi.hoisted(() => ({ role: 'mod' }))
vi.mock('@/server/session', () => ({ getViewer: async () => ({ id: 'u1', name: 'An', email: 'a@x', avatarUrl: null, role: h.role, showAdult: false, readerSettings: null }) }))
vi.mock('@/components/me/AdultSetting', () => ({ AdultSetting: () => null }))
vi.mock('@/components/me/NotifySettings', () => ({ NotifySettings: (p: { pushKey: string | null; emailAvailable: boolean }) => <div data-notify={JSON.stringify([p.pushKey, p.emailAvailable])} /> }))
vi.mock('@/components/me/RoleSwitcher', () => ({ RoleSwitcher: () => null }))
vi.mock('@/components/me/SignOutButton', () => ({ SignOutButton: () => null }))
vi.mock('@/components/me/ThemePanel', () => ({ ThemePanel: () => null }))

import Page from '@/app/(site)/toi/page'

it.each([['mod', 'Kiểm duyệt'], ['admin', 'Quản trị']])('%s có mục %s tới /quan-tri', async (role, label) => {
  h.role = role
  const html = renderToStaticMarkup(await Page())
  expect(html).toMatch(new RegExp(`href="/quan-tri"[^>]*>.*?${label}</a>`))
})
it('độc giả không có mục quản trị', async () => {
  h.role = 'reader'
  expect(renderToStaticMarkup(await Page())).not.toContain('/quan-tri')
})
it('chế độ giả: có khung Thông báo, không có khóa push, dòng email hiện để xem giao diện', async () => {
  expect(renderToStaticMarkup(await Page())).toContain('data-notify="[null,true]"')
})
