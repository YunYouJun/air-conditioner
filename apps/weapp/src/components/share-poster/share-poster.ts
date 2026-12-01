import type { AcFanSpeed, AcMode, AcSoundMode, AcState } from '@yunlefun-home/air-conditioner-core'
import type { SnapshotNodeLike } from '../../utils/poster'
import type { SharePosterCopy } from '../../utils/share'
import { triggerHaptic } from '../../utils/haptics'
import { AC_BRAND_LOGO_URIS, YUN_LOGO_SVG_DATA_URI } from '../../utils/icons'
import { captureSnapshotToFile, openShareImageMenu, removeTempPosterFile } from '../../utils/poster'
import { buildSharePosterCopy, buildShareQuery } from '../../utils/share'

const DEFAULT_POSTER_COPY: SharePosterCopy = {
  badge: '待机中',
  headline: '送你一台便携夏日云空调',
  subtitle: '随时随地清凉一夏 · 拟真白噪音与触感',
  tempText: '--',
  modeIcon: '',
  accentMode: 'off',
}

Component({
  options: {
    virtualHost: true,
  },

  properties: {
    visible: {
      type: Boolean,
      value: false,
    },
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
    sound: {
      type: String,
      value: 'normal',
    },
    swing: {
      type: Boolean,
      value: false,
    },
    roomTempText: {
      type: String,
      value: '26.0',
    },
    standby: {
      type: Boolean,
      value: false,
    },
    dark: {
      type: Boolean,
      value: false,
    },
    hapticsEnabled: {
      type: Boolean,
      value: true,
    },
  },

  data: {
    brandLogoUri: AC_BRAND_LOGO_URIS.off,
    logoUri: YUN_LOGO_SVG_DATA_URI,
    mpCodeSrc: '/assets/images/mp-code.png',
    posterCopy: DEFAULT_POSTER_COPY,
    capturing: false,
    fallbackImagePath: '',
    statusHint: '',
  },

  observers: {
    'status, mode, temperature, fan, roomTempText, standby': function updatePosterCopy(
      status: boolean,
      mode: string,
      temperature: number,
      fan: string,
      roomTempText: string,
      standby: boolean,
    ) {
      const state: AcState = {
        status,
        mode: (mode === 'hot' ? 'hot' : 'cold') as AcMode,
        temperature,
        fan: fan as AcFanSpeed,
        swing: this.data.swing,
        sound: this.data.sound as AcSoundMode,
      }
      const posterCopy = buildSharePosterCopy(state, { roomTempText, standby })
      this.setData({
        posterCopy,
        brandLogoUri: AC_BRAND_LOGO_URIS[posterCopy.accentMode],
      })
    },
  },

  lifetimes: {
    attached() {
      const state = this as unknown as { _mounted?: boolean }
      state._mounted = true
    },

    detached() {
      const state = this as unknown as { _mounted?: boolean, _tempFilePath?: string }
      state._mounted = false
      removeTempPosterFile(state._tempFilePath)
      state._tempFilePath = undefined
    },
  },

  methods: {
    onCardTap() {},

    onClose() {
      const state = this as unknown as { _tempFilePath?: string }
      triggerHaptic('tap', this.data.hapticsEnabled)
      removeTempPosterFile(state._tempFilePath)
      state._tempFilePath = undefined
      this.setData({
        capturing: false,
        fallbackImagePath: '',
        statusHint: '',
      })
      this.triggerEvent('close')
    },

    async onSharePoster() {
      if (this.data.capturing)
        return

      const internal = this as unknown as { _mounted?: boolean, _tempFilePath?: string }
      triggerHaptic('tap', this.data.hapticsEnabled)

      const acState: AcState = {
        status: this.data.status,
        mode: (this.data.mode === 'hot' ? 'hot' : 'cold') as AcMode,
        temperature: this.data.temperature,
        fan: this.data.fan as AcFanSpeed,
        swing: this.data.swing,
        sound: this.data.sound as AcSoundMode,
      }
      const entrancePath = `/pages/index/index?${buildShareQuery(acState)}`

      if (this.data.fallbackImagePath) {
        const outcome = await openShareImageMenu(this.data.fallbackImagePath, { entrancePath })
        if (!internal._mounted)
          return
        if (outcome === 'unsupported' || outcome === 'failed') {
          this.setData({ statusHint: '长按上方海报可发送给朋友或保存图片' })
        }
        else {
          this.setData({ statusHint: '' })
        }
        return
      }

      this.setData({ capturing: true, statusHint: '' })

      try {
        const snapshotNode = await new Promise<SnapshotNodeLike | null>((resolve) => {
          this.createSelectorQuery()
            .select('#ac-poster-snapshot')
            .node()
            .exec((res: Array<{ node?: SnapshotNodeLike } | null>) => {
              resolve(res?.[0]?.node ?? null)
            })
        })

        if (!internal._mounted)
          return

        if (!snapshotNode || typeof snapshotNode.takeSnapshot !== 'function') {
          this.setData({
            capturing: false,
            statusHint: '当前环境暂不支持一键生成，可直接截图分享',
          })
          return
        }

        const filePath = await captureSnapshotToFile(snapshotNode)
        if (!internal._mounted) {
          removeTempPosterFile(filePath)
          return
        }

        if (internal._tempFilePath && internal._tempFilePath !== filePath)
          removeTempPosterFile(internal._tempFilePath)
        internal._tempFilePath = filePath

        const outcome = await openShareImageMenu(filePath, { entrancePath })
        if (!internal._mounted)
          return

        if (outcome === 'unsupported' || outcome === 'failed') {
          this.setData({
            capturing: false,
            fallbackImagePath: filePath,
            statusHint: '长按上方海报可发送给朋友或保存图片',
          })
          return
        }

        this.setData({
          capturing: false,
          statusHint: '',
        })
      }
      catch {
        if (!internal._mounted)
          return
        this.setData({
          capturing: false,
          statusHint: '生成海报失败，请稍后重试或直接截图分享',
        })
      }
    },
  },
})
