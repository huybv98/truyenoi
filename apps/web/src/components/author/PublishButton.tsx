'use client'

/* Lucian UX/UI Prompt #438 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#438 */
import { useEffect, useRef, type PointerEvent } from 'react'
import './publish-button.css'

type State = 'idle' | 'busy' | 'ok'

// State comes from the form's real request (busy, done); the demo's timers are not used.
export function PublishButton({ label, busy, done, onClick }: { label: string; busy: boolean; done: boolean; onClick: () => void }) {
  const s: State = done ? 'ok' : busy ? 'busy' : 'idle'
  const rootRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const lblRef = useRef<HTMLSpanElement>(null)
  const full = useRef(0)
  const measuredFor = useRef<string | null>(null)
  const prev = useRef<State>(s)

  // Measure the resting label once per text so the width can morph between pill and circle.
  useEffect(() => {
    if (s !== 'idle' || measuredFor.current === label) return
    measuredFor.current = label
    const root = rootRef.current!, b = btnRef.current!, l = lblRef.current!
    let alive = true
    const measure = () => {
      if (!alive || b.dataset.s !== 'idle') return
      b.style.setProperty('--w', 'auto')
      const w = l.getBoundingClientRect().width / (root.getBoundingClientRect().width / root.offsetWidth || 1)
      full.current = w ? Math.ceil(w) : 0
      if (full.current) b.style.setProperty('--w', full.current + 'px')
    }
    measure()
    void document.fonts?.ready.then(measure)
    return () => { alive = false }
  }, [label, s])

  // Shrink to a circle while busy or done; stretch back to the measured width when idle again.
  useEffect(() => {
    const b = btnRef.current!
    const was = prev.current
    prev.current = s
    if (s !== 'idle') { b.classList.remove('is-down', 'is-grow'); b.style.setProperty('--w', '48px'); return }
    if (was === 'idle') return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    b.classList.add('is-grow')
    b.style.setProperty('--w', full.current ? full.current + 'px' : 'auto')
    const t = setTimeout(() => b.classList.remove('is-grow'), reduced ? 0 : 700)
    return () => clearTimeout(t)
  }, [s])

  const up = (e: PointerEvent<HTMLButtonElement>) => e.currentTarget.classList.remove('is-down')

  return (
    <div ref={rootRef} className="ux u438">
      <button
        ref={btnRef}
        type="button"
        className="u438-b"
        data-s={s}
        aria-busy={s === 'busy' || undefined}
        aria-disabled={s !== 'idle' || undefined}
        onPointerDown={(e) => { if (e.button === 0 && s === 'idle') e.currentTarget.classList.add('is-down') }}
        onPointerUp={up}
        onPointerLeave={up}
        onPointerCancel={up}
        onClick={() => { if (s === 'idle') onClick() }}
      >
        <span ref={lblRef} className="u438-l">{label}</span>
        <i className="u438-sp" aria-hidden="true" />
        <svg className="u438-ck" viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.5 4.5 8.5-9.5" /></svg>
        <i className="u438-ring" aria-hidden="true" />
      </button>
      <p className="u438-live" role="status">{s === 'busy' ? 'Đang đăng' : s === 'ok' ? 'Đã đăng' : ''}</p>
    </div>
  )
}
