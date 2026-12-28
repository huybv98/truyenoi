import { QueryClientProvider, replaceEqualDeep } from '@tanstack/react-query'
import { meSchema } from '@truyenoi/api/schemas'
import type { Me } from '@truyenoi/api/types'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { currentSession, endSession, onSignOut, renewSession, signOut, type AuthSession } from './auth'
import { api } from './client'
import { dropAdultLists } from './queries'

type State = { me: Me | null; status: 'loading' | 'in' | 'out' | 'offline' }
type Session = State & { signOut(): Promise<void>; refresh(): Promise<void> }

const withCache = (state: State) => ({ ...state, session: currentSession() })

const SessionContext = createContext<Session | null>(null)

/** Who is signed in, and the cache that belongs to them. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [{ me, status, session: shownSession }, setState] = useState(() => withCache({ me: null, status: 'loading' }))
  const { id, queries } = shownSession

  /** The calls below that wait or were answered, the oldest first. Without those that failed, and those before an answer. */
  const calls = useRef<{ session: AuthSession; me?: Me }[]>([])
  /** Asks the server who this is. Also call it after a sign-in and after a change of profile. */
  const refresh = useCallback(async () => {
    const session = currentSession()
    const show = (next: (s: State) => State) => { if (session === currentSession()) setState((s) => ({ ...next(s), session })) }
    if (!(await session.client.getCookie())) {
      endSession(session)
      return show(() => ({ me: null, status: 'out' }))
    }
    if (session !== currentSession()) return

    const call: (typeof calls.current)[number] = { session }
    calls.current = [...calls.current.filter((other) => other.session === session), call]
    // A 401 ends the session. Any other failure says nothing about it, so whoever is in stays in.
    call.me = await api('/api/v1/me', meSchema).catch(() => undefined)
    const place = calls.current.indexOf(call)
    if (place < 0) return
    if (call.me) calls.current.splice(0, place)
    else calls.current.splice(place, 1)
    const newest = calls.current.at(-1)
    show((s) => {
      // While someone is in, only the newest call counts: an answer from before a change of profile can come after the one that
      // has the new name. Before that any answer lets them in: "Thử lại" can be pressed again while the first try still waits.
      const now = newest?.me ?? (s.status === 'in' ? undefined : call.me)
      // The same answer keeps the same `me`, so that asking again renders no screen anew.
      if (now) return { me: replaceEqualDeep(s.me, now), status: 'in' }
      return s.status === 'in' ? s : { me: null, status: 'offline' }
    })
  }, [])

  useEffect(() => {
    const stopListening = onSignOut(() => setState(withCache({ me: null, status: 'out' })))
    void refresh()
    void renewSession()
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') void renewSession() })
    return () => { stopListening(); app.remove() }
  }, [refresh])

  // What was changed on the web meanwhile counts at once, above all "Hiện truyện 18+" switched off; and a start without network
  // gets its next try. Nobody may seem to be in only because the phone could not read its store at the start. Then ask the one
  // session that is shown: without a cookie `refresh` ends the current one, which may be of a sign-in that waits for its answer.
  useEffect(() => {
    if (status === 'loading') return
    const app = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return
      if (status === 'out' && (!(await shownSession.client.getCookie()) || shownSession !== currentSession())) return
      void refresh()
    })
    return () => app.remove()
  }, [status, shownSession, refresh])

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
