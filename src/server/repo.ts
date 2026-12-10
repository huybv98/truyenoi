import type { AdminUser, ChapterAudio, Comment, Genre } from '@/lib/api/types'
import type { MockStory } from '@/server/mock/data'
import { mockRepo } from '@/server/mock/repo'

// Raw data rows. Filtering, sorting, pagination and permissions live in services so a real backend can reuse them.
export type StoryRow = Omit<MockStory, 'progress' | 'audioChapters' | 'protoId'> & Partial<Pick<MockStory, 'progress' | 'audioChapters' | 'protoId'>>
export interface ChapterRow {
  id: string; storyId: string; n: number; title: string; status: 'draft' | 'published'
  updatedAt: string; publishedAt: string | null; audio: ChapterAudio | null
  paragraphs?: string[]; pageKeys?: string[] // absent on seeded chapters, whose body is generated
}
export type CommentRow = Omit<Comment, 'replies' | 'likedByViewer'> & { storyId: string; parentId: string | null }
export interface ProgressRow { read: number | null; listen: number | null; listenPositionSec: number | null; lastReadAt: string | null }
export interface ChapterBody { paragraphs?: string[]; pages?: { url: string; width: number; height: number }[] }

export interface Repo {
  listStories(): Promise<StoryRow[]>
  findStoryBySlug(slug: string): Promise<StoryRow | null>
  findStoryById(id: string): Promise<StoryRow | null>
  insertStory(row: StoryRow): Promise<void>
  saveStory(row: StoryRow): Promise<void>
  listGenres(): Promise<Genre[]>
  nextId(prefix: string): Promise<string>

  listChapters(storyId: string): Promise<ChapterRow[]> // every status, n ascending
  findChapter(storyId: string, n: number): Promise<ChapterRow | null>
  findChapterById(id: string): Promise<ChapterRow | null>
  insertChapter(row: ChapterRow): Promise<void>
  saveChapter(row: ChapterRow): Promise<void>
  getChapterBody(story: StoryRow, chapter: ChapterRow): Promise<ChapterBody>

  listComments(storyId: string): Promise<CommentRow[]>
  listRecentComments(limit: number): Promise<CommentRow[]> // top-level only, newest first
  findComment(id: string): Promise<CommentRow | null>
  insertComment(row: CommentRow): Promise<void>
  saveComment(row: CommentRow): Promise<void>
  hasLike(commentId: string, userId: string): Promise<boolean>
  setLike(commentId: string, userId: string, on: boolean): Promise<void>

  isFollowing(userId: string, storyId: string): Promise<boolean>
  setFollowing(userId: string, storyId: string, on: boolean): Promise<void>
  listFollowing(userId: string): Promise<string[]>
  getProgress(userId: string, storyId: string): Promise<ProgressRow | null>
  setProgress(userId: string, storyId: string, row: ProgressRow): Promise<void>
  listProgress(userId: string): Promise<{ storyId: string; progress: ProgressRow }[]>

  findUser(id: string): Promise<AdminUser | null>
  listUsers(): Promise<AdminUser[]>
  saveUser(row: AdminUser): Promise<void>
}

// Mock repo is the only implementation in this phase; MOCK unset or '1' both select it.
export function getRepo(): Repo {
  return mockRepo
}
