import { useQuery } from '@tanstack/react-query'
import { authorRefSchema, lenientArray } from '@truyenoi/api/schemas'
import type { SortKey, StoryQuery } from '@truyenoi/api/types'
import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { useGenres } from '@/api/genres'
import { qk } from '@/api/queries'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { Input } from '@/ui/Input'
import { Segmented } from '@/ui/Segmented'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'
import { CHAPTER_STEPS } from './ActiveChips'
import { countStories } from './count-stories'
import { useDebounced } from './use-debounced'

type Update = (q: StoryQuery) => StoryQuery

const TYPES: { value: NonNullable<StoryQuery['type']> | 'all'; label: string }[] = [
  { value: 'all', label: 'Tất cả' }, { value: 'text', label: 'Tiểu thuyết' }, { value: 'comic', label: 'Truyện tranh' }, { value: 'audio', label: 'Audio' },
]
const STATUSES: { value: NonNullable<StoryQuery['status']> | 'all'; label: string }[] = [
  { value: 'all', label: 'Tất cả' }, { value: 'ongoing', label: 'Đang ra' }, { value: 'completed', label: 'Hoàn thành' },
]
export const SORTS: { value: SortKey; label: string }[] = [
  { value: 'updated', label: 'Mới cập nhật' }, { value: 'newest', label: 'Mới nhất' }, { value: 'views', label: 'Xem nhiều' }, { value: 'rating', label: 'Đánh giá cao' },
]

/** The filters as a draft: the button below, which counts what the draft matches, applies it. "Đặt lại" goes back to `base`. */
export function FilterSheet({ open, query, base, onApply, onClose }: {
  open: boolean; query: StoryQuery; base: StoryQuery; onApply: (q: StoryQuery) => void; onClose: () => void
}) {
  const { c } = useTheme()
  const [draft, setDraft] = useState(query)
  // A new number mounts the panel anew, so that its text fields follow a draft that was not typed there.
  const [panel, setPanel] = useState(0)
  const start = (q: StoryQuery) => { setDraft(q); setPanel((n) => n + 1) }
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) start(query)
  }

  const settled = useDebounced(draft, 300)
  const count = useQuery({ queryKey: qk.storyCount(settled), queryFn: ({ signal }) => countStories(settled, signal), enabled: open && settled === draft, retry: false })
  // A number that belongs to an earlier draft is never shown.
  const label = settled !== draft || count.isPending ? 'Đang đếm…' : count.isError ? 'Xem kết quả' : `Xem ${count.data} truyện`
  return (
    <Sheet open={open} title="Bộ lọc" onClose={onClose} footer={<Button size="lg" onPress={() => onApply(draft)}>{label}</Button>}>
      <Pressable accessibilityRole="button" onPress={() => start({ ...base, q: draft.q })} style={styles.reset}>
        <Text style={[FONT_SIZE.sm, styles.bold, { color: c.ac }]}>Đặt lại</Text>
      </Pressable>
      <FilterPanel key={panel} value={draft} onChange={setDraft} />
    </Sheet>
  )
}

function FilterPanel({ value, onChange }: { value: StoryQuery; onChange: (update: Update) => void }) {
  const { data: genres = [] } = useGenres()
  const set = (patch: Partial<StoryQuery>) => onChange((q) => ({ ...q, ...patch }))
  return (
    <>
      <Block title="Loại truyện">
        <Segmented label="Loại truyện" options={TYPES} value={value.type ?? 'all'} onChange={(v) => set({ type: v === 'all' ? undefined : v })} />
      </Block>
      <Block title="Trạng thái">
        <Segmented label="Trạng thái" options={STATUSES} value={value.status ?? 'all'} onChange={(v) => set({ status: v === 'all' ? undefined : v })} />
      </Block>
      <Block title="Sắp xếp">
        <View style={styles.chips}>
          {SORTS.map((o) => <Chip key={o.value} selected={(value.sort ?? 'updated') === o.value} onPress={() => set({ sort: o.value })}>{o.label}</Chip>)}
        </View>
      </Block>
      <Block title="Thể loại">
        <View style={styles.chips}>
          {genres.map(({ slug, name }) => (
            <Chip
              key={slug}
              selected={value.genres?.includes(slug) ?? false}
              onPress={() => onChange((q) => {
                const cur = q.genres ?? []
                return { ...q, genres: cur.includes(slug) ? cur.filter((x) => x !== slug) : [...cur, slug] }
              })}
            >
              {name}
            </Chip>
          ))}
        </View>
      </Block>
      <Block title="Số chương"><Chapters value={value} set={set} /></Block>
      <Block title="Tác giả"><Author value={value.author ?? ''} onChange={(author) => set({ author })} /></Block>
    </>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={[FONT_SIZE.body, styles.bold]}>{title}</Text>
      {children}
    </View>
  )
}

