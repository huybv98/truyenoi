import {
  authProvidersSchema, chapterAudioWithNavSchema, chapterSchema, commentPageSchema, deletePreviewSchema, homeFeedSchema, meSchema, notificationPageSchema, notifySettingsSchema,
  storyDetailSchema, tagListSchema,
} from '@truyenoi/api/schemas'
import { genresSchema } from '@/api/genres'
import { pageSchema as storyCount } from '@/explore/count-stories'
import { authorsSchema as filterAuthors } from '@/explore/FilterSheet'
import { authorsSchema as searchAuthors, storiesSchema as searchStories } from '@/explore/SearchScreen'
import { pageSchema as exploreStories } from '@/explore/use-explore'
import { blocksSchema } from '@/me/BlockedList'
import { itemsSchema as shelf } from '@/me/LibraryList'
import { pageSchema as contents } from '@/reader/TocSheet'
import { pageSchema as chapterPage } from '@/story/chapters-query'
import { relatedSchema } from '@/story/related'
import { pageSchema as similarStories } from '@/story/StoryNotFound'
import { pageSchema as reviewPage } from '@/story/use-reviews'

// No @types/node here (see tests/theme/tokens.test.ts).
declare const __dirname: string
const { readdirSync, readFileSync } = jest.requireActual<{
  readdirSync(path: string): string[]
  readFileSync(path: string, encoding: 'utf8'): string
}>('node:fs')

/** For each released answer in contracts/: how every call of the app that gets it reads it. */
const READS: Record<string, { parse(raw: unknown): unknown }[]> = {
  'auth-providers': [authProvidersSchema],
  authors: [filterAuthors, searchAuthors],
  blocks: [blocksSchema],
  'chapter-audio': [chapterAudioWithNavSchema],
  'chapter-comic': [chapterSchema],
  'chapter-text': [chapterSchema],
  chapters: [chapterPage, contents],
  comments: [commentPageSchema],
  'delete-preview': [deletePreviewSchema],
  genres: [genresSchema],
  home: [homeFeedSchema],
  library: [shelf],
  me: [meSchema],
  notifications: [notificationPageSchema],
  'notify-settings': [notifySettingsSchema],
  related: [relatedSchema],
  reviews: [reviewPage],
  stories: [exploreStories, storyCount, searchStories, similarStories],
  story: [storyDetailSchema],
  // Only the web's author form asks for tags so far; the app would read them with the same shared schema.
  tags: [tagListSchema],
}

// Fields a schema may miss without a word. They have to be in the samples, or nothing would show that the app reads them.
const OPTIONAL: [name: string, path: string][] = [
  ['comments', 'commentCount'],
  ['stories', 'items.0.periodViews'],
  ...['text', 'textUpdatedAt', 'comic', 'comicUpdatedAt'].map((field): [string, string] => ['me', `readerSettings.${field}`]),
]

const DIR = `${__dirname}/../../../contracts`
const sample = (name: string): unknown => JSON.parse(readFileSync(`${DIR}/${name}.json`, 'utf8'))

/** The same answer from a newer server: every object in it, at any depth, has a field this build does not know. */
const newer = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(newer)
  if (typeof value !== 'object' || value === null) return value
  return { ...Object.fromEntries(Object.entries(value).map(([key, v]) => [key, newer(v)])), addedLater: { by: ['a newer server'] } }
}

it('mỗi mẫu trong contracts/ có cách app đọc nó', () => {
  expect(Object.keys(READS).map((name) => `${name}.json`).sort()).toEqual(readdirSync(DIR).sort())
})

// Equal to the sample, not just readable: the lists of the app drop an item they cannot read without failing, and a renamed
// field can hide behind its default.
it.each(Object.entries(READS))('%s: app đọc được trọn mẫu, cũng khi server thêm trường lạ', (name, schemas) => {
  const raw = sample(name)
  for (const schema of schemas) {
    expect(schema.parse(raw)).toEqual(raw)
    expect(schema.parse(newer(raw))).toEqual(raw)
  }
})

it.each(OPTIONAL)('mẫu %s có %s', (name, path) => {
  expect(sample(name)).toHaveProperty(path)
})
