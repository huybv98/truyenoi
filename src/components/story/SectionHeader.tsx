import Link from 'next/link'

export function SectionHeader({ title, href }: { title: string; href?: string }) {
  return (
    <div className="flex items-baseline justify-between px-4 pt-6 pb-2.5 md:mx-auto md:max-w-[1120px]">
      <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
      {href && (
        <Link href={href} className="-my-3 py-3 text-[13px] font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac">
          Xem tất cả
        </Link>
      )}
    </div>
  )
}
