import type { ReactNode } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native'
import { SubHeader } from '@/nav/SubHeader'
import { GUTTER } from '@/theme/tokens'

/** A screen with a field: it scrolls above the keyboard, so that the field and its buttons stay in reach. */
export function FormScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <SubHeader title={title} />
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>{children}</ScrollView>
      </KeyboardAvoidingView>
    </>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { gap: 24, paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 32 },
})
