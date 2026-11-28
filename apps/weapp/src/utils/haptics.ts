/**
 * Semantic haptic feedback categories mapped to `wx.vibrateShort` intensity.
 */
export type AcHapticKind = 'tap' | 'power' | 'limit' | 'toggle'

const HAPTIC_TYPE_MAP: Record<AcHapticKind, 'light' | 'medium' | 'heavy'> = {
  tap: 'light',
  toggle: 'light',
  power: 'medium',
  limit: 'heavy',
}

/**
 * Trigger short tactile vibration feedback on supported devices.
 *
 * @param kind - Interaction category (`tap`, `power`, `limit`, `toggle`)
 * @param enabled - Whether haptic feedback is currently enabled
 */
export function triggerHaptic(kind: AcHapticKind, enabled = true): void {
  if (!enabled || typeof wx === 'undefined' || typeof wx.vibrateShort !== 'function')
    return

  try {
    wx.vibrateShort({
      type: HAPTIC_TYPE_MAP[kind],
      fail: () => {},
    })
  }
  catch {
    // Ignore unsupported platform errors
  }
}
