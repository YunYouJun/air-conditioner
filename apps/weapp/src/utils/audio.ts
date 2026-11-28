import type {
  AcAudioController,
  AcAudioElement,
  AcAudioElements,
  AcChangeEvent,
  AcFanSpeed,
  AcMode,
  AcSoundMode,
  AcSoundProfile,
  AcState,
} from '@yunlefun-home/air-conditioner-core'
import { createAcAudioController, resolveAcAudioAssets } from '@yunlefun-home/air-conditioner-core'

/**
 * Default packaged audio asset paths inside the Mini Program bundle.
 */
export const WEAPP_AUDIO_ASSETS: { beep: string, start: string, work: string } = resolveAcAudioAssets('/assets/audio', 'm4a')

/**
 * Minimal subset of WeChat `WebAudioContext` consumed by our Promise adapter.
 */
export interface WxWebAudioLike {
  state: string
  currentTime: number
  sampleRate?: number
  destination: unknown
  resume?: () => Promise<unknown> | unknown
  suspend?: () => Promise<unknown> | unknown
  close?: () => Promise<unknown> | unknown
  createGain?: () => {
    gain?: {
      value?: number
      setValueAtTime?: unknown
      linearRampToValueAtTime?: unknown
      setTargetAtTime?: unknown
      setValueCurveAtTime?: unknown
      cancelScheduledValues?: unknown
    }
    connect?: unknown
    disconnect?: unknown
  }
  createBufferSource?: () => unknown
  decodeAudioData: (
    audioData: ArrayBuffer,
    successCallback?: (buffer: AudioBuffer) => void,
    errorCallback?: (error: unknown) => void,
  ) => unknown
}

/**
 * Adapter wrapper around `wx.createInnerAudioContext()` implementing `AcAudioElement`
 * with explicit `destroy()` cleanup to avoid Android background audio leaks.
 */
export interface WxAudioElementHandle extends AcAudioElement {
  destroy: () => void
}

/**
 * Mini Program audio controller built on top of `@yunlefun-home/air-conditioner-core`.
 */
export interface WxAcAudioController {
  unlock: () => void
  beep: () => void
  drip: () => void
  handleChange: (event: AcChangeEvent, standby?: boolean) => void
  setSoundProfile: (profile: AcSoundProfile) => void
  setStandby: (standby: boolean) => void
  pauseForBackground: () => void
  resumeFromBackground: (state: AcState, standby?: boolean) => void
  dispose: () => void
}

/**
 * Options for creating a Mini Program audio controller.
 */
export interface CreateWxAcAudioOptions {
  soundMode?: AcSoundMode
  fanSpeed?: AcFanSpeed
  mode?: AcMode
  standby?: boolean
  soundProfile?: AcSoundProfile
  assetPaths?: {
    beep: string
    start: string
    work: string
  }
  loadAudioData?: (filePath: string) => Promise<ArrayBuffer>
  createWebAudioContext?: () => WxWebAudioLike | null
  createInnerAudioContext?: () => WechatMiniprogram.InnerAudioContext
}

/**
 * Configure global Mini Program audio behavior so iOS physical mute switch
 * does not silence the air conditioner and background music can keep playing.
 */
export function configureWxAudioSession(): void {
  if (typeof wx === 'undefined' || typeof wx.setInnerAudioOption !== 'function')
    return

  try {
    wx.setInnerAudioOption({
      obeyMuteSwitch: false,
      mixWithOther: true,
      fail: () => {},
    })
  }
  catch {
    // Ignore on unsupported clients
  }
}

/**
 * Check whether a WeChat `WebAudioContext` implements every Web Audio API method
 * required by `@yunlefun-home/air-conditioner-core` (including `AudioParam.setValueCurveAtTime`).
 *
 * @param ctx - Candidate WebAudioContext instance
 * @returns True when safe to use instead of `InnerAudioContext` fallback
 */
