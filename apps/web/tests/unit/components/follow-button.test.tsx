import { act } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { FollowButton } from '@/components/story-page/FollowButton'

// Server HTML is hydrated for real (hydrateRoot), so the server snapshot of useHydrated is what the first render sees.
it('nút đăng nhập rồi: tắt trong HTML server, bật sau khi hydrate', async () => {
  const el = <FollowButton loggedIn loginNext="/x" onToggle={vi.fn()} following={false} label="Theo dõi">Theo dõi</FollowButton>
  const container = document.createElement('div')
  document.body.append(container)
  container.innerHTML = renderToString(el)
  expect(container.querySelector('button')!.disabled).toBe(true)
  await act(async () => { hydrateRoot(container, el) })
  expect(container.querySelector('button')!.disabled).toBe(false)
  container.remove()
})
