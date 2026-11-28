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
  /** 外部 `<audio src>` 解码后的缓存（仅在显式提供元素 `src` 时使用） */
  buffers: Partial<Record<SoundName, AudioBuffer>>
  /** 合成的立体声稳态风声与机械启动声（按风声风格按需生成并缓存） */
  synthStart: Partial<Record<AcSoundProfile, AudioBuffer>>
  synthWork: Partial<Record<AcSoundProfile, AudioBuffer>>
  /** 是否有显式传入外部风声资源地址（有则允许经典模式走外部解码） */
  hasExternalWork: boolean
  /** 全部外部资源尝试解码完成 */
  decodeDone: Promise<void>
}

/**
 * 一次开机用到的节点：关机或切换风声风格时整体淡出再断开。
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

interface PinkNoiseState {
  seed: number
  b0: number
  b1: number
  b2: number
  b3: number
  b4: number
  b5: number
  b6: number
  brown: number
  hpPrevIn: number
  hpPrevOut: number
  lp1: number
  lp2: number
  bodyHigh: number
  bodyLow: number
}

function createPinkNoiseState(seed: number): PinkNoiseState {
  return {
    seed,
    b0: 0,
    b1: 0,
    b2: 0,
    b3: 0,
    b4: 0,
    b5: 0,
    b6: 0,
    brown: 0,
    hpPrevIn: 0,
    hpPrevOut: 0,
    lp1: 0,
    lp2: 0,
    bodyHigh: 0,
    bodyLow: 0,
  }
}

function lpAlpha(cutoffHz: number, sampleRate: number): number {
  return 1 - Math.exp((-2 * Math.PI * cutoffHz) / sampleRate)
}

function nextShapedAirSample(
  state: PinkNoiseState,
  config: {
    hpR: number
    lpAlpha: number
    brownAlpha: number
    bodyHighAlpha: number
    bodyLowAlpha: number
    bodyGain: number
  },
): number {
  state.seed = (state.seed * 1664525 + 1013904223) | 0
  const white = state.seed / 0x80000000

  state.b0 = 0.99886 * state.b0 + white * 0.0555179
  state.b1 = 0.99332 * state.b1 + white * 0.0750759
  state.b2 = 0.96900 * state.b2 + white * 0.1538520
  state.b3 = 0.86650 * state.b3 + white * 0.3104856
  state.b4 = 0.55000 * state.b4 + white * 0.5329522
  state.b5 = -0.7616 * state.b5 - white * 0.0168980
  const pink = state.b0 + state.b1 + state.b2 + state.b3 + state.b4 + state.b5 + state.b6 + white * 0.5362
  state.b6 = white * 0.115926

  // 叠加柔和的褐噪声（Brown/Red noise）让气流感更厚实温润
  state.brown = state.brown * (1 - config.brownAlpha) + white * config.brownAlpha
  const blended = pink * 0.68 + state.brown * 1.15

  // 1 阶高通去除 55 Hz 以下无用超低频浑浊
  const hpOut = config.hpR * (state.hpPrevOut + blended - state.hpPrevIn)
  state.hpPrevIn = blended
  state.hpPrevOut = hpOut

  // 双级级联低通（-12 dB/oct）彻底抹平刺耳高频嘶声
  state.lp1 += config.lpAlpha * (hpOut - state.lp1)
  state.lp2 += config.lpAlpha * (state.lp1 - state.lp2)

  // 带限风道 / 机身腔体共鸣音染
  state.bodyHigh += config.bodyHighAlpha * (hpOut - state.bodyHigh)
  state.bodyLow += config.bodyLowAlpha * (hpOut - state.bodyLow)
  const body = state.bodyHigh - state.bodyLow

  return state.lp2 + body * config.bodyGain
}

/**
 * 合成温润、无明显周期感的立体声空调稳态风声：
 * - 10 秒立体声（支持 2 声道时输出立体声，降级 mock 时支持单声道）
 * - Paul Kellet 7 阶粉红噪声 + 温润褐噪声 + 55Hz 高通 + 双级低通 + 风道腔体成型
 * - 等功率重叠相加（Equal-Power Overlap-Add）头尾无缝拼接 + 整数周期微弱立体声呼吸感
 */
