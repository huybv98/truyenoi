import { isQuote, parseInline, type InlineNode } from '@truyenoi/api/inline'
import type { ReactNode } from 'react'
import { StyleSheet, View, type TextStyle } from 'react-native'
import { Text } from '@/ui/Text'

const render = (nodes: InlineNode[]): ReactNode[] =>
  nodes.map((node, i) => (typeof node === 'string' ? node
    : 'bold' in node ? <Text key={i} style={styles.bold}>{render(node.bold)}</Text> : <Text key={i} style={styles.italic}>{render(node.italic)}</Text>))

/**
 * One paragraph of a chapter, with **bold**, *italic* and "> " for a quote. `style` has its colour, 6 digits, for the quote's line.
 * Never `selectable`: the owner wants the text of a chapter not to be copied.
 */
export function Paragraph({ text, style }: { text: string; style: TextStyle & { color: string } }) {
  const quote = isQuote(text)
  const words = <Text style={[style, quote && styles.italic]}>{render(parseInline(quote ? text.slice(2) : text))}</Text>
  return quote ? <View style={[styles.quote, { borderColor: `${style.color}4d` }]}>{words}</View> : words
}

const styles = StyleSheet.create({
  bold: { fontWeight: 700 },
  italic: { fontStyle: 'italic' },
  quote: { borderLeftWidth: 2, paddingLeft: 12 },
})