export function hasRequiredWebAudioCapabilities(ctx: WxWebAudioLike | null | undefined): ctx is WxWebAudioLike {
  if (
    !ctx
    || typeof ctx.decodeAudioData !== 'function'
    || typeof ctx.createGain !== 'function'
    || typeof ctx.createBufferSource !== 'function'
    || typeof ctx.resume !== 'function'
  ) {
    return false
  }

  try {
    const probe = ctx.createGain()
    const param = probe?.gain
    if (
      !param
      || typeof param.setValueAtTime !== 'function'
      || typeof param.linearRampToValueAtTime !== 'function'
      || typeof param.setTargetAtTime !== 'function'
      || typeof param.setValueCurveAtTime !== 'function'
      || typeof param.cancelScheduledValues !== 'function'
    ) {
      return false
    }
    if (typeof probe.disconnect === 'function')
      (probe.disconnect as () => void)()
    return true
  }
  catch {
    return false
  }
}

/**
 * Bridge WeChat's callback-based `WebAudioContext.decodeAudioData(buf, ok, err)`
 * into a standard Promise-returning `AudioContext` expected by `core`.
 *
 * @param rawCtx - Raw `wx.createWebAudioContext()` instance
 * @param onResumeFailure - Optional callback invoked if `resume()` rejects while suspended
 * @returns Standard `AudioContext`-compatible proxy
 */
export function wrapWxWebAudioContext(
  rawCtx: WxWebAudioLike,
  onResumeFailure?: (error: unknown) => void,
): AudioContext {
  const decodeAudioData = (audioData: ArrayBuffer): Promise<AudioBuffer> => {
    return new Promise<AudioBuffer>((resolve, reject) => {
      let settled = false
      const done = (buffer: AudioBuffer) => {
        if (settled)
          return
        settled = true
        resolve(buffer)
      }
      const fail = (error: unknown) => {
        if (settled)
          return
        settled = true
        reject(error instanceof Error ? error : new Error(String(error ?? 'decodeAudioData failed')))
      }

      try {
        const result = rawCtx.decodeAudioData(audioData, done, fail)
        // Some newer runtimes return a Promise instead of invoking callbacks.
        if (result && typeof (result as PromiseLike<AudioBuffer>).then === 'function')
          void Promise.resolve(result as PromiseLike<AudioBuffer>).then(done, fail)
      }
      catch (error) {
        fail(error)
      }
    })
  }

  const resume = (): Promise<void> => {
    if (typeof rawCtx.resume !== 'function')
      return Promise.resolve()

    try {
      return Promise.resolve(rawCtx.resume())
        .then(() => undefined)
        .catch((error: unknown) => {
          onResumeFailure?.(error)
        })
    }
    catch (error) {
      onResumeFailure?.(error)
      return Promise.resolve()
    }
  }

  return new Proxy(rawCtx as unknown as AudioContext, {
    get(target, prop, receiver) {
      if (prop === 'decodeAudioData')
        return decodeAudioData
      if (prop === 'resume')
        return resume
      const value = Reflect.get(target, prop, receiver) as unknown
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

/**
 * Read a packaged local audio file into an `ArrayBuffer` using `wx.getFileSystemManager()`.
 *
 * @param filePath - Local package path (e.g. `/assets/audio/di.m4a`)
 * @returns Raw audio file bytes
 */
export function readWxAudioFile(filePath: string): Promise<ArrayBuffer> {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    if (typeof wx === 'undefined' || typeof wx.getFileSystemManager !== 'function') {
      reject(new Error('FileSystemManager is unavailable'))
      return
    }

    try {
      const fs = wx.getFileSystemManager()
      const normalizedPath = filePath.replace(/^\/+/, '')
      fs.readFile({
        filePath: normalizedPath,
        success: (res) => {
          if (res.data instanceof ArrayBuffer) {
            resolve(res.data)
            return
          }
          reject(new Error(`Unexpected non-binary readFile result for ${filePath}`))
        },
        fail: err => reject(new Error(err?.errMsg || `Failed to read ${filePath}`)),
      })
    }
    catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)))
    }
  })
}

