'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useRef, useState } from 'react'
import { apiFetch, ApiClientError } from '@/lib/api/client'
import { followResultSchema } from '@/lib/api/schemas'

// Optimistic follow toggle. Guests (and 401s) go to the login screen and come back here.
export function useFollow(slug: string, initial: boolean, loggedIn: boolean) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const [following, setFollowing] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false)

  const qs = sp.toString()
  const loginNext = qs ? `${pathname}?${qs}` : pathname
  const login = () => router.push(`/dang-nhap?next=${encodeURIComponent(loginNext)}`)

  const toggle = async () => {
    if (!loggedIn) return login()
    if (busy.current) return
    busy.current = true
    const next = !following
    setFollowing(next)
    setError(null)
    try {
      await apiFetch(`/api/v1/me/follows/${slug}`, followResultSchema, { method: next ? 'PUT' : 'DELETE' })
    } catch (e) {
      setFollowing(!next)
      if (e instanceof ApiClientError && e.status === 401) login()
      else setError('Không cập nhật được theo dõi, vui lòng thử lại.')
    } finally {
      busy.current = false
    }
  }
  return { following, toggle, error, loginNext }
}
