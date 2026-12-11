import { afterAll, afterEach, beforeEach } from 'vitest'
import { closeDb, db, setDbOverride, type Db } from '@/server/db/client'

class Rollback extends Error {}

// Files under committed/ need real connections (concurrency, Better Auth) and clean up after themselves.
const isolated = !/[\\/]committed[\\/]/.test(expect.getState().testPath ?? '')

let release: (() => void) | undefined
let finished: Promise<void> | undefined

beforeEach(async () => {
  if (!isolated) return
  const ready = new Promise<Db>((resolve) => {
    finished = db()
      .transaction(
        (tx) =>
          new Promise<never>((_, reject) => {
            resolve(tx)
            release = () => reject(new Rollback())
          }),
      )
      .catch((e: unknown) => {
        if (!(e instanceof Rollback)) throw e
      })
  })
  setDbOverride(await ready)
})

afterEach(async () => {
  if (!isolated) return
  release?.()
  await finished
  setDbOverride(null)
})

afterAll(closeDb)
