// The server that a phone on the same Wi-Fi tests the app against: the web in production mode, a database and a bucket of its own.
// Everything here is a throw-away value of that test server. How to use it: apps/mobile/README.md, or run it without arguments.
import { spawn, spawnSync } from 'node:child_process'
import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { connect, createServer } from 'node:net'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const ROOT = join(import.meta.dirname, '../../..')
const WEB = join(ROOT, 'apps/web')
const POSTGRES = 'truyenoi-postgres-1'
const STORE = 'truyenoi-app-s3'
const DATABASE = 'truyen_app'
const DATABASE_URL = `postgres://truyen:truyen@localhost:5434/${DATABASE}`
const WEB_PORT = 3200
const STORE_PORT = 9010
/** On this computer only: a connection to it ends the server, and only one server can hold it. */
const CONTROL_PORT = 3201

const fail = (message) => { console.error(`\n${message}`); process.exit(1) }

const run = (command, args, options) => {
  const done = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (done.status !== 0) fail(`Không chạy được: ${[command, ...args].join(' ')}`)
}
const docker = (...args) => {
  const { status, stdout, stderr } = spawnSync('docker', args, { encoding: 'utf8' })
  return { ok: status === 0, out: `${stdout ?? ''}`.trim(), error: `${stderr ?? ''}`.trim() }
}
const mustDocker = (...args) => {
  const { ok, out, error } = docker(...args)
  return ok ? out : fail(`docker ${args[0]}: ${error || 'không tìm thấy lệnh docker'}`)
}
const psql = (database, sql) => mustDocker('exec', POSTGRES, 'psql', '-U', 'truyen', '-d', database, '-tAc', sql)

const until = async (ready, what) => {
  for (let i = 0; i < 60; i++) { if (await ready()) return; await sleep(1000) }
  fail(`${what} chưa sẵn sàng sau một phút.`)
}
const answers = (url) => fetch(url).then((answer) => answer.ok, () => false)

/** The address of this computer on the network that leads to the internet. Connecting a UDP socket sends nothing. */
async function ownAddress() {
  const socket = createSocket('udp4')
  socket.connect(53, '192.0.2.1')
  const [error] = await Promise.race([once(socket, 'connect').then(() => []), once(socket, 'error')])
  if (error) fail('Máy tính chưa vào mạng nào.')
  const { address } = socket.address()
  socket.close()
  return address
}
const ownAddresses = () => Object.values(networkInterfaces()).flat().map((network) => network.address)
async function address() {
  const given = process.argv[3]
  if (!given) return ownAddress()
  const own = ownAddresses()
  return own.includes(given) ? given : fail(`${given} không phải địa chỉ của máy tính này. Máy có: ${own.join(', ')}`)
}

/** `store` is where this program finds the bucket: the seed fills a bucket only at localhost. The phone needs the real address. */
function settings(host, store) {
  // Next and the seed read apps/web/.env by themselves. A name that is set here, also to nothing, wins over it: no key of a real service gets in.
  const names = readFileSync(join(WEB, '.env.example'), 'utf8').matchAll(/^([A-Z0-9_]+)=/gm)
  return {
    ...process.env,
    ...Object.fromEntries([...names].map(([, name]) => [name, ''])),
    // The exceptions, and only from the shell that starts this program: with the first the phone gets push, with the other two Google's sign-in.
    EXPO_ACCESS_TOKEN: process.env.EXPO_ACCESS_TOKEN ?? '',
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? '',
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? '',
    MOCK: '0',
    SITE_URL: `http://${host}:${WEB_PORT}`,
    DATABASE_URL,
    S3_ENDPOINT: `http://${store}:${STORE_PORT}`,
    S3_REGION: 'us-east-1',
    S3_BUCKET: 'truyen-app',
    S3_ACCESS_KEY_ID: 'truyen',
    S3_SECRET_ACCESS_KEY: 'truyen-secret',
    MEDIA_BASE_URL: `http://${host}:${STORE_PORT}/truyen-app`,
    BETTER_AUTH_SECRET: 'device-test-only-secret-0123456789abcdef',
    CRON_SECRET: 'device-test-only',
    NEXT_TELEMETRY_DISABLED: '1',
  }
}
/** Whatever ends this program, also Ctrl+C or a step that fails, runs `close`. */
const atExit = (close) => {
  process.on('exit', close)
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit())
}
const pnpm = (script, env) => run(`pnpm ${script}`, [], { shell: true, cwd: ROOT, env })

async function startPostgres() {
  if (!docker('version').ok) fail('Docker chưa chạy. Mở Docker Desktop, đợi nó sẵn sàng rồi chạy lại.')
  if (!docker('start', POSTGRES).ok) run('docker', ['compose', 'up', '-d', '--wait', 'postgres'], { cwd: ROOT })
  await until(() => docker('exec', POSTGRES, 'pg_isready', '-U', 'truyen', '-d', 'postgres').ok, 'Postgres')
}
/** A container made before docker-compose.yml kept the port to this computer is open to the network until it is made again. */
const openPostgres = () => {
  const open = docker('port', POSTGRES, '5432').out.split('\n').some((line) => line && !line.startsWith('127.0.0.1:'))
  return open ? `
CHÚ Ý: cơ sở dữ liệu (cổng 5434) đang mở cho mọi máy trong mạng Wi-Fi, cả khi server thử đã dừng.
Để đóng lại, chạy một lần ở thư mục gốc của dự án: docker compose up -d postgres
Dữ liệu giữ nguyên. Phần nào đang dùng cơ sở dữ liệu sẽ mất kết nối vài giây.` : ''
}
const storeReady = () => until(() => answers(`http://localhost:${STORE_PORT}/health`), 'Kho ảnh và audio')

