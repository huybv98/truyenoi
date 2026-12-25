import { QueryClientProvider, replaceEqualDeep } from '@tanstack/react-query'
import { meSchema } from '@truyenoi/api/schemas'
import type { Me } from '@truyenoi/api/types'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { currentSession, endSession, onSignOut, renewSession, signOut } from './auth'
import { api } from './client'
import { dropAdultLists } from './queries'

type State = { me: Me | null; status: 'loading' | 'in' | 'out' | 'offline' }
type Session = State & { signOut(): Promise<void>; refresh(): Promise<void> }

const withCache = (state: State) => ({ ...state, session: currentSession() })

const SessionContext = createContext<Session | null>(null)

/** Who is signed in, and the cache that belongs to them. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [{ me, status, session: { id, queries } }, setState] = useState(() => withCache({ me: null, status: 'loading' }))

  const asked = useRef(0)
  /** Asks the server who this is. Also call it after a sign-in and after a change of profile. */
  const refresh = useCallback(async () => {
    const session = currentSession()
    const turn = ++asked.current
    const show = (next: State) => {
      if (session !== currentSession()) return
      const newest = turn === asked.current
      // While someone is in, only the newest call counts: an answer from before a change of profile can come after the one that
      // has the new name. Before that any answer lets them in: "Thử lại" can be pressed again while the first try still waits.
      // The same answer keeps the same `me`, so that asking again renders no screen anew.
      setState((s) => (s.status === 'in' && !newest ? s : { ...next, me: replaceEqualDeep(s.me, next.me), session }))
    }
    if (!(await session.client.getCookie())) {
      endSession(session)
      return show({ me: null, status: 'out' })
    }
    try {
      show({ me: await api('/api/v1/me', meSchema), status: 'in' })
    } catch {
      // A 401 has ended the session already. Anything else says nothing about it, so whoever is in stays in.
      if (session === currentSession() && turn === asked.current) setState((s) => (s.status === 'in' ? s : withCache({ me: null, status: 'offline' })))
    }
  }, [])

  useEffect(() => {
    const stopListening = onSignOut(() => setState(withCache({ me: null, status: 'out' })))
    void refresh()
    void renewSession()
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') void renewSession() })
    return () => { stopListening(); app.remove() }
  }, [refresh])

  // What was changed on the web meanwhile counts at once, above all "Hiện truyện 18+" switched off; and a start without network
  // gets its next try. Not while nobody is in: without a cookie `refresh` ends the session, and that may be the one of a
  // sign-in that waits for its answer.
  useEffect(() => {
    if (status !== 'in' && status !== 'offline') return
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh() })
    return () => app.remove()
  }, [status, refresh])

  const shown = useRef<Me | null>(null)
  useEffect(() => {
    if (me && shown.current?.id === me.id && shown.current.showAdult !== me.showAdult) dropAdultLists(queries)
    shown.current = me
  }, [me, queries])

  const value = useMemo(() => ({ me, status, signOut, refresh }), [me, status, refresh])
  return (
    <SessionContext.Provider value={value}>
      {/* The key mounts every screen anew for the next person: React Query's hooks keep the client they were mounted with. */}
      <QueryClientProvider key={id} client={queries}>{children}</QueryClientProvider>
    </SessionContext.Provider>
  )
}

export function useSession(): Session {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession must be used inside SessionProvider')
  return session
}
