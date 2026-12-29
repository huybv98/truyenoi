import { ApiClientError } from '@truyenoi/api/client'
import { authProvidersSchema, linkedAccountsSchema } from '@truyenoi/api/schemas'
import { AppleAuthenticationScope, signInAsync } from 'expo-apple-authentication'
import { Platform } from 'react-native'
import { notSignedIn, onSignOut, type IdToken, type Provider } from '@/api/auth'
import { api } from '@/api/client'

/** Whose sign-in this build can offer, when the server takes it too. On iOS Apple wants its own beside Google's (review guideline 4.8): both or neither. */
export function builtFor(): Provider[] {
  const web = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
  if (Platform.OS === 'ios') return web && process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ? ['apple', 'google'] : []
  return web ? ['google'] : []
}

export const loadProviders = (signal?: AbortSignal) => api('/api/v1/auth-providers', authProvidersSchema, { signal })

// Both are loaded only when they are used: an import at the top throws in an app that was built without the native half.
/* eslint-disable @typescript-eslint/no-require-imports -- Jest cannot run import(). */
const googleLibrary = (): typeof import('@react-native-google-signin/google-signin') => require('@react-native-google-signin/google-signin')
const cryptoLibrary = (): typeof import('expo-crypto') => require('expo-crypto')
/* eslint-enable @typescript-eslint/no-require-imports */

async function google() {
  const { GoogleSignin } = googleLibrary()
  // Its sign-out, too, fails before this.
  GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID })
  return GoogleSignin
}

/** Google's library keeps the account and signs it in again without asking. Nobody waits for this, and a failure changes nothing. */
const forgetGoogle = () => void google().then((library) => library.signOut()).catch(() => {})
// Again at the end of the session: the one right after a sign-in may have failed.
onSignOut(() => { if (builtFor().includes('google')) forgetGoogle() })

const codeOf = (error: unknown): string => (typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '')
const NO_NETWORK = 'Không kết nối được với Google. Kiểm tra mạng rồi thử lại.'
const TEXT: Record<string, string> = {
  PLAY_SERVICES_NOT_AVAILABLE: 'Máy này không có Dịch vụ Google Play, hoặc bản đang có đã cũ. Hãy dùng email và mật khẩu.',
  '7': NO_NETWORK,
  // What iOS says without a network, and when the network goes away meanwhile.
  '-1009': NO_NETWORK, '-1005': NO_NETWORK, '-1001': NO_NETWORK,
  // Also when the phone has no Apple account: iOS then shows a notice of its own first.
  ERR_REQUEST_UNKNOWN: 'Apple chưa xác nhận. Kiểm tra máy đã đăng nhập Tài khoản Apple trong Cài đặt chưa, rồi thử lại.',
}

async function askGoogle(): Promise<IdToken | string | null> {
  const library = await google()
  await library.hasPlayServices({ showPlayServicesUpdateDialog: false })
  const { data } = await library.signIn()
  if (!data) return null
  // The app needs only this token. Whoever is refused or leaves now must be asked for an account the next time.
  forgetGoogle()
  return data.idToken ? { token: data.idToken } : notSignedIn('google')
}

async function askApple(): Promise<IdToken | string | null> {
  const { CryptoDigestAlgorithm, digestStringAsync, randomUUID } = cryptoLibrary()
  const nonce = randomUUID()
  const { identityToken, fullName } = await signInAsync({
    requestedScopes: [AppleAuthenticationScope.FULL_NAME, AppleAuthenticationScope.EMAIL],
    nonce: await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce),
  })
  if (!identityToken) return notSignedIn('apple')
  // Apple tells the name only the first time ever. The server puts the first name in front, so the whole Vietnamese name goes there.
  const name = [fullName?.familyName, fullName?.middleName, fullName?.givenName].filter(Boolean).join(' ')
  return { token: identityToken, nonce, ...(name && { user: { name: { firstName: name } } }) }
}

/** Opens the phone's own sheet. A text is what went wrong; null: the person closed the sheet, and nothing is said about that. */
export async function askPhone(provider: Provider): Promise<IdToken | string | null> {
  try {
    return await (provider === 'google' ? askGoogle() : askApple())
  } catch (e) {
    const code = codeOf(e)
    if (code === 'ERR_REQUEST_CANCELED') return null
    // The number is for the owner: 10 is a signing key that Google does not know (README.md).
    return TEXT[code] ?? notSignedIn(provider) + (/^-?\d+$/.test(code) ? ` (mã ${code})` : '')
  }
}

/** The person closed Apple's sheet. */
export class Canceled extends Error {}

/** Who this person is at Apple. null when there is no link, or none that this phone can end. */
export async function appleLink(signal?: AbortSignal): Promise<string | null> {
  if (!builtFor().includes('apple') || !(await loadProviders(signal)).apple) return null
  return (await api('/api/auth/list-accounts', linkedAccountsSchema, { signal })).find(({ providerId }) => providerId === 'apple')?.accountId ?? null
}

/**
 * Before an account is deleted: a new code from Apple, with which the server ends the link there. undefined when there is
 * nothing to end; the account then goes without. Throws `Canceled`, or an error with the code APPLE when Apple did not confirm.
 */
export async function newAppleCode(): Promise<string | undefined> {
  const link = await appleLink()
  if (link === null) return undefined
  const { user, authorizationCode } = await signInAsync().catch((e: unknown) => {
    if (codeOf(e) === 'ERR_REQUEST_CANCELED') throw new Canceled()
    throw new ApiClientError(0, 'APPLE', 'Apple chưa xác nhận nên tài khoản chưa bị xóa.')
  })
  // The phone asks its own Apple account. If that is somebody else's, its code would end their link and not this one.
  return user === link ? authorizationCode ?? undefined : undefined
}