const digits = (text: string) => text.replace(/\D/g, '')

/** The fields keep what is typed; the draft only gets a range that makes sense. */
function Chapters({ value, set }: { value: StoryQuery; set: (patch: Partial<StoryQuery>) => void }) {
  const { c } = useTheme()
  const { minChapters, maxChapters } = value
  const step = maxChapters === undefined ? CHAPTER_STEPS.find((n) => n === minChapters) : undefined
  const none = minChapters === undefined && maxChapters === undefined
  const [custom, setCustom] = useState(!none && step === undefined)
  const [min, setMin] = useState(minChapters?.toString() ?? '')
  const [max, setMax] = useState(maxChapters?.toString() ?? '')

  const type = (lo: string, hi: string) => {
    setMin(lo)
    setMax(hi)
    const [from, to] = [lo, hi].map((text) => (text === '' ? undefined : Number(text)))
    // From more than to: wait until it is corrected.
    if (from !== undefined && to !== undefined && from > to) return
    set({ minChapters: from, maxChapters: to })
  }
  const choose = (from?: number) => {
    setCustom(false)
    setMin('')
    setMax('')
    set({ minChapters: from, maxChapters: undefined })
  }
  // 9 digits: a longer number would reach the server as "1e+21".
  const field = { labelHidden: true, inputMode: 'numeric', maxLength: 9 } as const
  return (
    <>
      <View style={styles.chips}>
        <Chip selected={!custom && none} onPress={() => choose()}>Tất cả</Chip>
        {CHAPTER_STEPS.map((n) => <Chip key={n} selected={!custom && step === n} onPress={() => choose(n)}>{`Trên ${n}`}</Chip>)}
        <Chip selected={custom} onPress={() => setCustom(true)}>Tự nhập</Chip>
      </View>
      {custom && (
        <View style={styles.range}>
          <View style={styles.fill}><Input {...field} label="Từ chương" placeholder="Từ" value={min} onChangeText={(text) => type(digits(text), max)} /></View>
          <Text style={{ color: c.mu }}>–</Text>
          <View style={styles.fill}><Input {...field} label="Đến chương" placeholder="Đến" value={max} onChangeText={(text) => type(min, digits(text))} /></View>
        </View>
      )}
    </>
  )
}

const authorsSchema = lenientArray(authorRefSchema)

/** The server matches whole names only, so it offers them while one is typed. */
function Author({ value, onChange }: { value: string; onChange: (author: string | undefined) => void }) {
  const [text, setText] = useState(value)
  const [chosen, setChosen] = useState(value)
  const type = (name: string) => { setText(name); onChange(name.trim() || undefined) }
  const typed = text.trim()
  const q = useDebounced(typed, 250)
  const { data } = useQuery({
    queryKey: qk.authors(q),
    queryFn: ({ signal }) => api(`/api/v1/authors?q=${encodeURIComponent(q)}`, authorsSchema, { signal }),
    // A whole name needs no more offers.
    enabled: q !== '' && q !== chosen,
  })
  // Names found for an older text are not shown under a newer one.
  const names = q === typed && q !== chosen && data ? data.map((author) => author.name) : []
  return (
    <>
      <Input label="Tác giả" labelHidden placeholder="Nhập tên tác giả" value={text} onChangeText={type} autoCorrect={false} />
      {names.length > 0 && <View style={styles.chips}>{names.map((name) => <Chip key={name} onPress={() => { setChosen(name); type(name) }}>{name}</Chip>)}</View>}
    </>
  )
}

const styles = StyleSheet.create({
  reset: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, marginBottom: 8 },
  bold: { fontWeight: 600 },
  block: { gap: 8, marginBottom: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  range: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fill: { flex: 1 },
})
