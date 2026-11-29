import { afterEach, expect, it, vi } from 'vitest'
import { loadGame, saveGame } from './persistence'
import { createInitialState, processElapsed } from './progression'
import type { PlayerState } from './types'

afterEach(() => vi.unstubAllGlobals())

it('saves a coherent payout ledger and balance while IndexedDB opens asynchronously', async () => {
  const put = vi.fn()
  const transaction = {
    objectStore: () => ({ put }),
    oncomplete: null as (() => void) | null,
    onerror: null as (() => void) | null,
  }
  const database = { transaction: () => transaction, close: vi.fn() }
  const request = { result: database, onsuccess: null as (() => void) | null }
  vi.stubGlobal('indexedDB', { open: () => request })
  const state = createInitialState(0)
  state.activeActivityId = 'abandoned_alleyways'
  processElapsed(state, 60000, () => 0.99, 60000)
  const saving = saveGame(state)
  state.credits += 8
  state.questProgress!.completedIds.push('wire_the_bench')
  request.onsuccess!()
  await Promise.resolve()
  expect(put).toHaveBeenCalledWith(expect.objectContaining({
    credits: 55,
    questProgress: expect.objectContaining({ completedIds: ['salvage_sweep'] }),
  }), 'primary')
  transaction.oncomplete!()
  await saving
  expect(database.close).toHaveBeenCalledOnce()
})

it('commits rapid display changes in order and waits for them before loading', async () => {
  let stored: PlayerState | undefined
  const reads: { result: PlayerState | undefined; onsuccess: (() => void) | null; onerror: (() => void) | null }[] = []
  const transactions: {
    objectStore: () => { put: (snapshot: PlayerState) => void; get: () => typeof reads[number] }
    oncomplete: (() => void) | null
    onerror: (() => void) | null
    onabort: (() => void) | null
    error: Error | null
  }[] = []
  const requests: { result: { transaction: () => typeof transactions[number]; close: () => void }; onsuccess: (() => void) | null }[] = []
  const open = vi.fn(() => {
    const transaction = {
      objectStore: () => ({
        put: (snapshot: PlayerState) => { stored = structuredClone(snapshot) },
        get: () => {
          const request = { result: stored, onsuccess: null, onerror: null }
          reads.push(request)
          return request
        },
      }),
      oncomplete: null, onerror: null, onabort: null, error: null,
    }
    transactions.push(transaction)
    const request = { result: { transaction: () => transaction, close: vi.fn() }, onsuccess: null }
    requests.push(request)
    return request
  })
  vi.stubGlobal('indexedDB', { open })

  const state = createInitialState(0)
  const first = saveGame({ ...state, colorScheme: 'contrast' })
  const second = saveGame({ ...state, colorScheme: 'contrast', textSize: 'large' })
  const loading = loadGame()
  expect(open).toHaveBeenCalledTimes(1)
  requests[0].onsuccess!()
  await vi.waitFor(() => expect(transactions[0].oncomplete).not.toBeNull())
  transactions[0].oncomplete!()
  await first
  await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(2))
  requests[1].onsuccess!()
  await vi.waitFor(() => expect(transactions[1].oncomplete).not.toBeNull())
  transactions[1].oncomplete!()
  await second
  await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(3))
  requests[2].onsuccess!()
  await vi.waitFor(() => expect(reads).toHaveLength(1))
  reads[0].onsuccess!()
  expect(await loading).toMatchObject({ colorScheme: 'contrast', textSize: 'large' })
})

it('reports a failed save and still allows a later save to finish', async () => {
  const transactions: { oncomplete: (() => void) | null; onabort: (() => void) | null; error: Error | null }[] = []
  const requests: { onsuccess: (() => void) | null }[] = []
  vi.stubGlobal('indexedDB', { open: () => {
    const transaction = { objectStore: () => ({ put: vi.fn() }), oncomplete: null, onerror: null, onabort: null, error: null }
    transactions.push(transaction)
    const request = { result: { transaction: () => transaction, close: vi.fn() }, onsuccess: null }
    requests.push(request)
    return request
  } })
  const first = saveGame(createInitialState(0))
  const failed = expect(first).rejects.toThrow('Save transaction aborted')
  const second = saveGame({ ...createInitialState(0), textSize: 'large' })
  requests[0].onsuccess!()
  await vi.waitFor(() => expect(transactions[0].onabort).not.toBeNull())
  transactions[0].onabort!()
  await failed
  await vi.waitFor(() => expect(requests).toHaveLength(2))
  requests[1].onsuccess!()
  await vi.waitFor(() => expect(transactions[1].oncomplete).not.toBeNull())
  transactions[1].oncomplete!()
  await expect(second).resolves.toBeUndefined()
})
