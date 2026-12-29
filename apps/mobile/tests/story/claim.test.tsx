import { count, hold, json, on, requests } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { StyleSheet, type TextStyle } from 'react-native'
import { settle } from '../lists'
import { expectAboveButton } from '../ui/wrapper'
import { button, open, press, serve } from './screen'

const CLAIM = 'POST /api/v1/stories/mua-ha/copyright-claims'
const SENT = 'Đã gửi khiếu nại. Quản trị viên sẽ liên hệ qua email nếu cần thêm thông tin.'
const field = (label: string) => screen.getByLabelText(label)
const box = () => screen.getByRole('checkbox', { name: 'Tôi là chủ sở hữu hoặc được ủy quyền' })
const FIELDS = { 'Họ tên': 'Lam An', 'Email liên hệ': 'lam@example.com', 'Mô tả vi phạm': 'Truyện gốc của tôi, đăng năm 2024.' }

async function fill() {
  for (const [label, value] of Object.entries(FIELDS)) await fireEvent.changeText(field(label), value)
  await fireEvent.press(box())
}
beforeEach(async () => {
  serve()
  await open()
  await press('Báo vi phạm bản quyền')
})

it('thiếu thông tin: báo ở từng ô, chưa gửi gì', async () => {
  await press('Gửi khiếu nại')
  for (const text of ['Họ tên dài 2–100 ký tự', 'Nhập email liên hệ hợp lệ', 'Mô tả dài 10–2000 ký tự', 'Cần xác nhận bạn là chủ sở hữu hoặc được ủy quyền']) expect(screen.getByText(text)).toBeOnTheScreen()
  expect(count(CLAIM)).toBe(0)
  // Text paints 8 above its place: below 0 it would lie over the checkbox that the person is told to tap.
  expect(StyleSheet.flatten(screen.getByText('Cần xác nhận bạn là chủ sở hữu hoặc được ủy quyền').props.style as TextStyle)?.marginTop).toBeGreaterThanOrEqual(0)
})

it('gửi: đúng nội dung, một lần; xong thì cảm ơn; mở lại là đơn mới', async () => {
  await fill()
  expect(box()).toBeChecked()
  const answer = hold(CLAIM)
  await press('Gửi khiếu nại')
  expect(button('Gửi khiếu nại')).toBeDisabled()
  // Not away while it is being sent: the answer would be lost.
  expect(button('Hủy')).toBeDisabled()
  await press('Đóng')
  await act(async () => answer(json({ id: 'c1', status: 'open', createdAt: '2026-12-24T00:00:00.000Z' }, 201)))
  await settle()
  expect(screen.getByText(SENT)).toBeOnTheScreen()
  expect(requests.filter((r) => r.route === CLAIM).map((r) => r.body)).toEqual([
    { name: 'Lam An', email: 'lam@example.com', description: 'Truyện gốc của tôi, đăng năm 2024.', evidenceUrl: '', confirm: true },
  ])
  await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' }).at(-1)!)
  await settle()
  await press('Báo vi phạm bản quyền')
  expect(field('Họ tên').props.value).toBe('')
  expect(box()).not.toBeChecked()
})

it('máy chủ từ chối một ô, rồi mất mạng: lý do hiện trong bảng, chữ đã gõ còn nguyên', async () => {
  await fill()
  on(CLAIM, () => json({ error: { code: 'VALIDATION', message: 'Dữ liệu không hợp lệ', fields: { email: 'Email không nhận thư' } } }, 400))
  await press('Gửi khiếu nại')
  expect(screen.getByText('Email không nhận thư')).toBeOnTheScreen()
  // The field says it; the general text would only repeat it.
  expect(screen.queryByText('Dữ liệu không hợp lệ')).toBeNull()
  on(CLAIM, () => { throw new TypeError('Network request failed') })
  await press('Gửi khiếu nại')
  expectAboveButton('Không kết nối được máy chủ')
  expect(screen.queryByText('Email không nhận thư')).toBeNull()
  expect(field('Mô tả vi phạm').props.value).toBe(FIELDS['Mô tả vi phạm'])
})
