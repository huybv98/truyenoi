import { serverEnv } from '@/server/env'
import { isMockMode } from '@/server/repo'

// Rows store keys; the URL is built on read so moving the media host needs no data change. Env is read on call, never at import.
export const mediaUrl = (key: string | null): string => (key === null ? '/cover-placeholder.svg' : `${serverEnv().mediaBaseUrl}/${key}`)

// For forms that show stored files: mock keys are already site paths, and mock mode has no backend env to read.
export const previewUrl = (key: string): string => (isMockMode() ? key : mediaUrl(key))
