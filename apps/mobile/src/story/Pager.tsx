import { pageList } from '@truyenoi/api/page-list'
import type { Icon } from 'phosphor-react-native'
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft'
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Input } from '@/ui/Input'
import { Text } from '@/ui/Text'

/** Numbered pages with a field to jump to any of them. */
export function Pager({ page, pages, onGo }: { page: number; pages: number; onGo: (page: number) => void }) {
  const { c } = useTheme()
  const [text, setText] = useState('')
  const jump = () => {
    const n = Number(text)
    if (n >= 1) onGo(Math.min(n, pages))
    setText('')
  }
  return (
    <View role="navigation" accessibilityLabel="Phân trang chương" style={styles.pager}>
      <Cell icon={CaretLeftIcon} label="Trang trước" disabled={page <= 1} onPress={() => onGo(page - 1)} />
      {pageList(page, pages).map((x, i) => (
        x === 'gap' ? <Text key={`gap${i}`} aria-hidden style={{ color: c.mu }}>…</Text> : <Cell key={x} label={String(x)} current={x === page} onPress={() => onGo(x)} />
      ))}
      <Cell icon={CaretRightIcon} label="Trang sau" disabled={page >= pages} onPress={() => onGo(page + 1)} />
      <View style={styles.jump}>
        <Text style={[FONT_SIZE.body, { color: c.mu }]}>Đến trang</Text>
        <View style={styles.field}>
          <Input
            label="Đến trang" labelHidden inputMode="numeric" returnKeyType="go" value={text} placeholder={String(page)}
            onChangeText={(typed) => setText(typed.replace(/\D/g, ''))} onSubmitEditing={jump} style={styles.input}
          />
        </View>
        <Text style={[FONT_SIZE.body, { color: c.mu }]}>/ {pages}</Text>
        <Cell label="Đi" onPress={jump} />
      </View>
    </View>
  )
}

function Cell({ icon: IconCmp, label, current = false, disabled, onPress }: { icon?: Icon; label: string; current?: boolean; disabled?: boolean; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: current, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.cell, { borderColor: c.bd }, current && { backgroundColor: c.acb, borderColor: c.acb }, disabled && styles.off]}
    >
      {IconCmp ? <IconCmp size={14} color={c.fg} /> : <Text style={[FONT_SIZE.body, styles.number, current && [styles.current, { color: c['primary-foreground'] }]]}>{label}</Text>}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pager: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 16 },
  cell: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, borderWidth: 1, borderRadius: RADIUS.lg },
  number: { fontVariant: ['tabular-nums'] },
  current: { fontWeight: 600 },
  off: { opacity: 0.4 },
  jump: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 8 },
  field: { width: 56 },
  input: { paddingHorizontal: 8, textAlign: 'center' },
})
