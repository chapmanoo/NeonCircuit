import { afterEach, expect, it, vi } from 'vitest'
import { saveGame } from './persistence'
import { createInitialState, processElapsed } from './progression'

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
