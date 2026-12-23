'use client'

import Link from 'next/link'
import { GoogleLogo } from '@phosphor-icons/react'
import { useActionState, useState } from 'react'
import { signIn, type AuthState } from '@/app/(site)/auth-actions'
import { authClient, goTo } from '@/lib/auth-client'
import { authErrorText } from '@truyenoi/api/auth-errors'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const initial: AuthState = { error: null, email: '' }
const linkCls = 'inline-flex min-h-11 items-center text-sm text-ac focus-visible:outline-2 focus-visible:outline-ring'

// Better Auth from the browser for both modes. The name is public (shown on comments), so sign-up asks for it rather than deriving it from the email.
async function emailAuth(login: boolean, next: string, fd: FormData): Promise<AuthState> {
  const name = String(fd.get('name') ?? '').trim()
  const email = String(fd.get('email') ?? '').trim()
  const password = String(fd.get('password') ?? '')
  if (!login && !name) return { error: 'Vui lòng nhập tên hiển thị.', email, name }
  if (!email || !password) return { error: 'Vui lòng nhập email và mật khẩu.', email, name }
  const { error } = login ? await authClient.signIn.email({ email, password }) : await authClient.signUp.email({ name, email, password })
  if (error) return { error: authErrorText(error), email, name }
  goTo(next)
  return { error: null, email, name }
}

// One form for Đăng nhập and Đăng ký. backend: Better Auth from the browser; otherwise the mock session server action.
// notice is an error the page read from the URL (a failed Google sign-in).
export function AuthForm({ mode, next, backend, google, notice = null }: { mode: 'login' | 'register'; next: string; backend: boolean; google: boolean; notice?: string | null }) {
  const login = mode === 'login'
  const [state, action, pending] = useActionState(backend ? (_: AuthState, fd: FormData) => emailAuth(login, next, fd) : signIn, initial)
  const [googleError, setGoogleError] = useState<string | null>(null)
  const qs = next === '/' ? '' : `?next=${encodeURIComponent(next)}`

  async function withGoogle() {
    setGoogleError(null)
    // Better Auth sends the browser to Google; on failure Google comes back here with ?error= for the page to explain.
    const { error } = await authClient.signIn.social({ provider: 'google', callbackURL: next, errorCallbackURL: `/dang-nhap${qs}` })
    if (error) setGoogleError(authErrorText(error))
  }

  return (
    <form action={action} className="mt-5">
      <input type="hidden" name="next" value={next} />
      <Button type="button" variant="outline" size="lg" className={cn('w-full', !google && 'text-mu')} disabled={!google} aria-disabled={!google} onClick={() => void withGoogle()}>
        <GoogleLogo weight="bold" aria-hidden /> Tiếp tục với Google
      </Button>
      <div className="my-4 flex items-center gap-2.5 text-sm text-mu">
        <span className="h-px flex-1 bg-bd" />hoặc<span className="h-px flex-1 bg-bd" />
      </div>
      <div className="space-y-3">
        {!login && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Tên hiển thị</Label>
            <Input id="name" name="name" defaultValue={state.name} autoComplete="nickname" maxLength={50} placeholder="Tên hiện ở bình luận" />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" defaultValue={state.email} autoComplete="email" placeholder="ban@email.com" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Mật khẩu</Label>
          <Input id="password" name="password" type="password" autoComplete={login ? 'current-password' : 'new-password'} placeholder="••••••••" />
        </div>
      </div>
      {login && (
        <div className="text-right">
          <Link href="/quen-mat-khau" className={linkCls}>Quên mật khẩu?</Link>
        </div>
      )}
      {/* Always mounted (empty first) so screen readers announce the text when it is filled in. */}
      <p role="alert" className="text-sm text-destructive [&:not(:empty)]:mt-2">{state.error ?? googleError ?? notice}</p>
      <Button type="submit" size="lg" className="mt-3 w-full" disabled={pending}>{login ? 'Đăng nhập' : 'Đăng ký'}</Button>
      <p className="mt-4 text-center text-sm text-mu">
        {login ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'}{' '}
        <Link href={`${login ? '/dang-ky' : '/dang-nhap'}${qs}`} className={`${linkCls} font-semibold`}>{login ? 'Đăng ký' : 'Đăng nhập'}</Link>
      </p>
    </form>
  )
}
