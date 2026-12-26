import { AN, BINH, json, on, offline as serverOffline, online as serverOnline, requests, SETTINGS } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import Constants from 'expo-constants'
import { renderRouter, type RenderRouterResult } from 'expo-router/testing-library'
import { Platform } from 'react-native'
import { signOut } from '@/api/auth'
import { kv } from '@/api/storage'
import { settle } from '../lists'
import { phone, reachable, resetPhone, tellNetwork, TOKEN } from './native-notifications'

export const DEVICES = '/api/v1/me/push-devices'
export const PUT = `PUT ${DEVICES}`
export const DELETE = `DELETE ${DEVICES}`

/** Whose phone the server takes TOKEN for, with the session. */
export const server = { row: null as { user: string; cookie: string } | null }
const done = () => new Response(null, { status: 204 })
const userOf = (cookie: string) => [AN, BINH].find((me) => cookie.includes(`=${me.id}`))?.id

/** A server with the key and a build with a project, on Android. Everything is as after the installation of the app. */
export function preparePush(): void {
  resetPhone()
  server.row = null
  jest.replaceProperty(Platform, 'OS', 'android')
  Constants.expoConfig!.extra!.eas = { projectId: 'du-an' }
  on('GET /api/v1/me/notify-settings', () => json({ ...SETTINGS, appPushAvailable: true }))
  on(PUT, ({ cookie }) => { server.row = { user: userOf(cookie!)!, cookie: cookie! }; return done() })
  on(DELETE, () => { server.row = null; return done() })
  // The row goes with its session.
  on('POST /api/auth/sign-out', ({ cookie }) => { if (cookie === server.row?.cookie) server.row = null; return json({ success: true }) })
}
/** What an earlier run of the app left on the phone, whatever its name. */
export function forgetPush(): void {
  for (const key of ['push-user', 'push-token', 'push-remove', 'push-opened']) kv.remove(key)
}
/** An earlier run of the app: this person turned the switch on, and their session is still there. */
export function turnedOnBefore(user: string): void {
  Object.assign(phone, { allowed: true, device: 'google-cu', linked: 'google-cu', auto: true })
  kv.set('push-user', user)
  kv.set('push-token', TOKEN)
  server.row = { user, cookie: 'better-auth.session_token=cu' }
}

/** Who gets their notices on this phone. */
export const arrivesFor = (): string | null => (reachable() ? server.row?.user ?? null : null)
export const sent = (route: string) => requests.filter((r) => r.route === route).map((r) => ({ who: userOf(r.cookie!), body: r.body as unknown }))

export function offline(): void { phone.offline = true; serverOffline() }
export function online(): void { phone.offline = false; serverOnline() }
/** The app hears of it, which it does only while it runs. */
export const network = async (reaches: boolean) => { await act(async () => tellNetwork(reaches)); await settle(100) }

export const TITLE = 'Thông báo trên thiết bị này'
export const pushSwitch = () => screen.getByRole('switch', { name: new RegExp(`^${TITLE}`) })
export const noSwitch = () => expect(screen.queryByRole('switch', { name: new RegExp(`^${TITLE}`) })).toBeNull()
export const isOn = () => (pushSwitch().props.accessibilityState as { checked: boolean }).checked
export const flip = async () => { await fireEvent.press(pushSwitch()); await settle(100) }

export async function leave(): Promise<void> {
  await act(async () => { await signOut() })
  await settle()
}
export async function enter(email: string): Promise<void> {
  await fireEvent.changeText(screen.getByLabelText('Email'), email)
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'mat-khau')
  await fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }))
  await settle(100)
}
/** The app starts and nobody is signed in. */
export async function openSignedOut(): Promise<RenderRouterResult> {
  const app = await renderRouter('./app')
  await settle(100)
  return app
}
