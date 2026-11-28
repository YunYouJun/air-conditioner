import type { AcRemoteCommand } from '@yunlefun-home/air-conditioner-core'
import { maxTemperature, minTemperature } from '@yunlefun-home/air-conditioner-core'

const HOLD_DELAY_MS = 380
const REPEAT_INTERVAL_MS = 110

interface RemoteInternalState {
  _holdTimer?: ReturnType<typeof setTimeout>
  _repeatTimer?: ReturnType<typeof setInterval>
  _alertDelayTimer?: ReturnType<typeof setTimeout>
  _alertTimer?: ReturnType<typeof setTimeout>
  _lastTouchAt?: number
  _detached?: boolean
}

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
    temperature: {
      type: Number,
      value: 26,
    },
    fan: {
      type: String,
      value: 'auto',
    },
    isAutoFan: {
      type: Boolean,
      value: true,
    },
    fanBars: {
      type: Number,
      value: 0,
    },
    swing: {
      type: Boolean,
      value: false,
    },
    sound: {
      type: String,
      value: 'normal',
    },
    icons: {
      type: Object,
      value: {},
    },
    displayText: {
      type: String,
      value: '',
    },
    alertTick: {
      type: Number,
      value: 0,
    },
    dark: {
      type: Boolean,
      value: false,
    },
  },

  data: {
    alertShaking: false,
  },

  observers: {
    alertTick(next: number) {
      if (!next)
        return
      const internal = this as unknown as RemoteInternalState
      if (internal._detached)
        return
      this.clearAlertTimers()
      this.setData({ alertShaking: false })
      internal._alertDelayTimer = setTimeout(() => {
        internal._alertDelayTimer = undefined
        if (internal._detached)
          return
        this.setData({ alertShaking: true })
        internal._alertTimer = setTimeout(() => {
          internal._alertTimer = undefined
          if (!internal._detached)
            this.setData({ alertShaking: false })
        }, 380)
      }, 16)
    },
  },

  lifetimes: {
    attached() {
      const internal = this as unknown as RemoteInternalState
      internal._detached = false
    },

    detached() {
      const internal = this as unknown as RemoteInternalState
      internal._detached = true
      this.clearRepeatTimers()
      this.clearAlertTimers()
    },
  },

  methods: {
    clearAlertTimers() {
      const internal = this as unknown as RemoteInternalState
      if (internal._alertDelayTimer) {
        clearTimeout(internal._alertDelayTimer)
        internal._alertDelayTimer = undefined
      }
      if (internal._alertTimer) {
        clearTimeout(internal._alertTimer)
        internal._alertTimer = undefined
      }
    },

    clearRepeatTimers() {
      const internal = this as unknown as RemoteInternalState
      if (internal._holdTimer) {
        clearTimeout(internal._holdTimer)
        internal._holdTimer = undefined
      }
      if (internal._repeatTimer) {
        clearInterval(internal._repeatTimer)
        internal._repeatTimer = undefined
      }
    },

    clearTransientUi() {
      this.clearRepeatTimers()
      this.clearAlertTimers()
      if (this.data.alertShaking)
        this.setData({ alertShaking: false })
    },

    emitCommand(command: AcRemoteCommand) {
      this.triggerEvent('command', { command })
    },

    onCommandTap(e: WechatMiniprogram.BaseEvent) {
      const command = e.currentTarget.dataset.command as AcRemoteCommand | undefined
      if (command)
        this.emitCommand(command)
    },

    onTempTouchStart(e: WechatMiniprogram.TouchEvent) {
      const direction = e.currentTarget.dataset.direction as 'increase' | 'decrease' | undefined
      if (!direction)
        return

      const internal = this as unknown as RemoteInternalState
      internal._lastTouchAt = Date.now()
      this.clearRepeatTimers()
      this.emitCommand(direction)

      internal._holdTimer = setTimeout(() => {
        internal._repeatTimer = setInterval(() => {
          if (internal._detached) {
            this.clearRepeatTimers()
            return
          }
          const temp = this.data.temperature
          if (
            (direction === 'increase' && temp >= maxTemperature)
            || (direction === 'decrease' && temp <= minTemperature)
          ) {
            this.clearRepeatTimers()
            return
          }
          this.emitCommand(direction)
        }, REPEAT_INTERVAL_MS)
      }, HOLD_DELAY_MS)
    },

    onTempTouchEnd() {
      this.clearRepeatTimers()
    },

    onTempTap(e: WechatMiniprogram.BaseEvent) {
      const internal = this as unknown as RemoteInternalState
      if (internal._lastTouchAt && Date.now() - internal._lastTouchAt < 600)
        return
      const direction = e.currentTarget.dataset.direction as 'increase' | 'decrease' | undefined
      if (direction)
        this.emitCommand(direction)
    },
  },
})
