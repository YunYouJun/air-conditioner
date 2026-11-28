import type { AcFanSpeed, AcMode, AcSoundMode, AcSoundProfile } from '@yunlefun-home/air-conditioner-core'
import { createAcAudioController } from '@yunlefun-home/air-conditioner-core'

let audioController: ReturnType<typeof createAcAudioController> | undefined

export interface AudioControllerInit {
  soundMode?: AcSoundMode
  fanSpeed?: AcFanSpeed
  mode?: AcMode
  standby?: boolean
  soundProfile?: AcSoundProfile
}

/**
 * 页面内共用的音频控制器，完全通过 Web Audio 实时合成空调音效。
 */
export function getAudioController(
  soundModeOrInit?: AcSoundMode | AudioControllerInit,
  fanSpeed?: AcFanSpeed,
) {
  const init: AudioControllerInit = typeof soundModeOrInit === 'string'
    ? { soundMode: soundModeOrInit, fanSpeed }
    : (soundModeOrInit ?? {})

  audioController ||= createAcAudioController({}, {
    soundMode: init.soundMode,
    fanSpeed: init.fanSpeed,
    mode: init.mode,
    standby: init.standby,
    soundProfile: init.soundProfile,
  })

  return audioController
}

/**
 * 已经创建的音频控制器；还没有任何操作时返回 undefined（浏览器要求先有用户手势才能出声）。
 */
export function peekAudioController() {
  return audioController
}
