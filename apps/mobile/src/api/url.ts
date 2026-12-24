// app.config.ts refuses a release build without the variable, so only a dev build falls back to this machine.
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000'

/** Pictures come from the media server, except the web's own placeholder for a story without a cover: `/cover-placeholder.svg`. */
export const imageUrl = (url: string): string => (url.startsWith('/') ? API_URL + url : url)
