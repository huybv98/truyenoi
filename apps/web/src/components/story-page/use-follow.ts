'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { apiFetch, ApiClientError } from '@truyenoi/api/client'
import { followResultSchema } from '@truyenoi/api/schemas'

// Optimistic toggle, last tap wins, one request at a time. Guests and 401s go to login.
export function useFollow(slug: string, initial: boolean, loggedIn: boolean) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const toast = useToast()
  const [following, setFollowing] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  // want: latest tapped state; sent: last state the server confirmed; inflight: a request loop is running.
  const want = useRef(initial)
  const sent = useRef(initial)
  const inflight = useRef(false)
  // A request can settle after unmount; it must not navigate or set state then.
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  // router.refresh() delivers a new server value; adopt it unless a request is still settling our own toggle.
  useEffect(() => {
    if (inflight.current) return
    want.current = initial
    sent.current = initial
    setFollowing(initial)
  }, [initial])

  const qs = sp.toString()
  const loginNext = qs ? `${pathname}?${qs}` : pathname
  const login = () => router.push(`/dang-nhap?next=${encodeURIComponent(loginNext)}`)

  const toggle = async () => {
    if (!loggedIn) return login()
    want.current = !want.current
    setFollowing(want.current)
    setError(null)
    // A running loop picks up the new want value after its current request.
    if (inflight.current) return
    inflight.current = true
    const before = sent.current
    try {
      while (sent.current !== want.current) {
        const target = want.current
        await apiFetch(`/api/v1/me/follows/${slug}`, followResultSchema, { method: target ? 'PUT' : 'DELETE' })
        sent.current = target
      }
      // Taps that cancel each other out leave nothing to report.
      if (sent.current !== before) toast(sent.current ? 'Đã theo dõi truyện' : 'Đã bỏ theo dõi truyện')
    } catch (e) {
      if (!alive.current) return
      want.current = sent.current
      setFollowing(sent.current)
      if (e instanceof ApiClientError && e.status === 401) login()
      else { setError('Không cập nhật được theo dõi, vui lòng thử lại.'); toast(TOAST_FAILED, 'error') }
    } finally {
      inflight.current = false
    }
  }
  return { following, toggle, error, loginNext }
}
