import type { RenderRouterResult } from 'expo-router/testing-library'

/** How many screens lie on top of the first one. */
export function depth(app: RenderRouterResult): number {
  let above = 0
  type State = ReturnType<typeof app.getRouterState>
  for (let state = app.getRouterState(); state; state = state.routes[state.index ?? 0].state as State) if (state.type === 'stack') above += state.routes.length - 1
  return above
}
