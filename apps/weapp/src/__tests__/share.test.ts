import { defaultAcState } from '@yunlefun-home/air-conditioner-core'
import { describe, expect, it } from 'vitest'
import { buildShareQuery, buildShareTitle, parseShareQuery } from '../utils/share'

describe('weapp share utilities', () => {
  it('round-trips shareable state through URL query strings', () => {
    const state = {
      ...defaultAcState,
      status: true,
      mode: 'hot' as const,
      temperature: 29,
      fan: 'high' as const,
      swing: true,
      sound: 'sleep' as const,
    }

    const query = buildShareQuery(state)
    const parsed = Object.fromEntries(new URLSearchParams(query))
    expect(parseShareQuery(parsed)).toEqual({
      status: true,
      mode: 'hot',
      temperature: 29,
      fan: 'high',
      swing: true,
      sound: 'sleep',
    })
  })

  it('sanitizes out-of-range temperatures and invalid enums', () => {
    expect(parseShareQuery({
      status: '0',
      mode: 'invalid',
      temp: '99',
      fan: 'turbo',
      swing: '1',
      sound: 'unknown',
    })).toEqual({
      status: false,
      swing: true,
    })
  })

  it('formats friendly Chinese share titles for running and standby states', () => {
    expect(buildShareTitle({ ...defaultAcState, status: false })).toContain('便携小空调')
    expect(buildShareTitle({ ...defaultAcState, status: true, mode: 'cold', temperature: 24 })).toContain('24°C 制冷冷气')
    expect(buildShareTitle({ ...defaultAcState, status: true, mode: 'hot', temperature: 28 })).toContain('28°C 制热暖风')
  })
})
