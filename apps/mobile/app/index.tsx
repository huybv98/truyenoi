import { StyleSheet, View } from 'react-native'
import { useSession } from '@/api/session'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'

export default function Index() {
  const { me, signOut } = useSession()
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={[FONT_SIZE['2xl'], styles.title]}>Xin chào, {me?.name}</Text>
      <Button variant="outline" onPress={() => void signOut()}>Đăng xuất</Button>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 16 },
  title: { fontWeight: 700, textAlign: 'center' },
})
