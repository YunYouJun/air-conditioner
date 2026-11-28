import type {
  AcAudioController,
  AcAudioElement,
  AcAudioElements,
  AcFanSpeed,
  AcMode,
  AcSoundMode,
  AcSoundProfile,
  CreateAcAudioControllerOptions,
} from './types'
import { acFanSoundLevels, acSoundVolumes, soundTimings } from './constants'

type SoundName = 'beep' | 'start' | 'work'
type Timer = ReturnType<typeof setTimeout>

interface WebEngine {
  context: AudioContext
  /** 总音量，跟随声音模式 */
  master: GainNode
  buffers: Partial<Record<SoundName, AudioBuffer>>
  /** 合成的现代静音室内机启动声与风声（#47），按需生成一次，不依赖 mp3/m4a */
  modernStart?: AudioBuffer
  modernWork?: AudioBuffer
  /** 全部资源尝试解码完成（成功与否由 `isProfileReady` 按当前风声风格检查） */
  decodeDone: Promise<void>
}

/**
 * 一次开机用到的节点：关机时整体淡出再断开。
 */
interface WebRun {
  output: GainNode
  /** 风声相对音量（达标后变小、压缩机发力时变大） */
  fan: GainNode
  /** 冷 / 热 / 待机声学滤波（#53） */
  filter?: BiquadFilterNode
  sources: Set<AudioScheduledSourceNode>
  cueSources: Set<AudioScheduledSourceNode>
}

/** Web Audio 资源迟迟没加载好时，本次开机先用 `<audio>` 播放 */
const readyTimeoutMs = 1500
const fallbackTweenStepMs = 100
const curveLength = 64
const defaultAudioCache = new Map<string, Promise<ArrayBuffer>>()

function sourceUrl(element: AcAudioElement | null | undefined): string {
  return element?.currentSrc || element?.src || ''
}

async function fetchAudioData(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url)
  if (!response.ok)
    throw new Error(`Failed to load ${url}: ${response.status}`)
  return response.arrayBuffer()
}

function createDefaultAudioContext(): AudioContext | null {
  const scope = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }
  const AudioContextConstructor = scope.AudioContext ?? scope.webkitAudioContext
  if (!AudioContextConstructor)
    return null

  // `interactive` asks for a short output buffer so button sounds aren't sitting behind a playback queue.
  try {
    return new AudioContextConstructor({ latencyHint: 'interactive' })
  }
  catch {
    return new AudioContextConstructor()
  }
}

/**
 * 合成一声很轻的「嗒」：音高快速下滑的正弦波，短促起音、指数衰减，像水珠落在窗台上。
 */
function playDrip(context: AudioContext, output: AudioNode) {
  const start = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(1500, start)
  oscillator.frequency.exponentialRampToValueAtTime(520, start + 0.07)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.12, start + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16)
  oscillator.connect(gain)
  gain.connect(output)
  oscillator.start(start)
  oscillator.stop(start + 0.18)
  oscillator.onended = () => gain.disconnect()
}

/**
 * 制冷压缩机介入时的低沉嗡鸣（#53）：96 Hz 正弦波轻柔淡入淡出，模拟压缩机启动感。
 */
function playCompressorHum(
  context: AudioContext,
  output: AudioNode,
  register?: (source: AudioScheduledSourceNode, cleanup: () => void) => void,
) {
  if (typeof context.createOscillator !== 'function')
    return
  try {
    const start = context.currentTime
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(96, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.024, start + 0.8)
    gain.gain.setValueAtTime(0.024, start + 2.2)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 3.2)
    oscillator.connect(gain)
    gain.connect(output)
    oscillator.start(start)
    oscillator.stop(start + 3.25)
    if (register)
      register(oscillator, () => gain.disconnect())
    else
      oscillator.onended = () => gain.disconnect()
  }
  catch {
    // 环境不支持时忽略
  }
}

/**
 * 制热初期电阻丝与外壳热胀的轻微「咔哒」声（#53）。
 */
