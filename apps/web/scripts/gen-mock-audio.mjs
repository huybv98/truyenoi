// Deterministic 60s mono 8kHz 8-bit 440Hz quiet sine, shared by every mock audio chapter.
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const rate = 8000
const n = rate * 60
const buf = Buffer.alloc(44 + n)
buf.write('RIFF', 0)
buf.writeUInt32LE(36 + n, 4)
buf.write('WAVEfmt ', 8)
buf.writeUInt32LE(16, 16)
buf.writeUInt16LE(1, 20) // PCM
buf.writeUInt16LE(1, 22) // mono
buf.writeUInt32LE(rate, 24)
buf.writeUInt32LE(rate, 28)
buf.writeUInt16LE(1, 32)
buf.writeUInt16LE(8, 34)
buf.write('data', 36)
buf.writeUInt32LE(n, 40)
for (let i = 0; i < n; i++) buf[44 + i] = 128 + Math.round(12 * Math.sin((2 * Math.PI * 440 * i) / rate))
// Resolve from the script location so it works from any cwd.
const dir = fileURLToPath(new URL('../public/mock/audio/', import.meta.url))
mkdirSync(dir, { recursive: true })
writeFileSync(dir + 'sample.wav', buf)