function wrapInnerAudio(
  src: string,
  createContext: () => WechatMiniprogram.InnerAudioContext,
): WxAudioElementHandle {
  const ctx = createContext()
  ctx.src = src

  let baseVolume = 1
  let isMuted = false

  const syncVolume = () => {
    ctx.volume = isMuted ? 0 : baseVolume
  }

  return {
    src,
    currentSrc: src,
    get currentTime() {
      return ctx.currentTime ?? 0
    },
    set currentTime(value: number) {
      try {
        ctx.seek(value)
      }
      catch {
        // Ignore seek before audio metadata is ready
      }
    },
    get volume() {
      return baseVolume
    },
    set volume(value: number) {
      baseVolume = Math.min(1, Math.max(0, value))
      syncVolume()
    },
    get muted() {
      return isMuted
    },
    set muted(value: boolean) {
      isMuted = value
      syncVolume()
    },
    get loop() {
      return Boolean(ctx.loop)
    },
    set loop(value: boolean) {
      ctx.loop = value
    },
    load() {
      // InnerAudioContext preloads from `src`; resetting position handles replay.
      try {
        ctx.seek(0)
      }
      catch {
        // Ignore if not yet buffered
      }
    },
    play() {
      ctx.play()
    },
    pause() {
      ctx.pause()
    },
    destroy() {
      try {
        ctx.stop()
      }
      catch {
        // Ignore stop errors during teardown
      }
      ctx.destroy()
    },
  }
}

/**
 * Create `InnerAudioContext`-backed fallback elements for `beep`, `start`, and `work`.
 *
 * @param assetPaths - Packaged audio asset paths
 * @param createContext - Optional factory for testing
 * @returns Elements compatible with `createAcAudioController` plus `destroyAll()`
 */
export function createWxAudioElements(
  assetPaths = WEAPP_AUDIO_ASSETS,
  createContext: () => WechatMiniprogram.InnerAudioContext = () => wx.createInnerAudioContext(),
): { elements: AcAudioElements, destroyAll: () => void } {
  const beep = wrapInnerAudio(assetPaths.beep, createContext)
  const start = wrapInnerAudio(assetPaths.start, createContext)
  const work = wrapInnerAudio(assetPaths.work, createContext)

  return {
    elements: { beep, start, work },
    destroyAll() {
      beep.destroy()
      start.destroy()
      work.destroy()
    },
  }
}

/**
 * Create the Mini Program audio controller backed by `wx.createWebAudioContext()`
 * with `wx.createInnerAudioContext()` fallback and explicit lifecycle cleanup.
 *
 * @param options - Initial state and optional injectable factories for tests
 * @returns Lifecycle-safe `WxAcAudioController`
 */
