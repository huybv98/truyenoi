import { AN } from '../server'
import '../../app/_layout'
import { signIn, signOut } from '@/api/auth'
import { asked, build, resetAccounts } from './native-accounts'

// A file of its own, with nothing but the frame of the app: Expo's test router loads every screen at once, the app only the ones
// that are opened. Who starts signed in and signs out has opened none that knows of Google.
it('chưa mở màn nào có nút Google, đăng xuất vẫn đăng xuất khỏi Google', async () => {
  build('android')
  expect(await signIn(AN.email, 'mat-khau')).toBeNull()
  await signOut()
  await Promise.resolve()
  expect(asked('signOutGoogle')).toHaveLength(1)
  resetAccounts()
})
