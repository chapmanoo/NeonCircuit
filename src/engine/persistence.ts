import type { PlayerState } from './types'

const databaseName = 'cyberpunk-idle'
const storeName = 'saves'
let latestSave: Promise<void> | null = null

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(storeName)) {
        request.result.createObjectStore(storeName)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function writeSnapshot(snapshot: PlayerState): Promise<void> {
  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite')
      transaction.objectStore(storeName).put(snapshot, 'primary')
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error ?? new Error('Save transaction aborted'))
    })
  } finally {
    database.close()
  }
}

export async function saveGame(state: PlayerState): Promise<void> {
  const snapshot = structuredClone(state)
  const previous = latestSave
  const saving = previous ? previous.then(() => writeSnapshot(snapshot), () => writeSnapshot(snapshot)) : writeSnapshot(snapshot)
  latestSave = saving
  void saving.then(
    () => { if (latestSave === saving) latestSave = null },
    () => { if (latestSave === saving) latestSave = null },
  )
  return saving
}

export async function loadGame(): Promise<PlayerState | null> {
  if (latestSave) await latestSave
  const database = await openDatabase()
  try {
    const result = await new Promise<PlayerState | undefined>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readonly')
      const request = transaction.objectStore(storeName).get('primary')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
      transaction.onabort = () => reject(transaction.error ?? new Error('Load transaction aborted'))
    })
    return result ?? null
  } finally {
    database.close()
  }
}