/** Made again each time, because the address can have changed. The files are in the volume. */
async function startStore(host) {
  docker('rm', '-f', STORE)
  mustDocker('run', '-d', '--name', STORE, '-p', `127.0.0.1:${STORE_PORT}:9000`, '-p', `${host}:${STORE_PORT}:9000`,
    '-e', 'RUSTFS_ACCESS_KEY=truyen', '-e', 'RUSTFS_SECRET_KEY=truyen-secret', '-v', `${STORE}:/data`, 'rustfs/rustfs:1.0.7')
  await storeReady()
}

async function start() {
  const host = await address()
  const site = `http://${host}:${WEB_PORT}`
  const env = settings(host, 'localhost')
  let web
  // Whatever ends this program also closes the ports to the network.
  const lock = createServer(() => process.exit())
  lock.listen(CONTROL_PORT, '127.0.0.1')
  await Promise.race([once(lock, 'listening'), once(lock, 'error').then(() => fail('Server thử đang chạy ở cửa sổ khác. Dừng nó trước: node apps/mobile/scripts/test-server.mjs stop'))])
  atExit(() => { web?.kill(); docker('stop', '-t', '2', STORE); console.log('\nĐã dừng server thử.') })

  await startPostgres()
  await startStore(host)
  if (psql('postgres', `select 1 from pg_database where datname = '${DATABASE}'`) !== '1') psql('postgres', `create database ${DATABASE}`)
  pnpm('db:migrate', env)
  if (psql(DATABASE, 'select exists (select from stories)') === 'f') pnpm('db:seed', env)
  pnpm('build', env)

  // Next directly, not through pnpm: only then does it end together with this program.
  web = spawn(process.execPath, [join(WEB, 'node_modules/next/dist/bin/next'), 'start', '-H', host, '-p', String(WEB_PORT)], { cwd: WEB, env: settings(host, host), stdio: 'inherit' })
  web.on('exit', () => fail('Web đã dừng.'))
  await until(() => answers(`${site}/dang-nhap`), 'Web')
  console.log(`
Server thử đang chạy ở:  ${site}

Mở địa chỉ này bằng trình duyệt của điện thoại, trong cùng mạng Wi-Fi. Thấy trang đăng nhập là được.
Giữ cửa sổ này mở và đừng để máy tính ngủ. Muốn dừng thì bấm Ctrl+C.
${openPostgres()}`)
}

async function reset() {
  const host = await address()
  await startPostgres()
  const running = docker('inspect', '-f', '{{.State.Running}}', STORE)
  if (!running.ok) fail('Chưa có gì để làm mới. Chạy lệnh start trước.')
  if (running.out === 'false') {
    atExit(() => docker('stop', '-t', '2', STORE))
    mustDocker('start', STORE)
  }
  await storeReady()
  const env = settings(host, 'localhost')
  pnpm('db:migrate', env)
  pnpm('db:seed', env)
  console.log('\nDữ liệu thử đã về như ban đầu. Mọi người đang đăng nhập phải đăng nhập lại.')
}

const listens = (host) => new Promise((resolve) => {
  const socket = connect(WEB_PORT, host)
  socket.on('connect', () => { socket.destroy(); resolve(true) }).on('error', () => resolve(false))
})

async function stop() {
  const socket = connect(CONTROL_PORT, '127.0.0.1')
  // It closes when the server is gone, or at once when none runs.
  await new Promise((resolve) => socket.on('error', () => {}).on('close', resolve))
  docker('stop', '-t', '2', STORE)
  // A server that was killed ends its web only on Windows, and another program can hold the port too.
  const answering = await Promise.all(ownAddresses().map((host) => listens(host)))
  if (answering.includes(true)) {
    fail(`Kho tệp đã dừng, nhưng cổng ${WEB_PORT} vẫn có chương trình trả lời, có thể là web của server thử còn sót. Tắt nó trong PowerShell:
  Stop-Process -Id (Get-NetTCPConnection -LocalPort ${WEB_PORT} -State Listen).OwningProcess
${openPostgres()}`)
  }
  const kept = docker('inspect', '-f', '{{.State.Running}}', POSTGRES).out === 'true'
  console.log(`Đã dừng server thử.${kept ? ` ${POSTGRES} vẫn chạy, vì phần web của dự án cũng dùng nó.` : ''}${openPostgres()}`)
}

const commands = { start, reset, stop }
const command = commands[process.argv[2]]
if (!command) {
  console.log(`Cách dùng, ở thư mục gốc của dự án:
  node apps/mobile/scripts/test-server.mjs start [địa chỉ]   bật server cho điện thoại (tự tìm địa chỉ Wi-Fi của máy này)
  node apps/mobile/scripts/test-server.mjs reset             đưa dữ liệu thử về như ban đầu
  node apps/mobile/scripts/test-server.mjs stop              dừng server`)
} else if (process.env.DATABASE_URL && process.env.DATABASE_URL !== DATABASE_URL) {
  fail(`Server thử chỉ làm việc trên cơ sở dữ liệu ${DATABASE}, mà DATABASE_URL đang trỏ tới nơi khác. Xóa biến đó rồi chạy lại.`)
} else await command()
