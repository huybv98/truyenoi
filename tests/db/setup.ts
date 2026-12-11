import { afterAll, afterEach, beforeEach } from 'vitest'
import { closeDb, db, setDbOverride, type Db } from '@/server/db/client'

class Rollback extends Error {}

let isolated = false
let release: (() => void) | undefined
let finished: Promise<void> | undefined

beforeEach(async () => {
  // Decided per test from the running file: files under committed/ need real connections (concurrency, Better Auth) and clean up after themselves.
  isolated = !/[\\/]committed[\\/]/.test(expect.getState().testPath ?? '')
  if (!isolated) return
  setDbOverride(await new Promise<Db>((resolve, reject) => {
    let started = false
    finished = db()
      .transaction(
        (tx) =>
          new Promise<never>((_, rollback) => {
            started = true
            resolve(tx)
            release = () => rollback(new Rollback())
          }),
      )
      .catch((e: unknown) => {
        if (e instanceof Rollback) return
        // BEGIN failed: fail this hook with the real error instead of waiting for the hook timeout.
        if (!started) return reject(e)
        throw e
      })
  }))
})

afterEach(async () => {
  if (!isolated) return
  release?.()
  await finished
  setDbOverride(null)
})

afterAll(closeDb)
