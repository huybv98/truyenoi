'use client'

import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import Link from 'next/link'
import { useState, type TouchEvent } from 'react'
import type { StorySummary } from '@truyenoi/api/types'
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
  const btn = 'absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 md:pointer-coarse:size-11 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-white md:flex'

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Truyện nổi bật"
      className="relative mt-4 overflow-hidden rounded-3xl bg-sf2 shadow-3 md:mt-6"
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
            {/* Spec C 6.8: a small card names the story on the banner; the link's aria-label already carries the title. */}
            <span aria-hidden className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-1.25rem)] rounded-2xl bg-sf px-3 py-2 text-fg shadow-1 md:bottom-5 md:left-5 md:px-4 md:py-3">
              <span className="block truncate text-2xs text-mu md:text-xs">{[s.genres[0]?.name, `${s.chapterCount} chương`].filter(Boolean).join(' · ')}</span>
              <span className="block truncate text-base font-extrabold tracking-tight md:text-xl">{s.title}</span>
            </span>
          </Link>
        ))}
      </div>
      <button type="button" aria-label="Truyện trước" onClick={() => go(-1)} className={`${btn} left-3`}><CaretLeft size={20} /></button>
      <button type="button" aria-label="Truyện sau" onClick={() => go(1)} className={`${btn} right-3`}><CaretRight size={20} /></button>
    </section>
  )
}
