import type {
  AcAction,
  AcChangeEvent,
  AcFanSpeed,
  AcLimits,
  AcMode,
  AcState,
  AcStoreListener,
  AirConditionerStore,
  CreateAirConditionerStoreOptions,
} from './types'
import type { AcRemoteCommand } from './ui'
import { getAcCondensationStyle } from './condensation'
import { acModeLabels, defaultAcLimits, defaultAcState } from './constants'
import { bindAcPressRepeat } from './press'
import { createAirConditionerStore } from './store'
import { getAcRemoteText } from './ui'

/**
 * Headless 层：不带任何视觉，只把 `AcState` 变成可以直接铺到元素上的属性，
 * 再把遥控器指令接回 store。React / Vue / Svelte / Solid 或 AI 生成的皮肤都能自带外观，
 * 同时共用同一套 16–31 °C 温控、分模式记温、冷雾 / 滴水、扫风与无障碍语义。
 */

export type AcHeadlessLocale = 'zh' | 'en'

export interface AcHeadlessOptions extends CreateAirConditionerStoreOptions {
  /** 读屏文案语言，默认 `zh` */
  locale?: AcHeadlessLocale
}

type AcHeadlessState = Pick<AcState, 'status' | 'mode' | 'temperature' | 'sound' | 'swing'> & { fan?: AcFanSpeed }

const enLabels = {
  running: 'Running',
  standby: 'Standby',
  on: 'On',
  off: 'Off',
  power: 'Power',
  swing: 'Swing',
  sound: 'Sound',
  fan: 'Fan',
  raise: 'Raise temperature',
  lower: 'Lower temperature',
  modes: { cold: 'Cool', hot: 'Heat' } satisfies Record<AcMode, string>,
  sounds: { normal: 'Normal', sleep: 'Sleep', mute: 'Mute' } satisfies Record<AcState['sound'], string>,
  fans: { auto: 'Auto', low: 'Low', medium: 'Medium', high: 'High' } satisfies Record<AcFanSpeed, string>,
}

/** 风速对应的出风节奏（`--acw-wind-pace`，越小越快）与强度（`--acw-wind-strength`，0–1） */
const windByFan: Record<AcFanSpeed, { pace: number, strength: number }> = {
  auto: { pace: 1, strength: 1 },
  low: { pace: 1.6, strength: 0.55 },
  medium: { pace: 1.15, strength: 0.8 },
  high: { pace: 0.7, strength: 1 },
}

function onOff(value: boolean): 'on' | 'off' {
  return value ? 'on' : 'off'
}

/**
 * 遥控器小屏 / 机身的读屏摘要。中文与 `getAcRemoteText(state).display` 一致；
 * 英文如 `Running, Cool 26°C, Fan: Auto, Swing: On, Sound: Normal`。
 */
export function getAcDisplayText(state: AcHeadlessState, locale: AcHeadlessLocale = 'zh'): string {
  if (locale !== 'en')
    return getAcRemoteText(state).display
  const l = enLabels
  const fan = `${l.fan}: ${l.fans[state.fan ?? 'auto']}`
  const swing = `${l.swing}: ${state.swing ? l.on : l.off}`
  const sound = `${l.sound}: ${l.sounds[state.sound]}`
  return `${state.status ? l.running : l.standby}, ${l.modes[state.mode]} ${state.temperature}°C, ${fan}, ${swing}, ${sound}`
}

/**
 * 铺在空调根元素上的 `data-*` 与 CSS 变量（`style`）。
 * `--acw-drip-cycle` 只在会滴水时出现；`--acw-wind-*` 随风速变化。
 */
