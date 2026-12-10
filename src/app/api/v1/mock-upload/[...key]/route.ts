import { noContent, withRoute } from '@/server/http'

// Mock only: stands in for the storage worker; the body is discarded.
export const PUT = withRoute(async (req: Request) => {
  await req.arrayBuffer()
  return noContent()
})
