import type { AcDotRow, AcFanSpeed, AcMode, AcSoundMode, AcSoundProfile, AcState } from '@yunlefun-home/air-conditioner-core'
import {
  acEnergyLabel,
  acFanBars,
  acFanSpeedLabels,
  acModeIcons,
  acModeLabels,
  acSoundModeLabels,
  acSoundProfileLabels,
  getAcCondensationStyle,
  getAcRemoteText,
} from '@yunlefun-home/air-conditioner-core'
import { getRemoteIconUris } from './icons'

/**
 * Wind animation parameters aligned with `packages/core/src/headless.ts`.
 */
const WIND_BY_FAN: Record<AcFanSpeed, { pace: number, strength: number }> = {
  auto: { pace: 1, strength: 1 },
  low: { pace: 1.6, strength: 0.55 },
  medium: { pace: 1.15, strength: 0.8 },
  high: { pace: 0.7, strength: 1 },
}

/**
 * Precomputed energy label row for WXML rendering without nested JS expressions.
 */
export interface AcEnergyDotRowView {
  id: string
  color: string
  dotStyle: string
  dots: number[]
}

/**
 * Energy label view model shared with the `energy-label` component.
 */
export interface AcEnergyLabelViewModel {
  topRows: AcEnergyDotRowView[]
  detailRows: AcEnergyDotRowView[]
  footerRow: AcEnergyDotRowView
  levels: { id: string, background: string, width: string }[]
}

/**
 * Flat view model passed from the index page to WXML and child components.
 */
export interface AcWeappViewModel {
  status: boolean
  mode: AcMode
  modeIcon: string
  modeLabel: string
  temperature: number
  fan: AcFanSpeed
  fanLabel: string
  fanBars: number
  isAutoFan: boolean
  sound: AcSoundMode
  soundLabel: string
  soundProfile: AcSoundProfile
  soundProfileLabel: string
  swing: boolean
  mist: number
  hasMist: boolean
  hasDrip: boolean
  dripCycleMs: number
  windPace: number
  windStrength: number
  roomTempText: string
  standby: boolean
  displayText: string
  icons: ReturnType<typeof getRemoteIconUris>
}

function toDotRowView(id: string, row: AcDotRow): AcEnergyDotRowView {
  return {
    id,
    color: row.color,
    dotStyle: `width:${row.size}px;height:${row.size}px;margin:${row.my}px ${row.mx}px;background:${row.color};`,
    dots: Array.from({ length: row.num }, (_, index) => index),
  }
}

/**
 * Static Grade 1 China Energy Efficiency Label layout generated from `core`.
 */
export const AC_ENERGY_LABEL_VIEW: AcEnergyLabelViewModel = {
  topRows: acEnergyLabel.top.map((row, index) => toDotRowView(`top-${index}`, row)),
  detailRows: acEnergyLabel.detail.map((row, index) => toDotRowView(`detail-${index}`, row)),
  footerRow: toDotRowView('footer', acEnergyLabel.footer),
  levels: acEnergyLabel.levels.map((level, index) => ({
    id: `lv-${index}`,
    background: level.background,
    width: level.width,
  })),
}

/**
 * Options for building the Mini Program view model.
 */
export interface BuildAcViewModelOptions {
  roomTemperature: number
  standby: boolean
  soundProfile: AcSoundProfile
  dark: boolean
  cachedIcons?: ReturnType<typeof getRemoteIconUris>
}

/**
 * Build a flat, WXML-friendly view model from `AcState` and Mini Program runtime state.
 *
 * @param state - Core air conditioner state
 * @param options - Runtime room, profile, and theme values
 * @returns Flat view model for WXML bindings
 */
export function buildAcViewModel(
  state: AcState,
  options: BuildAcViewModelOptions,
): AcWeappViewModel {
  const fan = state.fan ?? 'auto'
  const condensation = getAcCondensationStyle(state)
  const wind = WIND_BY_FAN[fan]
  const dripCycleMs = condensation.dripCycle
    ? Number.parseInt(condensation.dripCycle, 10)
    : 12000

  return {
    status: state.status,
    mode: state.mode,
    modeIcon: acModeIcons[state.mode],
    modeLabel: acModeLabels[state.mode],
    temperature: state.temperature,
    fan,
    fanLabel: acFanSpeedLabels[fan],
    fanBars: acFanBars[fan],
    isAutoFan: fan === 'auto',
    sound: state.sound,
    soundLabel: acSoundModeLabels[state.sound],
    soundProfile: options.soundProfile,
    soundProfileLabel: acSoundProfileLabels[options.soundProfile],
    swing: state.swing,
    mist: condensation.mist,
    hasMist: condensation.mist > 0,
    hasDrip: condensation.drip === 'on',
    dripCycleMs,
    windPace: wind.pace,
    windStrength: wind.strength,
    roomTempText: options.roomTemperature.toFixed(1),
    standby: options.standby,
    displayText: getAcRemoteText(state).display,
    icons: options.cachedIcons ?? getRemoteIconUris(state, options.dark),
  }
}
