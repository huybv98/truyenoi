import { MOCK_ASSET, UPLOAD_KEY } from '@truyenoi/api/schemas'

const SCENES = ['blood', 'city', 'desert', 'forest', 'galaxy', 'lake', 'peaks', 'sea', 'snow', 'sunset']
// 20 cover SVGs (all 360x480) reused as comic pages.
export const PAGE_IMAGES = SCENES.flatMap((s) => [0, 1].map((k) => `/mock/img/c-${s}-${k}.svg`))
export const SAMPLE_AUDIO_URL = '/mock/audio/sample.wav'

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

// shortcut: mock uploads have no storage, so a key maps to a seeded asset; real storage URLs come with the backend.
export function resolveUploadKey(kind: 'cover' | 'page' | 'audio' | 'banner' | 'avatar', key: string): string {
  if (!UPLOAD_KEY[kind].test(key) || MOCK_ASSET.test(key)) return key
  if (kind === 'audio') return SAMPLE_AUDIO_URL
  if (kind === 'banner') return `/mock/img/b-${SCENES[hash(key) % SCENES.length]}.svg`
  return PAGE_IMAGES[hash(key) % PAGE_IMAGES.length]
}
