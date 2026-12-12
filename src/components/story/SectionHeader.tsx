import Link from 'next/link'

export function SectionHeader({ title, href }: { title: string; href?: string }) {
  return (
    <div className="flex items-baseline justify-between pt-6 pb-3 md:pt-8">
      <h2 className="text-lg font-extrabold tracking-tight md:text-xl">{title}</h2>
      {href && (
        <Link href={href} className="-my-3 py-3 text-body font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac">
          Xem tất cả
        </Link>
      )}
    </div>
  )
}
