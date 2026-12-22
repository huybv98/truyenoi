/* eslint-disable @next/next/no-img-element -- images are unoptimized by project rule */
import { cn } from '@/lib/utils'

// Decorative by default: callers that show the title next to the cover leave alt empty. adult adds the "18+" label (spec 2026-12-13-pwa-18).
export function Cover({ src, alt = '', className, adult = false }: { src: string; alt?: string; className?: string; adult?: boolean }) {
  return (
    <div className={cn('relative aspect-[3/4] max-w-full overflow-hidden rounded-xl bg-sf2 shadow-2 transition-transform duration-150 ease-soft group-hover:-translate-y-0.5 motion-reduce:group-hover:translate-y-0', className)}>
      <img src={src} alt={alt} width={300} height={400} loading="lazy" className="block size-full object-cover" />
      {adult && <span className="absolute top-1.5 left-1.5 rounded-md bg-adult px-1.5 py-0.5 text-2xs leading-none font-bold text-adult-fg shadow-1">18+</span>}
    </div>
  )
}
