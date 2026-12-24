import { listHref } from '@truyenoi/api/story-query'
import type { Icon } from 'phosphor-react-native'
import { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle'
import { GlobeIcon } from 'phosphor-react-native/src/icons/Globe'
import { SquaresFourIcon } from 'phosphor-react-native/src/icons/SquaresFour'
import { TrophyIcon } from 'phosphor-react-native/src/icons/Trophy'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { GenreSheet } from './GenreSheet'

const LINKS = [
  { href: listHref('rank'), label: 'Xếp hạng', icon: TrophyIcon },
  { href: listHref('done'), label: 'Hoàn thành', icon: CheckCircleIcon },
  { href: listHref('dich'), label: 'Truyện dịch', icon: GlobeIcon },
]

/** There is no Explore tab, so these are the way into its lists. */
export function QuickLinks() {
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.row}>
      {LINKS.map(({ href, label, icon }) => <Cell key={label} role="link" label={label} icon={icon} onPress={() => openHref(href)} />)}
      <Cell role="button" label="Thể loại" icon={SquaresFourIcon} onPress={() => setOpen(true)} />
      <GenreSheet open={open} onClose={() => setOpen(false)} />
    </View>
  )
}

function Cell({ role, label, icon: IconCmp, onPress }: { role: 'link' | 'button'; label: string; icon: Icon; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Pressable accessibilityRole={role} onPress={onPress} style={styles.cell}>
      <View style={[styles.icon, { backgroundColor: c.acs }]}><IconCmp size={20} color={c.ac} /></View>
      <Text style={[FONT_SIZE.xs, styles.label]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 12, marginHorizontal: GUTTER },
  cell: { flex: 1, alignItems: 'center', gap: 6, paddingHorizontal: 2, paddingVertical: 8 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.xl },
  label: { fontWeight: 600, textAlign: 'center' },
})
