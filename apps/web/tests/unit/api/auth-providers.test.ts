import { GET } from '@/app/api/v1/auth-providers/route'
import { authProvidersSchema } from '@truyenoi/api/schemas'

const env = vi.hoisted((): { google?: unknown; apple?: unknown } => ({}))
vi.mock('@/server/env', () => ({ serverEnv: () => env }))
afterEach(() => { vi.unstubAllEnvs(); delete env.google; delete env.apple })
const read = async () => authProvidersSchema.strict().parse(await (await GET()).json())

it('khách đọc được: bên nào có khóa thì true, không lộ khóa', async () => {
  vi.stubEnv('MOCK', '0')
  expect(await read()).toEqual({ google: false, apple: false })
  env.google = { clientId: 'x', clientSecret: 'bi-mat' }
  expect(await read()).toEqual({ google: true, apple: false })
  env.apple = { privateKey: 'bi-mat' }
  expect(await read()).toEqual({ google: true, apple: true })
})
it('chế độ giả: cả hai false', async () => {
  vi.stubEnv('MOCK', '1')
  env.google = env.apple = {}
  expect(await read()).toEqual({ google: false, apple: false })
})
