import { StyleSheet, View } from 'react-native'
import { useSession } from '@/api/session'
import { GUTTER } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'

// Stands in until this screen is built; the button is the only way to sign out until then.
export default function MeScreen() {
  const { signOut } = useSession()
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header">Tôi</Text>
      <Button variant="outline" onPress={() => void signOut()}>Đăng xuất</Button>
    </View>
  )
}

const styles = StyleSheet.create({ screen: { gap: 16, padding: GUTTER } })
