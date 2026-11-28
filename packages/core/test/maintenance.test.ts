import { describe, expect, it } from 'vitest'
import { accumulateAcDust, getAcDustStage, scrubAcDust } from '../src'

describe('filter & baffle maintenance (#82)', () => {
  it('classifies dust levels into clean, light, and heavy stages', () => {
    expect(getAcDustStage(0)).toBe('clean')
    expect(getAcDustStage(34.9)).toBe('clean')
    expect(getAcDustStage(35)).toBe('light')
    expect(getAcDustStage(69.9)).toBe('light')
    expect(getAcDustStage(70)).toBe('heavy')
  })

  it('accumulates dust over running time and clamps at 100', () => {
    const afterMinuteLow = accumulateAcDust(0, 60, 'low')
    const afterMinuteHigh = accumulateAcDust(0, 60, 'high')
    expect(afterMinuteLow).toBeGreaterThan(0)
    expect(afterMinuteHigh).toBeGreaterThan(afterMinuteLow)
    expect(accumulateAcDust(99.9, 6000, 'high')).toBe(100)
  })

  it('scrubs dust down cleanly to zero', () => {
    expect(scrubAcDust(50, 20)).toBe(30)
    expect(scrubAcDust(10, 25)).toBe(0)
  })
})
