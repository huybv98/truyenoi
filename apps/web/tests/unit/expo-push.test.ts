// @vitest-environment node
import { goneTickets, sendExpo, type ExpoMessage } from '@/server/expo-push'

const env = vi.hoisted((): { expoAccessToken?: string } => ({}))
vi.mock('@/server/env', () => ({ serverEnv: () => env }))

const fetchMock = vi.fn<typeof fetch>()
const log = vi.spyOn(console, 'error')
const SEND = 'https://exp.host/--/api/v2/push/send'

const tok = (name: string) => `ExponentPushToken[${name.padEnd(12, '_')}]`
const msg = (name: string, o: Partial<ExpoMessage> = {}): ExpoMessage => ({
  to: tok(name), platform: 'android', body: 'Mùa Hạ vừa có chương 5.', tag: 'story:s1', data: { id: 'n1', href: '/truyen/mua-ha/chuong/5' }, ...o,
})
const requests = () => fetchMock.mock.calls.map(([url, init]) => ({ url, init: init!, body: JSON.parse(init!.body as string) as unknown }))
const sentTo = () => requests().map((r) => (r.body as { to: string }[]).map((m) => m.to))
const answer = (body: unknown, status = 200) => async () => Response.json(body, { status })
const logged = () => JSON.stringify(log.mock.calls)

