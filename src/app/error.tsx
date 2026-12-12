'use client'

import { ErrorWidget } from '@/components/common/ErrorWidget'

// retry (not reset) refetches server data; reset only clears the boundary and would re-throw the same server error.
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <ErrorWidget onRetry={retry} />
    </main>
  )
}
