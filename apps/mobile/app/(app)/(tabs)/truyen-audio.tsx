import { StyleSheet } from 'react-native'
import { GUTTER } from '@/theme/tokens'
import { Text } from '@/ui/Text'

// Stands in until this screen is built.
export default function AudioScreen() {
  return <Text accessibilityRole="header" style={styles.title}>Truyện audio</Text>
}

const styles = StyleSheet.create({ title: { margin: GUTTER } })
