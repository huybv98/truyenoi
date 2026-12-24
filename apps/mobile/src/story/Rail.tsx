import type { ReactElement } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { GUTTER } from '@/theme/tokens'
import { AutoList } from './AutoList'

type Variant = 'default' | 'comments'
const GAP = 16

/** 2.3 cards (comments: 1.15) between the side spaces: the cut one shows that there is more. */
export const railCardWidth = (screen: number, variant: Variant = 'default'): number =>
  variant === 'comments' ? (screen - 2 * GUTTER - GAP) / 1.15 : (screen - 2 * GUTTER - 2 * GAP) / 2.3

/**
 * A strip of cards from edge to edge, one step further every 6 seconds: put it into a container without side space.
 * Set `visible` to false while it is scrolled out of view, and it stands still.
 */
export function Rail<T>({ data, keyOf, renderItem, variant, visible = true }: {
  data: T[]; keyOf: (item: T) => string; renderItem: (item: T) => ReactElement; variant?: Variant; visible?: boolean
}) {
  const { width: screen } = useWindowDimensions()
  // Room for the shadow of the cards, which the list would cut off.
  const card = (item: T) => <View style={{ paddingBottom: 4 }}>{renderItem(item)}</View>
  return <AutoList data={data} keyOf={keyOf} renderItem={card} frame={screen} width={railCardWidth(screen, variant)} gap={GAP} inset={GUTTER} everyMs={6000} visible={visible} />
}
