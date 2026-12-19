import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from '@/components/brand/Logo'
import { Footer } from '@/components/shell/Footer'
import { contactEmail } from '@/lib/info-pages'

// Info pages are open to guests (the login wall lets /thong-tin/* through), so no viewer, menu or bell: just the way home.
export default function InfoLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b border-bd bg-sf py-1.5">
        <div className="container-page flex min-h-11 items-center">
          <Link href="/" className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-ac"><Logo layout="inline" size="sm" /></Link>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <Footer contactEmail={contactEmail()} />
    </>
  )
}
