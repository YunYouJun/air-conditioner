import type { AcState } from '@yunlefun-home/air-conditioner-core'
import { acIconPaths, acSoundIcons } from '@yunlefun-home/air-conditioner-core'

/**
 * Encoded remote button and LCD icon data URIs for `<image>` elements.
 */
export interface AcRemoteIconUris {
  lcdMode: string
  lcdSwing: string
  lcdSound: string
  power: string
  plus: string
  minus: string
  cold: string
  hot: string
  fan: string
  swing: string
  sound: string
  leaf: string
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/**
 * Encode an ASCII/UTF-8 string to Base64 without relying on Node `Buffer` or `btoa`,
 * ensuring identical behavior inside WeChat Mini Program JavaScriptCore/V8 and Node.
 *
 * @param input - Input string to encode
 * @returns Base64-encoded string
 */
export function encodeBase64Utf8(input: string): string {
  const bytes: number[] = []
  for (let i = 0; i < input.length; i++) {
    let code = input.charCodeAt(i)
    if (code < 0x80) {
      bytes.push(code)
    }
    else if (code < 0x800) {
      bytes.push(0xC0 | (code >> 6), 0x80 | (code & 0x3F))
    }
    else if (code >= 0xD800 && code <= 0xDBFF && i + 1 < input.length) {
      const next = input.charCodeAt(++i)
      code = 0x10000 + (((code - 0xD800) << 10) | (next - 0xDC00))
      bytes.push(
        0xF0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3F),
        0x80 | ((code >> 6) & 0x3F),
        0x80 | (code & 0x3F),
      )
    }
    else {
      bytes.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F))
    }
  }

  let output = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i]
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : undefined
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : undefined
    const triplet = (b1 << 16) | ((b2 ?? 0) << 8) | (b3 ?? 0)

    output += BASE64_CHARS[(triplet >> 18) & 0x3F]
    output += BASE64_CHARS[(triplet >> 12) & 0x3F]
    output += b2 === undefined ? '=' : BASE64_CHARS[(triplet >> 6) & 0x3F]
    output += b3 === undefined ? '=' : BASE64_CHARS[triplet & 0x3F]
  }
  return output
}

/**
 * Build a Base64-encoded SVG data URI from a single `<path d="...">` string.
 *
 * @param pathData - SVG path `d` attribute
 * @param color - Fill color (hex or CSS color)
 * @param viewBox - SVG viewBox string
 * @returns Data URI suitable for WeChat `<image src>`
 */
export function buildSvgDataUri(
  pathData: string,
  color: string,
  viewBox = '0 0 24 24',
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path fill="${color}" d="${pathData}"/></svg>`
  return `data:image/svg+xml;base64,${encodeBase64Utf8(svg)}`
}

/**
 * YunYouJun cloud logo SVG encoded as a Base64 data URI (slate stroke for light housing).
 */
export const YUN_LOGO_SVG_DATA_URI: string = `data:image/svg+xml;base64,${encodeBase64Utf8(
  '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="32" viewBox="0 0 48 32" fill="none"><path d="M12.5 2H35.5Q38 2 38 4.5V9H42.5Q45 9 45 11.5V20.5Q45 23 42.5 23H38V27.5Q38 30 35.5 30H12.5Q10 30 10 27.5V23H5.5Q3 23 3 20.5V11.5Q3 9 5.5 9H10V4.5Q10 2 12.5 2Z" stroke="#334155" stroke-width="3.6" stroke-linejoin="round"/><path d="M17.5 12.5V19.5M30.5 12.5V19.5" stroke="#334155" stroke-width="3.6" stroke-linecap="round"/></svg>',
)}`

/**
 * Accent mode for the air conditioner brand mark.
 */
export type BrandLogoAccentMode = 'off' | 'cold' | 'hot'

const BRAND_LOGO_PALETTE: Record<BrandLogoAccentMode, { ink: string, accent: string, wind: string }> = {
  off: { ink: '#334155', accent: '#64748b', wind: '#94a3b8' },
  cold: { ink: '#0f172a', accent: '#0284c7', wind: '#0ea5e9' },
  hot: { ink: '#1c1917', accent: '#ea580c', wind: '#f97316' },
}

/**
 * Build a Base64-encoded SVG data URI for the air conditioner brand mark.
 *
 * @param mode - Active accent mode ('off', 'cold', or 'hot')
 * @returns Data URI suitable for WeChat `<image src>`
 */
export function buildBrandLogoDataUri(mode: BrandLogoAccentMode): string {
  const { ink, accent, wind } = BRAND_LOGO_PALETTE[mode]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28" fill="none"><rect x="2.5" y="4.5" width="23" height="11.5" rx="3.5" fill="#ffffff" stroke="${ink}" stroke-width="1.75"/><rect x="6.5" y="12" width="15" height="2" rx="1" fill="${accent}"/><circle cx="21" cy="8.25" r="1.25" fill="${accent}"/><path d="M8.5 19.2C8 20.8 7.2 22 6.2 23M14 19.2V23.6M19.5 19.2C20 20.8 20.8 22 21.8 23" stroke="${wind}" stroke-width="1.8" stroke-linecap="round"/></svg>`
  return `data:image/svg+xml;base64,${encodeBase64Utf8(svg)}`
}

