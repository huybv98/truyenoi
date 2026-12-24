import { useEffect, useRef, type ReactElement } from 'react'
import { FlatList, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { useAutoAdvance } from './use-auto-advance'

type Props<T> = {
  data: T[]
  keyOf: (item: T) => string
  renderItem: (item: T) => ReactElement
  /** Width of the list, of one item, of the space between two items and before the first one. */
  frame: number
  width: number
  gap: number
  inset: number
  everyMs: number
  visible: boolean
  /** One swipe moves one item. */
  paged?: boolean
}

/** A horizontal list that stops at its items and moves on by itself. Items far from view are not mounted. */
export function AutoList<T>({ data, keyOf, renderItem, frame, width, gap, inset, everyMs, visible, paged }: Props<T>) {
  const step = width + gap
  const end = Math.max(0, data.length * step - gap + 2 * inset - frame)
  // The last place is the end of the list, which several items share. 0.01: rounding must not add a place.
  const count = Math.ceil(end / step - 0.01) + 1
  const { index, onTouch } = useAutoAdvance({ count, everyMs, pauseMs: 8000, visible })

  const list = useRef<FlatList<T>>(null)
  const place = useRef(0)
  useEffect(() => {
    if (index === place.current) return
    place.current = index
    list.current?.scrollToOffset({ offset: Math.min(index * step, end), animated: true })
  }, [index, step, end])

  // Both events also follow the list's own moves on some phones; those end where it already is.
  const settle = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { x } = nativeEvent.contentOffset
    const at = x >= end - 2 ? count - 1 : Math.max(0, Math.round(x / step))
    if (at === place.current) return
    place.current = at
    onTouch(at)
  }

  return (
    <FlatList
      ref={list}
      horizontal
      data={data}
      keyExtractor={keyOf}
      renderItem={({ item }) => <View style={{ width: step, paddingRight: gap }}>{renderItem(item)}</View>}
      getItemLayout={(_, i) => ({ length: step, offset: inset + i * step, index: i })}
      initialNumToRender={Math.ceil(frame / step) + 1}
      windowSize={3}
      showsHorizontalScrollIndicator={false}
      snapToInterval={step}
      disableIntervalMomentum={paged}
      decelerationRate="fast"
      // The last item brings its own gap.
      contentContainerStyle={{ paddingLeft: inset, paddingRight: inset - gap }}
      onTouchStart={() => onTouch()}
      onTouchEnd={() => onTouch()}
      onScrollEndDrag={settle}
      onMomentumScrollEnd={settle}
    />
  )
}
