import type { AcMode, AcState } from '@yunlefun-home/air-conditioner-core'
import {
  acFanSpeedLabels,
  acModeIcons,
  acModeLabels,
  isAcFanSpeed,
  isAcSoundMode,
  maxTemperature,
  minTemperature,
} from '@yunlefun-home/air-conditioner-core'

/**
 * Formatted copy and visual metadata for the Skyline share poster card.
 */
export interface SharePosterCopy {
  badge: string
  headline: string
  subtitle: string
  tempText: string
  modeIcon: string
  accentMode: 'cold' | 'hot' | 'off'
}

/**
 * Build a URL query string representing shareable air conditioner state.
 *
 * @param state - Current air conditioner state
 * @returns Query string without leading `?`
 */
export function buildShareQuery(state: AcState): string {
  const params = [
    `status=${state.status ? '1' : '0'}`,
    `mode=${state.mode}`,
    `temp=${state.temperature}`,
    `fan=${state.fan ?? 'auto'}`,
    `swing=${state.swing ? '1' : '0'}`,
    `sound=${state.sound}`,
  ]
  return params.join('&')
}

/**
 * Parse incoming Mini Program launch / share query parameters into a partial `AcState`.
 *
 * @param query - Page `onLoad` query dictionary
 * @returns Sanitized partial state overrides
 */
export function parseShareQuery(
  query: Record<string, string | undefined> | undefined,
): Partial<AcState> {
  if (!query)
    return {}

  const result: Partial<AcState> = {}
  if (query.status === '1' || query.status === 'true')
    result.status = true
  else if (query.status === '0' || query.status === 'false')
    result.status = false

  if (query.mode === 'cold' || query.mode === 'hot')
    result.mode = query.mode as AcMode

  if (query.temp !== undefined) {
    const temp = Number(query.temp)
    if (Number.isFinite(temp) && temp >= minTemperature && temp <= maxTemperature)
      result.temperature = Math.round(temp)
  }

  if (isAcFanSpeed(query.fan))
    result.fan = query.fan

  if (query.swing === '1' || query.swing === 'true')
    result.swing = true
  else if (query.swing === '0' || query.swing === 'false')
    result.swing = false

  if (isAcSoundMode(query.sound))
    result.sound = query.sound

  return result
}

/**
 * Build a friendly share card title reflecting the current air conditioner state.
 *
 * @param state - Current air conditioner state
 * @returns Share card title in Simplified Chinese
 */
export function buildShareTitle(state: AcState): string {
  if (!state.status)
    return '送你一台便携小空调，随时随地清凉一夏'

  const modeName = acModeLabels[state.mode]
  const feel = state.mode === 'cold' ? '冷气' : '暖风'
  return `请你吹 ${state.temperature}°C ${modeName}${feel} · 便携小空调`
}

/**
 * Build state-reactive copy and accent metadata for the share poster card.
 *
 * @param state - Current air conditioner state
 * @param options - Runtime room temperature text and standby flag
 * @param options.roomTempText - Formatted room temperature string (e.g. `26.0`)
 * @param options.standby - Whether the unit is currently in standby mode
 * @returns Structured copy and accent mode for WXML binding
 */
export function buildSharePosterCopy(
  state: AcState,
  options: { roomTempText: string, standby: boolean },
): SharePosterCopy {
  if (!state.status) {
    return {
      badge: '待机中',
      headline: '送你一台便携夏日云空调',
      subtitle: '随时随地清凉一夏 · 拟真白噪音与触感',
      tempText: '--',
      modeIcon: '',
      accentMode: 'off',
    }
  }

  const fan = state.fan ?? 'auto'
  const fanLabel = acFanSpeedLabels[fan]

  if (state.mode === 'cold') {
    return {
      badge: options.standby ? '已达温 · 柔和送风' : `制冷中 · ${fanLabel}`,
      headline: `请你吹 ${state.temperature}°C 制冷冷气`,
      subtitle: options.standby
        ? `室温已达 ${options.roomTempText}°C · 轻柔待机中`
        : `当前室温 ${options.roomTempText}°C · 清凉解压白噪音`,
      tempText: String(state.temperature),
      modeIcon: acModeIcons.cold,
      accentMode: 'cold',
    }
  }

  return {
    badge: options.standby ? '已达温 · 柔和送风' : `制热中 · ${fanLabel}`,
    headline: `请你吹 ${state.temperature}°C 制热暖风`,
    subtitle: options.standby
      ? `室温已达 ${options.roomTempText}°C · 恒温保温中`
      : `当前室温 ${options.roomTempText}°C · 温暖治愈白噪音`,
    tempText: String(state.temperature),
    modeIcon: acModeIcons.hot,
    accentMode: 'hot',
  }
}
