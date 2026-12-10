// Brand colors are fixed (--brand, --brand-text), so the text stays readable in both themes.
const SIZES = { sm: ['size-8', 'text-xl'], md: ['size-12', 'text-3xl'], lg: ['size-20', 'text-4xl'] } as const

export function Logo({ layout = 'inline', size = 'md' }: { layout?: 'stacked' | 'inline'; size?: keyof typeof SIZES }) {
  const [icon, text] = SIZES[size]
  return (
    <span
      role="img"
      aria-label="Truyện Ơi"
      className={`inline-flex items-center gap-2 font-extrabold tracking-tight text-brand-text ${layout === 'stacked' ? 'flex-col' : ''}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/truyenoi-icon.svg" alt="" className={icon} />
      <span aria-hidden className={text}>truyện <span className="text-brand">ơi</span></span>
    </span>
  )
}