/**
 * Pre-encoded AC brand mark data URIs keyed by accent mode.
 */
export const AC_BRAND_LOGO_URIS: Record<BrandLogoAccentMode, string> = {
  off: buildBrandLogoDataUri('off'),
  cold: buildBrandLogoDataUri('cold'),
  hot: buildBrandLogoDataUri('hot'),
}

/**
 * Compute a cache key covering all inputs that affect remote icon URIs.
 *
 * @param state - Current air conditioner state
 * @param dark - Whether dark mode is active
 * @returns Stable cache key string
 */
export function getRemoteIconCacheKey(
  state: Pick<AcState, 'status' | 'mode' | 'swing' | 'sound' | 'fan'>,
  dark = false,
): string {
  const isManualFan = (state.fan ?? 'auto') !== 'auto'
  return `${state.status ? 1 : 0}:${state.mode}:${state.swing ? 1 : 0}:${state.sound}:${isManualFan ? 1 : 0}:${dark ? 1 : 0}`
}

/**
 * Resolve all colored SVG data URIs required by the remote control and note card.
 *
 * @param state - Current air conditioner state
 * @param dark - Whether dark mode is active
 * @returns Map of data URIs keyed by icon slot
 */
export function getRemoteIconUris(
  state: Pick<AcState, 'status' | 'mode' | 'swing' | 'sound' | 'fan'>,
  dark = false,
): AcRemoteIconUris {
  const iconMuted = dark ? '#9ca3af' : '#5f6368'
  const lcdMuted = dark ? '#7f8a96' : '#9aa3a8'
  const lcdActive = dark ? '#dbe7f3' : '#2b3034'
  const modeAccent = state.mode === 'hot' ? '#fb8c00' : '#1e88e5'
  const fan = state.fan ?? 'auto'

  const lcdModeColor = state.status ? modeAccent : lcdMuted
  const lcdSwingColor = state.swing ? lcdActive : lcdMuted
  const lcdSoundColor = state.sound !== 'normal' ? lcdActive : lcdMuted

  const powerColor = state.status ? '#ffffff' : '#e5484d'
  const coldColor = state.mode === 'cold' ? '#1e88e5' : '#9aa0a6'
  const hotColor = state.mode === 'hot' ? '#fb8c00' : '#9aa0a6'
  const fanColor = fan !== 'auto' ? '#0288d1' : iconMuted
  const swingColor = state.swing ? '#0288d1' : iconMuted

  let soundColor = iconMuted
  if (state.sound === 'sleep')
    soundColor = '#5e35b1'
  else if (state.sound === 'mute')
    soundColor = '#9e9e9e'

  const noteAccent = state.mode === 'hot' ? '#d9772b' : '#1e88e5'

  return {
    lcdMode: buildSvgDataUri(acIconPaths[state.mode], lcdModeColor),
    lcdSwing: buildSvgDataUri(acIconPaths.swing, lcdSwingColor),
    lcdSound: buildSvgDataUri(acIconPaths[acSoundIcons[state.sound]], lcdSoundColor),
    power: buildSvgDataUri(acIconPaths.power, powerColor),
    plus: buildSvgDataUri(acIconPaths.plus, dark ? '#e2e8f0' : '#3c4043'),
    minus: buildSvgDataUri(acIconPaths.minus, dark ? '#e2e8f0' : '#3c4043'),
    cold: buildSvgDataUri(acIconPaths.cold, coldColor),
    hot: buildSvgDataUri(acIconPaths.hot, hotColor),
    fan: buildSvgDataUri(acIconPaths.fan, fanColor),
    swing: buildSvgDataUri(acIconPaths.swing, swingColor),
    sound: buildSvgDataUri(acIconPaths[acSoundIcons[state.sound]], soundColor),
    leaf: buildSvgDataUri(acIconPaths.leaf, noteAccent),
  }
}
