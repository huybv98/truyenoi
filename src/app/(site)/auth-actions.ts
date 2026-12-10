'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { isMockMode } from '@/server/repo'
import { ROLE_COOKIE, safeNext } from '@/server/session'

export interface AuthState { error: string | null; email: string }
type MockRole = 'reader' | 'author' | 'admin'

async function setRole(role: MockRole) {
  ;(await cookies()).set(ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  })
}

// Mock auth: any non-empty email and password signs in as the reader.
export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  if (!email || !password) return { error: 'Vui lòng nhập email và mật khẩu.', email }
  await setRole('reader')
  redirect(safeNext(String(formData.get('next') ?? '')))
}

export async function signOut(): Promise<void> {
  ;(await cookies()).delete(ROLE_COOKIE)
  redirect('/')
}

export async function setMockRole(role: MockRole): Promise<void> {
  if (!isMockMode()) throw new Error('setMockRole chỉ dùng được ở chế độ dữ liệu giả')
  if (!['reader', 'author', 'admin'].includes(role)) throw new Error('Vai trò không hợp lệ')
  await setRole(role)
}
