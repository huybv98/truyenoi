import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { contactEmail, INFO_PAGES, infoPage } from '@/lib/info-pages'
import { cn } from '@/lib/utils'

// Built once: CONTACT_EMAIL is read at build time, like other build-time settings.
export const dynamicParams = false
export const generateStaticParams = () => INFO_PAGES.map((p) => ({ trang: p.slug }))

export async function generateMetadata({ params }: { params: Promise<{ trang: string }> }): Promise<Metadata> {
  const p = infoPage((await params).trang)
  return p ? { title: `${p.title} · Truyện Ơi`, alternates: { canonical: `/thong-tin/${p.slug}` } } : {}
}

export default async function InfoPageView({ params }: { params: Promise<{ trang: string }> }) {
  const page = infoPage((await params).trang)
  if (!page) notFound()
  const email = contactEmail()
  return (
    <div className="container-page grid gap-6 py-6 md:grid-cols-[14rem_1fr]">
      <nav aria-label="Trang thông tin" className="order-last md:order-first">
        <ul className="grid gap-0.5">
          {INFO_PAGES.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/thong-tin/${p.slug}`} aria-current={p.slug === page.slug ? 'page' : undefined}
                className={cn('flex min-h-11 items-center rounded-lg px-3 focus-visible:outline-2 focus-visible:outline-ac', p.slug === page.slug ? 'bg-acs font-semibold text-ac' : 'text-mu hover:text-fg')}
              >{p.title}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <article className="max-w-prose leading-relaxed">
        <h1 className="text-2xl font-extrabold tracking-tight">{page.title}</h1>
        {page.draft && (
          <p role="note" className="mt-3 rounded-lg border border-ac bg-acs px-3 py-2 text-body font-semibold text-ac">Bản nháp, chủ dự án cần rà lại trước khi ra mắt</p>
        )}
        {page.sections.map((s) => (
          <section key={s.heading} className="mt-5">
            <h2 className="text-lg font-bold">{s.heading}</h2>
            {s.paras.map((t) => <p key={t} className="mt-2">{t}</p>)}
          </section>
        ))}
        {page.contact && (
          <p className="mt-6 border-t border-bd pt-4">
            {email ? <>Email liên hệ: <a href={`mailto:${email}`} className="font-semibold text-ac underline focus-visible:outline-2 focus-visible:outline-ac">{email}</a></> : 'Email liên hệ sẽ được công bố khi ra mắt.'}
          </p>
        )}
      </article>
    </div>
  )
}
