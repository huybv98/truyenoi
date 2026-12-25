import type { Notification, Role } from './types'

export const ROLE_LABEL: Record<Role, string> = { reader: 'Độc giả', author: 'Tác giả', mod: 'Điều hành viên', admin: 'Quản trị viên' }

const NAME_MIN = 2
export const NAME_MAX = 50
/** What is wrong with a display name, as a message for its field; null when nothing is. */
export function nameError(name: string): string | null {
  const { length } = name.trim()
  return length < NAME_MIN || length > NAME_MAX ? `Tên hiển thị dài ${NAME_MIN}–${NAME_MAX} ký tự` : null
}

const normalEmail = (email: string) => email.trim().toLowerCase()
/** Deleting an account asks for its email: this is when what was typed counts as that email. */
export const sameEmail = (a: string, b: string): boolean => normalEmail(a) === normalEmail(b)

/** What "Nhận về" lists, in the order in which the server keeps it. */
export const NOTICE_KINDS: { value: Notification['kind']; label: string }[] = [
  { value: 'new_chapter', label: 'Chương mới' },
  { value: 'reply', label: 'Trả lời bình luận' },
  { value: 'system', label: 'Hệ thống' },
]
