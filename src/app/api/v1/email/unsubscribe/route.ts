import { noContent, withRoute } from '@/server/http'
import { unsubscribeEmail } from '@/server/services/notify-settings'

// Called by /huy-email and by mail apps (List-Unsubscribe-Post), which are not signed in and post a form body nobody reads:
// the signature in the address is the whole permission. POST only, as mail scanners open every link with GET.
export const POST = withRoute(async (req: Request) => {
  const q = new URL(req.url).searchParams
  await unsubscribeEmail(q.get('u') ?? '', q.get('t') ?? '')
  return noContent()
})
