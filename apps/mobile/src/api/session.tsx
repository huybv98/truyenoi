import { QueryClientProvider } from '@tanstack/react-query'
import { meSchema } from '@truyenoi/api/schemas'
import type { Me } from '@truyenoi/api/types'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { TIMEOUT, currentSession, endSession, onSignOut, renewSession, signOut } from './auth'
import { api } from './client'

type State = { me: Me | null; status: 'loading' | 'in' | 'out' | 'offline' }
type Session = State & { signOut(): Promise<void>; refresh(): Promise<void> }

const withCache = (state: State) => ({ ...state, session: currentSession() })

const SessionContext = createContext<Session | null>(null)

/** Who is signed in, and the cache that belongs to them. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [{ me, status, session: { id, queries } }, setState] = useState(() => withCache({ me: null, status: 'loading' }))

  /** Asks the server who this is. Also call it after a sign-in and after a change of profile. */
  const refresh = useCallback(async () => {
    const session = currentSession()
    const show = (next: State) => { if (session === currentSession()) setState(withCache(next)) }
    if (!(await session.client.getCookie())) {
      endSession(session)
      return show({ me: null, status: 'out' })
    }
    try {
      show({ me: await api('/api/v1/me', meSchema, { signal: AbortSignal.timeout(TIMEOUT) }), status: 'in' })
    } catch {
      // A 401 has ended the session already. Anything else says nothing about it, so whoever is in stays in.
      if (session === currentSession()) setState((s) => (s.status === 'in' ? s : withCache({ me: null, status: 'offline' })))
    }
  }, [])

  useEffect(() => {
    const stopListening = onSignOut(() => setState(withCache({ me: null, status: 'out' })))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh reads the stored cookie first, so it never sets state here
    void refresh()
    void renewSession()
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') void renewSession() })
    return () => { stopListening(); app.remove() }
  }, [refresh])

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
