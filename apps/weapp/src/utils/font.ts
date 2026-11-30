import { DIGITAL_FONT_DATA_URI } from './digital-font-data'

let fontLoadPromise: Promise<boolean> | undefined

/**
 * Load the Digital-7 Mono font into the Mini Program runtime once across WebView,
 * Native, and Skyline scopes using the bundled font. If registration fails,
 * the components fall back to system monospace fonts.
 *
 * @returns Whether the font registered successfully
 */
export function loadDigitalFont(): Promise<boolean> {
  if (fontLoadPromise)
    return fontLoadPromise

  fontLoadPromise = new Promise<boolean>((resolve) => {
    if (typeof wx === 'undefined' || typeof wx.loadFontFace !== 'function') {
      resolve(false)
      return
    }

    try {
      wx.loadFontFace({
        global: true,
        family: 'Digital-7 Mono',
        source: `url("${DIGITAL_FONT_DATA_URI}")`,
        scopes: ['webview', 'native', 'skyline'] as WechatMiniprogram.LoadFontFaceOption['scopes'],
        success: () => resolve(true),
        fail: () => resolve(false),
      })
    }
    catch {
      resolve(false)
    }
  })

  return fontLoadPromise
}
