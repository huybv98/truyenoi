import type { Repo } from '@/server/repo'
import { accountMethods } from './account'
import { adminStoryMethods } from './admin-stories'
import { applicationMethods } from './applications'
import { authorStatsMethods } from './author-stats'
import { blockMethods } from './blocks'
import { chapterMethods } from './chapters'
import { claimMethods } from './claims'
import { commentMethods } from './comments'
import { genreMethods } from './genres'
import { libraryMethods } from './library'
import { notificationMethods } from './notifications'
import { digestMethods } from './digest'
import { pushMethods } from './push'
import { rateLimitMethods } from './rate-limits'
import { reportMethods } from './reports'
import { reviewMethods } from './reviews'
import { storyMethods } from './stories'
import { tagMethods } from './tags'
import { chapterReportMethods } from './chapter-reports'
import { uploadMethods } from './uploads'
import { userMethods } from './users'
import { usageMethods } from './usage'

// One plain object, so tests can spy on a method the same way they do on mockRepo.
export const pgRepo: Repo = {
  ...storyMethods, ...chapterMethods, ...commentMethods, ...reviewMethods, ...blockMethods, ...libraryMethods, ...notificationMethods, ...pushMethods, ...digestMethods, ...userMethods, ...usageMethods, ...uploadMethods, ...rateLimitMethods, ...applicationMethods, ...authorStatsMethods, ...reportMethods, ...claimMethods, ...genreMethods, ...adminStoryMethods, ...tagMethods, ...chapterReportMethods, ...accountMethods,
}
