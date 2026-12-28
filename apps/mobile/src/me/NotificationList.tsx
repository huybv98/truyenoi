import { useMutation } from '@tanstack/react-query'
import { FlashList } from '@shopify/flash-list'
import { timeAgo } from '@truyenoi/api/format'
import type { Notification } from '@truyenoi/api/types'
import { useNavigation } from 'expo-router'
import type { Icon } from 'phosphor-react-native'
import { BellIcon } from 'phosphor-react-native/src/icons/Bell'
import { BookOpenIcon } from 'phosphor-react-native/src/icons/BookOpen'
import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle'
import { InfoIcon } from 'phosphor-react-native/src/icons/Info'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { sessionOver } from '@/api/client'
import { useNotices, useUnread } from '@/api/unread'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { ErrorState } from '@/ui/ErrorState'
import { Skeleton } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'
import { TOAST_FAILED, useToast } from '@/ui/Toast'

const ICON: Record<Notification['kind'], Icon> = { new_chapter: BookOpenIcon, reply: ChatCircleIcon, system: InfoIcon }

type Notice = Notification & { loadedAt: number }

export function NotificationList() {
  const { c } = useTheme()
  const unread = useUnread()
  const { query, markRead, markAllRead, trim } = useNotices()
  const { data, errorUpdateCount, errorUpdatedAt, isRefetchError, hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = query
  const pages = data?.pages

  // Asked anew each time the screen opens, from the first page; when it closes, the further pages go.
  useEffect(() => {
    void refetch()
    return trim
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each opening
  }, [])

  // New notices push the others along; the second place would be a second row with the same key.
  const { items, added } = useMemo(() => {
    const seen = new Set<string>()
    let added = 0
    const items: Notice[] = []
    for (const page of pages ?? []) {
      const before = items.length
      for (const notice of page.items) {
        if (!seen.has(notice.id)) items.push({ ...notice, loadedAt: page.loadedAt })
        seen.add(notice.id)
      }
      added = items.length - before
    }
    return { items, added }
  }, [pages])

  // The list says only once that its end is near, maybe while something else was loading, or a call was stopped since. It is
  // remembered until a page has come. A page that brought nothing new never makes it say so again.
  const count = pages?.length ?? 0
  const wantedAt = useRef(0)
  const stuck = count > 0 && added === 0
  // Both may ask in the same moment: the second one must not stop the first and send the call again.
  const more = useCallback(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage({ cancelRefetch: false })
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])
  useEffect(() => { if (stuck || wantedAt.current === count) more() }, [stuck, count, more])

  const toast = useToast()
  const navigation = useNavigation()
  // Each failure once, by its time: the flag stays set from one to the next, and is set already on a screen opened after one.
  const reported = useRef(errorUpdatedAt)
  useEffect(() => {
    if (errorUpdatedAt === reported.current) return
    reported.current = errorUpdatedAt
    if (isRefetchError && navigation.isFocused()) toast(TOAST_FAILED, 'error')
  }, [errorUpdatedAt, isRefetchError, navigation, toast])
  const readAll = useMutation({ mutationFn: markAllRead })

  const open = (notice: Notification) => {
    markRead(notice)
    openHref(notice.href)
  }
  const anyUnread = unread > 0 || items.some((n) => !n.read)
  return (
    <FlashList
      testID="notices"
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => <Row notice={item} first={index === 0} last={index === items.length - 1} onPress={() => open(item)} />}
      // A new notice comes in above the first one and must be seen.
      maintainVisibleContentPosition={{ disabled: true }}
      onEndReached={() => { wantedAt.current = count; more() }}
      ListHeaderComponent={anyUnread ? (
        <View style={styles.header}>
          <Button
            variant="outline"
            size="sm"
            disabled={readAll.isPending}
            onPress={() => readAll.mutate(undefined, { onError: (error) => { if (!sessionOver(error)) toast(TOAST_FAILED, 'error') } })}
          >
            Đánh dấu đã đọc hết
          </Button>
        </View>
      ) : null}
      ListEmptyComponent={
        !data ? (errorUpdateCount > 0 ? <ErrorState onRetry={() => void refetch()} /> : <Bones />)
          : hasNextPage ? (isFetchNextPageError ? null : <Bones />)
          : <EmptyState icon={BellIcon} title="Chưa có thông báo nào." />
      }
      ListFooterComponent={
        <View accessibilityLiveRegion="polite" style={styles.foot}>
          {isFetchingNextPage && items.length > 0 && <Text style={[FONT_SIZE.body, { color: c.mu }]}>Đang tải thêm…</Text>}
          {isFetchNextPageError && !isFetchingNextPage && (
            <>
              <Text style={[FONT_SIZE.body, { color: c.mu }]}>Không tải thêm được.</Text>
              <Button variant="outline" onPress={() => void fetchNextPage()}>Thử lại</Button>
            </>
          )}
        </View>
      }
      contentContainerStyle={styles.page}
    />
  )
}

/** A row of the web's card: the rows draw it together, since the list makes only those near the screen. */
function Row({ notice, first, last, onPress }: { notice: Notice; first: boolean; last: boolean; onPress: () => void }) {
  const { c } = useTheme()
  const IconCmp = ICON[notice.kind]
  const age = `${timeAgo(notice.createdAt, new Date(notice.loadedAt))} trước`
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={[notice.text, age, !notice.read && 'Chưa đọc'].filter(Boolean).join(', ')}
      onPress={onPress}
      style={[styles.row, { backgroundColor: c.sf, borderColor: c.line }, first && styles.first, last && styles.last, !first && { borderTopColor: c.bd }]}
    >
      <View style={styles.icon}><IconCmp size={22} color={c.ac} /></View>
      <View style={styles.body}>
        <Text style={[FONT_SIZE.sm, notice.read ? { color: c.mu } : styles.unread]}>{notice.text}</Text>
        <Text style={[FONT_SIZE.xs, styles.age, { color: c.mu }]}>{age}</Text>
      </View>
      {!notice.read && <View style={[styles.dot, { backgroundColor: c.ac }]} />}
    </Pressable>
  )
}

function Bones() {
  return (
    <View accessible accessibilityLabel="Đang tải" style={styles.bones}>
      {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} style={styles.bone} />)}
    </View>
  )
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 32 },
  header: { alignItems: 'flex-end', marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12, minHeight: 44, paddingHorizontal: 16, paddingVertical: 12, borderLeftWidth: 1, borderRightWidth: 1, borderTopWidth: 1 },
  first: { borderTopLeftRadius: RADIUS['2xl'], borderTopRightRadius: RADIUS['2xl'] },
  last: { borderBottomWidth: 1, borderBottomLeftRadius: RADIUS['2xl'], borderBottomRightRadius: RADIUS['2xl'] },
  icon: { marginTop: 2 },
  body: { flex: 1 },
  unread: { fontWeight: 600 },
  age: { marginTop: 2 },
  dot: { width: 8, height: 8, marginTop: 6, borderRadius: 4 },
  foot: { alignItems: 'center', gap: 8, paddingTop: 16 },
  bones: { gap: 8 },
  bone: { height: 64, borderRadius: RADIUS.lg },
})
