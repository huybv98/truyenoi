import { serverEnv } from '@/server/env'

// Rows store keys; the URL is built on read so moving the media host needs no data change. Env is read on call, never at import.
export const mediaUrl = (key: string | null): string => (key === null ? '/cover-placeholder.svg' : `${serverEnv().mediaBaseUrl}/${key}`)
