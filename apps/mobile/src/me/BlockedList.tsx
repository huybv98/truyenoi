import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { blockedUserSchema, lenientArray, noContentSchema } from '@truyenoi/api/schemas'
import type { BlockedUser } from '@truyenoi/api/types'
import { ProhibitIcon } from 'phosphor-react-native/src/icons/Prohibit'
import { FlatList, StyleSheet, View } from 'react-native'
import { api, sessionOver } from '@/api/client'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'
import { blocksChanged } from '@/comments/blocks'
import { useTheme } from '@/theme/ThemeProvider'
import { GUTTER, RADIUS } from '@/theme/tokens'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { ErrorState } from '@/ui/ErrorState'
import { Skeleton } from '@/ui/Skeleton'
import { Text, useRowLines } from '@/ui/Text'
import { useToast } from '@/ui/Toast'

const MINUTE = 60_000
export const blocksSchema = lenientArray(blockedUserSchema)

/** The people whose comments and reviews are hidden, with the way back. */
export function BlockedList() {
  const { data: users, isError, refetch } = useQuery({ queryKey: qk.blocks, queryFn: ({ signal }) => api('/api/v1/me/blocks', blocksSchema, { signal }), staleTime: MINUTE })
  useRefetchOnFocus(qk.blocks, MINUTE)
  return (
    <FlatList
      data={users}
      keyExtractor={(user) => user.id}
      renderItem={({ item }) => <Row user={item} />}
      ListEmptyComponent={
        users ? <EmptyState icon={ProhibitIcon} title="Bạn chưa chặn ai." />
          : isError ? <ErrorState onRetry={() => void refetch()} />
          : <View accessible accessibilityLabel="Đang tải" style={styles.bones}>{[0, 1, 2].map((i) => <Skeleton key={i} style={styles.bone} />)}</View>
      }
      contentContainerStyle={styles.page}
    />
  )
}

function Row({ user: { id, name, avatarUrl } }: { user: BlockedUser }) {
  const { c, shadow } = useTheme()
  const lines = useRowLines()
  const toast = useToast()
  const queries = useQueryClient()
  const { mutate, isPending } = useMutation({
    mutationFn: () => api(`/api/v1/me/blocks/${encodeURIComponent(id)}`, noContentSchema, { method: 'DELETE' }),
    onSuccess: async () => {
      // Out of the list also when it cannot be loaded again. A load on its way would put the row back.
      await queries.cancelQueries({ queryKey: qk.blocks })
      queries.setQueryData<BlockedUser[]>(qk.blocks, (all) => all?.filter((user) => user.id !== id))
      blocksChanged(queries)
      // Without the name: a toast can outlive a sign-out.
      toast('Đã bỏ chặn người này')
    },
    onError: (error) => { if (!sessionOver(error)) toast(error.message, 'error') },
  })
  return (
    <View testID="blocked-row" style={[styles.row, { backgroundColor: c.sf, borderColor: c.line }, shadow(3)]}>
      <Avatar name={name} url={avatarUrl} size={34} />
      <Text numberOfLines={lines} style={styles.name}>{name}</Text>
      <Button variant="outline" size="sm" busy={isPending} accessibilityLabel={`Bỏ chặn ${name}`} onPress={() => mutate()}>Bỏ chặn</Button>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { gap: 12, paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderRadius: RADIUS['2xl'] },
  name: { flex: 1, fontWeight: 600 },
  bones: { gap: 12 },
  // A row: the button, its padding and border.
  bone: { height: 70, borderRadius: RADIUS['2xl'] },
})
