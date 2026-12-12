'use client'

/* Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435 */
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react'
import './toast.css'

export type ToastTone = 'error'
// One wording for every failed API call that has no field to point at.
export const TOAST_FAILED = 'Không thực hiện được. Thử lại sau.'
type Show = (message: string, tone?: ToastTone) => void

type Item = { el: HTMLDivElement; gone: boolean; tm?: ReturnType<typeof setTimeout>; t0: number; left: number; dx: number; v: number }

const CHECK = '<path d="m6 12.5 4 4 8-9"/>'
const BANG = '<path d="M12 6.5v7M12 17.5h.01"/>'
const H = 56, GAP = 8, LIFE = 4500, MAX = 3

// Outside a provider (isolated component tests) toasts are a no-op.
const ToastContext = createContext<Show>(() => {})

export function useToast(): Show {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const rgRef = useRef<HTMLElement>(null)
  // Screen readers often skip a live region inserted together with its text, so these two stay in the page
  // and only their text changes. They carry no role: pages already have their own status and alert elements.
  const statusRef = useRef<HTMLParagraphElement>(null)
  const alertRef = useRef<HTMLParagraphElement>(null)
  const api = useRef<Show | null>(null)

  // The element's script, run imperatively against the region: React never renders the toasts themselves.
  useEffect(() => {
    const root = rootRef.current!
    const rg = rgRef.current!
    const ac = new AbortController()
    const on = { signal: ac.signal }
    const toasts: Item[] = []
    let open = false, paused = false, leaveT: ReturnType<typeof setTimeout> | undefined
    // Where focus came from before it entered the region, so a dismissed last toast can hand it back.
    let back: HTMLElement | null = null
    const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    function layout() {
      const live = toasts.filter((t) => !t.gone), n = live.length
      live.forEach((t, k) => {
        const i = n - 1 - k
        const y = open ? -i * (H + GAP) : -i * 11, s = open ? 1 : 1 - i * 0.055
        t.el.style.setProperty('--y', y + 'px')
        t.el.style.setProperty('--s', s.toFixed(3))
        t.el.style.setProperty('--o', i < MAX ? '1' : '0')
        t.el.style.zIndex = String(20 - i)
        t.el.classList.toggle('is-back', !open && i > 0)
      })
      // Only as tall as what is drawn (one toast plus the peeking ones behind it), so the page above stays clickable.
      rg.style.height = (open && n > 1 ? n * H + (n - 1) * GAP : H + Math.max(0, Math.min(n, MAX) - 1) * 11) + 'px'
    }
    function timer(t: Item) {
      clearTimeout(t.tm)
      t.t0 = Date.now()
      if (!paused) t.tm = setTimeout(() => dismiss(t), t.left)
    }
    function bar(t: Item, ms: number) {
      t.el.querySelector('.u435-pb')!.innerHTML = '<i style="animation-duration:' + ms + 'ms"></i>'
      t.left = ms
      timer(t)
    }
    function announce(message: string, tone?: ToastTone) {
      const live = (tone === 'error' ? alertRef : statusRef).current!
      // An unchanged text is not read again; a trailing no-break space makes a repeat a change.
      live.textContent = live.textContent === message ? message + '\u00a0' : message
    }
    function make(message: string, tone?: ToastTone) {
      announce(message, tone)
      const el = document.createElement('div')
      el.className = tone === 'error' ? 'u435-t is-err' : 'u435-t'
      // A status by role, but not a live region: the regions above already announce it.
      el.setAttribute('role', 'status')
      el.setAttribute('aria-live', 'off')
      el.innerHTML = '<span class="u435-ic" aria-hidden="true"><span class="ok"><svg viewBox="0 0 24 24">' + (tone === 'error' ? BANG : CHECK) + '</svg></span></span>' +
        '<span class="u435-tx"><b></b></span><button type="button" class="u435-x"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><span class="u435-pb" aria-hidden="true"></span>'
      el.querySelector('.u435-tx b')!.textContent = message
      const x = el.querySelector<HTMLButtonElement>('.u435-x')!
      x.setAttribute('aria-label', 'Đóng')
      const t: Item = { el, gone: false, t0: 0, left: LIFE, dx: 0, v: 0 }
      x.addEventListener('click', () => dismiss(t))
      swipe(t)
      toasts.push(t)
      if (!reduced()) {
        el.classList.add('is-in')
        el.style.setProperty('--y', '84px'); el.style.setProperty('--s', '.9'); el.style.setProperty('--o', '0')
        el.style.transition = 'none'
        rg.appendChild(el)
        void el.offsetWidth
        el.style.transition = ''
      } else rg.appendChild(el)
      bar(t, LIFE)
      const live = toasts.filter((y) => !y.gone)
      if (live.length > MAX) dismiss(live[0], 0, true)
      layout()
    }
    function dismiss(t: Item, dir = 0, quiet = false) {
      if (t.gone) return
      t.gone = true
      clearTimeout(t.tm)
      const el = t.el
      if (el.contains(document.activeElement)) {
        const other = toasts.filter((y) => !y.gone).pop()
        if (other) other.el.querySelector<HTMLElement>('.u435-x')!.focus({ preventScroll: true })
        else if (back?.isConnected) back.focus({ preventScroll: true })
        else (document.activeElement as HTMLElement).blur()
      }
      el.style.pointerEvents = 'none'
      const done = () => { el.remove(); const i = toasts.indexOf(t); if (i >= 0) toasts.splice(i, 1) }
      layout()
      if (reduced() || !el.animate) { done(); return }
      const y = el.style.getPropertyValue('--y') || '0px', s = Number(el.style.getPropertyValue('--s') || '1')
      if (dir) {
        const v = Math.max(1.2, Math.abs(t.v)), dist = 380, dur = Math.max(160, Math.min(320, dist / v))
        el.classList.add('is-drag')
        el.animate([{ transform: 'translate3d(' + t.dx + 'px,' + y + ',0) scale(' + s + ')', opacity: 1 }, { transform: 'translate3d(' + dir * dist + 'px,' + y + ',0) scale(' + s + ') rotate(' + dir * 6 + 'deg)', opacity: 0 }], { duration: dur, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = done
      } else {
        el.animate([{ opacity: quiet ? 0 : 1 }, { transform: 'translate3d(0,calc(' + y + ' + 14px),0) scale(' + s * 0.94 + ')', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = done
      }
    }
    function swipe(t: Item) {
      const el = t.el
      let down = false, x0 = 0, last: Array<[number, number]> = []
      const scale = () => root.getBoundingClientRect().width / root.offsetWidth || 1
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || (e.target as Element).closest('button') || t.gone) return
        down = true; x0 = e.clientX; t.dx = 0; t.v = 0; last = [[e.clientX, e.timeStamp]]
        el.classList.add('is-drag')
        try { el.setPointerCapture(e.pointerId) } catch { /* capture is best-effort */ }
      })
      el.addEventListener('pointermove', (e) => {
        if (!down) return
        t.dx = (e.clientX - x0) / scale()
        last.push([e.clientX, e.timeStamp])
        if (last.length > 5) last.shift()
        el.style.setProperty('--x', t.dx.toFixed(1) + 'px')
        el.style.opacity = String(Math.max(0.35, 1 - Math.abs(t.dx) / 320))
      })
      const end = () => {
        if (!down) return
        down = false
        const a = last[0], b = last[last.length - 1]
        t.v = b && a && b[1] > a[1] ? (b[0] - a[0]) / scale() / (b[1] - a[1]) : 0
        el.style.opacity = ''
        if (Math.abs(t.dx) > 80 || Math.abs(t.v) > 0.6) { dismiss(t, (Math.abs(t.v) > 0.6 ? t.v : t.dx) > 0 ? 1 : -1); return }
        el.classList.remove('is-drag')
        el.style.setProperty('--x', '0px')
        t.dx = 0
      }
      el.addEventListener('pointerup', end)
      el.addEventListener('pointercancel', end)
    }
    function setOpen(v: boolean) {
      if (open === v) return
      open = v
      paused = v
      rg.classList.toggle('is-paused', v)
      toasts.forEach((t) => {
        if (t.gone) return
        if (v) { clearTimeout(t.tm); t.left = Math.max(500, t.left - (Date.now() - t.t0)) } else timer(t)
      })
      layout()
    }
    // The region outlives StrictMode's remount, so its listeners are removed through the abort signal.
    rg.addEventListener('pointerenter', () => { clearTimeout(leaveT); setOpen(true) }, on)
    rg.addEventListener('pointerleave', () => { clearTimeout(leaveT); leaveT = setTimeout(() => { if (!rg.contains(document.activeElement)) setOpen(false) }, 120) }, on)
    rg.addEventListener('focusin', (e) => { if (!rg.contains(e.relatedTarget as Node | null)) back = e.relatedTarget as HTMLElement | null; setOpen(true) }, on)
    rg.addEventListener('focusout', (e) => { if (!rg.contains(e.relatedTarget as Node | null)) setOpen(false) }, on)
    rg.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return
      const el = (e.target as Element).closest('.u435-t'), t = toasts.find((y) => y.el === el)
      if (t && !t.gone) { e.preventDefault(); e.stopPropagation(); dismiss(t) }
    }, on)

    api.current = make
    return () => {
      api.current = null
      ac.abort()
      clearTimeout(leaveT)
      toasts.forEach((t) => clearTimeout(t.tm))
      rg.replaceChildren()
    }
  }, [])

  const show = useCallback<Show>((message, tone) => api.current?.(message, tone), [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div ref={rootRef} className="ux u435">
        <section ref={rgRef} className="u435-rg" aria-label="Thông báo" />
        <p ref={statusRef} aria-live="polite" aria-atomic="true" className="sr-only" />
        <p ref={alertRef} aria-live="assertive" aria-atomic="true" className="sr-only" />
      </div>
    </ToastContext.Provider>
  )
}
