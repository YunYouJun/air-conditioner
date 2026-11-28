// @vitest-environment happy-dom

import { describe, expect, it, vi } from 'vitest'
import {
  createAirConditionerHeadless,
  defaultAcState,
  getAcButtonAttrs,
  getAcDisplayText,
  getAcRemoteText,
  getAcRootAttrs,
  getAcUnitAttrs,
} from '../src'

const on = { ...defaultAcState, status: true }

describe('headless prop getters', () => {
  it('keeps zh display text identical to the remote text', () => {
    expect(getAcDisplayText(defaultAcState)).toBe(getAcRemoteText(defaultAcState).display)
    expect(getAcDisplayText(defaultAcState, 'zh')).toBe('待机，制冷 26°C，风速：自动，扫风：关，声音：标准')
  })

  it('writes readable english', () => {
    expect(getAcDisplayText({ ...on, swing: true }, 'en')).toBe('Running, Cool 26°C, Fan: Auto, Swing: On, Sound: Normal')
    expect(getAcDisplayText({ ...on, mode: 'hot', temperature: 20, fan: 'high', sound: 'mute' }, 'en'))
      .toBe('Running, Heat 20°C, Fan: High, Swing: Off, Sound: Mute')
    expect(getAcUnitAttrs(defaultAcState, 'en')['aria-label']).toBe('Standby, Cool 26°C, Fan: Auto, Swing: Off, Sound: Normal')
  })

  it('derives root data attributes and css variables', () => {
    const attrs = getAcRootAttrs({ ...on, temperature: 18, fan: 'high' })
    expect(attrs).toMatchObject({
      'data-status': 'on',
      'data-mode': 'cold',
      'data-fan': 'high',
      'data-swing': 'off',
      'data-sound': 'normal',
      'data-drip': 'on',
      'data-temperature': '18',
    })
    expect(attrs.style['--acw-mist']).toBe('0.89')
    expect(attrs.style['--acw-drip-cycle']).toMatch(/ms$/)
    expect(attrs.style['--acw-wind-pace']).toBe('0.7')
    expect(attrs.style['--acw-wind-strength']).toBe('1')

    const idle = getAcRootAttrs(defaultAcState)
    expect(idle['data-status']).toBe('off')
    expect(idle['data-drip']).toBe('off')
    expect(idle.style['--acw-mist']).toBe('0')
    expect(idle.style).not.toHaveProperty('--acw-drip-cycle')
    expect(getAcRootAttrs({ ...on, fan: 'low' }).style['--acw-wind-pace']).toBe('1.6')
  })

  it('describes the unit as a region', () => {
    expect(getAcUnitAttrs({ ...on, mode: 'hot' })).toMatchObject({
      'role': 'region',
      'aria-label': '运行，制热 26°C，风速：自动，扫风：关，声音：标准',
      'data-status': 'on',
      'data-mode': 'hot',
      'data-swing': 'off',
      'data-fan': 'auto',
      'data-drip': 'off',
    })
  })

  it('gives buttons labels, pressed state and boundary disabling', () => {
    expect(getAcButtonAttrs(on, 'power')).toEqual({ 'type': 'button', 'data-command': 'power', 'aria-label': '电源', 'aria-pressed': true })
    expect(getAcButtonAttrs(defaultAcState, 'power')['aria-label']).toBe('电源')
    expect(getAcButtonAttrs(on, 'power', 'en')['aria-label']).toBe('Power')
    expect(getAcButtonAttrs(defaultAcState, 'power', 'en')['aria-label']).toBe('Power')
    expect(getAcButtonAttrs(on, 'cold')['aria-pressed']).toBe(true)
    expect(getAcButtonAttrs(on, 'hot')['aria-pressed']).toBe(false)
    expect(getAcButtonAttrs({ ...on, swing: true }, 'swing')).toMatchObject({ 'aria-label': '扫风', 'aria-pressed': true })
    expect(getAcButtonAttrs(defaultAcState, 'swing', 'en')).toMatchObject({ 'aria-label': 'Swing', 'aria-pressed': false })
    expect(getAcButtonAttrs(on, 'fan', 'en')['aria-label']).toBe('Fan: Auto')
    expect(getAcButtonAttrs(on, 'fan')).not.toHaveProperty('aria-pressed')

    expect(getAcButtonAttrs({ ...on, temperature: 31 }, 'increase')['aria-disabled']).toBe(true)
    expect(getAcButtonAttrs({ ...on, temperature: 31 }, 'decrease')).not.toHaveProperty('aria-disabled')
    expect(getAcButtonAttrs({ ...on, temperature: 16 }, 'decrease', 'en')['aria-disabled']).toBe(true)
    expect(getAcButtonAttrs({ ...on, temperature: 30 }, 'increase', 'zh', { min: 18, max: 30, step: 1 })['aria-disabled']).toBe(true)
    expect(getAcButtonAttrs({ ...on, temperature: 31 }, 'increase', 'en')['aria-label']).toBe('Raise temperature')
  })
})

