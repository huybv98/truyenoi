'use client'

import { WarningCircle } from '@phosphor-icons/react'
import { EmptyState } from '@/components/common/EmptyState'

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center">
      <EmptyState icon={WarningCircle} title="Đã có lỗi xảy ra. Vui lòng thử lại.">
        <button type="button" onClick={reset} className="inline-flex min-h-11 items-center rounded-full bg-acb px-5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac">Thử lại</button>
      </EmptyState>
    </main>
  )
}