export function getAcRootAttrs(state: AcHeadlessState): {
  'data-status': 'on' | 'off'
  'data-mode': AcMode
  'data-fan': AcFanSpeed
  'data-swing': 'on' | 'off'
  'data-sound': AcState['sound']
  'data-drip': 'on' | 'off'
  'data-temperature': string
  'style': Record<string, string>
} {
  const fan = state.fan ?? 'auto'
  const condensation = getAcCondensationStyle(state)
  const wind = windByFan[fan]
  const style: Record<string, string> = {
    '--acw-mist': String(condensation.mist),
    '--acw-wind-pace': String(wind.pace),
    '--acw-wind-strength': String(wind.strength),
  }
  if (condensation.dripCycle)
    style['--acw-drip-cycle'] = condensation.dripCycle
  return {
    'data-status': onOff(state.status),
    'data-mode': state.mode,
    'data-fan': fan,
    'data-swing': onOff(state.swing),
    'data-sound': state.sound,
    'data-drip': condensation.drip,
    'data-temperature': String(state.temperature),
    style,
  }
}

/** 机身（内机）区域的语义与状态属性。 */
export function getAcUnitAttrs(state: AcHeadlessState, locale: AcHeadlessLocale = 'zh'): {
  'role': 'region'
  'aria-label': string
  'data-status': 'on' | 'off'
  'data-mode': AcMode
  'data-swing': 'on' | 'off'
  'data-fan': AcFanSpeed
  'data-drip': 'on' | 'off'
} {
  return {
    'role': 'region',
    'aria-label': getAcDisplayText(state, locale),
    'data-status': onOff(state.status),
    'data-mode': state.mode,
    'data-swing': onOff(state.swing),
    'data-fan': state.fan ?? 'auto',
    'data-drip': getAcCondensationStyle(state).drip,
  }
}

/** 数码显示屏的读屏属性（与遥控器小屏一致：`role="img"` + 摘要）。 */
export function getAcDisplayAttrs(state: AcHeadlessState, locale: AcHeadlessLocale = 'zh'): {
  'role': 'img'
  'aria-label': string
  'data-status': 'on' | 'off'
  'data-mode': AcMode
} {
  return {
    'role': 'img',
    'aria-label': getAcDisplayText(state, locale),
    'data-status': onOff(state.status),
    'data-mode': state.mode,
  }
}

function buttonLabel(state: AcHeadlessState, command: AcRemoteCommand, locale: AcHeadlessLocale): string {
  if (locale === 'en') {
    const l = enLabels
    switch (command) {
      case 'power': return l.power
      case 'cold': return l.modes.cold
      case 'hot': return l.modes.hot
      case 'increase': return l.raise
      case 'decrease': return l.lower
      case 'swing': return l.swing
      case 'sound': return `${l.sound}: ${l.sounds[state.sound]}`
      case 'fan': return `${l.fan}: ${l.fans[state.fan ?? 'auto']}`
    }
  }
  const text = getAcRemoteText(state)
  switch (command) {
    case 'power': return '电源'
    case 'cold': return acModeLabels.cold
    case 'hot': return acModeLabels.hot
    case 'increase': return '升高温度'
    case 'decrease': return '降低温度'
    case 'swing': return '扫风'
    case 'sound': return text.sound
    case 'fan': return text.fan
  }
}

/**
 * 遥控器按键属性。`power` / `cold` / `hot` / `swing` 带 `aria-pressed`；
 * `increase` 到上限、`decrease` 到下限时带 `aria-disabled`（默认上下限 16–31 °C，可传入自己的 `limits`）。
 */
export function getAcButtonAttrs(
  state: AcHeadlessState,
  command: AcRemoteCommand,
  locale: AcHeadlessLocale = 'zh',
  limits: AcLimits = defaultAcLimits,
): {
  'type': 'button'
  'data-command': AcRemoteCommand
  'aria-label': string
  'aria-pressed'?: boolean
  'aria-disabled'?: true
} {
  const attrs: ReturnType<typeof getAcButtonAttrs> = {
    'type': 'button',
    'data-command': command,
    'aria-label': buttonLabel(state, command, locale),
  }
  if (command === 'power')
    attrs['aria-pressed'] = state.status
  else if (command === 'cold' || command === 'hot')
    attrs['aria-pressed'] = state.mode === command
  else if (command === 'swing')
    attrs['aria-pressed'] = state.swing
  else if ((command === 'increase' && state.temperature >= limits.max) || (command === 'decrease' && state.temperature <= limits.min))
    attrs['aria-disabled'] = true
  return attrs
}

