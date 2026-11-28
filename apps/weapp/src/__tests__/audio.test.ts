import type { WxWebAudioLike } from '../utils/audio'
import { defaultAcState } from '@yunlefun-home/air-conditioner-core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createWxAcAudio, wrapWxWebAudioContext } from '../utils/audio'

function createMockWxInnerAudioRegistry() {
  const createdContexts: Array<{
    src: string
    volume: number
    loop: boolean
    currentTime: number
    play: ReturnType<typeof vi.fn>
    pause: ReturnType<typeof vi.fn>
    stop: ReturnType<typeof vi.fn>
    seek: ReturnType<typeof vi.fn>
    destroy: ReturnType<typeof vi.fn>
  }> = []

  const setInnerAudioOption = vi.fn()

  vi.stubGlobal('wx', {
    setInnerAudioOption,
    createInnerAudioContext: () => {
      const ctx = {
        src: '',
        volume: 1,
        loop: false,
        currentTime: 0,
        play: vi.fn(),
        pause: vi.fn(),
        stop: vi.fn(),
        seek: vi.fn(),
        destroy: vi.fn(),
      }
      createdContexts.push(ctx)
      return ctx
    },
  })

  return { createdContexts, setInnerAudioOption }
}

function createFullMockWebAudioContext(overrides: Partial<WxWebAudioLike> = {}): WxWebAudioLike {
  return {
    state: 'running',
    currentTime: 0,
    sampleRate: 44100,
    destination: {},
    close: vi.fn(async () => {}),
    suspend: vi.fn(async () => {}),
    resume: vi.fn(async () => {}),
    decodeAudioData: (_data: ArrayBuffer, ok?: (buf: AudioBuffer) => void) => {
      ok?.({ duration: 2 } as AudioBuffer)
    },
    createGain: () => ({
      gain: {
        value: 1,
        setValueAtTime: vi.fn(),
        setTargetAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        setValueCurveAtTime: vi.fn(),
        cancelScheduledValues: vi.fn(),
      },
      connect: vi.fn(),
      disconnect: vi.fn(),
    }),
    createBufferSource: () => ({
      buffer: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      onended: null,
    }),
    ...overrides,
  }
}

describe('weapp audio adapter', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('bridges callback-based WebAudioContext.decodeAudioData into a Promise', async () => {
    const fakeBuffer = { duration: 1 } as AudioBuffer
    const rawCtx = createFullMockWebAudioContext({
      decodeAudioData(_data, success) {
        success?.(fakeBuffer)
        return fakeBuffer
      },
    })

    const wrapped = wrapWxWebAudioContext(rawCtx)
    const decoded = await wrapped.decodeAudioData(new ArrayBuffer(8))
    expect(decoded).toBe(fakeBuffer)
  })

  it('configures iOS mute switch bypass and destroys fallback contexts on dispose', () => {
    const { createdContexts, setInnerAudioOption } = createMockWxInnerAudioRegistry()
    const close = vi.fn(async () => Promise.reject(new Error('already closed')))
    const webCtx = createFullMockWebAudioContext({ state: 'suspended', close })

    const audio = createWxAcAudio({
      soundMode: 'normal',
      fanSpeed: 'auto',
      mode: 'cold',
      createWebAudioContext: () => webCtx,
      loadAudioData: async () => new ArrayBuffer(16),
    })

    expect(setInnerAudioOption).toHaveBeenCalledWith(
      expect.objectContaining({ obeyMuteSwitch: false, mixWithOther: true }),
    )
    expect(createdContexts).toHaveLength(3)

    audio.handleChange({
      action: { type: 'toggleStatus' },
      previousState: defaultAcState,
      state: { ...defaultAcState, status: true },
    })

    audio.dispose()
    expect(close).toHaveBeenCalledTimes(1)
    for (const ctx of createdContexts)
      expect(ctx.destroy).toHaveBeenCalledTimes(1)
  })

  it('falls back to InnerAudioContext and closes rejected context when WebAudio lacks setValueCurveAtTime', () => {
    const { createdContexts } = createMockWxInnerAudioRegistry()
    const close = vi.fn(async () => Promise.reject(new Error('close failed')))
    const incompleteCtx = createFullMockWebAudioContext({
      close,
      createGain: () => ({
        gain: {
          value: 1,
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
          cancelScheduledValues: vi.fn(),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
      }),
    })

    const audio = createWxAcAudio({
      createWebAudioContext: () => incompleteCtx,
      loadAudioData: async () => new ArrayBuffer(16),
    })

    audio.handleChange({
      action: { type: 'toggleStatus' },
      previousState: defaultAcState,
      state: { ...defaultAcState, status: true },
    })

    // beep (index 0) and start (index 1) should play via InnerAudioContext fallback
    expect(close).toHaveBeenCalledTimes(1)
    expect(createdContexts[0].play).toHaveBeenCalled()
    expect(createdContexts[1].play).toHaveBeenCalled()
    audio.dispose()
  })

  it('falls back to InnerAudioContext and preserves initiating beep when resume() rejects while suspended', async () => {
    const { createdContexts } = createMockWxInnerAudioRegistry()
    const suspendedCtx = createFullMockWebAudioContext({
      state: 'suspended',
      resume: vi.fn(async () => Promise.reject(new Error('resume denied'))),
    })

    const audio = createWxAcAudio({
      createWebAudioContext: () => suspendedCtx,
      loadAudioData: async () => new ArrayBuffer(16),
    })

    audio.handleChange({
      action: { type: 'toggleStatus' },
      previousState: defaultAcState,
      state: { ...defaultAcState, status: true },
    })

    await new Promise(resolve => setTimeout(resolve, 20))
    expect(createdContexts[0].play).toHaveBeenCalled()
    expect(createdContexts[1].play).toHaveBeenCalled()
    audio.dispose()
  })

  it('aborts pending decodeAudioData when disposed during audio file read', async () => {
    createMockWxInnerAudioRegistry()
    const decodeAudioData = vi.fn()
    let resolveRead!: (buf: ArrayBuffer) => void
    const pendingRead = new Promise<ArrayBuffer>((resolve) => {
      resolveRead = resolve
    })

    const audio = createWxAcAudio({
      createWebAudioContext: () => createFullMockWebAudioContext({ decodeAudioData }),
      loadAudioData: () => pendingRead,
    })

    audio.dispose()
    resolveRead(new ArrayBuffer(8))
    await new Promise(resolve => setTimeout(resolve, 20))

    expect(decodeAudioData).not.toHaveBeenCalled()
  })
})
