import { json, requests } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import type { Comment } from '@truyenoi/api/types'
import { router } from 'expo-router'
import { StyleSheet, type ViewStyle } from 'react-native'
import { settle } from '../lists'
import { PAGE, press, STORY } from '../story/screen'

export const ALL = `${PAGE}/binh-luan`
export const LIST = `${STORY}/comments`
export const SEND = LIST.replace('GET', 'POST')
export const EMPTY = 'Chưa có bình luận nào. Hãy là người đầu tiên.'
export const ME = { id: 'minhan', name: 'Minh An', avatarUrl: null }
export const BAD = { id: 'u-bad', name: 'Kiếm Khách', avatarUrl: null }

/** Comment number `n`, by a person of its own. */
export const comment = (n: number, own: Partial<Comment> = {}): Comment => ({
  id: `c${n}`, user: { id: `u${n}`, name: `Người ${n}`, avatarUrl: null }, body: `Lời ${n}`, chapterN: null, likes: 0, likedByViewer: false,
  createdAt: '2026-12-01T00:00:00.000Z', replies: [], ...own,
})
export const many = (total: number): Comment[] => Array.from({ length: total }, (_, i) => comment(i + 1))

const PAGE_SIZE = 20
/** The answer of the server for `all` (newest first): the page, the sort and the chapter that the request asks for. */
export const listOf = (all: Comment[]) => ({ url }: { url: string }): Response => {
  const asked = new URL(url).searchParams
  const page = Number(asked.get('page') ?? 1)
  const chapter = asked.get('chapter')
  const found = all.filter((c) => chapter === null || c.chapterN === Number(chapter))
  if (asked.get('sort') === 'top') found.sort((a, b) => b.likes - a.likes)
  return json({
    items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), page, pageSize: PAGE_SIZE, total: found.length, hasMore: page * PAGE_SIZE < found.length,
    commentCount: found.reduce((sum, c) => sum + 1 + c.replies.length, 0),
  })
}

/** Accepts what is written: the answer to `SEND`. The test decides whether the list has it too. */
export const accept = (id: string, own: Partial<Comment> = {}) => ({ body }: { body?: object }): Response => {
  const sent = body as { body: string; chapterN?: number }
  return json(comment(0, { id, user: ME, body: sent.body, chapterN: sent.chapterN ?? null, createdAt: new Date().toISOString(), ...own }), 201)
}

export const refuse = (status: number, message: string) => () => json({ error: { code: 'X', message } }, status)
export const asked = () => requests.filter((r) => r.route === LIST).map((r) => new URL(r.url).search)
export const sent = () => requests.filter((r) => r.route === SEND).map((r) => r.body)
export const field = () => screen.getByPlaceholderText('Viết bình luận…')
/** Every comment on the screen, from the top, by its text. */
export const bodies = () => screen.queryAllByTestId('comment-body').map((text) => text.children.join(''))

export const heading = () => screen.getByRole('header', { name: /^Bình luận/ }).children.join('')
export const type = (text: string) => fireEvent.changeText(field(), text)
export const write = async (text: string) => { await type(text); await press('Gửi') }
/** The comment with this text. */
export const row = (body: string) => within(screen.getAllByTestId('comment').find((item) => within(item).queryByText(body))!)
export const visit = async (path: string) => { await act(async () => router.push(path as '/toi')); await settle(100); await settle(100) }
export const back = async () => { await act(async () => router.back()); await settle(100) }

// Jest has no layout, so the keyboard tests look at the styles that a low screen depends on.
export type Node = NonNullable<ReturnType<typeof field>['parent']>
export const styleOf = (node: Node) => (StyleSheet.flatten(node.props.style) ?? {}) as ViewStyle
/** `node` and the views around it, from the inside out, up to `end`. */
export function around(node: Node, end: Node): Node[] {
  const views: Node[] = []
  for (let at: Node | null = node; at && at !== end; at = at.parent) views.push(at)
  return views
}
/** Whether only the field gives way when there is no room: every view around it up to `end` does, and nothing beside it. */
export function onlyFieldShrinks(end: Node): boolean {
  const views = around(field() as Node, end)
  return views.every((view) => (styleOf(view).flexShrink ?? 0) > 0 || styleOf(view).flex === 1)
    && views.slice(1).every((view) => view.children.every((child) => typeof child === 'string' || views.includes(child as Node) || !styleOf(child as Node).flexShrink))
}