function createAirflowBuffer(context: AudioContext, profile: AcSoundProfile): AudioBuffer | undefined {
  if (typeof context.createBuffer !== 'function')
    return undefined
  try {
    const sampleRate = context.sampleRate || 44100
    const durationSec = 10
    const length = Math.max(1024, Math.floor(sampleRate * durationSec))
    let buffer: AudioBuffer
    try {
      buffer = context.createBuffer(2, length, sampleRate)
    }
    catch {
      buffer = context.createBuffer(1, length, sampleRate)
    }
    const channels = Math.max(1, Math.min(2, buffer.numberOfChannels || 1))
    const isModern = profile === 'modern'

    const filterConfig = {
      hpR: Math.exp((-2 * Math.PI * 55) / sampleRate),
      lpAlpha: lpAlpha(isModern ? 780 : 1450, sampleRate),
      brownAlpha: lpAlpha(140, sampleRate),
      bodyHighAlpha: lpAlpha(isModern ? 320 : 760, sampleRate),
      bodyLowAlpha: lpAlpha(isModern ? 120 : 300, sampleRate),
      bodyGain: isModern ? 0.28 : 0.32,
    }

    const mid = createPinkNoiseState(isModern ? 0x12345678 : 0x2468ACE1)
    const sideL = createPinkNoiseState(isModern ? 0x9E3779B9 : 0x517CC1B7)
    const sideR = createPinkNoiseState(isModern ? 0xA5A5F0F0 : 0x7F4A7C15)

    // 先预热滤波器 0.25 秒，消除初始瞬态响应
    const warmSamples = Math.min(length, Math.floor(sampleRate * 0.25))
    for (let i = 0; i < warmSamples; i++) {
      nextShapedAirSample(mid, filterConfig)
      nextShapedAirSample(sideL, filterConfig)
      if (channels > 1)
        nextShapedAirSample(sideR, filterConfig)
    }

    const fadeSamples = Math.min(Math.floor(sampleRate * 0.6), Math.floor(length / 4))
    const rawLength = length + fadeSamples
    const rawChannels = Array.from({ length: channels }, () => new Float32Array(rawLength))
    const midWeight = isModern ? 0.62 : 0.78
    const sideWeight = isModern ? 0.56 : 0.36

    for (let i = 0; i < rawLength; i++) {
      const m = nextShapedAirSample(mid, filterConfig)
      const sL = nextShapedAirSample(sideL, filterConfig)
      rawChannels[0][i] = m * midWeight + sL * sideWeight
      if (channels > 1) {
        const sR = nextShapedAirSample(sideR, filterConfig)
        rawChannels[1][i] = m * midWeight + sR * sideWeight
      }
    }

    // 等功率重叠相加：尾段与头段按 sin/cos 权重叠加，保证环回零接缝且 RMS 能量恒定
    for (let c = 0; c < channels; c++) {
      const ch = rawChannels[c]
      for (let i = 0; i < fadeSamples; i++) {
        const phase = (i / fadeSamples) * (Math.PI / 2)
        ch[i] = ch[i] * Math.sin(phase) + ch[length + i] * Math.cos(phase)
      }
    }

    const gainScale = isModern ? 0.042 : 0.068
    for (let c = 0; c < channels; c++) {
      const ch = rawChannels[c]
      const target = buffer.getChannelData(c)
      const writableLength = Math.min(length, target.length)
      const breathOffset = c === 0 ? 0 : Math.PI / 2
      for (let i = 0; i < writableLength; i++) {
        const progress = i / length
        // 0.1 Hz 与 0.2 Hz 在 10 秒内恰好整数周期，左右声道正交错位带来自然微风呼吸感
        const breath = 1
          + 0.025 * Math.sin(2 * Math.PI * progress + breathOffset)
          + 0.012 * Math.sin(4 * Math.PI * progress + 0.6 + breathOffset * 1.4)

        let sample = ch[i] * gainScale * breath
        if (!isModern) {
          // 经典老空调柔和压缩机嗡鸣（10 秒内 50/100/150 Hz 精确整数周期，零相位跳变）
          const humPhase = 2 * Math.PI * 50 * durationSec * progress
          sample += Math.sin(humPhase) * 0.007
            + Math.sin(humPhase * 2 + 0.4) * 0.0045
            + Math.sin(humPhase * 3 + 1.1) * 0.0018
        }
        target[i] = 0.85 * Math.tanh(sample / 0.85)
      }
    }

    return buffer
  }
  catch {
    return undefined
  }
}

/**
 * 合成空调开机瞬态机械声（继电器吸合 + 导风板步进电机 + 经典模式压缩机爬升），
 * 与底层渐起的稳态风声并行播放，避免启动尾段与稳态风声之间出现断层或重叠接缝。
 */