export interface AirConditionerHeadless {
  store: AirConditionerStore
  locale: AcHeadlessLocale
  limits: AcLimits
  getState: () => AcState
  subscribe: (listener: AcStoreListener) => () => void
  dispatch: (action: AcAction) => AcChangeEvent
  /** 执行一个遥控器指令；模式键和真遥控器一样，关机时按下会顺便开机 */
  run: (command: AcRemoteCommand) => AcChangeEvent
  togglePower: () => AcChangeEvent
  setMode: (mode: AcMode, powerOn?: boolean) => AcChangeEvent
  increase: () => AcChangeEvent
  decrease: () => AcChangeEvent
  cycleFan: () => AcChangeEvent
  toggleSwing: () => AcChangeEvent
  cycleSound: () => AcChangeEvent
  /** 恢复默认状态（叠加创建时的 `initialState`） */
  reset: () => AcChangeEvent
  getRootProps: () => ReturnType<typeof getAcRootAttrs>
  getUnitProps: () => ReturnType<typeof getAcUnitAttrs>
  getDisplayProps: () => ReturnType<typeof getAcDisplayAttrs>
  getButtonProps: (command: AcRemoteCommand) => ReturnType<typeof getAcButtonAttrs>
  /** 让温度键支持长按连续调节，到上下限自动停；返回解除绑定的清理函数 */
  bindTempButton: (element: HTMLElement, direction: 'increase' | 'decrease') => () => void
}

/**
 * 创建 headless 空调：包装 `createAirConditionerStore`，提供指令方法与各部位的 prop getters。
 * 各 getter 自动带上当前状态与 `locale`，直接铺到自己的元素上即可。
 */
export function createAirConditionerHeadless(options: AcHeadlessOptions = {}): AirConditionerHeadless {
  const { locale = 'zh', ...storeOptions } = options
  const limits = storeOptions.limits ?? defaultAcLimits
  const store = createAirConditionerStore(storeOptions)
  const dispatch = (action: AcAction) => store.dispatch(action)
  const state = () => store.getState()

  const headless: AirConditionerHeadless = {
    store,
    locale,
    limits,
    getState: state,
    subscribe: listener => store.subscribe(listener),
    dispatch,
    run(command) {
      switch (command) {
        case 'power': return dispatch({ type: 'toggleStatus' })
        case 'cold':
        case 'hot': return dispatch({ type: 'mode', mode: command, powerOn: true })
        case 'increase': return dispatch({ type: 'increment' })
        case 'decrease': return dispatch({ type: 'decrement' })
        case 'swing': return dispatch({ type: 'toggleSwing' })
        case 'sound': return dispatch({ type: 'cycleSound' })
        case 'fan': return dispatch({ type: 'cycleFan' })
      }
    },
    togglePower: () => dispatch({ type: 'toggleStatus' }),
    setMode: (mode, powerOn) => dispatch({ type: 'mode', mode, powerOn }),
    increase: () => dispatch({ type: 'increment' }),
    decrease: () => dispatch({ type: 'decrement' }),
    cycleFan: () => dispatch({ type: 'cycleFan' }),
    toggleSwing: () => dispatch({ type: 'toggleSwing' }),
    cycleSound: () => dispatch({ type: 'cycleSound' }),
    reset: () => dispatch({ type: 'update', payload: { ...defaultAcState, ...storeOptions.initialState } }),
    getRootProps: () => getAcRootAttrs(state()),
    getUnitProps: () => getAcUnitAttrs(state(), locale),
    getDisplayProps: () => getAcDisplayAttrs(state(), locale),
    getButtonProps: command => getAcButtonAttrs(state(), command, locale, limits),
    bindTempButton: (element, direction) => bindAcPressRepeat(
      element,
      () => {
        const temp = state().temperature
        if (direction === 'increase' ? temp >= limits.max : temp <= limits.min)
          return
        dispatch({ type: direction === 'increase' ? 'increment' : 'decrement' })
      },
      { value: () => state().temperature },
    ),
  }
  return headless
}