function playThermalTick(
  context: AudioContext,
  output: AudioNode,
  register?: (source: AudioScheduledSourceNode, cleanup: () => void) => void,
) {
  if (typeof context.createOscillator !== 'function')
    return
  try {
    const start = context.currentTime
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(1900, start)
    oscillator.frequency.exponentialRampToValueAtTime(850, start + 0.022)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.045, start + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.03)
    oscillator.connect(gain)
    gain.connect(output)
    oscillator.start(start)
    oscillator.stop(start + 0.035)
    if (register)
      register(oscillator, () => gain.disconnect())
    else
      oscillator.onended = () => gain.disconnect()
  }
  catch {
    // 环境不支持时忽略
  }
}

/**
 * 合成现代变频静音室内机风声（#47）：Paul Kellet 7 阶粉红噪声 + 低通平滑 + 首尾交叉淡化。
 */
function createModernFanBuffer(context: AudioContext): AudioBuffer | undefined {
  if (typeof context.createBuffer !== 'function')
    return undefined
  try {
    const sampleRate = context.sampleRate || 44100
    const durationSec = 4
    const length = Math.max(1024, Math.floor(sampleRate * durationSec))
    const buffer = context.createBuffer(1, length, sampleRate)
    const data = buffer.getChannelData(0)

    let b0 = 0
    let b1 = 0
    let b2 = 0
    let b3 = 0
    let b4 = 0
    let b5 = 0
    let b6 = 0
    let smooth = 0
    let seed = 0x12345678

    for (let i = 0; i < length; i++) {
      // 确定性伪随机，避免噪声起跳不一致
      seed = (seed * 1664525 + 1013904223) | 0
      const white = (seed / 0x80000000)
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.96900 * b2 + white * 0.1538520
      b3 = 0.86650 * b3 + white * 0.3104856
      b4 = 0.55000 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.0168980
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362
      b6 = white * 0.115926
      // 柔和的贯流风轮气流滤波
      smooth = smooth * 0.82 + pink * 0.18
      data[i] = Math.max(-0.8, Math.min(0.8, smooth * 0.045))
    }

    // 首尾交叉淡化，循环无接缝
    const fadeSamples = Math.min(Math.floor(sampleRate * 0.2), Math.floor(length / 4))
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples
      const head = data[i]
      const tail = data[length - fadeSamples + i]
      data[i] = head * t + tail * (1 - t)
    }

    return buffer
  }
  catch {
    return undefined
  }
}

/**
 * 合成现代变频静音室内机启动声（#47）：极轻的继电器吸合声 + 导风板步进电机嗡鸣 + 贯流风轮平滑起转，
 * 完全不依赖外部 mp3 / m4a 文件，尾段 0.45 秒渐隐以便与后续风声无缝衔接。
 */
