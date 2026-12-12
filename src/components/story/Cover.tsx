/* eslint-disable @next/next/no-img-element -- images are unoptimized by project rule */
import { cn } from '@/lib/utils'

// Decorative by default: callers that show the title next to the cover leave alt empty.
export function Cover({ src, alt = '', className }: { src: string; alt?: string; className?: string }) {
  return (
    <div className={cn('relative aspect-[3/4] max-w-full overflow-hidden rounded-xl bg-sf2 shadow-2 transition-transform duration-150 ease-soft group-hover:-translate-y-0.5 motion-reduce:group-hover:translate-y-0', className)}>
      <img src={src} alt={alt} width={300} height={400} loading="lazy" className="block size-full object-cover" />
    </div>
  )
}
