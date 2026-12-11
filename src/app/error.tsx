'use client'

import { WarningCircle } from '@phosphor-icons/react'
import { EmptyState } from '@/components/common/EmptyState'

// retry (not reset) refetches server data; reset only clears the boundary and would re-throw the same server error.
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center">
      <EmptyState icon={WarningCircle} title="Đã có lỗi xảy ra. Vui lòng thử lại.">
        <button type="button" onClick={() => retry()} className="inline-flex min-h-11 items-center rounded-full bg-acb px-5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac">Thử lại</button>
      </EmptyState>
    </main>
  )
}
