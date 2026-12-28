import { AN, BINH, count, hold, json, offline, on, online, renewals, requests, session, stored, storedCookie, unauthenticated } from '../server'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { tagListSchema } from '@truyenoi/api/schemas'
import { renderRouter } from 'expo-router/testing-library'
import * as SecureStore from 'expo-secure-store'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'
import { onSignOut, signIn } from '@/api/auth'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
import { SessionProvider, useSession } from '@/api/session'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'
import { leaveApp } from '../lists'
import { Wrapper } from '../ui/wrapper'

jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(async () => true), hide: jest.fn() }))

/** Opens the app as after a cold start. */
const open = () => renderRouter('./app')
const loginScreen = () => screen.findByRole('header', { name: 'Đăng nhập' })
const home = (name: string) => screen.findByText(`Xin chào, ${name}`)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const login = async (email: string) => {
  await fireEvent.changeText(screen.getByLabelText('Email'), email)
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'mat-khau')
  await press('Đăng nhập')
}
const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(0) })

beforeEach(() => jest.useFakeTimers())

it('không có cookie: vào thẳng Đăng nhập, không gọi server', async () => {
  await open()
  await loginScreen()
  expect(requests).toEqual([])
  expect(screen).toHavePathname('/dang-nhap')
})

it('có cookie: màn chờ giữ tới khi biết ai đang dùng, rồi vào app', async () => {
  await stored('minhan')
  const slow = hold('GET /api/v1/me')
  await open()
  await settle()
  expect(screen.queryByRole('header')).toBeNull()
  expect(SplashScreen.hide).not.toHaveBeenCalled()
  await act(() => slow(json(AN)))
  await home('Minh An')
  expect(SplashScreen.hide).toHaveBeenCalled()
})

it.each([
  ['mất mạng', offline],
  ['server lỗi 5xx', () => on('GET /api/v1/me', () => json({}, 503))],
  ['phản hồi không đọc được', () => on('GET /api/v1/me', () => json({ id: 1 }))],
])('mở app khi %s: status offline, có Thử lại, không về đăng nhập', async (_, fail) => {
  await stored('minhan')
  fail()
  await open()
  await screen.findByRole('button', { name: 'Thử lại' })
  expect(screen.queryByRole('header', { name: 'Đăng nhập' })).toBeNull()
  expect(await storedCookie()).toContain('"minhan"')

  online()
  on('GET /api/v1/me', () => json(AN))
  await press('Thử lại')
  await home('Minh An')
})

it('mở app khi mất mạng rồi quay lại app khi đã có mạng: tự vào, không cần bấm Thử lại', async () => {
  await stored('minhan')
  offline()
  await open()
  await screen.findByRole('button', { name: 'Thử lại' })
  await leaveApp(5000)
  expect(screen.getByRole('button', { name: 'Thử lại' })).toBeOnTheScreen()
  online()
  await leaveApp(5000)
  await home('Minh An')
})

describe('mở app mà không đọc được phiên đã lưu trong máy: hiện Đăng nhập', () => {
  const locked = async () => {
    await stored('minhan')
    const read = jest.mocked(SecureStore.getItemAsync)
    const works = read.getMockImplementation()!
    read.mockRejectedValue(new Error('Keystore'))
    await open()
    await loginScreen()
    return () => read.mockImplementation(works)
  }

  it('quay lại app thì tự vào, không phải mở lại app', async () => {
    const unlock = await locked()
    await leaveApp(5000)
    expect(screen).toHavePathname('/dang-nhap')
    unlock()
    await leaveApp(5000)
    await home('Minh An')
    expect(await storedCookie()).toContain('"minhan"')
  })

  it('đã bấm đăng nhập người khác: quay lại app không đưa người cũ vào', async () => {
    const unlock = await locked()
    const answer = hold('POST /api/auth/sign-in/email')
    await login(BINH.email)
    unlock()
    await leaveApp(5000)
    expect(count('GET /api/v1/me')).toBe(0)
    await act(async () => answer(session('binh')))
    await home('Bình')
  })
})

