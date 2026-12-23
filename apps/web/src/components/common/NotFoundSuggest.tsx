'use client'

/* Lucian UX/UI Prompt #089 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#089 */
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@truyenoi/api/client'
import { paginated, storySummarySchema } from '@truyenoi/api/schemas'
import { useHydrated } from '@/lib/use-hydrated'
import './not-found.css'

const pageSchema = paginated(storySummarySchema)
interface Hit { slug: string; title: string }

// The last path segment, dashes as spaces: /truyen/kiem-tam-van-dao-x → "kiem tam van dao x".
function keyword(pathname: string): string {
  const last = pathname.split('/').filter(Boolean).pop() ?? ''
  try { return decodeURIComponent(last).replace(/-/g, ' ').trim() } catch { return last.replace(/-/g, ' ').trim() }
}

const DIGIT = (
  <span className="u089-d" aria-hidden="true"><span className="u089-col" style={{ '--v': 4 } as CSSProperties}><span>0</span><span>1</span><span>2</span><span>3</span><span>4</span></span></span>
)

export function NotFoundSuggest() {
  // An unmatched URL gets the prerendered /_not-found HTML, so the server cannot know the address: read it only after hydration.
  const live = usePathname() ?? ''
  const pathname = useHydrated() ? live : ''
  const q = keyword(pathname)
  const [hits, setHits] = useState<{ q: string; items: Hit[] } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const numRef = useRef<HTMLDivElement>(null)
  const cpRef = useRef<HTMLSpanElement>(null)
  const ndRef = useRef<SVGGElement>(null)

  useEffect(() => {
    if (!q) return
    let stale = false
    const find = (k: string) => apiFetch(`/api/v1/stories?${new URLSearchParams({ q: k, pageSize: '3' })}`, pageSchema)
    const words = q.split(/\s+/)
    // A typo usually sits at the end of a slug ("…-van-dao-x"), so one retry drops the last word.
    find(q)
      .then((r) => (r.items.length || words.length < 2 ? r : find(words.slice(0, -1).join(' '))))
      .then((r) => { if (!stale) setHits({ q, items: r.items.slice(0, 3) }) })
      // A failed lookup only hides the suggestions; the page still offers the way home.
      .catch(() => {})
    return () => { stale = true }
  }, [q])

  // The element's needle: a spring that follows the pointer (or a focused row) and settles north when it leaves.
  useEffect(() => {
    const root = rootRef.current!, num = numRef.current!, cp = cpRef.current!, nd = ndRef.current!
    const ac = new AbortController()
    const on = { signal: ac.signal }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let a = 0, v = 0, tgt = 0, raf = 0, last = 0
    function step(now: number) {
      raf = 0
      const dt = Math.min(0.032, (now - last) / 1000); last = now
      if (reduced) { a = tgt; v = 0 } else { v += (220 * (tgt - a) - 17 * v) * dt; a += v * dt }
      nd.style.transform = 'rotate(' + a.toFixed(2) + 'deg)'
      if (Math.abs(v) > 0.05 || Math.abs(tgt - a) > 0.05) raf = requestAnimationFrame(step)
    }
    const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step) } }
    const aim = (deg: number) => { tgt = a + ((((deg - a) % 360) + 540) % 360) - 180; kick() }
    function toward(x: number, y: number) {
      const r = cp.getBoundingClientRect(), dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2)
      aim(Math.atan2(dx, -dy) * 180 / Math.PI)
      num.style.setProperty('--r', Math.max(-1, Math.min(1, dx / (root.getBoundingClientRect().width / 2))).toFixed(3))
    }
    const rest = () => { root.classList.remove('trk'); num.style.setProperty('--r', '0'); aim(0) }
    root.addEventListener('pointermove', (e) => { root.classList.add('trk'); toward(e.clientX, e.clientY) }, on)
    root.addEventListener('pointerleave', () => { if (!root.contains(document.activeElement)) rest() }, on)
    root.addEventListener('focusin', (e) => {
      const el = (e.target as Element).closest('.u089-row')
      if (!el) return
      root.classList.add('trk')
      const r = el.getBoundingClientRect()
      toward(r.left + r.width / 2, r.top + r.height / 2)
    }, on)
    root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget as Node | null) && !root.matches(':hover')) rest() }, on)
    return () => { ac.abort(); cancelAnimationFrame(raf) }
  }, [])

  const items = hits?.q === q ? hits.items : []

  return (
    <div ref={rootRef} className="ux u089">
      <div className="u089-url"><svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.6" /><path d="M1.6 7h10.8M7 1.4c1.8 1.6 1.8 9.6 0 11.2M7 1.4c-1.8 1.6-1.8 9.6 0 11.2" /></svg><span><b>{pathname}</b></span></div>
      <div ref={numRef} className="u089-num" role="img" aria-label="Lỗi 404">
        {DIGIT}
        <span ref={cpRef} className="u089-cp" aria-hidden="true">
          <svg viewBox="0 0 72 72"><circle className="u089-ring" cx="36" cy="36" r="30.5" /><path className="u089-tk" d="M36 14v3M36 55v3M14 36h3M55 36h3" /><g className="u089-wob"><g ref={ndRef} className="u089-nd"><path d="M36 15.5l5.5 20.5h-11z" fill="var(--ux-danger)" /><path d="M36 56.5l-5.5-20.5h11z" fill="var(--ux-ink-3)" /></g></g><circle className="u089-hub" cx="36" cy="36" r="3.4" /></svg>
        </span>
        {DIGIT}
      </div>
      <h1 className="u089-t">Không tìm thấy trang</h1>
      <p className="u089-s">Địa chỉ có thể bị gõ sai hoặc trang đã được chuyển.</p>
      {items.length > 0 && (
        <>
          <div className="u089-lab"><span>Có thể bạn đang tìm</span></div>
          <ul className="u089-sug">
            {items.map((s) => (
              <li key={s.slug}>
                <Link href={`/truyen/${s.slug}`} className="u089-row">
                  <b>{s.title}</b>
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <Button asChild size="lg" className="mt-4 w-full"><Link href="/">Về trang chủ</Link></Button>
    </div>
  )
}
