import { Buffer } from 'node:buffer'
import { defaultAcState } from '@yunlefun-home/air-conditioner-core'
import { describe, expect, it } from 'vitest'
import {
  buildSvgDataUri,
  getRemoteIconCacheKey,
  getRemoteIconUris,
  YUN_LOGO_SVG_DATA_URI,
} from '../utils/icons'

function decodeSvgBase64Uri(uri: string): string {
  const prefix = 'data:image/svg+xml;base64,'
  expect(uri.startsWith(prefix)).toBe(true)
  return Buffer.from(uri.slice(prefix.length), 'base64').toString('utf8')
}

describe('weapp SVG icon utilities', () => {
  it('encodes SVG paths into Base64 data URIs without <style> tags', () => {
    const uri = buildSvgDataUri('M0 0h24v24H0z', '#1e88e5')
    const decoded = decodeSvgBase64Uri(uri)
    expect(decoded).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    expect(decoded).toContain('fill="#1e88e5"')
    expect(decoded).not.toContain('<style')

    const logoSvg = decodeSvgBase64Uri(YUN_LOGO_SVG_DATA_URI)
    expect(logoSvg).toContain('viewBox="0 0 845 570"')
  })

  it('generates distinct colored icon URIs and stable cache keys', () => {
    const cool = getRemoteIconUris({ ...defaultAcState, status: true, mode: 'cold' }, false)
    const hot = getRemoteIconUris({ ...defaultAcState, status: true, mode: 'hot', sound: 'sleep' }, true)

    expect(decodeSvgBase64Uri(cool.power)).toContain('#ffffff')
    expect(decodeSvgBase64Uri(cool.lcdMode)).toContain('#1e88e5')
    expect(decodeSvgBase64Uri(hot.lcdMode)).toContain('#fb8c00')
    expect(decodeSvgBase64Uri(hot.sound)).toContain('#5e35b1')

    expect(getRemoteIconCacheKey({ ...defaultAcState, temperature: 24 } as typeof defaultAcState, false))
      .toBe(getRemoteIconCacheKey({ ...defaultAcState, temperature: 28 } as typeof defaultAcState, false))
    expect(getRemoteIconCacheKey({ ...defaultAcState, fan: 'low' }, false))
      .toBe(getRemoteIconCacheKey({ ...defaultAcState, fan: 'medium' }, false))
  })
})
