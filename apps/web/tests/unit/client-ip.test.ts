import { clientIp } from '@/server/rate-limit'

it('IP khách: phần đầu x-forwarded-for, rồi x-real-ip, không có thì unknown', () => {
  expect(clientIp(new Headers({ 'x-forwarded-for': ' 1.2.3.4 , 10.0.0.1' }))).toBe('1.2.3.4')
  expect(clientIp(new Headers({ 'x-real-ip': '5.6.7.8' }))).toBe('5.6.7.8')
  expect(clientIp(new Headers())).toBe('unknown')
})