describe('bấm Thử lại lần nữa khi lần đầu chưa có trả lời', () => {
  const ME = 'GET /api/v1/me'
  async function twice() {
    await stored('minhan')
    on(ME, () => json({}, 503))
    await open()
    await screen.findByRole('button', { name: 'Thử lại' })
    const first = hold(ME)
    await press('Thử lại')
    // The button waits this long, the server longer.
    await act(async () => { await jest.advanceTimersByTimeAsync(1500) })
    const second = hold(ME)
    await press('Thử lại')
    await settle()
    expect(count(ME)).toBe(3)
    return { first, second }
  }

  it('lần sau hỏng, lần đầu trả lời được: vẫn vào app', async () => {
    const { first, second } = await twice()
    await act(async () => second(json({}, 503)))
    await settle()
    expect(screen.queryByText(/^Xin chào/)).toBeNull()
    await act(async () => first(json(AN)))
    await home('Minh An')
  })

  it('lần đầu đã cho vào app, lần sau hỏng: không bị đẩy ra', async () => {
    const { first, second } = await twice()
    await act(async () => first(json(AN)))
    await home('Minh An')
    await act(async () => second(json({}, 503)))
    await settle()
    await home('Minh An')
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull()
  })
})

it('server không trả lời: hết giờ chờ thì báo lỗi, không kẹt ở màn chờ', async () => {
  await stored('minhan')
  // React Native's version runs on setTimeout, which the test moves forward; Node's does not.
  jest.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const controller = new AbortController()
    setTimeout(() => controller.abort(), ms)
    return controller.signal
  })
  jest.mocked(fetch).mockImplementation((_, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
  }))
  await open()
  await act(async () => { await jest.advanceTimersByTimeAsync(15_000) })
  await screen.findByRole('button', { name: 'Thử lại' })
  expect(SplashScreen.hide).toHaveBeenCalled()
})

it('gia hạn phiên lúc mở app không giữ màn đầu lại', async () => {
  await stored('minhan')
  hold('GET /api/auth/get-session')
  await open()
  await home('Minh An')
  expect(renewals()).toBe(1)
})

it('phiên đã hết ở server: về đăng nhập, SecureStore trống', async () => {
  await stored('minhan')
  on('GET /api/v1/me', unauthenticated)
  await open()
  await loginScreen()
  expect(await storedCookie()).toBeNull()
})

it('đang trong app mà API trả 401: về đăng nhập', async () => {
  await stored('minhan')
  await open()
  await home('Minh An')
  on('GET /api/v1/library', unauthenticated)
  await act(async () => { await expect(api('/api/v1/library', tagListSchema)).rejects.toMatchObject({ status: 401 }) })
  await loginScreen()
  expect(await storedCookie()).toBeNull()
})

it('đăng xuất khi mất mạng: vẫn về đăng nhập và SecureStore trống; người khác đăng nhập được ngay', async () => {
  await stored('minhan')
  await open()
  await home('Minh An')
  await fireEvent.press(screen.getByRole('tab', { name: 'Tôi' }))
  offline()
  await press('Đăng xuất')
  await loginScreen()
  expect(await storedCookie()).toBeNull()

  online()
  await login(BINH.email)
  await home('Bình')
  expect(screen.queryByText(/Minh An/)).toBeNull()
})

it('trở lại trước mặt: gọi getSession không quá một lần mỗi giờ, hỏi lại hồ sơ mỗi lần', async () => {
  await stored('minhan')
  await open()
  await home('Minh An')
  expect(renewals()).toBe(1)
  await leaveApp(0)
  expect(renewals()).toBe(1)
  await leaveApp(3600_000)
  await leaveApp(0)
  expect(renewals()).toBe(2)
  expect(count('GET /api/v1/me')).toBe(4)
})

