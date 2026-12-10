import type { ReactNode } from 'react'

// Shared frame for the three auth screens (spec 6.11).
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[420px] px-4 py-9">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/truyenoi-logo-stacked.svg" alt="Truyện Ơi" className="mx-auto h-28 w-auto" />
      <h1 className="mt-4 text-[22px] font-bold">{title}</h1>
      <p className="mt-1 text-mu">{subtitle}</p>
      {children}
    </main>
  )
}
