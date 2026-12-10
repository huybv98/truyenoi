'use client'

import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import Link from 'next/link'
import { useState, type TouchEvent } from 'react'
import type { StorySummary } from '@/lib/api/types'
import { useAutoplay } from '@/lib/use-autoplay'

type Slide = StorySummary & { bannerUrl?: string | null }

export function HeroCarousel({ stories }: { stories: Slide[] }) {
  const [i, setI] = useState(0)
  const [x0, setX0] = useState(0)
  const n = stories.length
  const go = (d: number) => setI((c) => (c + d + n) % n)
  const { pause, resume } = useAutoplay(() => go(1), { intervalMs: 4500, pauseMs: 8000, enabled: n > 1 })

  const onTouchEnd = (e: TouchEvent) => {
    const dx = e.changedTouches[0].clientX - x0
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
    pause(8000)
  }
  if (!n) return null
  const btn = 'absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-white md:flex'

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Truyện nổi bật"
      className="relative mx-4 mt-3 overflow-hidden rounded-2xl bg-sf2 md:mx-auto md:max-w-[1120px]"
      // Touch taps emit emulated mouse events without a leave, so only real mice hold the pause.
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') pause(Infinity) }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') resume() }}
      onFocus={() => pause(Infinity)}
      onBlur={resume}
      onTouchStart={(e) => { setX0(e.touches[0].clientX); pause(Infinity) }}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => pause(8000)}
    >
      <div className="flex transition-transform duration-500 ease-in-out motion-reduce:transition-none" style={{ transform: `translateX(-${i * 100}%)` }}>
        {stories.map((s, k) => (
          <Link key={s.id} href={`/truyen/${s.slug}`} aria-label={s.title} inert={k !== i} className="relative block aspect-video flex-[0_0_100%] overflow-hidden md:aspect-[3/1]">
            {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimized by project rule */}
            <img src={s.bannerUrl ?? s.coverUrl} alt="" loading={k === 0 ? 'eager' : 'lazy'} width={1200} height={400} className="block size-full object-cover" />
          </Link>
        ))}
      </div>
      <button type="button" aria-label="Truyện trước" onClick={() => go(-1)} className={`${btn} left-3`}><CaretLeft size={20} /></button>
      <button type="button" aria-label="Truyện sau" onClick={() => go(1)} className={`${btn} right-3`}><CaretRight size={20} /></button>
    </section>
  )
}
