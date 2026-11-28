import type { AcMode, AcState } from '@yunlefun-home/air-conditioner-core'
import { acModeLabels, isAcFanSpeed, isAcSoundMode, maxTemperature, minTemperature } from '@yunlefun-home/air-conditioner-core'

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
