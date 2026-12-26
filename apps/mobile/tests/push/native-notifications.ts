// What a phone, Google's and Expo's servers do for expo-notifications 58.1.12, read from its source and not from its types.
// Names in brackets are files of android/.../notifications and of build/.

type Listener<T> = (event: T) => void
interface Notice { id: string; tag: string; body: string; data: unknown }
interface Response { actionIdentifier: string; notification: { date: number; request: { identifier: string; trigger: null; content: { title: null; body: string; data: unknown } } } }
interface Behavior { shouldShowBanner: boolean; shouldShowList: boolean; shouldPlaySound: boolean; shouldSetBadge: boolean }

/** This installation at Expo. It stays the same for as long as the app is installed. */
export const TOKEN = 'ExponentPushToken[may-nay-0123456789]'

const fresh = {
  /** Android 13 and later asks. Before it notifications are on until somebody turns them off in the settings, and nothing can be asked. */
  asks: true,
  allowed: false,
  refusals: 0,
  /** What the person answers, and maybe when. */
  answer: true as boolean | Promise<boolean>,
  /** How often the question was on the screen. */
  asked: 0,
  /** The build has google-services.json. */
  firebase: true,
  offline: false,
  /** Google's token of this phone. */
  device: null as string | null,
  made: 0,
  /** The phone that Expo sends to for TOKEN. */
  linked: null as string | null,
  /** The library registers at Expo by itself, at each start and with each new token. Kept in a file. */
  auto: false,
  /** Expo answers, and a removal ends, only after this. */
  slow: null as Promise<void> | null,
  slowRemoval: null as Promise<void> | null,
  removals: 0,
  channels: new Map<string, { name: string; importance: number }>(),
  /** What can be seen in the system's list. */
  shown: [] as Notice[],
  sounds: 0,
  last: null as Response | null,
}
export const phone = { ...fresh }
export const resetPhone = (): void => void Object.assign(phone, fresh, { channels: new Map(), shown: [] })

let handler: { handleNotification(): Promise<Behavior> } | null = null
const tapped = new Set<Listener<Response>>()
const received = new Set<Listener<object>>()
const networks = new Set<Listener<{ isInternetReachable: boolean }>>()
const listen = <T>(all: Set<Listener<T>>) => (listener: Listener<T>) => {
  all.add(listener)
  return { remove: () => void all.delete(listener) }
}

/** [NotificationPermissionsModule.kt] A new installation on Android 13 says "denied" too, before anybody was asked. */
function permission() {
  if (phone.allowed) return { status: 'granted', granted: true, canAskAgain: true }
  return { status: 'denied', granted: false, canAskAgain: phone.asks && phone.refusals < 2 }
}
/** [PushTokenModule.kt] */
function firebase(): void {
  if (!phone.firebase) throw Object.assign(new Error('Unable to get Firebase Messaging instance. Did you configure `googleServicesFile` path in app config?'), { code: 'E_REGISTRATION_FAILED' })
}
function deviceToken(): string {
  firebase()
  if (!phone.device && phone.offline) throw Object.assign(new Error('Fetching the token failed: java.io.IOException: SERVICE_NOT_AVAILABLE'), { code: 'E_REGISTRATION_FAILED' })
  phone.device ??= `google-${++phone.made}`
  return phone.device
}

/** A message for TOKEN gets to this phone. */
export const reachable = (): boolean => phone.linked !== null && phone.linked === phone.device
/** The library is loaded again [DevicePushTokenAutoRegistration.fx.js]. */
export function restart(): void {
  if (phone.auto && !phone.offline) phone.linked = deviceToken()
}

const responseOf = ({ id, body, data }: Notice): Response => ({
  actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
  notification: { date: 0, request: { identifier: `google-message-${id}`, trigger: null, content: { title: null, body, data } } },
})
/** A message comes while the app is not in front: Google's code shows it, JavaScript hears nothing. The same tag replaces. */
export function arrive(notice: Notice): void {
  phone.shown = [...phone.shown.filter(({ tag }) => tag !== notice.tag), notice]
}
/** A message comes while the app is in front: the app says what to show. */
export async function arriveInFront(notice: Notice): Promise<void> {
  received.forEach((listener) => listener(responseOf(notice).notification))
  const behavior = await handler?.handleNotification()
  if (behavior?.shouldPlaySound) phone.sounds++
  if (behavior?.shouldShowBanner || behavior?.shouldShowList) arrive(notice)
}
/** The person taps it. The library keeps it until it is cleared, also when nobody listens yet [NotificationsEmitter.kt]. */
export function tap(notice: Notice): void {
  phone.shown = phone.shown.filter((other) => other !== notice)
  phone.last = responseOf(notice)
  const response = phone.last
  tapped.forEach((listener) => listener(response))
}

/** The system says so at each change of the network, also when only the signal got weaker [NetworkModule.kt of expo-network]. */
export const tellNetwork = (isInternetReachable: boolean): void => networks.forEach((listener) => listener({ isInternetReachable }))

/** In the place of the modules (tests/setup.js). */
export const expoNetwork = { addNetworkStateListener: listen(networks) }
export const expoNotifications = {
  AndroidImportance: { DEFAULT: 5 },
  getPermissionsAsync: async () => {
    // A call to the phone and back: an answer that is already on its way comes before this one.
    await new Promise((resolve) => setTimeout(resolve, 0))
    return permission()
  },
  requestPermissionsAsync: async () => {
    if (!phone.allowed && phone.asks && phone.refusals < 2) {
      // Android asks nothing before there is a channel.
      if (phone.channels.size === 0) throw new Error('no channel')
      phone.asked++
      phone.allowed = await phone.answer
      if (!phone.allowed) phone.refusals++
    }
    return permission()
  },
  setNotificationChannelAsync: async (id: string, channel: { name: string; importance: number }) => { phone.channels.set(id, channel); return null },
  getExpoPushTokenAsync: async ({ projectId }: { projectId?: string }) => {
    const device = deviceToken()
    if (!projectId) throw new Error('No "projectId" found.')
    if (phone.offline) throw new Error('Error encountered while fetching Expo token: TypeError: Network request failed.')
    await phone.slow
    phone.linked = device
    phone.auto = true
    return { type: 'expo', data: TOKEN }
  },
  setAutoServerRegistrationEnabledAsync: async (enabled: boolean) => { phone.auto = enabled },
  unregisterForNotificationsAsync: async () => {
    phone.removals++
    firebase()
    await phone.slowRemoval
    if (phone.device && phone.offline) throw new Error('Unregistering for notifications failed: java.io.IOException: SERVICE_NOT_AVAILABLE')
    phone.device = null
  },
  dismissAllNotificationsAsync: async () => { phone.shown = [] },
  setNotificationHandler: (next: typeof handler) => { handler = next },
  getLastNotificationResponse: () => phone.last,
  clearLastNotificationResponse: () => { phone.last = null },
  addNotificationResponseReceivedListener: listen(tapped),
  addNotificationReceivedListener: listen(received),
}
