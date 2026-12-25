import type { Role } from '@truyenoi/api/types'
import type { Icon } from 'phosphor-react-native'
import { BellIcon } from 'phosphor-react-native/src/icons/Bell'
import { BookBookmarkIcon } from 'phosphor-react-native/src/icons/BookBookmark'
import { PenNibIcon } from 'phosphor-react-native/src/icons/PenNib'
import { PencilLineIcon } from 'phosphor-react-native/src/icons/PencilLine'
import { ProhibitIcon } from 'phosphor-react-native/src/icons/Prohibit'
import { QuestionIcon } from 'phosphor-react-native/src/icons/Question'
import { ShieldCheckIcon } from 'phosphor-react-native/src/icons/ShieldCheck'
import { SignOutIcon } from 'phosphor-react-native/src/icons/SignOut'
import { UserCircleIcon } from 'phosphor-react-native/src/icons/UserCircle'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSession } from '@/api/session'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'

/** Where the account leads, and the way out. What the app has no screen for opens on the web. */
export function AccountLinks({ role }: { role: Role }) {
  const { c, shadow } = useTheme()
  const { signOut } = useSession()
  return (
    <View role="navigation" accessibilityLabel="Tài khoản" style={[styles.card, { backgroundColor: c.sf, borderColor: c.line }, shadow(3)]}>
      <Item first href="/toi/ho-so" icon={UserCircleIcon}>Sửa hồ sơ</Item>
      <Item href="/tu-truyen" icon={BookBookmarkIcon}>Tủ truyện</Item>
      <Item href="/thong-bao" icon={BellIcon}>Thông báo</Item>
      {role === 'author' || role === 'admin' ? <Item href="/tac-gia" icon={PencilLineIcon}>Khu tác giả</Item>
        : <Item href="/toi/dang-ky-tac-gia" icon={PenNibIcon}>Đăng ký làm tác giả</Item>}
      {role === 'admin' && <Item href="/quan-tri" icon={ShieldCheckIcon}>Quản trị</Item>}
      {role === 'mod' && <Item href="/quan-tri" icon={ShieldCheckIcon}>Kiểm duyệt</Item>}
      <Item href="/toi/da-chan" icon={ProhibitIcon}>Người đã chặn</Item>
      <Item href="/thong-tin/huong-dan" icon={QuestionIcon}>Trợ giúp và chính sách</Item>
      <Item onPress={() => void signOut()} icon={SignOutIcon}>Đăng xuất</Item>
    </View>
  )
}

function Item({ first, icon: IconCmp, children, ...to }: { first?: boolean; icon: Icon; children: string } & ({ href: string } | { onPress: () => void })) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole={'href' in to ? 'link' : 'button'}
      onPress={'href' in to ? () => openHref(to.href) : to.onPress}
      style={[styles.item, !first && { borderTopWidth: 1, borderTopColor: c.bd }]}
    >
      <IconCmp size={20} color={c.fg} />
      <Text style={styles.label}>{children}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: RADIUS['2xl'] },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  label: { flexShrink: 1 },
})
