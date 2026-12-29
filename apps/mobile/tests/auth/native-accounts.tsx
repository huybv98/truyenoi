import { Platform, View } from 'react-native'

// The phone's own sign-in sheets. Of Google's library only the native half is replaced, so its JavaScript runs; of Apple's the sheet.
type Sheet<T> = () => Promise<T>
interface GoogleAnswer { idToken: string | null; user: { email: string } }
interface AppleAnswer { user: string; identityToken: string | null; authorizationCode: string | null; fullName: Record<string, string | null> | null }

export const phone = {
  google: null as unknown as Sheet<GoogleAnswer>,
  apple: null as unknown as Sheet<AppleAnswer>,
  playServices: true,
  /** What Google's library keeps between two sign-ins. While there is one, Android signs it in again without asking. */
  kept: null as GoogleAnswer | null,
  signOutGoogle: null as unknown as () => Promise<null>,
  /** Everything the app asked of the two libraries, in order. */
  calls: [] as [name: string, given?: unknown][],
}
export const asked = (name: string) => phone.calls.filter(([call]) => call === name).map(([, given]) => given)
export const failed = (code: string) => Object.assign(new Error(`English text with id-token-of-somebody (${code})`), { code })

export const googleAccount = (name: string): GoogleAnswer => ({ idToken: `google-token-${name}`, user: { email: `${name}@gmail.com` } })
export const appleAccount = (name: string, fullName: AppleAnswer['fullName'] = null): AppleAnswer => ({ user: `apple-${name}`, identityToken: `apple-token-${name}`, authorizationCode: `apple-code-${name}`, fullName })

const WEB = 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'
const IOS = 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID'
/** The phone, and the ids of the build. An app without them is what the owner has today. */
export function build(os: 'ios' | 'android', ids: { web?: string; ios?: string } = { web: '1-web.apps.googleusercontent.com', ios: '1-ios.apps.googleusercontent.com' }): void {
  jest.replaceProperty(Platform, 'OS', os)
  // Expo's compiler keeps the object, so its keys change and not the object.
  for (const [name, id] of [[WEB, ids.web], [IOS, ids.ios]] as const) { if (id === undefined) delete process.env[name]; else process.env[name] = id }
}
function answers(): void {
  phone.google = async () => googleAccount('binh')
  phone.apple = async () => appleAccount('binh')
  phone.playServices = true
  phone.kept = null
  phone.signOutGoogle = async () => { phone.kept = null; return null }
  phone.calls = []
}
// Only this at the start: a test that never asks for this file loads it too, in the middle of its run.
answers()
export function resetAccounts(): void {
  jest.restoreAllMocks()
  delete process.env[WEB]
  delete process.env[IOS]
  answers()
}

let configured = false
export const googleNative = {
  getConstants: () => ({
    SIGN_IN_CANCELLED: '12501', IN_PROGRESS: 'ASYNC_OP_IN_PROGRESS', PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE', SIGN_IN_REQUIRED: '4', SCOPES_ALREADY_GRANTED: '-8',
    BUTTON_SIZE_ICON: 2, BUTTON_SIZE_WIDE: 1, BUTTON_SIZE_STANDARD: 0, ONE_TAP_START_FAILED: '', NO_SAVED_CREDENTIAL_FOUND: '',
  }),
  configure: async (given: unknown) => { configured = true; phone.calls.push(['configure', given]) },
  playServicesAvailable: async (dialog: boolean) => {
    phone.calls.push(['playServices', dialog])
    if (!phone.playServices) throw failed('PLAY_SERVICES_NOT_AVAILABLE')
    return true
  },
  signIn: async () => {
    phone.calls.push(['google'])
    phone.kept ??= await phone.google()
    return phone.kept
  },
  signOut: () => {
    phone.calls.push(['signOutGoogle'])
    return configured ? phone.signOutGoogle() : Promise.reject(failed('RNGoogleSignin'))
  },
}

export const appleSheet = (given: unknown) => { phone.calls.push(['apple', given]); return phone.apple() }
/** Drawn by the phone, with a text in the phone's language. */
export const AppleButton = ({ onPress, style }: { onPress: () => void; style: object }) => (
  <View accessible accessibilityRole="button" accessibilityLabel="Tiếp tục với Apple" style={style} {...{ onPress }} />
)
