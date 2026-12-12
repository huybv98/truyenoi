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
