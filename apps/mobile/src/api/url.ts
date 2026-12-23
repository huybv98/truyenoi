// app.config.ts refuses a release build without the variable, so only a dev build falls back to this machine.
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000'
