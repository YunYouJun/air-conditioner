import { defaultAcState } from '@yunlefun-home/air-conditioner-core'
import { describe, expect, it } from 'vitest'
import { AC_ENERGY_LABEL_VIEW, buildAcViewModel } from '../utils/view-model'

describe('weapp view model', () => {
  it('derives condensation, fan, and room state accurately', () => {
    const vm = buildAcViewModel(
      {
        ...defaultAcState,
        status: true,
        mode: 'cold',
        temperature: 16,
        fan: 'high',
        swing: true,
      },
      {
        roomTemperature: 28.46,
        standby: false,
        soundProfile: 'modern',
        dark: false,
      },
    )

    expect(vm.hasMist).toBe(true)
    expect(vm.mist).toBe(1)
    expect(vm.hasDrip).toBe(true)
    expect(vm.dripCycleMs).toBe(7200)
    expect(vm.windPace).toBe(0.7)
    expect(vm.fanBars).toBe(3)
    expect(vm.isAutoFan).toBe(false)
    expect(vm.roomTempText).toBe('28.5')
    expect(vm.soundProfileLabel).toBe('静音室内机')
  })

  it('precomputes Grade 1 energy label dot rows from core', () => {
    expect(AC_ENERGY_LABEL_VIEW.topRows).toHaveLength(1)
    expect(AC_ENERGY_LABEL_VIEW.detailRows).toHaveLength(3)
    expect(AC_ENERGY_LABEL_VIEW.levels).toHaveLength(4)
    expect(AC_ENERGY_LABEL_VIEW.footerRow.dots).toHaveLength(8)
  })
})
