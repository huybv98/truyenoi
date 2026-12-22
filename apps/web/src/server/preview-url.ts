import { mediaUrl } from '@/server/media-url'
import { isMockMode } from '@/server/repo'

// For forms that show stored files: mock keys are already site paths, and mock mode has no backend env to read.
// Kept out of media-url.ts, which the Postgres repo imports: importing the repo there would make a cycle.
export const previewUrl = (key: string): string => (isMockMode() ? key : mediaUrl(key))
