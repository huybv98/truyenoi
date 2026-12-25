import { useQueryClient } from '@tanstack/react-query'
import { setAudioModeAsync } from 'expo-audio'
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { onSignOut } from '@/api/auth'
import { audioQuery, type NowPlaying } from './now-playing'
import { createPlayer, type ListenState, type Player } from './player'
import { useListenProgress } from './use-listen-progress'

const PlayerContext = createContext<Player | null>(null)

function usePlayer(): Player {
  const player = useContext(PlayerContext)
  if (!player) throw new Error('useListen must be used inside ListenProvider')
  return player
}

/** The one player of the app, for whoever is signed in: with their session it ends. */
export function ListenProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient()
  const progress = useListenProgress()
  const player = useMemo(() => createPlayer(
    // It tries again by its own rules.
    (slug, n, fresh) => queries.fetchQuery({ ...audioQuery(slug, n), retry: false, ...(fresh && { staleTime: 0 }) }),
    progress,
  ), [queries, progress])
  useEffect(() => {
    void setAudioModeAsync({ shouldPlayInBackground: true, playsInSilentMode: true, interruptionMode: 'doNotMix' }).catch(() => {})
    // Before anyone else can sign in, not only when the screens are gone. `progress` has dropped its place by then.
    const stop = onSignOut(player.actions.close)
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') player.look() })
    return () => { stop(); app.remove(); player.actions.close() }
  }, [player])
  return <PlayerContext value={player}>{children}</PlayerContext>
}

/** Draws its component again with every change of the time, twice a second: only for what shows that. */
export function useListen(): ListenState & Player['actions'] {
  const player = usePlayer()
  return { ...useSyncExternalStore(player.subscribe, player.get), ...player.actions }
}

/** The chapter that is loaded; changes only with that. */
export function useNowPlaying(): NowPlaying | null {
  const player = usePlayer()
  return useSyncExternalStore(player.subscribe, () => player.get().now)
}

/** For the listen screen, which loads its chapter but shows no time itself. */
export const useStart = (): Player['actions']['start'] => usePlayer().actions.start
