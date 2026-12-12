import { deleteObjects, ensureBucket, putObject } from '@/server/storage'

const publicUrl = (key: string) => `${process.env.S3_ENDPOINT}/${process.env.S3_BUCKET}/${key}`

it('bucket dev cho đọc công khai cover/page/audio, còn backups/ vẫn riêng', async () => {
  const id = crypto.randomUUID()
  const keys = [`cover/${id}.webp`, `page/${id}.webp`, `audio/${id}.mp3`, `backups/${id}.sql.gz`]
  await ensureBucket()
  try {
    for (const k of keys) await putObject(k, new Uint8Array([1, 2, 3]), 'application/octet-stream')
    expect(await Promise.all(keys.map(async (k) => (await fetch(publicUrl(k))).status))).toEqual([200, 200, 200, 403])
  } finally {
    await deleteObjects(keys)
  }
})

it('bucket dev cho trình duyệt ở SITE_URL PUT kèm content-type (CORS)', async () => {
  await ensureBucket()
  const res = await fetch(publicUrl(`cover/${crypto.randomUUID()}.webp`), {
    method: 'OPTIONS',
    headers: { origin: process.env.SITE_URL!, 'access-control-request-method': 'PUT', 'access-control-request-headers': 'content-type' },
  })
  expect(res.headers.get('access-control-allow-origin')).toBe(process.env.SITE_URL)
  expect(res.headers.get('access-control-allow-headers')?.toLowerCase()).toContain('content-type')
})
it('bucket dev cũng cho server e2e ở cổng 3100 PUT (MOCK=0 pnpm e2e)', async () => {
  await ensureBucket()
  const res = await fetch(publicUrl(`cover/${crypto.randomUUID()}.webp`), {
    method: 'OPTIONS',
    headers: { origin: 'http://localhost:3100', 'access-control-request-method': 'PUT', 'access-control-request-headers': 'content-type' },
  })
  expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:3100')
})
