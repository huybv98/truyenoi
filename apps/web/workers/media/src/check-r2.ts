import type { MediaBucket } from './index'

// Compile-time only: fails typecheck if the real R2Bucket stops fitting MediaBucket.
export const fits: MediaBucket = {} as R2Bucket
