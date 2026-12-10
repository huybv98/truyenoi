import { Logo } from '@/components/brand/Logo'
import type { ReactNode } from 'react'

// Shared frame for the three auth screens (spec 6.11).
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[420px] px-4 py-9">
      <div className="flex justify-center md:hidden"><Logo layout="stacked" size="lg" /></div>
      <h1 className="mt-4 text-[22px] font-bold">{title}</h1>
      <p className="mt-1 text-mu">{subtitle}</p>
      {children}
    </main>
  )
}
