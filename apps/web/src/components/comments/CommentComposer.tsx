'use client'

import { X } from '@phosphor-icons/react/dist/ssr'
import { COMMENT_MAX } from '@truyenoi/api/comment'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// inline: a plain block (end of a chapter) instead of the bar stuck to the bottom of the comments page; it takes the
// reader's own text colour, as the reader backgrounds are not theme colours.
export function CommentComposer({ replyTo, onCancelReply, onSubmit, error, inline = false }: {
  inline?: boolean
  replyTo: { id: string; name: string } | null
  onCancelReply: () => void
  // Resolves true when the comment was accepted, so the box can clear.
  onSubmit: (body: string) => Promise<boolean>
  error: string | null
}) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const empty = text.trim().length === 0

  const send = async () => {
    if (empty || sending) return
    setSending(true)
    try { if (await onSubmit(text.trim())) setText('') } finally { setSending(false) }
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void send() }}
      // The bar sits inside the 1120px container; the two shadows paint its background and top hairline out to the window edges, clipped to its own height.
      className={inline ? 'py-2.5' : 'bleed sticky bottom-0 bg-sf py-2.5 shadow-[0_0_0_100vmax_var(--sf),0_-1px_0_100vmax_var(--bd)] [clip-path:inset(-1px_-100vmax_0)]'}
    >
      {replyTo && (
        <div className="mb-1.5 flex items-center justify-between text-body text-mu">
          <span>Đang trả lời <b className="text-fg">{replyTo.name}</b></span>
          <button type="button" aria-label="Hủy trả lời" onClick={onCancelReply} className="inline-flex size-11 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-ac md:size-8 md:pointer-coarse:size-11"><X size={14} aria-hidden /></button>
        </div>
      )}
      {error && <p role="status" className={cn('mb-1.5 text-body', !inline && 'text-ac')}>{error}</p>}
      <div className="flex items-center gap-2">
        <input
          value={text} maxLength={COMMENT_MAX} placeholder="Viết bình luận…" aria-label="Viết bình luận"
          onChange={(e) => setText(e.target.value)}
          className={cn('min-h-11 min-w-0 flex-1 rounded-lg border px-3.5 text-base focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ac md:text-sm', inline ? 'border-current/30 bg-transparent' : 'border-bd bg-sf')}
        />
        <Button type="submit" disabled={empty || sending} className="px-5">Gửi</Button>
      </div>
      {text.length > COMMENT_MAX - 200 && <div className="mt-1 text-right text-xs text-mu tabular-nums">{text.length}/{COMMENT_MAX}</div>}
    </form>
  )
}
