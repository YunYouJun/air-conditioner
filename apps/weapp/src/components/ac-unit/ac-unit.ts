import { YUN_LOGO_SVG_DATA_URI } from '../../utils/icons'

const MIST_OFFSETS = [
  { left: '10%', delayMs: 0 },
  { left: '30%', delayMs: -1700 },
  { left: '50%', delayMs: -850 },
  { left: '70%', delayMs: -2600 },
  { left: '90%', delayMs: -3500 },
]

const VANE_BARS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]

Component({
  options: {
    virtualHost: true,
  },

  properties: {
    status: {
      type: Boolean,
      value: false,
    },
    mode: {
      type: String,
      value: 'cold',
    },
    modeIcon: {
      type: String,
      value: '❄️',
    },
    temperature: {
      type: Number,
      value: 26,
    },
    fan: {
      type: String,
      value: 'auto',
    },
    swing: {
      type: Boolean,
      value: false,
    },
    mist: {
      type: Number,
      value: 0,
    },
    hasMist: {
      type: Boolean,
      value: false,
    },
    hasDrip: {
      type: Boolean,
      value: false,
    },
    dripCycleMs: {
      type: Number,
      value: 12000,
    },
    windPace: {
      type: Number,
      value: 1,
    },
    windStrength: {
      type: Number,
      value: 1,
    },
    noteMessage: {
      type: String,
      value: '',
    },
    noteDetail: {
      type: String,
      value: '',
    },
    noteMode: {
      type: String,
      value: 'cold',
    },
    leafIconUri: {
      type: String,
      value: '',
    },
    dark: {
      type: Boolean,
      value: false,
    },
  },

  data: {
    logoUri: YUN_LOGO_SVG_DATA_URI,
    mistPuffs: MIST_OFFSETS,
    vaneBars: VANE_BARS,
    selftesting: false,
    tempDir: '',
    modePop: false,
  },

  observers: {
    status(next: boolean) {
      const state = this as unknown as {
        _prevStatus?: boolean
        _selftestTimer?: ReturnType<typeof setTimeout>
      }
      const prev = state._prevStatus
      state._prevStatus = next

      if (state._selftestTimer)
        clearTimeout(state._selftestTimer)

      if (prev === false && next === true) {
        this.setData({ selftesting: true })
        state._selftestTimer = setTimeout(() => {
          this.setData({ selftesting: false })
        }, 560)
      }
      else if (!next) {
        this.setData({ selftesting: false })
      }
    },

    temperature(next: number) {
      const state = this as unknown as {
        _prevTemp?: number
        _tempTimer?: ReturnType<typeof setTimeout>
      }
      const prev = state._prevTemp
      state._prevTemp = next
      if (prev === undefined || prev === next)
        return

      if (state._tempTimer)
        clearTimeout(state._tempTimer)

      this.setData({ tempDir: next > prev ? 'up' : 'down' })
      state._tempTimer = setTimeout(() => {
        this.setData({ tempDir: '' })
      }, 260)
    },

    mode(next: string) {
      const state = this as unknown as {
        _prevMode?: string
        _modeTimer?: ReturnType<typeof setTimeout>
      }
      const prev = state._prevMode
      state._prevMode = next
      if (prev === undefined || prev === next)
        return

      if (state._modeTimer)
        clearTimeout(state._modeTimer)

      this.setData({ modePop: true })
      state._modeTimer = setTimeout(() => {
        this.setData({ modePop: false })
      }, 280)
    },
  },

  lifetimes: {
    attached() {
      const state = this as unknown as {
        _prevStatus?: boolean
        _prevTemp?: number
        _prevMode?: string
      }
      state._prevStatus = this.data.status
      state._prevTemp = this.data.temperature
      state._prevMode = this.data.mode
    },

    detached() {
      const state = this as unknown as {
        _selftestTimer?: ReturnType<typeof setTimeout>
        _tempTimer?: ReturnType<typeof setTimeout>
        _modeTimer?: ReturnType<typeof setTimeout>
      }
      if (state._selftestTimer)
        clearTimeout(state._selftestTimer)
      if (state._tempTimer)
        clearTimeout(state._tempTimer)
      if (state._modeTimer)
        clearTimeout(state._modeTimer)
    },
  },

  methods: {
    onDripIteration() {
      if (this.data.hasDrip)
        this.triggerEvent('drip')
    },
  },
})
