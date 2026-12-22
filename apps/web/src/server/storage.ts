import {
  CreateBucketCommand, DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutBucketCorsCommand, PutBucketPolicyCommand, PutObjectCommand, S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { serverEnv } from '@/server/env'
import { isLocalUrl } from '@/server/local-host'

// Plain S3 only (R2 in production, the docker-compose S3 server in dev and tests).
let client: S3Client | undefined
// Lazy: importing this module reads no env and opens nothing; mock mode never calls these.
function s3(): S3Client {
  const { endpoint, region, accessKeyId, secretAccessKey } = serverEnv().s3
  return (client ??= new S3Client({
    endpoint, region, forcePathStyle: true, credentials: { accessKeyId, secretAccessKey },
    // The default (WHEN_SUPPORTED) signs a CRC32 of the empty body into presigned PUT URLs, which S3 and R2 then enforce on the real upload.
    requestChecksumCalculation: 'WHEN_REQUIRED',
  }))
}
const Bucket = () => serverEnv().s3.bucket

const isMissing = (e: unknown) => e instanceof S3ServiceException && e.$metadata.httpStatusCode === 404

// Both headers are signed, so a PUT of another type or size fails the signature; the size is still re-checked with headObject.
export function presignPut(key: string, contentType: string, sizeBytes: number, expiresInSec: number): Promise<string> {
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: Bucket(), Key: key, ContentType: contentType, ContentLength: sizeBytes }), {
    expiresIn: expiresInSec,
    // The presigner leaves content-type unsigned by default.
    signableHeaders: new Set(['content-type', 'content-length']),
  })
}

export async function headObject(key: string): Promise<{ sizeBytes: number } | null> {
  try {
    const r = await s3().send(new HeadObjectCommand({ Bucket: Bucket(), Key: key }))
    return { sizeBytes: r.ContentLength ?? 0 }
  } catch (e) {
    if (isMissing(e)) return null
    throw e
  }
}

// Inclusive byte range, as in the HTTP Range header; a shorter file returns what it has.
export async function readRange(key: string, start: number, end: number): Promise<Uint8Array | null> {
  try {
    const r = await s3().send(new GetObjectCommand({ Bucket: Bucket(), Key: key, Range: `bytes=${start}-${end}` }))
    return r.Body ? await r.Body.transformToByteArray() : null
  } catch (e) {
    if (isMissing(e)) return null
    throw e
  }
}

// Seed and tests only; users upload through presigned URLs.
export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<void> {
  await s3().send(new PutObjectCommand({ Bucket: Bucket(), Key: key, Body: body, ContentType: contentType }))
}

// DeleteObjects takes at most 1000 keys per call. A key that is already gone counts as deleted.
// Returns the keys that may still be stored (refused by the store, or in a call that failed) so the caller can record them for a retry.
export async function deleteObjects(keys: string[]): Promise<string[]> {
  const failed: string[] = []
  for (let i = 0; i < keys.length; i += 1000) {
    const part = keys.slice(i, i + 1000)
    try {
      const r = await s3().send(new DeleteObjectsCommand({ Bucket: Bucket(), Delete: { Objects: part.map((Key) => ({ Key })), Quiet: true } }))
      if (r.Errors?.length) {
        console.error(`[storage] delete failed for ${r.Errors.length} keys, first: ${r.Errors[0].Key} ${r.Errors[0].Code}`)
        failed.push(...r.Errors.flatMap((e) => (e.Key ? [e.Key] : [])))
      }
    } catch (e) {
      console.error('[storage] delete call failed', e)
      failed.push(...part)
    }
  }
  return failed
}

const BACKUP_TTL_MS = 3600_000
let backupCache: { at: number; value: number } | undefined

// Bytes of the nightly DB dumps under backups/: they count toward the R2 total (spec 6.10), not toward any author's quota.
// Cached 1 hour; a failure keeps the last good value (0 only if there never was one) and retries after the TTL.
export async function backupBytes(): Promise<number> {
  if (backupCache && Date.now() - backupCache.at < BACKUP_TTL_MS) return backupCache.value
  try {
    let total = 0
    let token: string | undefined
    do {
      const r = await s3().send(new ListObjectsV2Command({ Bucket: Bucket(), Prefix: 'backups/', ...(token && { ContinuationToken: token }) }))
      total += (r.Contents ?? []).reduce((n, o) => n + (o.Size ?? 0), 0)
      token = r.IsTruncated ? r.NextContinuationToken : undefined
    } while (token)
    backupCache = { at: Date.now(), value: total }
  } catch (e) {
    console.error('[storage] backup size failed', e)
    backupCache = { at: Date.now(), value: backupCache?.value ?? 0 }
  }
  return backupCache.value
}

// Seed and tests only; production buckets are created by the operator.
export async function ensureBucket(): Promise<void> {
  try {
    await s3().send(new CreateBucketCommand({ Bucket: Bucket() }))
  } catch (e) {
    if (!(e instanceof S3ServiceException && (e.name === 'BucketAlreadyOwnedByYou' || e.name === 'BucketAlreadyExists'))) throw e
  }
  // Dev only: MEDIA_BASE_URL points straight at the bucket, so media must be anonymously readable. Everything else (backups/) stays private; R2 is served by the Worker instead.
  if (!isLocalUrl(serverEnv().s3.endpoint)) return
  const resource = (prefix: string) => `arn:aws:s3:::${Bucket()}/${prefix}/*`
  await s3().send(new PutBucketPolicyCommand({
    Bucket: Bucket(),
    Policy: JSON.stringify({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Principal: '*', Action: ['s3:GetObject'], Resource: ['cover', 'page', 'audio', 'banner', 'avatar'].map(resource) }] }),
  }))
  // The browser PUTs to the presigned URL from the site's origin; content-type is signed, so it must be an allowed header.
  // :3100 is the Playwright server (playwright.config.ts), which shares this bucket when the suite runs with MOCK=0.
  const origins = [...new Set([serverEnv().siteUrl, 'http://localhost:3100'])]
  await s3().send(new PutBucketCorsCommand({
    Bucket: Bucket(),
    CORSConfiguration: { CORSRules: [{ AllowedOrigins: origins, AllowedMethods: ['PUT'], AllowedHeaders: ['content-type'], MaxAgeSeconds: 3600 }] },
  }))
}
