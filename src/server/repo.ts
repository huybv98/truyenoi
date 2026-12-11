import type { AdminUser, AuthorRef, ChapterAudio, Comment, Genre, Notification, Role, SortKey, StoryDetail, StoryQuery } from '@/lib/api/types'
import { mockRepo } from '@/server/mock/repo'

// Query-shaped so a SQL backend can filter, sort, page and count in the database; services keep permissions, validation and mapping.
export type StoryRow = Omit<StoryDetail, 'viewer' | 'latestChapters'> & { ownerId: string | null; coverKey: string | null }
export interface PageRef { key: string; width: number; height: number }
export interface ChapterRow {
  id: string; storyId: string; n: number; title: string; status: 'draft' | 'published'
  updatedAt: string; publishedAt: string | null; audio: ChapterAudio | null; audioKey: string | null
  paragraphs?: string[]; pages?: PageRef[] // absent on seeded mock chapters, whose body is generated
}
export type CommentRow = Omit<Comment, 'replies' | 'likedByViewer'> & { storyId: string; parentId: string | null }
export interface ReportRow { commentId: string; userId: string; reason: string; createdAt: string }
export interface ProgressRow { read: number | null; listen: number | null; listenPositionSec: number | null; lastReadAt: string | null }
export interface ChapterBody { paragraphs?: string[]; pages?: { url: string; width: number; height: number }[] }
export type StoryFilter = Omit<StoryQuery, 'sort' | 'page' | 'pageSize'>
export interface PageArgs { page: number; pageSize: number } // already clamped by the service
export interface Rows<T> { rows: T[]; total: number }

export interface Repo {
  queryStories(f: StoryFilter, sort: SortKey, p: PageArgs): Promise<Rows<StoryRow>> // chapterCount > 0 only; ties keep insertion order
  relatedStories(storyId: string, limit: number): Promise<StoryRow[]>
  searchAuthors(nq: string, limit: number): Promise<AuthorRef[]> // nq already norm()-ed
  findStoryBySlug(slug: string): Promise<StoryRow | null>
  findStoryById(id: string): Promise<StoryRow | null>
  findStoriesByIds(ids: string[]): Promise<StoryRow[]>
  listStoriesByOwner(ownerId: string): Promise<StoryRow[]> // includes unpublished
  duplicatePairs(): Promise<{ story: StoryRow; original: StoryRow }[]>
  insertStory(row: StoryRow): Promise<void>
  deleteStory(id: string): Promise<void> // also drops its chapters, comments, likes, reports, follows and progress
  saveStory(row: StoryRow): Promise<void>
  listGenres(): Promise<Genre[]>
  nextId(prefix: string): Promise<string>

  listChapterPage(storyId: string, o: { q?: string; sort: 'asc' | 'desc' } & PageArgs): Promise<Rows<ChapterRow>> // published
  listAuthorChapterPage(storyId: string, o: { status?: 'draft' | 'published' } & PageArgs): Promise<Rows<ChapterRow>> // drafts first, then n desc
  latestChapters(storyId: string, limit: number): Promise<ChapterRow[]> // published, n desc
  chapterNeighbours(storyId: string, n: number, audioOnly: boolean): Promise<{ prevN: number | null; nextN: number | null }>
  findChapter(storyId: string, n: number): Promise<ChapterRow | null>
  findChapterById(id: string): Promise<ChapterRow | null>
  insertChapter(row: ChapterRow): Promise<void>
  saveChapter(row: ChapterRow): Promise<void>
  getChapterBody(story: StoryRow, chapter: ChapterRow): Promise<ChapterBody>

  listCommentPage(storyId: string, o: { chapterN?: number; sort: 'new' | 'top'; viewerId: string | null } & PageArgs): Promise<{ roots: CommentRow[]; replies: CommentRow[]; likedIds: string[]; total: number }>
  countComments(storyId: string, chapterN: number): Promise<number>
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

  listNotificationPage(userId: string, p: PageArgs): Promise<Rows<Notification>> // newest first

  findUser(id: string): Promise<AdminUser | null>
  queryUsers(o: { nq?: string; role?: Role } & PageArgs): Promise<Rows<AdminUser>>
  saveUser(row: AdminUser): Promise<void>

  adminCounts(): Promise<{ users: number; stories: number; chapters: number; authors: number }>
  storageUsed(ownerId?: string): Promise<{ image: number; audio: number }> // undefined = whole system
  dbSizeBytes(): Promise<number>
}

// Mock repo is the only implementation in this phase; MOCK unset or '1' selects it (README: default on); any other value has no backend yet and throws.
export const isMockMode = () => process.env.MOCK === undefined || process.env.MOCK === '1'

export function getRepo(): Repo {
  if (!isMockMode()) throw new Error('No backend is configured: set MOCK=1')
  return mockRepo
}
