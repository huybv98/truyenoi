import { CheckIcon } from 'phosphor-react-native/src/icons/Check'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { RADIUS } from '@/theme/tokens'

/** Only the box: the row around it is what is pressed and read out. */
export function CheckBox({ checked, error, disabled }: { checked: boolean; error?: boolean; disabled?: boolean }) {
  const { c } = useTheme()
  return (
    <View style={[styles.box, { borderColor: error ? c.destructive : c.mu }, checked && { backgroundColor: c.acb, borderColor: c.acb }, disabled && styles.off]}>
      {checked && <CheckIcon size={14} weight="bold" color={c['primary-foreground']} />}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: RADIUS.sm },
  off: { opacity: 0.5 },
})