beforeEach(() => {
  env.expoAccessToken = 'bi-mat'
  fetchMock.mockReset()
  log.mockReset().mockImplementation(() => {})
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('sendExpo', () => {
  it('gửi đúng trường cho từng hệ máy, kèm khóa', async () => {
    fetchMock.mockImplementation(answer({ data: [{ status: 'ok', id: 't1' }, { status: 'ok', id: 't2' }] }))
    expect(await sendExpo([msg('a'), msg('i', { platform: 'ios' })])).toEqual([
      { token: tok('a'), ticket: 't1', gone: false }, { token: tok('i'), ticket: 't2', gone: false },
    ])
    const [{ url, init, body }] = requests()
    expect([url, init.method]).toEqual([SEND, 'POST'])
    expect(init.headers).toEqual({ authorization: 'Bearer bi-mat', accept: 'application/json', 'content-type': 'application/json' })
    const both = { body: 'Mùa Hạ vừa có chương 5.', data: { id: 'n1', href: '/truyen/mua-ha/chuong/5' }, ttl: 86_400, priority: 'high' }
    expect(body).toEqual([
      { to: tok('a'), ...both, channelId: 'default', tag: 'story:s1' },
      { to: tok('i'), ...both, collapseId: 'story:s1', sound: null },
    ])
  })
  it('mỗi lần gọi tối đa 100 tin, kết quả đúng thứ tự', async () => {
    fetchMock.mockImplementation(async (_url, init) => Response.json({ data: (JSON.parse(init!.body as string) as { to: string }[]).map((m) => ({ status: 'ok', id: `phieu ${m.to}` })) }))
    const messages = Array.from({ length: 250 }, (_, i) => msg(`m${i}`))
    expect(await sendExpo(messages)).toEqual(messages.map((m) => ({ token: m.to, ticket: `phieu ${m.to}`, gone: false })))
    expect(sentTo().map((t) => t.length)).toEqual([100, 100, 50])
  })
  it('không có tin nào, hoặc chưa có khóa: không gọi', async () => {
    expect(await sendExpo([])).toEqual([])
    env.expoAccessToken = undefined
    expect(await sendExpo([msg('a')])).toEqual([{ token: tok('a'), ticket: null, gone: false }])
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('DeviceNotRegistered là máy không còn; lỗi khác và phiếu lạ không kéo theo phiếu bên cạnh', async () => {
    fetchMock.mockImplementation(answer({ data: [
      { status: 'error', message: `"${tok('mat')}" is not a registered push notification recipient`, details: { error: 'DeviceNotRegistered', expoPushToken: tok('mat') } },
      { status: 'error', message: `quá lớn ${tok('lon')}`, details: { error: 'MessageTooBig' } },
      { status: 'ok' }, 'la', null, { status: 'ok', id: 't6' },
    ] }))
    const names = ['mat', 'lon', 'thieu-id', 'chuoi', 'null', 'tot', 'khong-co-phieu']
    expect(await sendExpo(names.map((n) => msg(n)))).toEqual(names.map((n) => ({ token: tok(n), ticket: n === 'tot' ? 't6' : null, gone: n === 'mat' })))
    expect(logged()).toContain('MessageTooBig')
    expect(logged()).not.toContain('PushToken')
  })
  it('lỗi 500, trang HTML, mất mạng: không ném, không coi máy nào là mất, log không có token', async () => {
    const failed = [{ token: tok('a'), ticket: null, gone: false }]
    fetchMock.mockImplementationOnce(answer({ errors: [{ code: 'INTERNAL_SERVER_ERROR', message: tok('a') }] }, 500))
    expect(await sendExpo([msg('a')])).toEqual(failed)
    expect(logged()).toContain('INTERNAL_SERVER_ERROR')
    fetchMock.mockImplementationOnce(async () => new Response(`<html>${tok('a')}</html>`, { status: 502 }))
    expect(await sendExpo([msg('a')])).toEqual(failed)
    expect(logged()).toContain('502')
    fetchMock.mockRejectedValueOnce(new TypeError(`fetch failed ${tok('a')}`))
    expect(await sendExpo([msg('a')])).toEqual(failed)
    expect(logged()).toContain('TypeError')
    expect(logged()).not.toContain('PushToken')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
  it('quá 5 giây thì bỏ', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => { const c = new AbortController(); setTimeout(() => { c.abort(new DOMException('x', 'TimeoutError')) }, ms); return c.signal })
    vi.useFakeTimers()
    fetchMock.mockImplementation((_url, init) => new Promise((_, reject) => { init!.signal!.addEventListener('abort', () => { reject(init!.signal!.reason as Error) }) }))
    let done: unknown
    void sendExpo([msg('a')]).then((r) => { done = r })
    await vi.advanceTimersByTimeAsync(4_999)
    expect(done).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1)
    expect(done).toEqual([{ token: tok('a'), ticket: null, gone: false }])
    expect(logged()).toContain('TimeoutError')
    timeout.mockRestore()
  })
})

describe('token của dự án Expo khác', () => {
  const projectOf = (to: string) => (to.includes('la1') ? '@la/mot' : to.includes('la2') ? '@la/hai' : '@truyenoi/app')
  // As Expo does it: tokens of more than one project and nothing is sent.
  const expo: typeof fetch = async (_url, init) => {
    const to = (JSON.parse(init!.body as string) as { to: string }[]).map((m) => m.to)
    const details: Record<string, string[]> = {}
    for (const t of to) if (!t.includes('bo-sot')) (details[projectOf(t)] ??= []).push(t)
    if (Object.keys(details).length > 1) return Response.json({ errors: [{ code: 'PUSH_TOO_MANY_EXPERIENCE_IDS', message: `All push notification messages ${to[0]}`, details }] }, { status: 400 })
    if (!details['@truyenoi/app']) return Response.json({ errors: [{ code: 'UNAUTHORIZED', message: 'x' }] }, { status: 401 })
    return Response.json({ data: to.map((t) => ({ status: 'ok', id: `phieu ${t}` })) })
  }

  it('gửi lại một lần, mỗi dự án một lần gọi: máy của app vẫn nhận', async () => {
    fetchMock.mockImplementation(expo)
    const names = ['a', 'la1', 'b', 'la2', 'bo-sot', 'a']
    const got = await sendExpo(names.map((n, i) => msg(n, { data: { id: `n${i}`, href: '/' } })))
    const ours = ['a', 'b', 'a'].map((n) => ({ token: tok(n), ticket: `phieu ${tok(n)}`, gone: false }))
    expect(got.filter((r) => r.ticket)).toEqual(ours)
    expect(got.filter((r) => !r.ticket)).toEqual(['la1', 'la2'].map((n) => ({ token: tok(n), ticket: null, gone: false })))
    expect(sentTo().slice(1).sort((x, y) => y.length - x.length)).toEqual([[tok('a'), tok('b'), tok('a')], [tok('la1')], [tok('la2')]])
    expect(logged()).toContain('PUSH_TOO_MANY_EXPERIENCE_IDS')
    expect(logged()).not.toContain('PushToken')
  })
  it('vẫn bị từ chối thì thôi, không có lần thứ ba', async () => {
    fetchMock.mockImplementation(answer({ errors: [{ code: 'PUSH_TOO_MANY_EXPERIENCE_IDS', message: 'x', details: { '@truyenoi/app': [tok('a')], '@la/mot': [tok('la1')] } }] }, 400))
    expect((await sendExpo([msg('a'), msg('la1')])).map((r) => r.ticket)).toEqual([null, null])
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
  it('chi tiết lạ: không gửi lại, không ném', async () => {
    fetchMock.mockImplementation(answer({ errors: [{ code: 'PUSH_TOO_MANY_EXPERIENCE_IDS', message: 'x', details: 'la' }] }, 400))
    expect(await sendExpo([msg('a')])).toEqual([{ token: tok('a'), ticket: null, gone: false }])
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})

describe('goneTickets', () => {
  const tickets = ['mat', 'tot', 'loi', 'la', 'qua-han'].map((n) => ({ id: `t-${n}`, token: tok(n) }))
  it('chỉ trả phiếu có kết quả DeviceNotRegistered; phiếu Expo không còn giữ thì bỏ qua', async () => {
    fetchMock.mockImplementation(answer({ data: {
      't-mat': { status: 'error', message: tok('mat'), details: { error: 'DeviceNotRegistered' } },
      't-tot': { status: 'ok' }, 't-la': 5,
      't-loi': { status: 'error', message: tok('loi'), details: { error: 'InvalidCredentials', fcm: {} } },
    } }))
    expect(await goneTickets(tickets)).toEqual([{ id: 't-mat', token: tok('mat') }])
    const [{ url, init, body }] = requests()
    expect([url, body]).toEqual(['https://exp.host/--/api/v2/push/getReceipts', { ids: tickets.map((t) => t.id) }])
    expect(init.headers).toMatchObject({ authorization: 'Bearer bi-mat' })
    expect(logged()).toContain('InvalidCredentials')
    expect(logged()).not.toContain('PushToken')
  })
  it('hỏng cả lượt: không phiếu nào, không ném', async () => {
    fetchMock.mockImplementationOnce(answer({ errors: [{ code: 'X', message: 'x' }] }, 500)).mockRejectedValueOnce(new TypeError('x'))
    expect(await goneTickets(tickets)).toEqual([])
    expect(await goneTickets(tickets)).toEqual([])
  })
})
