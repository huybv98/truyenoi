// pnpm admin:grant <email>: makes an existing user admin in the real database. Env comes from the shell, then .env.
import { existsSync } from 'node:fs'
import { grantAdmin } from '@/server/services/users'

async function main(email: string | undefined) {
  if (!email) throw new Error('Usage: pnpm admin:grant <email>')
  // Nothing reads env at import time, so loading it here is early enough; shell values win over the file.
  if (existsSync('.env')) process.loadEnvFile('.env')
  process.env.MOCK = '0'
  const u = await grantAdmin(email)
  console.info(`${u.email} (${u.id}) is now ${u.role}`)
}

main(process.argv[2])
  .then(() => process.exit(0)) // the db pool would keep the process alive
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
  })
