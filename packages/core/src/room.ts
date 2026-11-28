import type { AcFanSpeed, AcMode, AcState } from './types'

/**
 * 出风方向（#35）：`auto` 为上下左右扫风，`up` 为防直吹（平向上抬），`mid` 为平吹，`down` 为下吹。
 */
export type AcAirflowDirection = 'auto' | 'up' | 'mid' | 'down'

export const acAirflowDirections: readonly AcAirflowDirection[] = ['auto', 'up', 'mid', 'down']

export const acAirflowDirectionLabels: Record<AcAirflowDirection, string> = {
  auto: '扫风',
  up: '防直吹',
  mid: '平吹',
  down: '下吹',
}

export function isAcAirflowDirection(value: unknown): value is AcAirflowDirection {
  return acAirflowDirections.includes(value as AcAirflowDirection)
}

/**
 * 按月份估算一个贴近体感的默认初始室温（°C）。
 */
export function getDefaultRoomTemperature(month = new Date().getMonth() + 1): number {
  if (month >= 6 && month <= 8)
    return 30
  if (month === 12 || month <= 2)
    return 16
  return 26
}

/**
 * 室温是否已经达到（或越过）目标温度，压缩机进入待机送风状态（#53）。
 *
 * 带 0.5°C 滞回区间，防止刚好踩在目标温度线上时每秒来回切换待机状态。
 */
export function isAcStandby(
  state: Pick<AcState, 'status' | 'mode' | 'temperature'>,
  roomTemperature: number,
  wasStandby = false,
  hysteresis = 0.5,
): boolean {
  if (!state.status)
    return false
  if (state.mode === 'cold')
    return wasStandby ? roomTemperature <= state.temperature + hysteresis : roomTemperature <= state.temperature
  return wasStandby ? roomTemperature >= state.temperature - hysteresis : roomTemperature >= state.temperature
}

const coolingRateByFan: Record<AcFanSpeed, number> = {
  low: 0.04,
  medium: 0.07,
  auto: 0.08,
  high: 0.11,
}

/**
 * 推进一步虚拟室温（单位 °C，内部保留 4 位小数避免 1 秒步长被四舍五入抹掉，展示时再用 `toFixed(1)`）。
 * 开机且未待机时向目标温度靠拢；关机或待机时缓慢回到环境室温。
 */
export function stepRoomTemperature(
  roomTemperature: number,
  ambientTemperature: number,
  state: Pick<AcState, 'status' | 'mode' | 'temperature'> & { fan?: AcFanSpeed },
  dtSeconds: number,
  wasStandby = false,
): number {
  const dt = Math.max(0, dtSeconds)
  if (dt === 0)
    return Math.round(roomTemperature * 10000) / 10000

  const active = state.status && !isAcStandby(state, roomTemperature, wasStandby)
  const target = active ? state.temperature : ambientTemperature
  const rate = active ? coolingRateByFan[state.fan ?? 'auto'] : 0.015
  const delta = rate * dt

  let next = roomTemperature
  if (Math.abs(target - roomTemperature) <= delta)
    next = target
  else
    next = roomTemperature + Math.sign(target - roomTemperature) * delta

  return Math.round(next * 10000) / 10000
}

/**
 * 自动模式（#35）：根据室温与设定温度的差值决定制冷或制热，留 0.5 °C 滞回区间防抖。
 */
export function resolveAutoMode(
  roomTemperature: number,
  targetTemperature: number,
  currentMode: AcMode,
): AcMode {
  if (roomTemperature > targetTemperature + 0.5)
    return 'cold'
  if (roomTemperature < targetTemperature - 0.5)
    return 'hot'
  return currentMode
}
