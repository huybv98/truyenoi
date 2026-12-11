import { Fragment, type ReactNode } from 'react'

// Only **bold**, *italic* and a leading "> " are understood. Output is React elements, so any HTML in the text stays text (no dangerouslySetInnerHTML).
const TOKEN = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/

export function renderInline(text: string): ReactNode[] {
  return text.split(TOKEN).map((part, i) => {
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*') && !part.startsWith('**')) return <em key={i}>{part.slice(1, -1)}</em>
    return <Fragment key={i}>{part}</Fragment>
  })
}

// Shared by the reader and the author preview so both look identical (spec 6.12).
export function Paragraph({ text, className }: { text: string; className?: string }) {
  if (text.startsWith('> ')) return <blockquote className={`${className ?? ''} border-l-2 border-current/30 pl-3 italic`.trim()}>{renderInline(text.slice(2))}</blockquote>
  return <p className={className}>{renderInline(text)}</p>
}
