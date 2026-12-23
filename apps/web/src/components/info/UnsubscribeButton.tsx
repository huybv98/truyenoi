'use client'

import { useState } from 'react'
import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'
import { Button } from '@/components/ui/button'

// A button, not an action on page load: mail scanners open links, and must not unsubscribe anyone.
export function UnsubscribeButton({ userId, token }: { userId: string; token: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [err, setErr] = useState('')

  async function submit() {
    setState('busy')
    setErr('')
    try {
      await apiFetch(`/api/v1/email/unsubscribe?${new URLSearchParams({ u: userId, t: token })}`, z.undefined(), { method: 'POST' })
      setState('done')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra')
      setState('idle')
    }
  }

  if (state === 'done') return <p role="status" className="font-semibold">Đã hủy. Bạn có thể bật lại ở màn Tôi.</p>
  return (
    <>
      <Button disabled={state === 'busy'} onClick={() => void submit()}>Hủy nhận email</Button>
      {err && <p role="alert" className="text-body text-destructive">{err}</p>}
    </>
  )
}
