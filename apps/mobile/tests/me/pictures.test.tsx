import { AN, hold, json } from '../server'
import { act, screen } from '@testing-library/react-native'
import { settle } from '../lists'
import { open, press } from '../story/screen'
import { CACHE, phone, resetPictures } from './native-pictures'
import { changePerson } from './screen'

const folders = () => [...phone.files.keys()].map((file) => file.replace(`${CACHE}/`, '').split('/')[0])
/** Files that an earlier run of the app left. */
const leave = () => { for (const name of ['ImagePicker', 'ImageManipulator']) phone.files.set(`${CACHE}/${name}/cu.jpeg`, { width: 9, height: 9 }) }

beforeEach(() => {
  jest.useFakeTimers()
  resetPictures()
})

it('mở app: ảnh còn sót của lần trước bị xóa, nhưng không trước khi có màn đầu', async () => {
  leave()
  const answer = hold('GET /api/v1/me')
  await open('/')
  expect(folders()).toEqual(['ImagePicker', 'ImageManipulator'])
  await act(async () => answer(json(AN)))
  await settle()
  expect(screen.getByText(`Xin chào, ${AN.name}`)).toBeOnTheScreen()
  expect(folders()).toEqual([])
})

it('ảnh ghi ra sau khi phiên đã hết: mất ở lần mở app sau', async () => {
  let done = () => {}
  phone.slow = new Promise((resolve) => { done = resolve })
  await open('/toi/ho-so')
  phone.choice = { width: 400, height: 300 }
  await press('Chọn ảnh')
  await press('Lưu')
  await changePerson()
  expect(folders()).toEqual([])
  await act(async () => done())
  await settle()
  expect(folders()).toEqual(['ImageManipulator'])
  await screen.unmount()
  await open('/')
  expect(folders()).toEqual([])
})

it('một thư mục không xóa được: thư mục kia vẫn được dọn, lần sau thử lại', async () => {
  await open('/toi')
  leave()
  phone.stuck = 'ImagePicker'
  await press('Đăng xuất')
  expect(screen).toHavePathname('/dang-nhap')
  expect(folders()).toEqual(['ImagePicker'])
  phone.stuck = ''
  await screen.unmount()
  await open('/')
  expect(folders()).toEqual([])
})
