'use client'

import { useEffect } from 'react'

// Registers public/sw.js so browsers offer "install"; it caches nothing. updateViaCache 'none' re-checks the script on each load.
export function ServiceWorker() {
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {})
  }, [])
  return null
}
