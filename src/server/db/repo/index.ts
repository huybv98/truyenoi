import type { Repo } from '@/server/repo'
import { chapterMethods } from './chapters'
import { commentMethods } from './comments'
import { libraryMethods } from './library'
import { notificationMethods } from './notifications'
import { rateLimitMethods } from './rate-limits'
import { storyMethods } from './stories'
import { uploadMethods } from './uploads'
import { userMethods } from './users'
import { usageMethods } from './usage'

// One plain object, so tests can spy on a method the same way they do on mockRepo.
export const pgRepo: Repo = {
  ...storyMethods, ...chapterMethods, ...commentMethods, ...libraryMethods, ...notificationMethods, ...userMethods, ...usageMethods, ...uploadMethods, ...rateLimitMethods,
}
