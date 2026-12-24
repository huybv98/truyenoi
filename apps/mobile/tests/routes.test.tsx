import { BINH, on, stored, unauthenticated } from './server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { tagListSchema } from '@truyenoi/api/schemas'
import { renderRouter } from 'expo-router/testing-library'
import { useEffect } from 'react'
import { api } from '@/api/client'
import { useSession } from '@/api/session'
import { Button } from '@/ui/Button'
import { useToast } from '@/ui/Toast'

declare const __dirname: string
const { readdirSync } = jest.requireActual<{ readdirSync(path: string): string[] }>('node:fs')

it('gốc app/ không có màn nào: màn cần đăng nhập nằm trong (app), màn của khách trong (auth)', () => {
  const guarded = ['_layout.tsx', '(app)', '(auth)', '+not-found.tsx']
  expect(readdirSync(`${__dirname}/../app`).filter((name) => !guarded.includes(name))).toEqual([])
})

describe('địa chỉ không có trong app', () => {
  // The router's own page would list every screen of the app.
  const names = /kham-pha|thong-bao|truyen|toi|dang-nhap|sitemap|unmatched/i
  const lost = async () => {
    await screen.findByRole('header', { name: 'Không tìm thấy trang' })
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.queryByRole('link')).toBeNull()
    for (const text of screen.getAllByText(/./)) expect(text.children.join('')).not.toMatch(names)
    await fireEvent.press(screen.getByRole('button', { name: 'Về trang chủ' }))
  }

  it.each(['/abc', '/_sitemap', '/truyen/x/y/z'])('%s, khách: nói không tìm thấy, về Đăng nhập', async (initialUrl) => {
    await renderRouter('./app', { initialUrl })
    await lost()
    await screen.findByRole('header', { name: 'Đăng nhập' })
  })

  it.each(['/abc', '/_sitemap', '/truyen/x/y/z'])('%s, người đã đăng nhập: nói không tìm thấy, về trang chủ', async (initialUrl) => {
    await stored('minhan')
    await renderRouter('./app', { initialUrl })
    await lost()
    await screen.findByText('Xin chào, Minh An')
    expect(screen).toHavePathname('/')
  })
})

describe('một màn bất kỳ trong (app), không khai báo ở đâu', () => {
  const opened = jest.fn()
  const closed = jest.fn()
  function Story() {
    const { signOut } = useSession()
    const toast = useToast()
    useEffect(() => { opened(); return closed }, [])
    return <Button onPress={() => { toast('Đã lưu'); void signOut() }}>Ra</Button>
  }
  const open = () => renderRouter({ appDir: './app', overrides: { '(app)/truyen/[slug]/index': Story } }, { initialUrl: '/truyen/x' })
  const atSignIn = async () => {
    await screen.findByRole('header', { name: 'Đăng nhập' })
    expect(screen).toHavePathname('/dang-nhap')
    expect(closed).toHaveBeenCalledTimes(opened.mock.calls.length)
  }

  it('khách mở địa chỉ của nó: thấy Đăng nhập, màn không được dựng', async () => {
    await open()
    await atSignIn()
    expect(opened).not.toHaveBeenCalled()
  })

  it('đăng xuất ở đó: màn bị gỡ, về Đăng nhập, thông báo đang hiện vẫn còn; người sau vào trang chủ', async () => {
    await stored('minhan')
    await open()
    await fireEvent.press(await screen.findByRole('button', { name: 'Ra' }))
    await atSignIn()
    expect(opened).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Đã lưu')).toBeOnTheScreen()

    await fireEvent.changeText(screen.getByLabelText('Email'), BINH.email)
    await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'mat-khau')
    await fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }))
    await screen.findByText('Xin chào, Bình')
    expect(screen).toHavePathname('/')
    expect(screen.getByText('Đã lưu')).toBeOnTheScreen()
  })

  it('API trả 401 ở đó: màn bị gỡ, về Đăng nhập', async () => {
    await stored('minhan')
    await open()
    await screen.findByRole('button', { name: 'Ra' })
    on('GET /api/v1/library', unauthenticated)
    await act(async () => { await expect(api('/api/v1/library', tagListSchema)).rejects.toMatchObject({ status: 401 }) })
    await atSignIn()
    expect(opened).toHaveBeenCalledTimes(1)
  })
})
