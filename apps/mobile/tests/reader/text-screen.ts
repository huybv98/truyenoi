import { on } from '../server'
import { rest } from './phone'
import { act, fireEvent, screen } from '@testing-library/react-native'
import type { Comment } from '@truyenoi/api/types'
import { router } from 'expo-router'
import { StyleSheet } from 'react-native'
import { LIST, listOf } from '../comments/screen'
import { settle } from '../lists'
import { chapter, open, press, serve, type Own } from '../story/screen'
import { PROGRESS, publish, saved, text, TOTAL } from './screen'

/** About ten screens. */
export const LONG = Array.from({ length: 60 }, (_, i) => `Đoạn ${i + 1}. ${'chữ '.repeat(60)}`)
export const long = (n: number) => text(n, { paragraphs: LONG.map((p) => `${p}của ${n}`) })

/** The story with its chapters 1 to TOTAL, each of them long, and no comments. */
export function serveReader(own: Own = {}, comments: Comment[] = []): void {
  serve({ chapterCount: TOTAL, ...own }, { chapters: Array.from({ length: TOTAL }, (_, i) => chapter(i + 1)) })
  publish(...Array.from({ length: TOTAL }, (_, i) => long(i + 1)))
  on(PROGRESS, saved)
  on(LIST, listOf(comments))
}
/** Opens the reader and lets its list find its place. */
export async function read(url: string) {
  const app = await open(url)
  await rest(1000)
  return app
}
export const go = async (url: string) => { await act(async () => router.push(url as '/toi')); await rest(1000) }
export const back = async () => { await act(async () => router.back()); await rest(500) }

export const page = () => screen.getByTestId('reader-page')
export const tap = () => fireEvent.press(page())
export const twice = async () => { await tap(); await tap(); await settle(300) }
export const tools = async (name: string | RegExp) => { await twice(); await press(name) }
export const sizeOf = (words: RegExp) => (StyleSheet.flatten(screen.getAllByText(words, { includeHiddenElements: true })[0].props.style) as { fontSize: number }).fontSize
