import type {
  AcAction,
  AcChangeEvent,
  AcNotification,
  AcRemoteCommand,
  AcSoundProfile,
  AcState,
  AirConditionerStore,
} from '@yunlefun-home/air-conditioner-core'
import type { AcAppGlobalData } from '../../app'
import type { WxAcAudioController } from '../../utils/audio'
import type { AcRemoteIconUris } from '../../utils/icons'
import type { AcWeappPrefs } from '../../utils/storage'
import type { AcWeappViewModel } from '../../utils/view-model'
import {
  acSoundProfileLabels,
  createAcNotificationPresenter,
  createAirConditionerStore,
  getDefaultRoomTemperature,
  isAcStandby,
  stepRoomTemperature,
} from '@yunlefun-home/air-conditioner-core'
import { createWxAcAudio } from '../../utils/audio'
import { triggerHaptic } from '../../utils/haptics'
import { getRemoteIconCacheKey, getRemoteIconUris } from '../../utils/icons'
import { buildShareQuery, buildShareTitle, parseShareQuery } from '../../utils/share'
import { createSanitizedAcStorage, createWxStorage, readWeappPrefs, writeWeappPrefs } from '../../utils/storage'
import { buildAcViewModel } from '../../utils/view-model'

const NOTE_DISPLAY_MS = 3600

interface PageRuntime {
  store: AirConditionerStore
  audio: WxAcAudioController
  presenter: ReturnType<typeof createAcNotificationPresenter>
  prefs: AcWeappPrefs
  ambientTemp: number
  roomTemp: number
  isPageVisible: boolean
  lastIconKey?: string
  lastIcons?: AcRemoteIconUris
  lastViewSnapshot?: Partial<AcWeappViewModel & { keepScreenOn: boolean, hapticsEnabled: boolean }>
  unsubscribe?: () => void
  roomTimer?: ReturnType<typeof setInterval>
  noteTimer?: ReturnType<typeof setTimeout>
  themeListener?: WechatMiniprogram.OnThemeChangeCallback
  wasHidden?: boolean
}

function getNavBarMetrics(): { statusBarHeight: number, navContentHeight: number } {
  let statusBarHeight = 44
  let navContentHeight = 44

  try {
    if (typeof wx.getWindowInfo === 'function') {
      const info = wx.getWindowInfo()
      if (info.statusBarHeight > 0)
        statusBarHeight = info.statusBarHeight
    }
    if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
      const rect = wx.getMenuButtonBoundingClientRect()
      if (rect && rect.height > 0 && rect.top >= statusBarHeight) {
        navContentHeight = rect.height + (rect.top - statusBarHeight) * 2
      }
    }
  }
  catch {
    // Fallback to standard iOS notch metrics
  }

  return { statusBarHeight, navContentHeight }
}

function commandToAction(command: AcRemoteCommand): AcAction {
  switch (command) {
    case 'power':
      return { type: 'toggleStatus' }
    case 'cold':
    case 'hot':
      return { type: 'mode', mode: command, powerOn: true }
    case 'increase':
      return { type: 'increment' }
    case 'decrease':
      return { type: 'decrement' }
    case 'swing':
      return { type: 'toggleSwing' }
    case 'sound':
      return { type: 'cycleSound' }
    case 'fan':
      return { type: 'cycleFan' }
  }
}

