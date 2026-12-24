import Storage from 'expo-sqlite/kv-store'

/** Small synchronous settings store. Like the web's lib/storage.ts it never throws: with a full disk a choice just does not last. */
export const kv = {
  get(key: string): string | null {
    try { return Storage.getItemSync(key) } catch { return null }
  },
  set(key: string, value: string): void {
    try { Storage.setItemSync(key, value) } catch { /* not saved */ }
  },
  remove(key: string): void {
    try { Storage.removeItemSync(key) } catch { /* the old value stays */ }
  },
}
