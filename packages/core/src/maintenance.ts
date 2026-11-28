import type { AcFanSpeed } from './types'

/**
 * 挡风板 / 滤网的积灰程度（#82）。
 */
export type AcDustStage = 'clean' | 'light' | 'heavy'

const fanDustMultiplier: Record<AcFanSpeed, number> = {
  low: 0.65,
  medium: 1,
  auto: 0.9,
  high: 1.3,
}

export function getAcDustStage(dustLevel: number): AcDustStage {
  if (dustLevel >= 70)
    return 'heavy'
  if (dustLevel >= 35)
    return 'light'
  return 'clean'
}

/**
 * 开机运行时按时长与风速缓慢累积灰尘（0–100）。
 */
export function accumulateAcDust(
  currentDust: number,
  runningSeconds: number,
  fan: AcFanSpeed = 'auto',
): number {
  const dt = Math.max(0, runningSeconds)
  const delta = (dt / 60) * 0.18 * fanDustMultiplier[fan]
  return Math.min(100, Math.round((Math.max(0, currentDust) + delta) * 100) / 100)
}

/**
 * 擦洗 / 冲洗挡风板与滤网，降低灰尘度。
 */
export function scrubAcDust(currentDust: number, amount = 18): number {
  return Math.max(0, Math.min(100, Math.round(currentDust - Math.max(0, amount))))
}