function createModernStartBuffer(context: AudioContext): AudioBuffer | undefined {
  if (typeof context.createBuffer !== 'function')
    return undefined
  try {
    const sampleRate = context.sampleRate || 44100
    const durationSec = 4.2
    const length = Math.max(1024, Math.floor(sampleRate * durationSec))
    const buffer = context.createBuffer(1, length, sampleRate)
    const data = buffer.getChannelData(0)

    let b0 = 0
    let b1 = 0
    let b2 = 0
    let b3 = 0
    let b4 = 0
    let b5 = 0
    let b6 = 0
    let smooth = 0
    let seed = 0x517CC1B7

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate
      let sample = 0

      // 1. 0–30ms：柔和的继电器吸合「咔嗒」声
      if (t < 0.03) {
        const progress = t / 0.03
        const freq = 1400 - 980 * progress
        const env = Math.sin(Math.PI * Math.min(1, t / 0.004)) * Math.exp(-t * 140)
        sample += Math.sin(2 * Math.PI * freq * t) * 0.04 * env
      }

      // 2. 60ms–1.10s：导风板步进电机轻微低频嗡鸣
      if (t >= 0.06 && t <= 1.1) {
        const local = (t - 0.06) / 1.04
        const motorEnv = Math.sin(Math.PI * local)
        sample += (Math.sin(2 * Math.PI * 185 * t) * 0.75 + Math.sin(2 * Math.PI * 370 * t) * 0.25) * 0.015 * motorEnv
      }

      // 3. 350ms–4.20s：贯流风轮从零加速到稳态风声，末尾 450ms 渐隐衔接 loopFan
      if (t >= 0.35) {
        seed = (seed * 1664525 + 1013904223) | 0
        const white = seed / 0x80000000
        b0 = 0.99886 * b0 + white * 0.0555179
        b1 = 0.99332 * b1 + white * 0.0750759
        b2 = 0.96900 * b2 + white * 0.1538520
        b3 = 0.86650 * b3 + white * 0.3104856
        b4 = 0.55000 * b4 + white * 0.5329522
        b5 = -0.7616 * b5 - white * 0.0168980
        const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362
        b6 = white * 0.115926

        const spinProgress = Math.min(1, (t - 0.35) / 2.6)
        const lpCoeff = 0.04 + 0.14 * spinProgress
        smooth = smooth * (1 - lpCoeff) + pink * lpCoeff

        const rampIn = 0.5 - 0.5 * Math.cos(Math.PI * spinProgress)
        const tailStart = durationSec - 0.45
        const fadeOut = t > tailStart ? Math.max(0, (durationSec - t) / 0.45) : 1
        sample += smooth * 0.045 * rampIn * fadeOut
      }

      data[i] = Math.max(-0.8, Math.min(0.8, sample))
    }

    return buffer
  }
  catch {
    return undefined
  }
}

function filterFrequency(mode: AcMode, standby: boolean): number {
  if (standby)
    return 720
  return mode === 'hot' ? 1150 : 2600
}

/**
 * 样本还没解码出来时的按键声：很短的一声「嘀」，不依赖文件。
 * 每次调用都是新的振荡器，连按不会互相等待。
 */
function playClick(context: AudioContext, output: AudioNode): boolean {
  if (typeof context.createOscillator !== 'function')
    return false

  try {
    const start = context.currentTime
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(2400, start)
    oscillator.frequency.exponentialRampToValueAtTime(1400, start + 0.02)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.15, start + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.045)
    oscillator.connect(gain)
    gain.connect(output)
    oscillator.start(start)
    oscillator.stop(start + 0.05)
    oscillator.onended = () => gain.disconnect()
    return true
  }
  catch {
    return false
  }
}

/**
 * 等功率淡入 / 淡出曲线，噪声类声音交叉淡化时中段不会变小。
 */
function fadeCurve(direction: 'in' | 'out'): Float32Array {
  const curve = new Float32Array(curveLength)
  for (let i = 0; i < curveLength; i++) {
    const phase = (i / (curveLength - 1)) * Math.PI / 2
    curve[i] = direction === 'in' ? Math.sin(phase) : Math.cos(phase)
  }
  return curve
}

function randomBetween(range: readonly [number, number], random: () => number): number {
  return range[0] + (range[1] - range[0]) * random()
}

function playElement(element: AcAudioElement | null | undefined) {
  if (!element)
    return

  element.load()
  // 自动播放策略可能拒绝播放，不影响后续操作
  Promise.resolve(element.play()).catch(() => {})
}

/**
 * 重播一段已经挂在元素上的短音效。
 * `load()` 会丢掉预加载的数据并重新选资源，按键「嘀」声因此会晚一拍。
 */
function replayElement(element: AcAudioElement | null | undefined) {
  if (!element)
    return

  try {
    // 还在响时先停再拉回开头，否则 play() 不会重头播
    if (element.currentTime > 0) {
      element.pause?.()
      element.currentTime = 0
    }
  }
  catch {
    // 元数据还没到；play() 会从头开始
  }
  Promise.resolve(element.play()).catch(() => {})
}

