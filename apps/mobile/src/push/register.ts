import { noContentSchema } from '@truyenoi/api/schemas'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, Platform } from 'react-native'
import { TIMEOUT, currentSession, onSignOut, type AuthSession } from '@/api/auth'
import { api, assertCurrent } from '@/api/client'
import { useSession } from '@/api/session'
import { kv } from '@/api/storage'

export type PushState = 'off' | 'on' | 'denied' | 'unsupported'

const DEVICES = '/api/v1/me/push-devices'
/** Who turned the switch on here. It stays after sign-out, so that they need not do it again; it is an id, not a name. */
const USER = 'push-user'
/** The token under which the server knows this phone for them. */
const TOKEN = 'push-token'
/** The system may still have a token that must go. Taking it away needs a network, so it is tried again until it has worked. */
const REMOVE = 'push-remove'

// Everything that touches the token runs in order, as `onDisk` in src/api/auth.ts: a sign-out that is still running cannot
// take away the token of the person who comes after it.
let line: Promise<unknown> = Promise.resolve()
function inLine<T>(work: () => Promise<T>): Promise<T> {
  const done = line.then(work)
  line = done.catch(() => {})
  return done
}

/** The session that this phone is registered for. The server drops the phone together with it. */
let registered: AuthSession | null = null
/** The build has no google-services.json. Only asking for a token shows it, and it cannot change while the app runs. */
let noFirebase = false

const projectId = () => Constants.expoConfig?.extra?.eas?.projectId as string | undefined

/** Every failure of the phone's part has the same code, so only the words tell (PushTokenModule.kt of expo-notifications 58.1.12). */
const lacksFirebase = (error: unknown): boolean => error instanceof Error && error.message.includes('Unable to get Firebase Messaging instance')

/** The library itself would wait for Expo's server without end. */
async function expoToken(): Promise<string> {
  const asked = Notifications.getExpoPushTokenAsync({ projectId: projectId() }).then(({ data }) => {
    // Until the server has it. Also when the answer comes after the time limit: by then nobody may want it any more.
    kv.set(REMOVE, '1')
    return data
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('No push token in time')), TIMEOUT) })
  return Promise.race([asked, limit]).finally(() => clearTimeout(timer))
}

async function register(user: string, session: AuthSession): Promise<void> {
  const token = await expoToken()
  assertCurrent(session)
  await api(DEVICES, noContentSchema, { method: 'PUT', body: JSON.stringify({ token, platform: Platform.OS === 'ios' ? 'ios' : 'android' }) })
  kv.set(USER, user)
  kv.set(TOKEN, token)
  kv.remove(REMOVE)
  registered = session
}

async function removeToken(): Promise<void> {
  kv.set(REMOVE, '1')
  // Otherwise the library registers this phone at Expo again by itself, at the next start of the app.
  await Notifications.setAutoServerRegistrationEnabledAsync(false)
  await Notifications.unregisterForNotificationsAsync()
  kv.remove(REMOVE)
}

async function dropAtServer(): Promise<void> {
  const token = kv.get(TOKEN)
  if (token) await api(DEVICES, noContentSchema, { method: 'DELETE', body: JSON.stringify({ token }) })
}
function forget(): void {
  kv.remove(USER)
  kv.remove(TOKEN)
}

async function readPush(user: string): Promise<PushState> {
  if (!projectId() || noFirebase) return 'unsupported'
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync()
  if (granted) return kv.get(USER) === user ? 'on' : 'off'
  // Android 13 and later says "denied" also before anybody was asked. Blocked is only what cannot be asked again.
  return canAskAgain ? 'off' : 'denied'
}

async function enablePush(user: string): Promise<PushState> {
  const session = currentSession()
  // First: Android asks nothing while the app has no channel. The server names this one in every message.
  await Notifications.setNotificationChannelAsync('default', { name: 'Thông báo', importance: Notifications.AndroidImportance.DEFAULT })
  if (!(await Notifications.requestPermissionsAsync()).granted) return 'denied'
  return inLine(async () => {
    assertCurrent(session)
    try {
      await register(user, session)
      return 'on'
    } catch (error) {
      forget()
      noFirebase = lacksFirebase(error)
      if (noFirebase) return 'unsupported'
      await removeToken().catch(() => {})
      throw error
    }
  })
}

function disablePush(): Promise<PushState> {
  const session = currentSession()
  return inLine<PushState>(async () => {
    assertCurrent(session)
    await dropAtServer()
    forget()
    await removeToken().catch(() => {})
    return 'off'
  })
}

/** Ties this phone to the session of `user`, or ends what the person before them left here. Silent: nobody asked for it. */
function syncPush(user: string | null): void {
  const session = currentSession()
  inLine(async () => {
    const owner = kv.get(USER)
    if (user && owner && owner !== user) {
      await dropAtServer().catch(() => {})
      forget()
      return removeToken()
    }
    if (user && owner) {
      if (registered === session) return
      if ((await Notifications.getPermissionsAsync()).granted) return register(user, session)
    }
    if (kv.get(REMOVE)) await removeToken()
  }).catch(() => {})
}

onSignOut(() => {
  // What the last person was told must not stay on the screen, and a tap on it must not wait for the next one.
  Notifications.clearLastNotificationResponse()
  Notifications.dismissAllNotificationsAsync().catch(() => {})
  // usePushSync does it as soon as nobody is in, and again after the next start if the app is closed before.
  if (kv.get(USER)) kv.set(REMOVE, '1')
})

/** For the root layout: whenever somebody comes or goes, and whenever the app comes to the front. */
export function usePushSync(): void {
  const user = useSession().me?.id ?? null
  useEffect(() => {
    syncPush(user)
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') syncPush(user) })
    return () => app.remove()
  }, [user])
}

/** The switch of this phone for the signed-in person. `state` is null until it has been read. */
export function usePush(): { state: PushState | null; enable(): Promise<void>; disable(): Promise<void> } {
  const user = useSession().me?.id
  const [state, setState] = useState<PushState | null>(null)
  const changing = useRef(false)

  // On every return: the permission can change in the system's settings.
  useFocusEffect(useCallback(() => {
    if (!user) return
    const read = () => {
      // Not during a change: the system's question takes the app out of the front, and the return comes before its answer.
      if (changing.current) return
      readPush(user).then(setState, () => {})
    }
    read()
    const app = AppState.addEventListener('change', (next) => { if (next === 'active') read() })
    return () => app.remove()
  }, [user]))

  const change = async (work: () => Promise<PushState>) => {
    changing.current = true
    try { setState(await work()) } finally { changing.current = false }
  }
  return {
    state,
    enable: async () => { if (user) await change(() => enablePush(user)) },
    disable: () => change(disablePush),
  }
}
