import { acStorageKey, createAirConditionerStore, createMemoryStorage, defaultAcState } from '@yunlefun-home/air-conditioner-core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createSanitizedAcStorage,
  createWxStorage,
  DEFAULT_WEAPP_PREFS,
  readWeappPrefs,
  WEAPP_PREFS_STORAGE_KEY,
  writeWeappPrefs,
} from '../utils/storage'

describe('weapp storage utilities', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('wraps wx synchronous storage APIs safely', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('wx', {
      getStorageSync: (key: string) => store.get(key) ?? '',
      setStorageSync: (key: string, val: string) => {
        store.set(key, val)
      },
      removeStorageSync: (key: string) => {
        store.delete(key)
      },
    })

    const storage = createWxStorage()
    expect(storage.getItem('missing')).toBeNull()

    storage.setItem('ac:state', '{"temperature":24}')
    expect(storage.getItem('ac:state')).toBe('{"temperature":24}')

    storage.removeItem?.('ac:state')
    expect(storage.getItem('ac:state')).toBeNull()
  })

  it('normalizes persisted weapp preferences with defaults', () => {
    const mem = createMemoryStorage()
    expect(readWeappPrefs(mem)).toEqual(DEFAULT_WEAPP_PREFS)

    writeWeappPrefs({
      soundProfile: 'modern',
      keepScreenOn: true,
      hapticsEnabled: false,
    }, mem)

    expect(readWeappPrefs(mem)).toEqual({
      soundProfile: 'modern',
      keepScreenOn: true,
      hapticsEnabled: false,
    })

    mem.setItem(WEAPP_PREFS_STORAGE_KEY, '{"soundProfile":"invalid","keepScreenOn":"yes"}')
    expect(readWeappPrefs(mem)).toEqual(DEFAULT_WEAPP_PREFS)
  })

  it('sanitizes malformed stored AC state before hydrating core store', () => {
    const mem = createMemoryStorage({
      [acStorageKey]: '{"status":"false","temperature":"invalid","swing":"yes","mode":"turbo"}',
    })
    const sanitizedStorage = createSanitizedAcStorage(mem)
    const store = createAirConditionerStore({ storage: sanitizedStorage })
    const state = store.getState()

    expect(state.status).toBe(false)
    expect(typeof state.status).toBe('boolean')
    expect(Number.isFinite(state.temperature)).toBe(true)
    expect(state.temperature).toBe(defaultAcState.temperature)
    expect(state.swing).toBe(false)
    expect(state.mode).toBe(defaultAcState.mode)
  })
})