function stopElement(element: AcAudioElement | null | undefined) {
  if (!element)
    return

  if (element.pause)
    element.pause()
  else
    element.load()
}

/**
 * 空调音效：按键「嘀」声、开机启动声与持续的风声。
 *
 * 默认通过 Web Audio API 播放：风声无缝循环，开关机淡入淡出，运行一段时间后
 * 风声变小、并不定时随压缩机发力起伏。环境不支持或音频无法获取时退回
 * `<audio>` 元素。
 *
 * 创建控制器时就会开始下载并解码，此时不会出声。浏览器要等用户手势里
 * `resume()` 之后才允许播放，因此第一次 `beep()` / 开关机仍需发生在点击回调中。
 *
 * @param elements 三个音频元素；Web Audio 会从它们的 `src` 获取音频
 * @param options 声音模式与可替换的环境依赖
 */
export function createAcAudioController(
  elements: AcAudioElements,
  options: CreateAcAudioControllerOptions = {},
): AcAudioController {
  const random = options.random ?? Math.random
  let soundMode: AcSoundMode = options.soundMode ?? 'normal'
  let fanSpeed: AcFanSpeed = options.fanSpeed ?? 'auto'
  let mode: AcMode = options.mode ?? 'cold'
  let standby = options.standby ?? false
  let soundProfile: AcSoundProfile = options.soundProfile ?? 'classic'
  /** 开机后风声循环已经接上（启动声结束） */
  let fanRunning = false
  /** 每次重启「达标 / 发力」循环自增，丢弃旧循环的回调 */
  let fanCycle = 0
  /** 每次切换模式、待机或开关机自增，丢弃并停掉旧的模式提示音 */
  let cueCycle = 0
  /** undefined：尚未尝试；null：不可用 */
  let engine: WebEngine | null | undefined
  let run: WebRun | undefined
  /** 每次开关机自增，丢弃过期的异步回调 */
  let session = 0
  const timers = new Set<Timer>()
  /** 同一地址只拉取一次；decodeAudioData 会拆掉传入的 buffer，所以每次给它一份拷贝 */
  const audioCache = options.loadAudioData ? new Map<string, Promise<ArrayBuffer>>() : defaultAudioCache
  /** 第一次按下时提前 resume，等 click 里真正 beep 时设备已经醒了 */
  let stopUnlock: (() => void) | undefined

  /** `<audio>` 播放时的风声相对音量 */
  let fallbackFanLevel = 1
  let fallbackTween: ReturnType<typeof setInterval> | undefined
  let fallbackActive = false

  function later(callback: () => void, delayMs: number) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      callback()
    }, delayMs)
    timers.add(timer)
  }

  function clearTimers() {
    timers.forEach(timer => clearTimeout(timer))
    timers.clear()
  }

  function volume() {
    return acSoundVolumes[soundMode]
  }

  function applyElementVolume(element: AcAudioElement | null | undefined, level = 1) {
    if (!element)
      return

    if (element.volume !== undefined)
      element.volume = Math.min(1, Math.max(0, volume() * level))
    // iOS 上 volume 只读，静音需要 muted
    if (element.muted !== undefined)
      element.muted = soundMode === 'mute'
  }

  function cancelFallbackTween() {
    if (fallbackTween)
      clearInterval(fallbackTween)
    fallbackTween = undefined
  }

  function tweenFallbackFan(target: number, durationMs: number, onDone?: () => void) {
    cancelFallbackTween()

    const from = fallbackFanLevel
    const steps = Math.max(1, Math.round(durationMs / fallbackTweenStepMs))
    let step = 0
    fallbackTween = setInterval(() => {
      step++
      fallbackFanLevel = from + (target - from) * (step / steps)
      applyElementVolume(elements.work, fallbackFanLevel)
      if (step >= steps) {
        cancelFallbackTween()
        onDone?.()
      }
    }, fallbackTweenStepMs)
  }

  function ensureEngine(): WebEngine | null {
    if (engine !== undefined)
      return engine

    engine = createEngine()
    if (engine)
      stopUnlock = armGestureUnlock()
    return engine
  }

  /** 手势里唤醒音频设备。已经在跑时什么都不做。 */
  function unlockPlayback() {
    const web = ensureEngine()
    if (web)
      resume(web)
  }

  function loadCached(url: string): Promise<ArrayBuffer> {
    let pending = audioCache.get(url)
    if (!pending) {
      const load = options.loadAudioData ?? fetchAudioData
      // 立刻发起请求，不要再等一个微任务；同一次点击里的 beep 至少已经在拉文件了
      pending = new Promise<ArrayBuffer>((resolve, reject) => {
        try {
          resolve(load(url))
        }
        catch (error) {
          reject(error)
        }
      }).catch((error: unknown) => {
        audioCache.delete(url)
        throw error
      })
      audioCache.set(url, pending)
    }
    return pending.then(data => data.slice(0))
  }

  function createEngine(): WebEngine | null {
    if (options.webAudio === false)
      return null

    try {
      const context = (options.createAudioContext ?? createDefaultAudioContext)()
      if (!context)
        return null

      const master = context.createGain()
      master.gain.value = volume()
      master.connect(context.destination)

      const buffers: WebEngine['buffers'] = {}
      const decode = async (name: SoundName) => {
        const url = sourceUrl(elements[name])
        if (!url || buffers[name])
          return
        try {
          buffers[name] = await context.decodeAudioData(await loadCached(url))
        }
        catch {
          // 跨域无 CORS、格式不支持等：该音效改用 <audio> 播放
        }
      }
      // 三份一起下。beep() 只看 buffers.beep，不等风声解码结束。
      const modernStart = createModernStartBuffer(context)
      const modernWork = createModernFanBuffer(context)
      const decodeDone = Promise.all((['beep', 'start', 'work'] as const).map(decode)).then(() => {})

      return { context, master, buffers, modernStart, modernWork, decodeDone }
    }
    catch {
      return null
    }
  }

  function resume(web: WebEngine) {
    if (web.context.state === 'suspended')
      Promise.resolve(web.context.resume()).catch(() => {})
  }

  /**
   * pointerdown / keydown 比 click 更早，也比温度键的按下回调更早（捕获阶段）。
   * 监听一直留着：手机切走再回来时上下文会重新被挂起。
   */
  function armGestureUnlock(): () => void {
    if (typeof document === 'undefined')
      return () => {}

    const onGesture = () => {
      unlockPlayback()
    }
    document.addEventListener('pointerdown', onGesture, true)
    document.addEventListener('keydown', onGesture, true)
    return () => {
      document.removeEventListener('pointerdown', onGesture, true)
      document.removeEventListener('keydown', onGesture, true)
    }
  }

  function isProfileReady(web: WebEngine, withStart: boolean): boolean {
    if (soundProfile === 'modern')
      return Boolean(web.modernWork && (!withStart || web.modernStart))
    return Boolean(web.buffers.work && (!withStart || web.buffers.start))
  }

  function waitReady(web: WebEngine, withStart = true): Promise<boolean> {
    if (isProfileReady(web, withStart))
      return Promise.resolve(true)
    return Promise.race([
      web.decodeDone.then(() => isProfileReady(web, withStart)),
      new Promise<boolean>(resolve => setTimeout(resolve, readyTimeoutMs, false)),
    ])
  }

  function playBuffer(web: WebEngine, buffer: AudioBuffer, destination: AudioNode, when: number) {
    const source = web.context.createBufferSource()
    source.buffer = buffer
    source.connect(destination)
    source.start(when)
    return source
  }

  function track(target: WebRun, source: AudioScheduledSourceNode, cleanup?: () => void) {
    target.sources.add(source)
    source.onended = () => {
      target.sources.delete(source)
      target.cueSources.delete(source)
      source.disconnect?.()
      cleanup?.()
    }
  }

  /**
   * 排一段风声，并在它结束前交叉淡化接上下一段。
   */
  function loopFan(web: WebEngine, target: WebRun, when: number) {
    const buffer = soundProfile === 'modern' && web.modernWork ? web.modernWork : web.buffers.work
    if (!buffer)
      return
    const crossfade = Math.min(soundTimings.loopCrossfadeMs / 1000, buffer.duration / 2)
    const gain = web.context.createGain()
    gain.gain.value = 0
    gain.gain.setValueCurveAtTime(fadeCurve('in'), when, crossfade)
    gain.gain.setValueCurveAtTime(fadeCurve('out'), when + buffer.duration - crossfade, crossfade)
    gain.connect(target.fan)

    const source = playBuffer(web, buffer, gain, when)
    source.stop(when + buffer.duration)
    track(target, source, () => gain.disconnect())

    const next = when + buffer.duration - crossfade
    later(() => {
      if (run === target)
        loopFan(web, target, next)
    }, Math.max(0, (next - web.context.currentTime - 1) * 1000))
  }

  function setFanLevel(level: number, rampMs: number) {
    if (run && engine) {
      const gain = run.fan.gain
      const now = engine.context.currentTime
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(gain.value, now)
      gain.linearRampToValueAtTime(level, now + rampMs / 1000)
    }
    else {
      tweenFallbackFan(level, rampMs)
    }
  }

  /** 风声循环刚接上时的音量：待机为最轻送风，自动风速从满音量开始，固定风速保持各自的音量。 */
  function initialFanLevel() {
    if (standby)
      return soundTimings.standbyLevel
    return fanSpeed === 'auto' ? 1 : acFanSoundLevels[fanSpeed]
  }

  function cancelModeCues(target?: WebRun) {
    cueCycle++
    if (!target)
      return
    target.cueSources.forEach((source) => {
      try {
        source.stop()
      }
      catch {
        // 已停止的音源
      }
    })
    target.cueSources.clear()
  }

  function playModeCue(web: WebEngine, target: WebRun) {
    cancelModeCues(target)
    if (standby || soundMode !== 'normal' || web.context.state !== 'running')
      return
    const cycle = cueCycle
    const registerCue = (source: AudioScheduledSourceNode, cleanup: () => void) => {
      target.cueSources.add(source)
      track(target, source, cleanup)
    }
    if (mode === 'cold') {
      playCompressorHum(web.context, target.output, registerCue)
    }
    else {
      playThermalTick(web.context, target.output, registerCue)
      later(() => {
        if (cycle === cueCycle && run === target && !standby && mode === 'hot' && soundMode === 'normal' && web.context.state === 'running')
          playThermalTick(web.context, target.output, registerCue)
      }, 6000)
    }
  }

  /**
   * 自动风速：室温达标后风声变小；之后不定时随压缩机发力变大，再回落。
   * 固定风速与待机送风不走这个循环。
   */
  function startFanCycle() {
    fanRunning = true
    const cycle = ++fanCycle
    if (standby || fanSpeed !== 'auto')
      return
    const current = () => cycle === fanCycle && fanSpeed === 'auto' && !standby
    const quiet = () => {
      later(() => {
        if (!current())
          return
        setFanLevel(soundTimings.surgeLevel, soundTimings.surgeRampMs)
        later(() => {
          if (!current())
            return
          setFanLevel(soundTimings.settleLevel, soundTimings.surgeRampMs)
          quiet()
        }, randomBetween(soundTimings.surgeDurationMs, random))
      }, randomBetween(soundTimings.quietDurationMs, random))
    }

    later(() => {
      if (!current())
        return
      setFanLevel(soundTimings.settleLevel, soundTimings.settleRampMs)
      quiet()
    }, soundTimings.settleAfterMs)
  }

  function startWeb(web: WebEngine, withStart = true) {
    const output = web.context.createGain()
    output.connect(web.master)
    const fan = web.context.createGain()
    fan.gain.value = initialFanLevel()
    let filter: BiquadFilterNode | undefined
    if (typeof web.context.createBiquadFilter === 'function') {
      filter = web.context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = filterFrequency(mode, standby)
      fan.connect(filter)
      filter.connect(output)
    }
    else {
      fan.connect(output)
    }
    const target: WebRun = { output, fan, filter, sources: new Set(), cueSources: new Set() }
    run = target

    const now = web.context.currentTime
    const useModern = soundProfile === 'modern' && Boolean(web.modernWork)
    const startBuffer = useModern ? web.modernStart : web.buffers.start
    const delayMs = useModern ? soundTimings.modernStartDelayMs : soundTimings.startDelayMs
    if (withStart && startBuffer) {
      track(target, playBuffer(web, startBuffer, output, now))
      loopFan(web, target, now + delayMs / 1000)
      later(() => {
        if (run !== target)
          return
        startFanCycle()
        playModeCue(web, target)
      }, delayMs)
    }
    else {
      loopFan(web, target, now)
      startFanCycle()
    }
  }

  function stopWeb(fadeMs: number) {
    const target = run
    run = undefined
    if (!target || !engine)
      return

    const now = engine.context.currentTime
    const end = now + fadeMs / 1000
    const gain = target.output.gain
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(gain.value, now)
    gain.linearRampToValueAtTime(0, end)
    target.sources.forEach((source) => {
      try {
        source.stop(end)
      }
      catch {
        // 已停止的音源
      }
    })
    setTimeout(() => target.output.disconnect(), fadeMs + 100)
  }

  function startFallback(withStart = true) {
    fallbackActive = true
    const { start, work } = elements
    stopElement(work)

    const beginWork = () => {
      if (!work)
        return
      fallbackFanLevel = 0
      applyElementVolume(work, 0)
      if (work.loop !== undefined)
        work.loop = true
      playElement(work)
      tweenFallbackFan(initialFanLevel(), soundTimings.loopCrossfadeMs)
      startFanCycle()
    }

    if (!withStart) {
      beginWork()
      return
    }

    applyElementVolume(start)
    playElement(start)
    later(beginWork, soundTimings.startDelayMs)
  }

  function stopFallback(fadeMs: number) {
    stopElement(elements.start)
    if (fadeMs > 0)
      tweenFallbackFan(0, fadeMs, () => stopElement(elements.work))
    else
      stopElement(elements.work)
  }

  function powerOn(withStart = true) {
    const id = ++session
    fanRunning = false
    fallbackActive = false
    fanCycle++
    cueCycle++
    clearTimers()
    // 上次关机的淡出若还没结束，别让它停掉这次的风声
    cancelFallbackTween()
    stopWeb(0)
    stopFallback(0)

    const web = ensureEngine()
    if (!web) {
      startFallback(withStart)
      return
    }

    resume(web)
    void waitReady(web, withStart).then((ok) => {
      if (id !== session)
        return
      if (ok)
        startWeb(web, withStart)
      else
        startFallback(withStart)
    })
  }

  function powerOff() {
    session++
    fanRunning = false
    fallbackActive = false
    fanCycle++
    cueCycle++
    clearTimers()
    stopWeb(soundTimings.stopFadeMs)
    stopFallback(soundTimings.stopFadeMs)
  }

  // 提前解码。上下文若被自动播放策略挂起，要等手势里的 resume 才会出声。
  if (options.webAudio !== false)
    ensureEngine()

  return {
    unlock() {
      unlockPlayback()
    },
    beep() {
      if (soundMode === 'mute')
        return

      const web = ensureEngine()
      if (web) {
        resume(web)
        // 每个按键一个新的 BufferSource，共用同一份解码结果，连按互不等待
        if (web.buffers.beep) {
          const source = playBuffer(web, web.buffers.beep, web.master, web.context.currentTime)
          source.onended = () => {
            try {
              source.disconnect()
            }
            catch {
              // 已经断开
            }
          }
          return
        }
        // 样本还在解码，或解码失败：合成一声，不走 <audio>
        if (playClick(web.context, web.master))
          return
      }

      // 没有 Web Audio 时才用元素里已经预加载的数据，不要 load() 重新拉文件
      applyElementVolume(elements.beep)
      replayElement(elements.beep)
    },
    drip() {
      // 只在标准声音下响；睡眠和静音时安安静静
      if (soundMode !== 'normal')
        return
      const web = ensureEngine()
      // 挂起时不要把水滴排进时间线，否则第一次 resume 会把积攒的滴水一次放出来
      if (!web || web.context.state !== 'running' || typeof web.context.createOscillator !== 'function')
        return
      playDrip(web.context, web.master)
    },
    toggleStatusAudio(previousStatus: boolean) {
      if (previousStatus)
        powerOff()
      else
        powerOn()
    },
    resumeFan() {
      powerOn(false)
    },
    setSoundMode(mode: AcSoundMode) {
      soundMode = mode
      if (engine)
        engine.master.gain.setTargetAtTime(volume(), engine.context.currentTime, 0.08)

      applyElementVolume(elements.beep)
      applyElementVolume(elements.start)
      applyElementVolume(elements.work, fallbackFanLevel)
    },
    setFanSpeed(fan: AcFanSpeed) {
      if (fan === fanSpeed)
        return
      fanSpeed = fan
      // Before the fan loop starts, it simply begins at the new level.
      if (!fanRunning) {
        if (run)
          run.fan.gain.value = initialFanLevel()
        return
      }
      if (fan === 'auto') {
        // Back to automatic: blow strongly, then settle as usual.
        if (!standby)
          setFanLevel(1, soundTimings.loopCrossfadeMs)
        startFanCycle()
      }
      else {
        fanCycle++
        if (!standby)
          setFanLevel(acFanSoundLevels[fan], soundTimings.loopCrossfadeMs)
      }
    },
    setMode(nextMode: AcMode) {
      if (nextMode === mode)
        return
      mode = nextMode
      if (run?.filter && engine)
        run.filter.frequency.setTargetAtTime(filterFrequency(mode, standby), engine.context.currentTime, 0.15)
      if (fanRunning && run && engine && !standby)
        playModeCue(engine, run)
      else
        cancelModeCues(run)
    },
    setStandby(nextStandby: boolean) {
      if (nextStandby === standby)
        return
      standby = nextStandby
      if (run?.filter && engine)
        run.filter.frequency.setTargetAtTime(filterFrequency(mode, standby), engine.context.currentTime, 0.25)
      if (!fanRunning) {
        cancelModeCues(run)
        if (run)
          run.fan.gain.value = initialFanLevel()
        return
      }
      if (standby) {
        fanCycle++
        cancelModeCues(run)
        setFanLevel(soundTimings.standbyLevel, soundTimings.loopCrossfadeMs)
      }
      else {
        setFanLevel(initialFanLevel(), soundTimings.loopCrossfadeMs)
        if (run && engine)
          playModeCue(engine, run)
        if (fanSpeed === 'auto')
          startFanCycle()
      }
    },
    setSoundProfile(profile: AcSoundProfile) {
      if (profile === soundProfile)
        return
      soundProfile = profile
      // 正在运行（包括经典解码失败回退期切到现代静音）平滑重连
      if (run || fanRunning || fallbackActive)
        powerOn(false)
    },
    dispose() {
      session++
      cueCycle++
      fallbackActive = false
      clearTimers()
      cancelFallbackTween()
      stopWeb(0)
      stopFallback(0)
      stopUnlock?.()
      stopUnlock = undefined
      if (engine && !options.createAudioContext)
        Promise.resolve(engine.context.close()).catch(() => {})
      engine = null
    },
  }
}
