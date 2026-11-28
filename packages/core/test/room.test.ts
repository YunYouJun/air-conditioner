import { describe, expect, it } from 'vitest'
import {
  acAirflowDirectionLabels,
  acAirflowDirections,
  acReducer,
  getDefaultRoomTemperature,
  isAcAirflowDirection,
  isAcStandby,
  normalizeAcState,
  resolveAutoMode,
  stepRoomTemperature,
} from '../src'

describe('room temperature & airflow helpers', () => {
  it('exposes airflow directions and labels', () => {
    expect(acAirflowDirections).toEqual(['auto', 'up', 'mid', 'down'])
    expect(acAirflowDirectionLabels.up).toBe('防直吹')
  })

  it('estimates seasonal default room temperature', () => {
    expect(getDefaultRoomTemperature(7)).toBe(30)
    expect(getDefaultRoomTemperature(1)).toBe(16)
    expect(getDefaultRoomTemperature(12)).toBe(16)
    expect(getDefaultRoomTemperature(4)).toBe(26)
  })

  it('detects standby when target temperature is already satisfied', () => {
    expect(isAcStandby({ status: false, mode: 'cold', temperature: 30 }, 26)).toBe(false)
    expect(isAcStandby({ status: true, mode: 'cold', temperature: 26 }, 25)).toBe(true)
    expect(isAcStandby({ status: true, mode: 'cold', temperature: 26 }, 26)).toBe(true)
    expect(isAcStandby({ status: true, mode: 'cold', temperature: 24 }, 28)).toBe(false)
    expect(isAcStandby({ status: true, mode: 'hot', temperature: 20 }, 24)).toBe(true)
    expect(isAcStandby({ status: true, mode: 'hot', temperature: 26 }, 20)).toBe(false)
  })

  it('moves room temperature smoothly toward target when active and ambient when idle', () => {
    const cooled = stepRoomTemperature(29, 30, { status: true, mode: 'cold', temperature: 24, fan: 'high' }, 10)
    expect(cooled).toBeLessThan(29)
    expect(cooled).toBeGreaterThanOrEqual(24)

    const warmedBack = stepRoomTemperature(25, 30, { status: false, mode: 'cold', temperature: 24 }, 20)
    expect(warmedBack).toBeGreaterThan(25)
    expect(warmedBack).toBeLessThanOrEqual(30)

    // Standby drifts back gently toward ambient without overshooting
    const standbyDrift = stepRoomTemperature(25, 30, { status: true, mode: 'cold', temperature: 26 }, 20)
    expect(standbyDrift).toBeGreaterThan(25)
  })

  it('advances across 1-second ticks at low fan and during idle/standby without stalling', () => {
    let room = 29
    for (let i = 0; i < 10; i++)
      room = stepRoomTemperature(room, 30, { status: true, mode: 'cold', temperature: 24, fan: 'low' }, 1)
    expect(room).toBeCloseTo(28.6, 3)

    let idleRoom = 24
    for (let i = 0; i < 10; i++)
      idleRoom = stepRoomTemperature(idleRoom, 30, { status: false, mode: 'cold', temperature: 24 }, 1)
    expect(idleRoom).toBeCloseTo(24.15, 3)
  })

  it('keeps standby stable with 0.5°C hysteresis instead of flipping every second at setpoint', () => {
    const state = { status: true, mode: 'cold' as const, temperature: 26 }
    let room = 26
    let standby = isAcStandby(state, room, false)
    expect(standby).toBe(true)

    // 30 consecutive 1-second ticks: 30 * 0.015 = 0.45°C <= 0.5°C hysteresis, so standby must never flip
    for (let i = 0; i < 30; i++) {
      room = stepRoomTemperature(room, 30, state, 1, standby)
      standby = isAcStandby(state, room, standby)
      expect(standby).toBe(true)
    }

    // Crossing past 26.5°C exits standby cleanly
    for (let i = 0; i < 10 && standby; i++) {
      room = stepRoomTemperature(room, 30, state, 1, standby)
      standby = isAcStandby(state, room, standby)
    }
    expect(room).toBeGreaterThan(26.5)
    expect(standby).toBe(false)
  })

  it('resolves auto mode with hysteresis and keeps target stable across updates', () => {
    expect(isAcAirflowDirection('up')).toBe(true)
    expect(isAcAirflowDirection('left')).toBe(false)
    expect(resolveAutoMode(29, 25, 'hot')).toBe('cold')
    expect(resolveAutoMode(18, 24, 'cold')).toBe('hot')
    expect(resolveAutoMode(25.2, 25, 'hot')).toBe('hot')

    // Regression: when cold/hot remembered setpoints differ (28 vs 20) at room=24°C,
    // auto-mode updates mode while holding the active setpoint steady to avoid oscillation.
    const state = normalizeAcState({ status: true, mode: 'cold', temperature: 28, temperatures: { cold: 28, hot: 20 } })
    const nextMode = resolveAutoMode(24, state.temperature, state.mode)
    expect(nextMode).toBe('hot')
    const updated = acReducer(state, { type: 'update', payload: { mode: nextMode, temperature: state.temperature } })
    expect(updated).toMatchObject({ mode: 'hot', temperature: 28 })
    expect(resolveAutoMode(24, updated.temperature, updated.mode)).toBe('hot')
  })
})
