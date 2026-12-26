import { count } from '../server'
import { screen } from '@testing-library/react-native'
import Constants from 'expo-constants'
import { leaveApp } from '../lists'
import { go } from '../reader/text-screen'
import { open } from '../story/screen'
import { phone } from './native-notifications'
import { flip, forgetPush, isOn, leave, noSwitch, preparePush, PUT } from './screen'

const UNSUPPORTED = 'Bản app này chưa nhận được thông báo đẩy.'

beforeEach(() => { jest.useFakeTimers(); preparePush() })
afterEach(forgetPush)

it('bản app không có mã dự án: nói rõ, không có công tắc, không hỏi gì', async () => {
  Constants.expoConfig!.extra!.eas = { projectId: undefined }
  await open('/toi')
  expect(screen.getByText(UNSUPPORTED)).toBeOnTheScreen()
  noSwitch()
  expect(phone.asked).toBe(0)
})

// The last one: what the build lacks is remembered until the app starts again, and that is this file.
it('bản app không có Firebase: biết khi gạt bật, từ đó nói rõ; không gỡ đi gỡ lại thứ không có', async () => {
  phone.firebase = false
  await open('/toi')
  expect(isOn()).toBe(false)
  await flip()
  noSwitch()
  expect(screen.getByText(UNSUPPORTED)).toBeOnTheScreen()
  expect(screen.queryByText(/Firebase|Vui lòng thử lại/)).toBeNull()
  await leaveApp(5000)
  await go('/')
  await go('/toi')
  expect(screen.getByText(UNSUPPORTED)).toBeOnTheScreen()
  await leave()
  await leaveApp(5000)
  expect([count(PUT), phone.removals]).toEqual([0, 0])
})