function createStartupMechBuffer(context: AudioContext, profile: AcSoundProfile): AudioBuffer | undefined {
  if (typeof context.createBuffer !== 'function')
    return undefined
  try {
    const sampleRate = context.sampleRate || 44100
    const isModern = profile === 'modern'
    const durationSec = isModern ? 1.25 : 3.2
    const length = Math.max(1024, Math.floor(sampleRate * durationSec))
    const buffer = context.createBuffer(1, length, sampleRate)
    const data = buffer.getChannelData(0)
    const writableLength = Math.min(length, data.length)

    let compPhase = 0
    for (let i = 0; i < writableLength; i++) {
      const t = i / sampleRate
      let sample = 0

      // 1. 柔和继电器吸合「咔嗒」声
      const clickDur = isModern ? 0.024 : 0.032
      if (t < clickDur) {
        const progress = t / clickDur
        const freq = (isModern ? 1350 : 1550) - (isModern ? 830 : 1130) * progress
        const env = Math.sin(Math.PI * Math.min(1, t / 0.004)) * Math.exp(-t * (isModern ? 155 : 135))
        sample += Math.sin(2 * Math.PI * freq * t) * (isModern ? 0.032 : 0.042) * env
      }

      // 2. 导风板步进电机轻微扫动声
      const motorStart = isModern ? 0.05 : 0.06
      const motorEnd = isModern ? 1.15 : 1.1
      if (t >= motorStart && t <= motorEnd) {
        const local = (t - motorStart) / (motorEnd - motorStart)
        const motorEnv = Math.sin(Math.PI * local)
        const baseFreq = isModern ? 175 : 185
        sample += (Math.sin(2 * Math.PI * baseFreq * t) * 0.78 + Math.sin(2 * Math.PI * baseFreq * 2 * t) * 0.22)
          * (isModern ? 0.013 : 0.016)
          * motorEnv
      }

      // 3. 经典模式压缩机平滑爬升嗡鸣，尾段优雅淡出融入稳态风声
      if (!isModern && t >= 0.3 && t <= 3.1) {
        const local = t - 0.3
        const spin = Math.min(1, local / 1.6)
        const freq = 64 + 36 * (0.5 - 0.5 * Math.cos(Math.PI * spin))
        compPhase += (2 * Math.PI * freq) / sampleRate
        const rampIn = local < 1.0 ? 0.5 - 0.5 * Math.cos(Math.PI * local) : 1
        const fadeOut = t > 2.1 ? 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (t - 2.1) / 1.0)) : 1
        sample += (Math.sin(compPhase) * 0.7 + Math.sin(compPhase * 2 + 0.4) * 0.3) * 0.022 * rampIn * fadeOut
      }

      data[i] = 0.85 * Math.tanh(sample / 0.85)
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
 * 柔和清脆的空调蜂鸣器按键「嘀」声：单正弦波 2400 Hz 稳定音高 + 柔和包络，不刺耳不下滑。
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
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.11, start + 0.004)
    gain.gain.setValueAtTime(0.11, start + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.095)
    oscillator.connect(gain)
    gain.connect(output)
    oscillator.start(start)
    oscillator.stop(start + 0.1)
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
  elements: AcAudioElements = {},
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

  function ensureSynthProfile(web: WebEngine, profile: AcSoundProfile): boolean {
    if (!web.synthWork[profile])
      web.synthWork[profile] = createAirflowBuffer(web.context, profile)
    if (!web.synthStart[profile])
      web.synthStart[profile] = createStartupMechBuffer(web.context, profile)
    return Boolean(web.synthWork[profile])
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
      const synthStart: WebEngine['synthStart'] = {}
      const synthWork: WebEngine['synthWork'] = {}
      const decode = async (name: SoundName) => {
        const url = sourceUrl(elements[name])
        if (!url || buffers[name])
          return
        try {
          buffers[name] = await context.decodeAudioData(await loadCached(url))
        }
        catch {
          // 跨域无 CORS、格式不支持等：经典外部资源不可用时回退至代码合成或 <audio>
        }
      }
      const urls = (['beep', 'start', 'work'] as const).filter(name => Boolean(sourceUrl(elements[name])))
      const hasExternalWork = Boolean(sourceUrl(elements.work))
      const web: WebEngine = { context, master, buffers, synthStart, synthWork, hasExternalWork, decodeDone: Promise.resolve() }
      ensureSynthProfile(web, soundProfile)
      if (urls.length > 0)
        web.decodeDone = Promise.all(urls.map(decode)).then(() => {})

      return web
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

  function shouldUseExternalClassic(web: WebEngine, withStart = false): boolean {
    return soundProfile === 'classic'
      && web.hasExternalWork
      && Boolean(web.buffers.work && (!withStart || web.buffers.start))
  }

  function isProfileReady(web: WebEngine, withStart: boolean, allowSynthAfterDecode = false): boolean {
    if (soundProfile === 'modern')
      return ensureSynthProfile(web, 'modern') && (!withStart || Boolean(web.synthStart.modern))
    if (shouldUseExternalClassic(web, withStart))
      return true
    if (!web.hasExternalWork || allowSynthAfterDecode)
      return ensureSynthProfile(web, 'classic') && (!withStart || Boolean(web.synthStart.classic))
    return false
  }

  function waitReady(web: WebEngine, withStart = true): Promise<boolean> {
    if (isProfileReady(web, withStart))
      return Promise.resolve(true)
    return Promise.race([
      web.decodeDone.then(() => isProfileReady(web, withStart, true)),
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
   * 排一段外部风声，并在它结束前交叉淡化接上下一段。
   */
  function loopFan(web: WebEngine, target: WebRun, when: number) {
    const buffer = web.buffers.work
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

  function startWeb(web: WebEngine, withStart = true, fadeInMs = 300) {
    const output = web.context.createGain()
    output.connect(web.master)
    const fan = web.context.createGain()
    fan.gain.value = initialFanLevel()
    let filter: BiquadFilterNode | undefined
    if (typeof web.context.createBiquadFilter === 'function') {
      filter = web.context.createBiquadFilter()
      filter.type = 'lowpass'
      if ('Q' in filter && filter.Q)
        filter.Q.value = 0.65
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
    if (!shouldUseExternalClassic(web, withStart) && ensureSynthProfile(web, soundProfile)) {
      const synthWork = web.synthWork[soundProfile]
      if (synthWork) {
        const synthStart = web.synthStart[soundProfile]
        const isModern = soundProfile === 'modern'
        if (withStart && synthStart)
          track(target, playBuffer(web, synthStart, output, now))

        const spinGain = web.context.createGain()
        spinGain.connect(fan)
        const source = web.context.createBufferSource()
        source.buffer = synthWork
        source.loop = true
        source.connect(spinGain)
        track(target, source, () => spinGain.disconnect())

        if (withStart) {
          const spinStart = now + (isModern ? 0.18 : 0.3)
          const spinDuration = isModern ? 2.4 : 3.0
          spinGain.gain.setValueAtTime(0, now)
          if (spinGain.gain.setValueCurveAtTime)
            spinGain.gain.setValueCurveAtTime(fadeCurve('in'), spinStart, spinDuration)
          else
            spinGain.gain.linearRampToValueAtTime(1, spinStart + spinDuration)

          if (filter?.frequency.exponentialRampToValueAtTime) {
            const targetCutoff = filterFrequency(mode, standby)
            filter.frequency.setValueAtTime(Math.min(280, targetCutoff), now)
            filter.frequency.exponentialRampToValueAtTime(targetCutoff, spinStart + spinDuration * 0.85)
          }

          source.start(spinStart)
          const delayMs = isModern ? soundTimings.modernStartDelayMs : soundTimings.classicStartDelayMs
          later(() => {
            if (run !== target)
              return
            startFanCycle()
            playModeCue(web, target)
          }, delayMs)
        }
        else {
          const rampSec = Math.max(0.05, fadeInMs / 1000)
          spinGain.gain.setValueAtTime(0, now)
          if (spinGain.gain.setValueCurveAtTime)
            spinGain.gain.setValueCurveAtTime(fadeCurve('in'), now, rampSec)
          else
            spinGain.gain.linearRampToValueAtTime(1, now + rampSec)
          source.start(now)
          startFanCycle()
        }
        return
      }
    }

    const startBuffer = web.buffers.start
    const delayMs = soundTimings.startDelayMs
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
    if (fadeMs > 0 && target.filter)
      target.filter.frequency.setTargetAtTime(220, now, (fadeMs / 1000) * 0.35)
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

  function powerOn(withStart = true, fadeMs = 0) {
    const id = ++session
    fanRunning = false
    fallbackActive = false
    fanCycle++
    cueCycle++
    clearTimers()
    // 上次关机的淡出若还没结束，别让它停掉这次的风声
    cancelFallbackTween()
    stopWeb(fadeMs)
    stopFallback(fadeMs)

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
        startWeb(web, withStart, fadeMs > 0 ? fadeMs : undefined)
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
      // Before the fan loop settles, glide smoothly to the newly selected fan level.
      if (!fanRunning) {
        if (run && engine)
          run.fan.gain.setTargetAtTime(initialFanLevel(), engine.context.currentTime, 0.12)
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
        if (run && engine)
          run.fan.gain.setTargetAtTime(initialFanLevel(), engine.context.currentTime, 0.12)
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
      // 正在运行（或处于回退期）时交叉淡化重连，切换无断层
      if (run || fanRunning || fallbackActive)
        powerOn(false, soundTimings.profileCrossfadeMs)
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