Page({
  data: {
    statusBarHeight: 44,
    navContentHeight: 44,
    dark: false,
    status: false,
    mode: 'cold',
    modeIcon: '❄️',
    modeLabel: '制冷',
    temperature: 26,
    fan: 'auto',
    fanLabel: '自动',
    fanBars: 0,
    isAutoFan: true,
    sound: 'normal',
    soundLabel: '标准',
    soundProfile: 'classic' as AcSoundProfile,
    soundProfileLabel: acSoundProfileLabels.classic,
    swing: false,
    mist: 0,
    hasMist: false,
    hasDrip: false,
    dripCycleMs: 12000,
    windPace: 1,
    windStrength: 1,
    roomTempText: '26.0',
    standby: false,
    displayText: '',
    icons: {},
    noteMessage: '',
    noteDetail: '',
    noteMode: 'cold',
    alertTick: 0,
    keepScreenOn: false,
    hapticsEnabled: true,
    sharePosterVisible: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    const app = getApp<{ globalData: AcAppGlobalData }>()
    const dark = app?.globalData?.theme === 'dark'
    const nav = getNavBarMetrics()

    const storage = createSanitizedAcStorage(createWxStorage())
    const prefs = readWeappPrefs(storage)
    const shareOverrides = parseShareQuery(query)
    const ambientTemp = getDefaultRoomTemperature()

    const presenter = createAcNotificationPresenter()
    const store = createAirConditionerStore({
      storage,
      initialState: Object.keys(shareOverrides).length > 0 ? shareOverrides : undefined,
      onNotify: (notification, event) => {
        this.handleNotification(notification, event)
      },
    })

    const initialState = store.getState()
    const initialStandby = isAcStandby(initialState, ambientTemp)
    const audio = createWxAcAudio({
      soundMode: initialState.sound,
      fanSpeed: initialState.fan ?? 'auto',
      mode: initialState.mode,
      standby: initialStandby,
      soundProfile: prefs.soundProfile,
    })

    const runtime: PageRuntime = {
      store,
      audio,
      presenter,
      prefs,
      ambientTemp,
      roomTemp: ambientTemp,
      isPageVisible: true,
    }
    ;(this as unknown as { _runtime?: PageRuntime })._runtime = runtime

    runtime.unsubscribe = store.subscribe((event) => {
      const standby = isAcStandby(event.state, runtime.roomTemp)
      if (runtime.isPageVisible)
        audio.handleChange(event, standby)
      this.syncView(event.state, runtime)
    })

    if (typeof wx.onThemeChange === 'function') {
      runtime.themeListener = (res) => {
        const nextDark = res.theme === 'dark'
        this.setData({ dark: nextDark })
        this.syncView(store.getState(), runtime, nextDark)
      }
      wx.onThemeChange(runtime.themeListener)
    }

    this.setData({
      statusBarHeight: nav.statusBarHeight,
      navContentHeight: nav.navContentHeight,
      dark,
      keepScreenOn: prefs.keepScreenOn,
      hapticsEnabled: prefs.hapticsEnabled,
    })

    this.syncView(initialState, runtime, dark)
    this.applyKeepScreenOn(prefs.keepScreenOn && initialState.status)
    this.startRoomLoop(runtime)

    if (initialState.status)
      audio.resumeFromBackground(initialState, initialStandby)
  },

  onShow() {
    const runtime = this.getRuntime()
    if (!runtime)
      return

    runtime.isPageVisible = true
    const state = runtime.store.getState()
    const standby = isAcStandby(state, runtime.roomTemp)
    this.startRoomLoop(runtime)
    this.applyKeepScreenOn(runtime.prefs.keepScreenOn && state.status)
    if (runtime.wasHidden) {
      runtime.wasHidden = false
      if (state.status)
        runtime.audio.resumeFromBackground(state, standby)
    }
  },

  onHide() {
    const runtime = this.getRuntime()
    if (!runtime)
      return

    runtime.isPageVisible = false
    runtime.wasHidden = true
    const remote = this.selectComponent('#remote') as { clearTransientUi?: () => void } | null
    remote?.clearTransientUi?.()
    if (runtime.noteTimer) {
      clearTimeout(runtime.noteTimer)
      runtime.noteTimer = undefined
    }
    if (this.data.noteMessage || this.data.noteDetail) {
      this.setData({
        noteMessage: '',
        noteDetail: '',
      })
    }
    this.stopRoomLoop(runtime)
    runtime.audio.pauseForBackground()
    this.applyKeepScreenOn(false)
  },

  onUnload() {
    const runtime = this.getRuntime()
    if (!runtime)
      return

    runtime.isPageVisible = false
    this.stopRoomLoop(runtime)
    if (runtime.noteTimer)
      clearTimeout(runtime.noteTimer)
    runtime.unsubscribe?.()
    if (runtime.themeListener && typeof wx.offThemeChange === 'function')
      wx.offThemeChange(runtime.themeListener)
    runtime.audio.dispose()
    this.applyKeepScreenOn(false)
  },

  onShareAppMessage() {
    const runtime = this.getRuntime()
    const state = runtime?.store.getState()
    if (!state) {
      return {
        title: '便携小空调 · 随时随地清凉一夏',
        path: '/pages/index/index',
      }
    }
    return {
      title: buildShareTitle(state),
      path: `/pages/index/index?${buildShareQuery(state)}`,
    }
  },

  onShareTimeline() {
    const runtime = this.getRuntime()
    const state = runtime?.store.getState()
    return {
      title: state ? buildShareTitle(state) : '便携小空调 · 随时随地清凉一夏',
      query: state ? buildShareQuery(state) : '',
    }
  },

  getRuntime(): PageRuntime | undefined {
    return (this as unknown as { _runtime?: PageRuntime })._runtime
  },

  syncView(state: AcState, runtime: PageRuntime, darkOverride?: boolean) {
    const dark = darkOverride ?? this.data.dark
    const standby = isAcStandby(state, runtime.roomTemp)
    const iconKey = getRemoteIconCacheKey(state, dark)
    if (iconKey !== runtime.lastIconKey || !runtime.lastIcons) {
      runtime.lastIconKey = iconKey
      runtime.lastIcons = getRemoteIconUris(state, dark)
    }

    const vm = buildAcViewModel(state, {
      roomTemperature: runtime.roomTemp,
      standby,
      soundProfile: runtime.prefs.soundProfile,
      dark,
      cachedIcons: runtime.lastIcons,
    })

    const nextPayload = {
      ...vm,
      keepScreenOn: runtime.prefs.keepScreenOn,
      hapticsEnabled: runtime.prefs.hapticsEnabled,
    }

    const prev = runtime.lastViewSnapshot
    const patch: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(nextPayload)) {
      if (!prev || prev[key as keyof typeof prev] !== value)
        patch[key] = value
    }

    runtime.lastViewSnapshot = nextPayload
    if (Object.keys(patch).length > 0)
      this.setData(patch)
  },

  handleNotification(notification: AcNotification, event: AcChangeEvent) {
    const runtime = this.getRuntime()
    if (!runtime || !runtime.isPageVisible)
      return

    const presentation = runtime.presenter(notification, event.state)
    if (presentation === 'shake') {
      triggerHaptic('limit', runtime.prefs.hapticsEnabled)
      this.setData({ alertTick: this.data.alertTick + 1 })
      return
    }

    if (presentation === 'note') {
      if (runtime.noteTimer)
        clearTimeout(runtime.noteTimer)

      this.setData({
        noteMessage: notification.message,
        noteDetail: notification.detail ?? '',
        noteMode: event.state.mode,
      })

      runtime.noteTimer = setTimeout(() => {
        runtime.noteTimer = undefined
        if (!runtime.isPageVisible)
          return
        this.setData({
          noteMessage: '',
          noteDetail: '',
        })
      }, NOTE_DISPLAY_MS)
    }
  },

  startRoomLoop(runtime: PageRuntime) {
    if (runtime.roomTimer)
      return

    runtime.roomTimer = setInterval(() => {
      if (!runtime.isPageVisible)
        return
      const state = runtime.store.getState()
      const nextRoom = stepRoomTemperature(runtime.roomTemp, runtime.ambientTemp, state, 1)
      if (nextRoom !== runtime.roomTemp) {
        runtime.roomTemp = nextRoom
        const nextRoomText = nextRoom.toFixed(1)
        const nextStandby = isAcStandby(state, nextRoom)
        runtime.audio.setStandby(nextStandby)

        if (nextRoomText !== this.data.roomTempText || nextStandby !== this.data.standby) {
          if (runtime.lastViewSnapshot) {
            runtime.lastViewSnapshot.roomTempText = nextRoomText
            runtime.lastViewSnapshot.standby = nextStandby
          }
          this.setData({
            roomTempText: nextRoomText,
            standby: nextStandby,
          })
        }
      }
    }, 1000)
  },

  stopRoomLoop(runtime: PageRuntime) {
    if (runtime.roomTimer) {
      clearInterval(runtime.roomTimer)
      runtime.roomTimer = undefined
    }
  },

  applyKeepScreenOn(keepScreenOn: boolean) {
    if (typeof wx.setKeepScreenOn === 'function') {
      wx.setKeepScreenOn({
        keepScreenOn,
        fail: () => {},
      })
    }
  },

  onRemoteCommand(e: WechatMiniprogram.CustomEvent<{ command: AcRemoteCommand }>) {
    const runtime = this.getRuntime()
    const command = e.detail?.command
    if (!runtime || !runtime.isPageVisible || !command)
      return

    runtime.audio.unlock()
    triggerHaptic(command === 'power' ? 'power' : 'tap', runtime.prefs.hapticsEnabled)

    const event = runtime.store.dispatch(commandToAction(command))
    this.applyKeepScreenOn(runtime.prefs.keepScreenOn && event.state.status)
  },

  onDrip() {
    const runtime = this.getRuntime()
    if (!runtime || !runtime.isPageVisible)
      return
    runtime.audio.drip()
  },

  onToggleSoundProfile() {
    const runtime = this.getRuntime()
    if (!runtime)
      return

    const nextProfile: AcSoundProfile = runtime.prefs.soundProfile === 'classic' ? 'modern' : 'classic'
    runtime.prefs = { ...runtime.prefs, soundProfile: nextProfile }
    writeWeappPrefs(runtime.prefs)
    runtime.audio.setSoundProfile(nextProfile)
    triggerHaptic('toggle', runtime.prefs.hapticsEnabled)
    this.syncView(runtime.store.getState(), runtime)
  },

  onToggleKeepScreenOn() {
    const runtime = this.getRuntime()
    if (!runtime)
      return

    const keepScreenOn = !runtime.prefs.keepScreenOn
    runtime.prefs = { ...runtime.prefs, keepScreenOn }
    writeWeappPrefs(runtime.prefs)
    triggerHaptic('toggle', runtime.prefs.hapticsEnabled)
    this.applyKeepScreenOn(keepScreenOn && runtime.store.getState().status)
    this.syncView(runtime.store.getState(), runtime)
  },

  onToggleHaptics() {
    const runtime = this.getRuntime()
    if (!runtime)
      return

    const hapticsEnabled = !runtime.prefs.hapticsEnabled
    runtime.prefs = { ...runtime.prefs, hapticsEnabled }
    writeWeappPrefs(runtime.prefs)
    if (hapticsEnabled)
      triggerHaptic('toggle', true)
    this.syncView(runtime.store.getState(), runtime)
  },

  onOpenSharePoster() {
    const runtime = this.getRuntime()
    triggerHaptic('tap', runtime?.prefs.hapticsEnabled ?? this.data.hapticsEnabled)
    this.setData({ sharePosterVisible: true })
  },

  onCloseSharePoster() {
    this.setData({ sharePosterVisible: false })
  },
})
