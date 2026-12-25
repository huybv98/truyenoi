import { useQuery } from '@tanstack/react-query'
import { authorRefSchema, lenientArray, lenientPage, storySummarySchema } from '@truyenoi/api/schemas'
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass'
import { UserIcon } from 'phosphor-react-native/src/icons/User'
import { XIcon } from 'phosphor-react-native/src/icons/X'
import { useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
import { imageUrl } from '@/api/url'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Input } from '@/ui/Input'
import { Text, useRowLines } from '@/ui/Text'
import { useDebounced } from './use-debounced'

const DEBOUNCE_MS = 250
const MIN_CHARS = 2
export const storiesSchema = lenientPage(storySummarySchema)
export const authorsSchema = lenientArray(authorRefSchema)

/** Search from the header: suggestions while typing. What is chosen takes the place of this screen. */
export function SearchScreen() {
  const { c } = useTheme()
  const router = useRouter()
  const { top, bottom } = useSafeAreaInsets()
  const [text, setText] = useState('')
  const typed = text.trim()
  const q = useDebounced(typed, DEBOUNCE_MS)
  const { data } = useQuery({
    queryKey: qk.search(q),
    queryFn: async ({ signal }) => {
      const enc = encodeURIComponent(q)
      const [stories, authors] = await Promise.all([
        api(`/api/v1/stories?q=${enc}&pageSize=5`, storiesSchema, { signal }),
        api(`/api/v1/authors?q=${enc}`, authorsSchema, { signal }),
      ])
      return { stories: stories.items.slice(0, 5), authors: authors.slice(0, 3) }
    },
    enabled: q.length >= MIN_CHARS,
  })
  // What was found for an older text is not shown under a newer one.
  const found = q === typed ? data : undefined

  const go = (href: string) => openHref(href, 'replace')
  const all = `/kham-pha?q=${encodeURIComponent(typed)}`
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.page, { backgroundColor: c.sf, paddingTop: 8 + top }]}>
      <View style={styles.bar}>
        <MagnifyingGlassIcon size={20} color={c.mu} />
        <View style={styles.fill}>
          <Input
            label="Tìm truyện, tác giả"
            labelHidden
            placeholder="Tìm truyện, tác giả…"
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => { if (typed) go(all) }}
            returnKeyType="search"
            autoFocus
            autoCorrect={false}
            boxStyle={{ borderColor: c.bd, boxShadow: 'none' }}
          />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Đóng tìm kiếm" onPress={() => (router.canGoBack() ? router.back() : openHref('/'))} style={styles.close}>
          <XIcon size={20} color={c.fg} />
        </Pressable>
      </View>
      {found && (
        <ScrollView accessibilityLabel="Gợi ý tìm kiếm" keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.list, { paddingBottom: 8 + bottom }]}>
          {found.stories.map((s) => (
            <Row key={s.id} name={s.title} note={s.author.name} onPress={() => go(`/truyen/${s.slug}`)}>
              <Image source={imageUrl(s.coverUrl)} contentFit="cover" style={styles.cover} />
            </Row>
          ))}
          {found.authors.map((a) => (
            <Row key={a.id} name={a.name} note="Tác giả" onPress={() => go(`/kham-pha?author=${encodeURIComponent(a.name)}`)}><UserIcon size={20} color={c.mu} /></Row>
          ))}
          <Row name="Xem tất cả kết quả" onPress={() => go(all)} />
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  )
}

/** One suggestion; without a note it is the way to all results. */
function Row({ name, note, onPress, children }: { name: string; note?: string; onPress: () => void; children?: ReactNode }) {
  const { c } = useTheme()
  const lines = useRowLines()
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={note ? `${name}, ${note}` : name} onPress={onPress} style={styles.row}>
      {children}
      <Text numberOfLines={lines} style={[styles.fill, !note && [styles.all, { color: c.ac }]]}>{name}</Text>
      {note && <Text numberOfLines={lines} style={[FONT_SIZE.xs, styles.note, { color: c.mu }]}>{note}</Text>}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  fill: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: GUTTER, paddingBottom: 8 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.lg },
  list: { paddingHorizontal: GUTTER },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 6, borderRadius: RADIUS.lg },
  cover: { width: 32, height: 44, borderRadius: 4 },
  note: { maxWidth: '40%' },
  all: { fontWeight: 600 },
})