describe('createAirConditionerHeadless', () => {
  const create = (options = {}) => createAirConditionerHeadless({ storage: null, ...options })

  it('runs remote commands like the real remote', () => {
    const ac = create()
    expect(ac.getState().status).toBe(false)
    ac.run('hot')
    expect(ac.getState()).toMatchObject({ status: true, mode: 'hot' })
    ac.run('cold')
    expect(ac.getState().mode).toBe('cold')
    ac.run('increase')
    expect(ac.getState().temperature).toBe(27)
    ac.run('decrease')
    ac.run('decrease')
    expect(ac.getState().temperature).toBe(25)
    ac.run('fan')
    expect(ac.getState().fan).toBe('low')
    ac.run('swing')
    expect(ac.getState().swing).toBe(true)
    ac.run('sound')
    expect(ac.getState().sound).toBe('sleep')
    ac.run('power')
    expect(ac.getState().status).toBe(false)
  })

  it('offers named methods and a reset', () => {
    const ac = create({ initialState: { temperature: 24 } })
    ac.setMode('hot')
    expect(ac.getState()).toMatchObject({ mode: 'hot', status: false })
    ac.togglePower()
    ac.increase()
    ac.cycleFan()
    ac.toggleSwing()
    ac.cycleSound()
    expect(ac.getState()).toMatchObject({ status: true, fan: 'low', swing: true, sound: 'sleep' })
    ac.reset()
    expect(ac.getState()).toMatchObject({ status: false, mode: 'cold', temperature: 24, fan: 'auto', swing: false, sound: 'normal' })
  })

  it('notifies subscribers and exposes props with the current state and locale', () => {
    const ac = create({ locale: 'en' })
    const listener = vi.fn()
    const stop = ac.subscribe(listener)
    ac.run('cold')
    expect(listener).toHaveBeenCalledTimes(1)
    expect(ac.getRootProps()['data-status']).toBe('on')
    expect(ac.getUnitProps()['aria-label']).toBe('Running, Cool 26°C, Fan: Auto, Swing: Off, Sound: Normal')
    expect(ac.getDisplayProps()).toMatchObject({ 'role': 'img', 'data-mode': 'cold' })
    expect(ac.getButtonProps('power')).toMatchObject({ 'aria-label': 'Power', 'aria-pressed': true })
    stop()
    ac.run('increase')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('stops disabling buttons at custom limits', () => {
    const ac = create({ limits: { min: 20, max: 22, step: 1 }, initialState: { temperature: 22 } })
    expect(ac.getButtonProps('increase')['aria-disabled']).toBe(true)
    expect(ac.getButtonProps('decrease')).not.toHaveProperty('aria-disabled')
  })

  it('binds a press-repeat temperature button and honors limits', () => {
    vi.useFakeTimers()
    try {
      const ac = create({ initialState: { status: true, temperature: 28 } })
      const listener = vi.fn()
      ac.subscribe(listener)
      const button = document.createElement('button')
      const unbind = ac.bindTempButton(button, 'increase')
      button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
      expect(ac.getState().temperature).toBe(29)
      vi.advanceTimersByTime(500 + 200 * 6)
      button.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }))
      expect(ac.getState().temperature).toBe(31)

      // Activating at max limit (aria-disabled) must not dispatch or emit a limit notification.
      const callsAtLimit = listener.mock.calls.length
      button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
      button.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }))
      expect(listener).toHaveBeenCalledTimes(callsAtLimit)

      unbind()
      button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
      expect(ac.getState().temperature).toBe(31)
    }
    finally {
      vi.useRealTimers()
    }
  })
})
