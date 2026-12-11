import type { AdminUser, ChapterAudio, Comment, Genre, Notification, StoryDetail } from '@/lib/api/types'
import { mockRepo } from '@/server/mock/repo'

// Raw data rows. Filtering, sorting, pagination and permissions live in services so a real backend can reuse them.
export type StoryRow = Omit<StoryDetail, 'viewer' | 'latestChapters'> & { ownerId: string | null }
export interface ChapterRow {
  id: string; storyId: string; n: number; title: string; status: 'draft' | 'published'
  updatedAt: string; publishedAt: string | null; audio: ChapterAudio | null
  paragraphs?: string[]; pageKeys?: string[] // absent on seeded chapters, whose body is generated
}
export type CommentRow = Omit<Comment, 'replies' | 'likedByViewer'> & { storyId: string; parentId: string | null }
export interface ReportRow { commentId: string; userId: string; reason: string; createdAt: string }
export interface ProgressRow { read: number | null; listen: number | null; listenPositionSec: number | null; lastReadAt: string | null }
export interface ChapterBody { paragraphs?: string[]; pages?: { url: string; width: number; height: number }[] }

export interface Repo {
  listStories(): Promise<StoryRow[]>
  findStoryBySlug(slug: string): Promise<StoryRow | null>
  findStoryById(id: string): Promise<StoryRow | null>
  insertStory(row: StoryRow): Promise<void>
  deleteStory(id: string): Promise<void> // also drops its chapters, comments, likes, reports, follows and progress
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
  insertReport(row: ReportRow): Promise<void>

  isFollowing(userId: string, storyId: string): Promise<boolean>
  setFollowing(userId: string, storyId: string, on: boolean): Promise<void>
  listFollowing(userId: string): Promise<string[]>
  getProgress(userId: string, storyId: string): Promise<ProgressRow | null>
  setProgress(userId: string, storyId: string, row: ProgressRow): Promise<void>
  listProgress(userId: string): Promise<{ storyId: string; progress: ProgressRow }[]>

  listNotifications(userId: string): Promise<Notification[]>

  findUser(id: string): Promise<AdminUser | null>
  listUsers(): Promise<AdminUser[]>
  saveUser(row: AdminUser): Promise<void>
}

// Mock repo is the only implementation in this phase; MOCK unset or '1' selects it (README: default on); any other value has no backend yet and throws.
export const isMockMode = () => process.env.MOCK === undefined || process.env.MOCK === '1'

export function getRepo(): Repo {
  if (!isMockMode()) throw new Error('No backend is configured: set MOCK=1')
  return mockRepo
}
