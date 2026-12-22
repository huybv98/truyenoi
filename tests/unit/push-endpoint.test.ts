// @vitest-environment node
import { isPushEndpoint, pushSubscriptionSchema } from '@/lib/api/schemas'

it.each([
  'https://fcm.googleapis.com/fcm/send/x',
  'https://updates.push.services.mozilla.com/wpush/v2/x',
  'https://web.push.apple.com/x',
  'https://wns2-sg2p.notify.windows.com/w/?token=x',
])('nhận dịch vụ push thật: %s', (u) => expect(isPushEndpoint(u)).toBe(true))

it.each([
  'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://fcm.googleapis.com.evil.com/x', 'https://evilpush.apple.com/x',
  'https://user@fcm.googleapis.com/x', 'https://localhost/x', 'https://169.254.169.254/x', 'khong-phai-url', '',
  `https://fcm.googleapis.com/${'x'.repeat(1001 - 'https://fcm.googleapis.com/'.length)}`,
])('từ chối địa chỉ khác: %s', (u) => expect(isPushEndpoint(u)).toBe(false))

it('khóa phải đúng cỡ: p256dh 65 byte, auth 16 byte', () => {
  const b64 = (n: number) => Buffer.alloc(n, 7).toString('base64url')
  const ok = (p: number, a: number) => pushSubscriptionSchema.safeParse({ endpoint: 'https://web.push.apple.com/x', keys: { p256dh: b64(p), auth: b64(a) } }).success
  expect([ok(65, 16), ok(64, 16), ok(66, 16), ok(65, 15), ok(65, 17)]).toEqual([true, false, false, false, false])
})
