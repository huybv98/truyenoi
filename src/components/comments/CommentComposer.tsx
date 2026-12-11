'use client'

import { X } from '@phosphor-icons/react/dist/ssr'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

const MAX = 2000

export function CommentComposer({ replyTo, onCancelReply, onSubmit, error }: {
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
      className="sticky bottom-0 border-t border-bd bg-bg px-4 py-2.5 md:px-7"
    >
      {replyTo && (
        <div className="mb-1.5 flex items-center justify-between text-[13px] text-mu">
          <span>Đang trả lời <b className="text-fg">{replyTo.name}</b></span>
          <button type="button" aria-label="Hủy trả lời" onClick={onCancelReply} className="inline-flex size-11 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-ac md:size-8 md:pointer-coarse:size-11"><X size={14} aria-hidden /></button>
        </div>
      )}
      {error && <p role="status" className="mb-1.5 text-[13px] text-ac">{error}</p>}
      <div className="flex items-center gap-2">
        <input
          value={text} maxLength={MAX} placeholder="Viết bình luận…" aria-label="Viết bình luận"
          onChange={(e) => setText(e.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-[10px] border border-bd bg-transparent px-3 text-base focus-visible:outline-2 focus-visible:outline-ac md:text-sm"
        />
        <Button type="submit" disabled={empty || sending} className="min-h-11 rounded-[10px] bg-acb px-5 text-white hover:bg-acb md:min-h-9 md:pointer-coarse:min-h-11">Gửi</Button>
      </div>
      {text.length > MAX - 200 && <div className="mt-1 text-right text-xs text-mu tabular-nums">{text.length}/{MAX}</div>}
    </form>
  )
}
