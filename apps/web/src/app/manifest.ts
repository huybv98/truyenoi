import type { MetadataRoute } from 'next'
import { LIGHT_BG } from '@truyenoi/api/theme'

// Installable from the browser (spec 2026-12-13-pwa-18). Icons are PNGs made once from src/app/icon.svg; the maskable one has
// the artwork inside the safe zone on a full-bleed square.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Truyện Ơi',
    short_name: 'Truyện Ơi',
    description: 'Đọc truyện chữ và truyện tranh trực tuyến',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    lang: 'vi',
    theme_color: LIGHT_BG,
    background_color: LIGHT_BG,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
