'use client'

import Link from 'next/link'
import { GoogleLogo } from '@phosphor-icons/react'
import { useActionState } from 'react'
import { signIn, type AuthState } from '@/app/(site)/auth-actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const initial: AuthState = { error: null, email: '' }
const linkCls = 'inline-flex min-h-11 items-center text-sm text-ac focus-visible:outline-2 focus-visible:outline-ring'

// One form for Đăng nhập and Đăng ký: the mock session is created either way.
export function AuthForm({ mode, next }: { mode: 'login' | 'register'; next: string }) {
  const [state, action, pending] = useActionState(signIn, initial)
  const qs = next === '/' ? '' : `?next=${encodeURIComponent(next)}`
  const login = mode === 'login'
  return (
    <form action={action} className="mt-5">
      <input type="hidden" name="next" value={next} />
      <Button type="button" variant="outline" className="h-11 w-full text-mu" disabled aria-disabled>
        <GoogleLogo weight="bold" aria-hidden /> Tiếp tục với Google
      </Button>
      <div className="my-4 flex items-center gap-2.5 text-sm text-mu">
        <span className="h-px flex-1 bg-bd" />hoặc<span className="h-px flex-1 bg-bd" />
      </div>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" defaultValue={state.email} autoComplete="email" placeholder="ban@email.com" className="h-11" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Mật khẩu</Label>
          <Input id="password" name="password" type="password" autoComplete={login ? 'current-password' : 'new-password'} placeholder="••••••••" className="h-11" />
        </div>
      </div>
      {login && (
        <div className="text-right">
          <Link href="/quen-mat-khau" className={linkCls}>Quên mật khẩu?</Link>
        </div>
      )}
      {/* Always mounted (empty first) so screen readers announce the text when it is filled in. */}
      <p role="alert" className="text-sm text-destructive [&:not(:empty)]:mt-2">{state.error}</p>
      <Button type="submit" className="mt-3 h-11 w-full" disabled={pending}>{login ? 'Đăng nhập' : 'Đăng ký'}</Button>
      <p className="mt-4 text-center text-sm text-mu">
        {login ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'}{' '}
        <Link href={`${login ? '/dang-ky' : '/dang-nhap'}${qs}`} className={`${linkCls} font-semibold`}>{login ? 'Đăng ký' : 'Đăng nhập'}</Link>
      </p>
    </form>
  )
}