describe('hỏi lại hồ sơ khi trở lại trước mặt', () => {
  const ME = 'GET /api/v1/me'

  it('chưa ai đăng nhập: không hỏi, không phá lần đăng nhập đang chờ', async () => {
    const SIGN_IN = 'POST /api/auth/sign-in/email'
    await open()
    await loginScreen()
    let answer = hold(SIGN_IN)
    await login(AN.email)
    await leaveApp(5000)
    await act(async () => answer(json({ code: 'INVALID_EMAIL_OR_PASSWORD', message: '' }, 401)))
    await settle()
    // The same form: its text and the reason of the refusal are there.
    expect(screen.getByLabelText('Email').props.value).toBe(AN.email)
    expect(screen.getByText('Email hoặc mật khẩu không đúng.')).toBeOnTheScreen()

    answer = hold(SIGN_IN)
    await press('Đăng nhập')
    await leaveApp(5000)
    expect(count(ME)).toBe(0)
    await act(async () => answer(session('minhan')))
    await home('Minh An')
    expect(await storedCookie()).toContain('"minhan"')
    expect(count(ME)).toBe(1)
  })

  it.each([['trước', false], ['sau', true]])('câu trả lời tới sau khi đăng xuất, %s khi người khác đăng nhập: không hiện người trước', async (_, next) => {
    await stored('minhan')
    await open()
    await home('Minh An')
    const answer = hold(ME)
    await leaveApp(5000)
    expect(count(ME)).toBe(2)
    await fireEvent.press(screen.getByRole('tab', { name: 'Tôi' }))
    await press('Đăng xuất')
    await loginScreen()
    on(ME, () => json(BINH))
    if (next) {
      await login(BINH.email)
      await home('Bình')
    }
    await act(async () => answer(json(AN)))
    await settle()
    if (next) await home('Bình')
    else expect(screen).toHavePathname('/dang-nhap')
    expect(screen.queryByText(/Minh An/)).toBeNull()
  })

  it('hồ sơ không đổi thì không màn nào vẽ lại vì nó; đổi thì thấy ngay', async () => {
    await stored('minhan')
    const seen: (string | undefined)[] = []
    function Who() {
      const { me } = useSession()
      useEffect(() => { seen.push(me?.name) }, [me])
      return null
    }
    await render(<Who />, { wrapper: ({ children }) => <Wrapper><SessionProvider>{children}</SessionProvider></Wrapper> })
    await settle()
    await leaveApp(5000)
    expect(count(ME)).toBe(2)
    expect(seen.slice(-2)).toEqual([undefined, 'Minh An'])
    on(ME, () => json({ ...AN, name: 'An mới' }))
    await leaveApp(5000)
    expect(seen.slice(-2)).toEqual(['Minh An', 'An mới'])
  })
})

// A stand-in for the later screens, which stays on screen while people come and go: it reads, changes and signs in.
const story = (name: string) => [{ slug: 'x', name }]
function Library() {
  const { me, status, refresh, signOut } = useSession()
  const { data } = useQuery({ queryKey: qk.library, queryFn: () => api('/api/v1/library', tagListSchema), enabled: status === 'in' })
  const queries = useQueryClient()
  const save = useMutation({ mutationFn: () => api('/api/v1/me/progress', tagListSchema, { method: 'PUT' }), retry: 3, retryDelay: 1000 })
  return (
    <>
      <Text>{`${status} ${me?.name ?? '-'} ${data?.map((t) => t.name).join() ?? '-'}`}</Text>
      <Button onPress={() => void refresh()}>Tải lại</Button>
      <Button onPress={() => void signOut()}>Ra</Button>
      <Button onPress={() => void signIn(AN.email, 'mat-khau').then(refresh)}>An vào</Button>
      <Button onPress={() => void signIn(BINH.email, 'mat-khau').then(refresh)}>Bình vào</Button>
      <Button onPress={() => void queries.invalidateQueries({ queryKey: qk.library })}>Làm mới</Button>
      <Button onPress={() => save.mutate()}>Lưu</Button>
    </>
  )
}
const probe = () => render(<Library />, { wrapper: ({ children }) => <Wrapper><SessionProvider>{children}</SessionProvider></Wrapper> })

