import { CheckIcon } from 'phosphor-react-native/src/icons/Check'
import { ExclamationMarkIcon } from 'phosphor-react-native/src/icons/ExclamationMark'
import { XIcon } from 'phosphor-react-native/src/icons/X'
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, KeyboardAvoidingView, StyleSheet, View } from 'react-native'
import Animated, { FadeInDown, FadeInUp, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/theme/ThemeProvider'
import { GUTTER, RADIUS } from '@/theme/tokens'
import { Button } from './Button'
import { Text } from './Text'

export type ToastTone = 'error'
/** One wording for every failed API call that has no field to point at. */
export const TOAST_FAILED = 'Không thực hiện được. Thử lại sau.'
type Show = (text: string, tone?: ToastTone) => void

const LIFE = 4500
const MAX = 3

type Item = { id: number; text: string; tone?: ToastTone }
type Host = (id: string) => () => void

// Outside a provider (isolated component tests) toasts are a no-op.
const ShowContext = createContext<Show>(() => {})
const ListContext = createContext<{ items: Item[]; dismiss: (id: number) => void; top: string | undefined; addHost: Host } | null>(null)

export function useToast(): Show {
  return useContext(ShowContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const [hosts, setHosts] = useState<string[]>([])
  const lastId = useRef(0)

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), [])
  const show = useCallback<Show>((text, tone) => {
    const id = ++lastId.current
    AccessibilityInfo.announceForAccessibility(text)
    setItems((all) => [...all, { id, text, tone }].slice(-MAX))
    setTimeout(() => dismiss(id), LIFE)
  }, [dismiss])
  const addHost = useCallback<Host>((id) => {
    setHosts((all) => [...all, id])
    return () => setHosts((all) => all.filter((h) => h !== id))
  }, [])

  const top = hosts.at(-1)
  const value = useMemo(() => ({ items, dismiss, top, addHost }), [items, dismiss, top, addHost])
  return (
    <ShowContext.Provider value={show}>
      <ListContext.Provider value={value}>
        {children}
        {top === undefined && <ToastList items={items} onClose={dismiss} />}
      </ListContext.Provider>
    </ShowContext.Provider>
  )
}

/** A Modal is a window above the whole app, so the toasts move into the topmost one that is open. */
export function ToastHost() {
  const id = useId()
  const context = useContext(ListContext)
  const addHost = context?.addHost
  useEffect(() => addHost?.(id), [addHost, id])
  return context?.top === id ? <ToastList inSheet items={context.items} onClose={context.dismiss} /> : null
}

function ToastList({ inSheet = false, items, onClose }: { inSheet?: boolean; items: Item[]; onClose: (id: number) => void }) {
  const { c, dark, shadow } = useTheme()
  const { top, bottom } = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {/* 80: above the tab bar, as on the web. A sheet has its buttons down there, so its toasts stand at the top of the screen. */}
      <View pointerEvents="box-none" style={[styles.list, inSheet ? { justifyContent: 'flex-start', paddingTop: 8 + top } : { justifyContent: 'flex-end', paddingBottom: 80 + bottom }]}>
        {items.map((t) => (
          <Animated.View
            key={t.id}
            entering={inSheet ? FadeInUp : FadeInDown}
            exiting={FadeOut}
            style={[styles.toast, { backgroundColor: dark ? c.sf2 : c.sf, borderColor: c.bd, ...shadow(2) }]}
          >
            <View aria-hidden style={[styles.icon, { backgroundColor: t.tone === 'error' ? c.destructive : c['g1-fg'] }]}>
              {t.tone === 'error' ? <ExclamationMarkIcon size={13} weight="bold" color={c.sf} /> : <CheckIcon size={13} weight="bold" color={c.sf} />}
            </View>
            <Text style={styles.text}>{t.text}</Text>
            <Button variant="ghost" size="icon" icon={XIcon} accessibilityLabel="Đóng" onPress={() => onClose(t.id)} />
          </Animated.View>
        ))}
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  list: { flex: 1, alignItems: 'center', gap: 8, paddingHorizontal: GUTTER },
  toast: { width: '100%', maxWidth: 340, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 5, paddingLeft: 14, paddingRight: 8, borderRadius: RADIUS.xl, borderWidth: 1 },
  icon: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, fontSize: 13.5, lineHeight: 20, letterSpacing: -0.135, fontWeight: 600 },
})
