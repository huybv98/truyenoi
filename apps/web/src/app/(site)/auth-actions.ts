'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { ensureMockUser } from '@/server/mock/account'
import { isMockMode } from '@/server/repo'
import { COOKIE_ROLES, ROLE_COOKIE, safeNext, type MockRole } from '@/server/session'

// name: what the sign-up form keeps after an error (the backend sign-up needs it; mock sign-in ignores it).
export interface AuthState { error: string | null; email: string; name?: string }

async function setRole(role: MockRole) {
  ensureMockUser()
  ;(await cookies()).set(ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  })
}

// Mock auth: any non-empty email and password signs in as the reader. The backend signs in through Better Auth instead.
export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!isMockMode()) throw new Error('signIn chỉ dùng được ở chế độ dữ liệu giả')
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  if (!email || !password) return { error: 'Vui lòng nhập email và mật khẩu.', email }
  await setRole('reader')
  redirect(safeNext(String(formData.get('next') ?? '')))
}

export async function signOut(): Promise<void> {
  if (!isMockMode()) throw new Error('signOut chỉ dùng được ở chế độ dữ liệu giả')
  ;(await cookies()).delete(ROLE_COOKIE)
  // Straight to the login wall: a redirect to '/' would render the home page as a guest, because the shared (site) layout is not re-run.
  redirect('/dang-nhap')
}

export async function setMockRole(role: MockRole): Promise<void> {
  if (!isMockMode()) throw new Error('setMockRole chỉ dùng được ở chế độ dữ liệu giả')
  if (!COOKIE_ROLES.includes(role)) throw new Error('Vai trò không hợp lệ')
  await setRole(role)
}
