import type { StoryQuery } from '@/lib/api/types'

export type ListKey = 'all' | 'hot' | 'rank' | 'done' | 'updated' | 'dich' | 'comic' | 'audio' | 'btv' | 'novelNew' | 'comicNew' | 'audioNew'

// Each list is a preset filter; the default sort ('updated') applies when none is given.
export const PRESETS: Record<ListKey, { title: string; query: StoryQuery }> = {
  all: { title: 'Khám phá', query: {} },
  hot: { title: 'Truyện hot', query: { sort: 'views' } },
  rank: { title: 'Bảng xếp hạng', query: { sort: 'views' } },
  done: { title: 'Truyện hoàn thành', query: { status: 'completed' } },
  updated: { title: 'Mới cập nhật', query: {} },
  dich: { title: 'Truyện dịch', query: { translated: true } },
  comic: { title: 'Truyện tranh', query: { type: 'comic' } },
  audio: { title: 'Truyện audio', query: { type: 'audio' } },
  btv: { title: 'BTV đề cử', query: { editorPick: true } },
  novelNew: { title: 'Tiểu thuyết mới', query: { type: 'text', sort: 'newest' } },
  comicNew: { title: 'Truyện tranh mới', query: { type: 'comic', sort: 'newest' } },
  audioNew: { title: 'Truyện audio mới', query: { type: 'audio', sort: 'newest' } },
}
