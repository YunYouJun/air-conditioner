import { describe, expect, it } from 'vitest'
import { defaultAcState, parseAcVoiceCommand, parseChineseNumber } from '../src'

describe('voice command parser (#68)', () => {
  it('parses Chinese numerals', () => {
    expect(parseChineseNumber('十六')).toBe(16)
    expect(parseChineseNumber('二十四')).toBe(24)
    expect(parseChineseNumber('两度')).toBe(2)
    expect(parseChineseNumber('26')).toBe(26)
  })

  it('parses compound Chinese commands with wake word', () => {
    const res = parseAcVoiceCommand('小爱同学，打开空调制冷二十四度，高风开扫风', defaultAcState)
    expect(res?.intent).toEqual({
      status: true,
      mode: 'cold',
      autoMode: false,
      temperature: 24,
      fan: 'high',
      swing: true,
      direction: 'auto',
    })
  })

  it('supports relative temperature adjustments and clamps to bounds', () => {
    const cooler = parseAcVoiceCommand('调低两度', { ...defaultAcState, status: true, temperature: 26 })
    expect(cooler?.intent.temperature).toBe(24)

    const minClamped = parseAcVoiceCommand('调低十度', { ...defaultAcState, status: true, temperature: 18 })
    expect(minClamped?.intent.temperature).toBe(16)
  })

  it('does not confuse turning off swing with powering off the unit', () => {
    const res = parseAcVoiceCommand('关闭扫风，开启防直吹', { ...defaultAcState, status: true })
    expect(res?.intent.status).toBeUndefined()
    expect(res?.intent.direction).toBe('up')
    expect(res?.intent.swing).toBe(false)
  })

  it('supports English and maintenance/extra intents', () => {
    const en = parseAcVoiceCommand('hey ac heat set to 28c sleep', defaultAcState)
    expect(en?.intent).toMatchObject({
      status: true,
      mode: 'hot',
      temperature: 28,
      sound: 'sleep',
    })

    const clean = parseAcVoiceCommand('小爱同学，拆洗挡风板', defaultAcState)
    expect(clean?.intent.openFilterClean).toBe(true)

    const humidify = parseAcVoiceCommand('开启加湿和高温除螨', defaultAcState)
    expect(humidify?.intent).toMatchObject({ status: true, humidify: true, miteRemoval: true })

    // Compound temperature + humidify without confusing 加湿 as +temp
    const compound = parseAcVoiceCommand('制冷24度开启加湿', defaultAcState)
    expect(compound?.intent).toMatchObject({ status: true, mode: 'cold', temperature: 24, humidify: true })

    // Compound humidify + relative cooling without matching 加 in 加湿
    const compoundRel = parseAcVoiceCommand('开启加湿调低两度', { ...defaultAcState, status: true, temperature: 26 })
    expect(compoundRel?.intent).toMatchObject({ humidify: true, temperature: 24 })

    // Decimal temperature in English
    const decimal = parseAcVoiceCommand('set to 24.5c', { ...defaultAcState, status: true }, { min: 16, max: 31, step: 0.5 })
    expect(decimal?.intent.temperature).toBe(24.5)
  })

  it('handles negative toggle phrases without enabling features or powering off', () => {
    const offAuto = parseAcVoiceCommand('关闭自动模式', { ...defaultAcState, status: true })
    expect(offAuto?.intent).toEqual({ autoMode: false })

    const offMite = parseAcVoiceCommand('关闭高温除螨', { ...defaultAcState, status: true })
    expect(offMite?.intent).toEqual({ miteRemoval: false })

    const offClean = parseAcVoiceCommand('关闭高温清洁', { ...defaultAcState, status: true })
    expect(offClean?.intent).toEqual({ miteRemoval: false })

    const offHumidify = parseAcVoiceCommand('关加湿', { ...defaultAcState, status: true })
    expect(offHumidify?.intent).toEqual({ humidify: false })

    const offHumidifierEn = parseAcVoiceCommand('turn off humidifier', { ...defaultAcState, status: true })
    expect(offHumidifierEn?.intent).toEqual({ humidify: false })
  })

  it('returns null for unrecognized utterances', () => {
    expect(parseAcVoiceCommand('今天天气真好', defaultAcState)).toBeNull()
    expect(parseAcVoiceCommand('小爱同学', defaultAcState)).toBeNull()
  })
})