it('đổi tài khoản: cache cũ mất, tiến độ đang chờ của tài khoản cũ không được gửi', async () => {
  await stored('minhan')
  on('GET /api/v1/library', ({ cookie }) => json(cookie?.includes('minhan') ? story('truyện của An') : []))
  on('PUT /api/v1/me/progress', () => json({}))
  await probe()
  await screen.findByText('in Minh An truyện của An')

  const timer = setTimeout(() => void api('/api/v1/me/progress', tagListSchema, { method: 'PUT' }), 2000)
  const off = onSignOut(() => clearTimeout(timer))
  const slow = hold('GET /api/v1/library')
  await press('Ra')
  await screen.findByText('out - -')
  await press('Bình vào')
  await screen.findByText('in Bình -')
  await act(() => slow(json(story('truyện của Bình'))))
  await screen.findByText('in Bình truyện của Bình')
  await act(async () => { await jest.advanceTimersByTimeAsync(5000) })
  expect(count('PUT /api/v1/me/progress')).toBe(0)
  off()
})

it('màn còn đứng đó khi đổi người: không ai thấy tủ truyện của người khác, làm mới tác động đúng thứ đang hiện', async () => {
  await stored('minhan')
  on('GET /api/v1/library', ({ cookie }) => json(story(cookie?.includes('minhan') ? 'của An' : 'của Bình')))
  await probe()
  await screen.findByText('in Minh An của An')
  await press('Ra')
  await screen.findByText('out - -')
  await press('Bình vào')
  await screen.findByText('in Bình của Bình')
  await press('Ra')
  await screen.findByText('out - -')
  const slow = hold('GET /api/v1/library')
  await press('An vào')
  await screen.findByText('in Minh An -')
  await act(() => slow(json(story('của An'))))
  await screen.findByText('in Minh An của An')
  on('GET /api/v1/library', () => json(story('mới của An')))
  await press('Làm mới')
  await screen.findByText('in Minh An mới của An')
})

it('màn còn đứng đó khi đổi người: thay đổi đang chờ gửi lại của người cũ không đi bằng phiên của người mới', async () => {
  await stored('minhan')
  on('GET /api/v1/library', () => json([]))
  on('PUT /api/v1/me/progress', () => json({}, 503))
  await probe()
  await screen.findByText('in Minh An')
  await press('Lưu')
  await settle()
  await press('Ra')
  await screen.findByText('out - -')
  await press('Bình vào')
  await screen.findByText('in Bình')
  await act(async () => { await jest.advanceTimersByTimeAsync(10_000) })
  expect(requests.filter((r) => r.route === 'PUT /api/v1/me/progress').map((r) => r.cookie)).toEqual([expect.stringContaining('=minhan')])
})

it('đang trong phiên mà mất mạng thì vẫn trong phiên; tên mới hiện sau refresh', async () => {
  await stored('minhan')
  on('GET /api/v1/library', () => json([]))
  await probe()
  await screen.findByText('in Minh An')
  offline()
  await press('Tải lại')
  await settle()
  await screen.findByText('in Minh An')
  online()
  on('GET /api/v1/me', () => json({ ...AN, name: 'An mới' }))
  await press('Tải lại')
  await screen.findByText('in An mới')
})

