'use client'

/* Lucian UX/UI Prompt #090 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#090 */
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import './error-widget.css'

// Only the user starts a retry; the demo's automatic countdown would repeat failing server calls unasked.
export function ErrorWidget({ onRetry }: { onRetry: () => void }) {
  const [state, setState] = useState<'wait' | 'try'>('wait')
  const [fails, setFails] = useState(0)
  const errRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const retry = () => {
    if (state === 'try') return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    setState('try')
    onRetry()
    // A retry that works replaces this boundary; still being mounted after a beat means it failed.
    timer.current = setTimeout(() => {
      setState('wait')
      setFails((n) => n + 1)
      if (!reduced) errRef.current?.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' })
    }, reduced ? 400 : 1500)
  }

  return (
    <div className={cn('ux u090', fails > 0 && 'zap')} data-s={state}>
      <div className="u090-stage">
        <div ref={errRef} className="u090-err">
          <svg className="u090-plug" viewBox="0 0 220 70" aria-hidden="true">
            <g className="u090-L"><path className="u090-cord" d="M-14 54C24 54 40 35 72 35" /><path className="u090-pr" d="M100 28h14M100 42h14" /><rect className="u090-bd" x="68" y="19" width="34" height="32" rx="8" /></g>
            {/* Remounted on each failure so the sparks play again. */}
            <g key={fails} className="u090-spark"><path d="M121 20l-2-7M129 24l5-5M113 24l-5-5M121 50l-2 7M129 46l5 5M113 46l-5 5" /></g>
            <g className="u090-R"><rect className="u090-bd" x="124" y="17" width="38" height="36" rx="9" /><path className="u090-hole" d="M124 28h6M124 42h6" /><circle className="u090-led" cx="153" cy="25" r="3" /><path className="u090-cord" d="M162 35C188 35 194 16 236 16" /></g>
          </svg>
          <h1 className="u090-t">Đã có lỗi xảy ra. Vui lòng thử lại.</h1>
          <p className="u090-s">Máy chủ chưa phản hồi. Bạn thử lại sau ít giây nhé.</p>
          <p className="u090-at" role="status">{state === 'try' ? 'Đang kết nối lại…' : fails > 0 ? 'Vẫn chưa kết nối được.' : ''}</p>
        </div>
      </div>
      <button type="button" className="u090-go" aria-disabled={state === 'try'} onClick={retry}>
        {state === 'try' && <svg className="u090-ring" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" /><circle cx="10" cy="10" r="8" pathLength="100" /></svg>}
        <span>{state === 'try' ? 'Đang kết nối' : 'Thử lại'}</span>
      </button>
    </div>
  )
}
