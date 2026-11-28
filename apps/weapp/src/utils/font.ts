const DIGITAL_FONT_URL = 'https://cdn.jsdelivr.net/npm/@yunlefun-home/air-conditioner-widget@0.4.4/dist/embed/assets/fonts/digital-7-mono.ttf'
let fontLoadPromise: Promise<boolean> | undefined

/**
 * Load the Digital-7 Mono font into the Mini Program runtime once across WebView,
 * Native, and Skyline scopes. Falls back gracefully to monospace system fonts when
 * offline or when the CDN domain is not allowlisted.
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
        source: `url("${DIGITAL_FONT_URL}")`,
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
