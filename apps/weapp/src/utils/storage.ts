import type { AcSoundProfile, AcState, AcStorage } from '@yunlefun-home/air-conditioner-core'
import {
  acStorageKey,
  defaultAcState,
  isAcFanSpeed,
  isAcSoundMode,
  isAcSoundProfile,
  maxTemperature,
  minTemperature,
} from '@yunlefun-home/air-conditioner-core'

/**
 * Storage key for Mini Program specific preferences.
 */
export const WEAPP_PREFS_STORAGE_KEY = 'ac:weapp:prefs'

/**
 * Mini Program specific user preferences persisted locally.
 */
export interface AcWeappPrefs {
  /** Acoustic profile for indoor fan sound (`classic` or `modern`) */
  soundProfile: AcSoundProfile
  /** Keep screen awake while running */
  keepScreenOn: boolean
  /** Enable tactile button haptics via `wx.vibrateShort` */
  hapticsEnabled: boolean
}

/**
 * Default Mini Program preferences.
 */
export const DEFAULT_WEAPP_PREFS: AcWeappPrefs = {
  soundProfile: 'classic',
  keepScreenOn: false,
  hapticsEnabled: true,
}

function isFiniteTemp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function clampTemp(value: number): number {
  return Math.min(maxTemperature, Math.max(minTemperature, Math.round(value)))
}

/**
 * Sanitize raw persisted `AcState` JSON so malformed types (such as `"false"` or `NaN`)
 * cannot poison `createAirConditionerStore` initialization.
 *
 * @param raw - Raw JSON string read from storage
 * @returns Normalized JSON string safe for `readAcState`, or `null` when invalid
 */
export function sanitizeStoredAcStateJson(raw: string | null): string | null {
  if (!raw)
    return null

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      return null

    const mode = parsed.mode === 'cold' || parsed.mode === 'hot' ? parsed.mode : defaultAcState.mode
    const temperature = isFiniteTemp(parsed.temperature)
      ? clampTemp(parsed.temperature)
      : defaultAcState.temperature

    const rawTemps = parsed.temperatures as Record<string, unknown> | undefined
    const coldTemp = rawTemps && isFiniteTemp(rawTemps.cold) ? clampTemp(rawTemps.cold) : temperature
    const hotTemp = rawTemps && isFiniteTemp(rawTemps.hot) ? clampTemp(rawTemps.hot) : temperature

    const sanitized: AcState = {
      status: typeof parsed.status === 'boolean' ? parsed.status : defaultAcState.status,
      mode,
      temperature,
      temperatures: { cold: coldTemp, hot: hotTemp },
      sound: isAcSoundMode(parsed.sound) ? parsed.sound : defaultAcState.sound,
      swing: typeof parsed.swing === 'boolean' ? parsed.swing : defaultAcState.swing,
      fan: isAcFanSpeed(parsed.fan) ? parsed.fan : defaultAcState.fan,
    }

    return JSON.stringify(sanitized)
  }
  catch {
    return null
  }
}

/**
 * Wrap an `AcStorage` instance so persisted AC state reads are type-validated
 * before reaching `@yunlefun-home/air-conditioner-core`.
 *
 * @param storage - Underlying storage adapter
 * @returns Storage adapter returning sanitized AC state payloads
 */
export function createSanitizedAcStorage(storage: AcStorage = createWxStorage()): AcStorage {
  return {
    getItem(key: string): string | null {
      const raw = storage.getItem(key)
      if (key === acStorageKey)
        return sanitizeStoredAcStateJson(raw)
      return raw
    },
    setItem(key: string, value: string): void {
      storage.setItem(key, value)
    },
    removeItem(key: string): void {
      storage.removeItem?.(key)
    },
  }
}

/**
 * Create an `AcStorage` adapter backed by `wx.getStorageSync` / `wx.setStorageSync`.
 *
 * @returns An `AcStorage` implementation safe for Mini Program environments
 */
export function createWxStorage(): AcStorage {
  return {
    getItem(key: string): string | null {
      try {
        const value = wx.getStorageSync(key)
        if (value === '' || value === undefined || value === null)
          return null
        if (typeof value === 'string')
          return value
        return JSON.stringify(value)
      }
      catch {
        return null
      }
    },
    setItem(key: string, value: string): void {
      try {
        wx.setStorageSync(key, value)
      }
      catch {
        // Ignore storage quota or private-mode errors
      }
    },
    removeItem(key: string): void {
      try {
        wx.removeStorageSync(key)
      }
      catch {
        // Ignore storage removal errors
      }
    },
  }
}

/**
 * Read and normalize persisted Mini Program preferences.
 *
 * @param storage - Storage backend (defaults to `createWxStorage()`)
 * @returns Validated `AcWeappPrefs`
 */
export function readWeappPrefs(storage: AcStorage = createWxStorage()): AcWeappPrefs {
  try {
    const raw = storage.getItem(WEAPP_PREFS_STORAGE_KEY)
    if (!raw)
      return { ...DEFAULT_WEAPP_PREFS }
    const parsed = JSON.parse(raw) as Partial<AcWeappPrefs>
    return {
      soundProfile: isAcSoundProfile(parsed.soundProfile)
        ? parsed.soundProfile
        : DEFAULT_WEAPP_PREFS.soundProfile,
      keepScreenOn: typeof parsed.keepScreenOn === 'boolean'
        ? parsed.keepScreenOn
        : DEFAULT_WEAPP_PREFS.keepScreenOn,
      hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean'
        ? parsed.hapticsEnabled
        : DEFAULT_WEAPP_PREFS.hapticsEnabled,
    }
  }
  catch {
    return { ...DEFAULT_WEAPP_PREFS }
  }
}

/**
 * Persist Mini Program preferences to storage.
 *
 * @param prefs - Preferences to persist
 * @param storage - Storage backend (defaults to `createWxStorage()`)
 */
export function writeWeappPrefs(
  prefs: AcWeappPrefs,
  storage: AcStorage = createWxStorage(),
): void {
  try {
    storage.setItem(WEAPP_PREFS_STORAGE_KEY, JSON.stringify(prefs))
  }
  catch {
    // Ignore storage write errors
  }
}
