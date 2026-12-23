import type { ReactNode } from 'react'
import { type InlineNode, isQuote, parseInline } from '@truyenoi/api/inline'

// Output is React elements, so any HTML in the text stays text (no dangerouslySetInnerHTML).
const render = (nodes: InlineNode[]): ReactNode[] =>
  nodes.map((n, i) => (typeof n === 'string' ? n : 'bold' in n ? <strong key={i}>{render(n.bold)}</strong> : <em key={i}>{render(n.italic)}</em>))
const renderInline = (text: string): ReactNode[] => render(parseInline(text))

// Shared by the reader and the author preview so both look identical (spec 6.12).
export function Paragraph({ text, className }: { text: string; className?: string }) {
  if (isQuote(text)) return <blockquote className={`${className ?? ''} border-l-2 border-current/30 pl-3 italic`.trim()}>{renderInline(text.slice(2))}</blockquote>
  return <p className={className}>{renderInline(text)}</p>
}