it('hai lần hỏi hồ sơ cùng lúc: câu trả lời cũ tới sau không đè tên mới, kể cả khi lần mới chưa trả lời', async () => {
  await stored('minhan')
  on('GET /api/v1/library', () => json([]))
  await probe()
  await screen.findByText('in Minh An')
  // The app came back and asked; meanwhile a new name was saved, so it asks again.
  const older = hold('GET /api/v1/me')
  await press('Tải lại')
  await settle()
  const newer = hold('GET /api/v1/me')
  await press('Tải lại')
  await settle()
  await act(async () => older(json({ ...AN, name: 'Tên cũ' })))
  await settle()
  expect(screen.queryByText('in Tên cũ')).toBeNull()
  await act(async () => newer(json({ ...AN, name: 'Tên mới' })))
  await screen.findByText('in Tên mới')

  const late = hold('GET /api/v1/me')
  await press('Tải lại')
  await settle()
  on('GET /api/v1/me', () => json({ ...AN, name: 'Tên mới nhất' }))
  await press('Tải lại')
  await screen.findByText('in Tên mới nhất')
  await act(async () => late(json({ ...AN, name: 'Tên mới' })))
  await settle()
  await screen.findByText('in Tên mới nhất')
})

it.each([['trước', true], ['sau', false]])('lần hỏi hồ sơ mới hơn hỏng: tên mới từ lần trước, về %s khi hỏng, vẫn hiện', async (_, early) => {
  await stored('minhan')
  on('GET /api/v1/library', () => json([]))
  await probe()
  await screen.findByText('in Minh An')
  // A new name was saved; then the app came back and asked once more.
  const saved = hold('GET /api/v1/me')
  await press('Tải lại')
  await settle()
  const newer = hold('GET /api/v1/me')
  await press('Tải lại')
  await settle()
  const answers = [() => saved(json({ ...AN, name: 'Tên mới' })), () => newer(json({}, 503))]
  for (const answer of early ? answers : answers.reverse()) { await act(async () => answer()); await settle() }
  expect(screen.getByText('in Tên mới')).toBeOnTheScreen()
})

it('"Hiện truyện 18+" đổi trên web: mọi danh sách theo nó bị bỏ, thứ khác thì không', async () => {
  await stored('minhan')
  on('GET /api/v1/library', () => json([]))
  let queries!: QueryClient
  function Cache() {
    const client = useQueryClient()
    useEffect(() => { queries = client }, [client])
    return null
  }
  await render(<><Library /><Cache /></>, { wrapper: ({ children }) => <Wrapper><SessionProvider>{children}</SessionProvider></Wrapper> })
  await screen.findByText('in Minh An')
  const lists = [qk.home, qk.explore({}), qk.related('x'), qk.search('x'), qk.similar('x'), qk.storyCount({})]
  // The shelves keep what this person chose to read, as on the web; a chapter that loads again counts as a read.
  const others = [qk.library, qk.genres, qk.story('x'), qk.chapter('x', 1), qk.notifications, qk.justBlocked]
  const fill = () => { for (const key of [...lists, ...others]) queries.setQueryData(key, story('x')) }
  const kept = (keys: readonly (readonly unknown[])[]) => keys.filter((key) => queries.getQueryData(key) !== undefined)
  fill()
  await leaveApp(5000)
  expect(kept(lists)).toEqual(lists)
  on('GET /api/v1/me', () => json({ ...AN, showAdult: true }))
  await leaveApp(5000)
  expect(kept(lists)).toEqual([])
  expect(kept(others)).toEqual(others)
  fill()
  on('GET /api/v1/me', () => json(AN))
  await leaveApp(5000)
  expect(kept(lists)).toEqual([])
})

it('đăng nhập xong mà chưa tải được hồ sơ: giữ phiên, có Thử lại', async () => {
  await open()
  await loginScreen()
  on('GET /api/v1/me', () => json({}, 503))
  await login(AN.email)
  await screen.findByRole('button', { name: 'Thử lại' })
  on('GET /api/v1/me', () => json(AN))
  await press('Thử lại')
  await home('Minh An')
  expect(await storedCookie()).toContain('"minhan"')
})
