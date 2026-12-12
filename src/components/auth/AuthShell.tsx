import { Logo } from '@/components/brand/Logo'
import type { ReactNode } from 'react'

// Shared frame for the three auth screens (spec 6.11).
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    // A focused form screen: the column is centred inside the shared container rather than on its left edge.
    <main className="container-page py-9">
      <div className="mx-auto max-w-[420px] rounded-3xl border border-line bg-sf p-6 shadow-3">
        {/* No site header on the auth screens, so the card carries the brand on every width. */}
        <div className="flex justify-center"><Logo layout="stacked" size="lg" /></div>
        <h1 className="mt-4 text-xl font-extrabold tracking-tight md:text-2xl">{title}</h1>
        <p className="mt-1 text-mu">{subtitle}</p>
        {children}
      </div>
    </main>
  )
}
