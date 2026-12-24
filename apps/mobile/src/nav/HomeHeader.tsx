import { StyleSheet } from 'react-native'
import { useSession } from '@/api/session'
import { Text } from '@/ui/Text'
import { HeaderBar } from './HeaderBar'

/** Header of the five tabs. */
export function HomeHeader() {
  const { me } = useSession()
  return <HeaderBar><Text numberOfLines={1} style={styles.hello}>{me ? `Xin chào, ${me.name}` : 'Xin chào!'}</Text></HeaderBar>
}

const styles = StyleSheet.create({ hello: { flexShrink: 1, fontWeight: 700 } })
