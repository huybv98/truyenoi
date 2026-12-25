import { isListen, primaryAction } from '@truyenoi/api/story-action'
import type { ReadMode, StoryDetail } from '@truyenoi/api/types'
import { HeadphonesIcon } from 'phosphor-react-native/src/icons/Headphones'
import { HeartIcon } from 'phosphor-react-native/src/icons/Heart'
import { Pressable, StyleSheet, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useBottomBar } from '@/listen/room'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { GUTTER, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { useFollow } from './use-follow'

/** Below the story page, always in sight: follow, and read or listen on. */
export function ActionBar({ story, mode }: { story: StoryDetail; mode: ReadMode }) {
  const { c, shadow } = useTheme()
  const { bottom } = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const onLayout = useBottomBar()
  const { following, toggle } = useFollow(story.slug, story.viewer?.following ?? false)
  const { label, href } = primaryAction(mode, story)
  // There is no chapter to open yet.
  const empty = story.chapterCount === 0
  return (
    <View testID="action-bar" onLayout={onLayout} style={[styles.bar, { paddingBottom: 12 + bottom, backgroundColor: c.sf, borderColor: c.bd }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={following ? 'Bỏ theo dõi' : 'Theo dõi'}
        onPress={toggle}
        style={[styles.heart, following ? { backgroundColor: c.acs } : { backgroundColor: c.sf, borderColor: c.line, ...shadow(1) }]}
      >
        <HeartIcon size={22} weight={following ? 'fill' : 'regular'} color={following ? c.ac : c.fg} />
      </Pressable>
      <Pressable
        accessibilityRole="link"
        accessibilityState={{ disabled: empty }}
        disabled={empty}
        onPress={() => openHref(href)}
        style={({ pressed }) => [styles.main, { backgroundColor: c.acb, ...shadow('btn') }, empty && styles.off, pressed && !reduced && styles.pressed]}
      >
        {isListen(mode, story) && <HeadphonesIcon size={17} color={c['primary-foreground']} />}
        <Text style={[styles.label, { color: c['primary-foreground'] }]}>{label}</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 10, paddingTop: 10, paddingHorizontal: GUTTER, borderTopWidth: 1 },
  heart: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent', borderRadius: RADIUS.lg },
  main: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 24, borderRadius: RADIUS.lg },
  label: { flexShrink: 1, fontWeight: 700, textAlign: 'center' },
  off: { opacity: 0.5 },
  pressed: { transform: [{ scale: 0.97 }] },
})
