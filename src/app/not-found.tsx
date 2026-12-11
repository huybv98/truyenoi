import { Compass } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { EmptyState } from '@/components/common/EmptyState'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center">
      <EmptyState icon={Compass} title="Không tìm thấy trang">
        <Link href="/" className="inline-flex min-h-11 items-center rounded-full bg-acb px-5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac">Về trang chủ</Link>
      </EmptyState>
    </main>
  )
}