export function createWxAcAudio(options: CreateWxAcAudioOptions = {}): WxAcAudioController {
  configureWxAudioSession()

  const assetPaths = options.assetPaths ?? WEAPP_AUDIO_ASSETS
  const fallback = createWxAudioElements(assetPaths, options.createInnerAudioContext)
  const rawLoadAudioData = options.loadAudioData ?? readWxAudioFile

  let disposed = false
  let rawWebCtx: WxWebAudioLike | null = null
  let currentSoundMode: AcSoundMode = options.soundMode ?? 'normal'
  let currentFanSpeed: AcFanSpeed = options.fanSpeed ?? 'auto'
  let currentMode: AcMode = options.mode ?? 'cold'
  let currentStandby = options.standby ?? false
  let currentProfile: AcSoundProfile = options.soundProfile ?? 'classic'
  let isPoweredOn = false
  let switchedToFallback = false
  let pendingBeepOnResume = false

  const closeContext = (ctx: WxWebAudioLike | null | undefined) => {
    if (!ctx?.close)
      return
    try {
      void Promise.resolve(ctx.close()).catch(() => {})
    }
    catch {
      // Ignore synchronous close errors
    }
  }

  const closeRawWebCtx = () => {
    const ctx = rawWebCtx
    rawWebCtx = null
    closeContext(ctx)
  }

  let controller: AcAudioController

  const switchToFallbackController = () => {
    if (disposed || switchedToFallback)
      return
    const replayPendingBeep = pendingBeepOnResume
    pendingBeepOnResume = false
    switchedToFallback = true
    controller.dispose()
    closeRawWebCtx()
    controller = createAcAudioController(fallback.elements, {
      soundMode: currentSoundMode,
      fanSpeed: currentFanSpeed,
      mode: currentMode,
      standby: currentStandby,
      soundProfile: currentProfile,
      webAudio: false,
    })
    if (replayPendingBeep)
      controller.beep()
    if (isPoweredOn)
      controller.toggleStatusAudio(false)
  }

  const createAudioContext = (): AudioContext => {
    if (disposed || switchedToFallback)
      throw new Error('Audio controller has been disposed')

    const created = options.createWebAudioContext
      ? options.createWebAudioContext()
      : (typeof wx !== 'undefined' && typeof wx.createWebAudioContext === 'function'
          ? (wx.createWebAudioContext() as unknown as WxWebAudioLike)
          : null)

    if (!hasRequiredWebAudioCapabilities(created)) {
      closeContext(created)
      throw new Error('wx.createWebAudioContext lacks required Web Audio capabilities')
    }

    rawWebCtx = created
    return wrapWxWebAudioContext(created, () => {
      if (created.state === 'suspended')
        switchToFallbackController()
    })
  }

  const loadAudioData = async (filePath: string): Promise<ArrayBuffer> => {
    if (disposed || switchedToFallback)
      throw new Error('Audio controller disposed before read')
    const data = await rawLoadAudioData(filePath)
    if (disposed || switchedToFallback)
      throw new Error('Audio controller disposed during read')
    return data
  }

  controller = createAcAudioController(fallback.elements, {
    soundMode: currentSoundMode,
    fanSpeed: currentFanSpeed,
    mode: currentMode,
    standby: currentStandby,
    soundProfile: currentProfile,
    createAudioContext,
    loadAudioData,
  })

  return {
    unlock() {
      if (!disposed)
        controller.unlock()
    },
    beep() {
      if (disposed)
        return
      if (rawWebCtx?.state === 'suspended' && currentSoundMode !== 'mute')
        pendingBeepOnResume = true
      controller.beep()
    },
    drip() {
      if (!disposed)
        controller.drip()
    },
    handleChange(event: AcChangeEvent, standby = false) {
      if (disposed)
        return

      const { previousState, state } = event
      currentSoundMode = state.sound
      currentFanSpeed = state.fan ?? 'auto'
      currentMode = state.mode
      currentStandby = standby
      isPoweredOn = state.status

      controller.setSoundMode(currentSoundMode)
      controller.setFanSpeed(currentFanSpeed)
      controller.setMode(currentMode)
      controller.setStandby(standby)

      if (state.sound !== 'mute') {
        if (rawWebCtx?.state === 'suspended')
          pendingBeepOnResume = true
        controller.beep()
      }

      if (previousState.status !== state.status)
        controller.toggleStatusAudio(previousState.status)
    },
    setSoundProfile(profile: AcSoundProfile) {
      currentProfile = profile
      if (!disposed)
        controller.setSoundProfile(profile)
    },
    setStandby(standby: boolean) {
      currentStandby = standby
      if (!disposed)
        controller.setStandby(standby)
    },
    pauseForBackground() {
      if (disposed)
        return
      isPoweredOn = false
      // Stop running audio immediately when leaving the Mini Program to prevent ghost sound.
      controller.toggleStatusAudio(true)
      fallback.elements.start?.pause?.()
      fallback.elements.work?.pause?.()
      try {
        void Promise.resolve(rawWebCtx?.suspend?.()).catch(() => {})
      }
      catch {
        // Ignore suspend errors
      }
    },
    resumeFromBackground(state: AcState, standby = false) {
      if (disposed)
        return
      currentSoundMode = state.sound
      currentFanSpeed = state.fan ?? 'auto'
      currentMode = state.mode
      currentStandby = standby
      isPoweredOn = state.status

      controller.setSoundMode(currentSoundMode)
      controller.setFanSpeed(currentFanSpeed)
      controller.setMode(currentMode)
      controller.setStandby(standby)
      if (state.status) {
        controller.unlock()
        controller.resumeFan()
      }
    },
    dispose() {
      if (disposed)
        return
      disposed = true
      isPoweredOn = false
      controller.dispose()
      fallback.destroyAll()
      closeRawWebCtx()
    },
  }
}
