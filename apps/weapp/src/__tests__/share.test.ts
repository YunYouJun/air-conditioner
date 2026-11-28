import { defaultAcState } from '@yunlefun-home/air-conditioner-core'
import { describe, expect, it } from 'vitest'
import { buildSharePosterCopy, buildShareQuery, buildShareTitle, parseShareQuery } from '../utils/share'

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

  it('builds state-reactive poster copy across off, cooling, heating, and standby states', () => {
    expect(buildSharePosterCopy(
      { ...defaultAcState, status: false },
      { roomTempText: '26.0', standby: false },
    )).toEqual({
      badge: '待机中',
      headline: '送你一台便携夏日云空调',
      subtitle: '随时随地清凉一夏 · 拟真白噪音与触感',
      tempText: '--',
      modeIcon: '',
      accentMode: 'off',
    })

    expect(buildSharePosterCopy(
      { ...defaultAcState, status: true, mode: 'cold', temperature: 24, fan: 'high' },
      { roomTempText: '27.5', standby: false },
    )).toEqual({
      badge: '制冷中 · 高风',
      headline: '请你吹 24°C 制冷冷气',
      subtitle: '当前室温 27.5°C · 清凉解压白噪音',
      tempText: '24',
      modeIcon: '❄️',
      accentMode: 'cold',
    })

    expect(buildSharePosterCopy(
      { ...defaultAcState, status: true, mode: 'cold', temperature: 26, fan: 'auto' },
      { roomTempText: '26.0', standby: true },
    )).toEqual({
      badge: '已达温 · 柔和送风',
      headline: '请你吹 26°C 制冷冷气',
      subtitle: '室温已达 26.0°C · 轻柔待机中',
      tempText: '26',
      modeIcon: '❄️',
      accentMode: 'cold',
    })

    expect(buildSharePosterCopy(
      { ...defaultAcState, status: true, mode: 'hot', temperature: 29, fan: 'low' },
      { roomTempText: '22.3', standby: false },
    )).toEqual({
      badge: '制热中 · 低风',
      headline: '请你吹 29°C 制热暖风',
      subtitle: '当前室温 22.3°C · 温暖治愈白噪音',
      tempText: '29',
      modeIcon: '☀️',
      accentMode: 'hot',
    })

    expect(buildSharePosterCopy(
      { ...defaultAcState, status: true, mode: 'hot', temperature: 28, fan: 'medium' },
      { roomTempText: '28.0', standby: true },
    )).toEqual({
      badge: '已达温 · 柔和送风',
      headline: '请你吹 28°C 制热暖风',
      subtitle: '室温已达 28.0°C · 恒温保温中',
      tempText: '28',
      modeIcon: '☀️',
      accentMode: 'hot',
    })
  })
})
