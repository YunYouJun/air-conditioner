import type { AcAirflowDirection, AcSoundProfile, AcVoiceCommandResult } from '@yunlefun-home/air-conditioner-core'
import type { FC } from 'react'
import type { AcUnitStyle } from '~/lib/AirConditioner'
import { acAirflowDirectionLabels, acAirflowDirections, acSoundProfileLabels, acSoundProfiles } from '@yunlefun-home/air-conditioner-core'
import { VoiceCommandInput } from './VoiceControl'

const unitStyles: { value: AcUnitStyle, label: string }[] = [
  { value: 'wall', label: '挂机' },
  { value: 'tower', label: '柜机' },
  { value: 'central', label: '中央空调' },
]

export interface ExtraControlsPanelProps {
  show3D: boolean
  swing: boolean
  unitStyle: AcUnitStyle
  onUnitStyleChange: (style: AcUnitStyle) => void
  soundProfile: AcSoundProfile
  onSoundProfileChange: (profile: AcSoundProfile) => void
  roomTemp: number
  ambientTemp: number
  standby: boolean
  onAmbientChange: (next: number) => void
  autoMode: boolean
  onAutoModeChange: (enabled: boolean) => void
  airflowDirection: AcAirflowDirection
  onAirflowDirectionChange: (direction: AcAirflowDirection) => void
  humidify: boolean
  onHumidifyChange: (enabled: boolean) => void
  miteRemoval: boolean
  onMiteRemovalToggle: () => void
  dustLevel: number
  onOpenFilterClean: () => void
  onSimulateDust: () => void
  onVoiceApply: (result: AcVoiceCommandResult) => void
  onVoiceUnrecognized: (transcript: string) => void
}

/**
 * 扩展功能面板：机型款式、静音室内机音效、室温待机、自动/风向/加湿/除螨、滤网拆洗与口令控制。
 */
export const ExtraControlsPanel: FC<ExtraControlsPanelProps> = (props) => {
  const cleanPercent = Math.max(0, Math.round(100 - props.dustLevel))

  return (
    <section id="ac-extra-panel" className="ac-panel" aria-label="空调扩展功能">
      {/* 1. 机型款式与室内机音效 (#47 / #147) */}
      <div className="ac-panel__row">
        <span className="ac-panel__label">空调款式</span>
        {props.show3D
          ? <span className="ac-panel__hint">3D 模式下支持挂机 / 柜机，切回 2D 可体验中央空调</span>
          : (
              <div className="ac-segment" role="group" aria-label="2D空调款式">
                {unitStyles.map(item => (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={props.unitStyle === item.value}
                    onClick={() => props.onUnitStyleChange(item.value)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
      </div>

      <div className="ac-panel__row">
        <span className="ac-panel__label">风声风格</span>
        <div className="ac-segment" role="group" aria-label="室内机音效">
          {acSoundProfiles.map(profile => (
            <button
              key={profile}
              type="button"
              aria-pressed={props.soundProfile === profile}
              onClick={() => props.onSoundProfileChange(profile)}
            >
              {acSoundProfileLabels[profile]}
            </button>
          ))}
        </div>
      </div>

      {/* 2. 虚拟室温与待机送风 (#53 / #35) */}
      <div className="ac-panel__row">
        <span className="ac-panel__label">当前室温</span>
        <div className="ac-panel__control">
          <span className="ac-room-pill" data-standby={props.standby ? 'on' : undefined}>
            {props.roomTemp.toFixed(1)}
            °C
            {props.standby ? ' · 已达标待机' : ''}
          </span>
          <div className="ac-ambient-step" aria-label="环境温度调节">
            <span>环境</span>
            <button
              type="button"
              className="ac-mini-btn"
              aria-label="降低环境室温"
              onClick={() => props.onAmbientChange(Math.max(5, props.ambientTemp - 2))}
            >
              −
            </button>
            <strong>
              {props.ambientTemp}
              °C
            </strong>
            <button
              type="button"
              className="ac-mini-btn"
              aria-label="升高环境室温"
              onClick={() => props.onAmbientChange(Math.min(40, props.ambientTemp + 2))}
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* 3. 自动模式、风向、加湿、除螨 (#35) */}
      <div className="ac-panel__row">
        <span className="ac-panel__label">出风方向</span>
        <div className="ac-segment" role="group" aria-label="出风方向">
          {acAirflowDirections.map(dir => (
            <button
              key={dir}
              type="button"
              aria-pressed={dir === 'auto' ? props.swing : (!props.swing && props.airflowDirection === dir)}
              onClick={() => props.onAirflowDirectionChange(dir)}
            >
              {acAirflowDirectionLabels[dir]}
            </button>
          ))}
        </div>
      </div>

      <div className="ac-panel__row">
        <span className="ac-panel__label">舒适模式</span>
        <div className="ac-panel__control">
          <button
            type="button"
            className="ac-mini-btn"
            aria-pressed={props.autoMode}
            onClick={() => props.onAutoModeChange(!props.autoMode)}
          >
            自动冷暖
          </button>
          <button
            type="button"
            className="ac-mini-btn"
            aria-pressed={props.humidify}
            onClick={() => props.onHumidifyChange(!props.humidify)}
          >
            💧 加湿
          </button>
          <button
            type="button"
            className="ac-mini-btn"
            aria-pressed={props.miteRemoval}
            onClick={props.onMiteRemovalToggle}
          >
            ✨ 56°C 除螨
          </button>
        </div>
      </div>

      {/* 4. 拆洗挡风板与滤网 (#82) */}
      <div className="ac-panel__row">
        <span className="ac-panel__label">滤网保养</span>
        <div className="ac-panel__control">
          <span className="ac-dust-meter">
            洁净度
            {' '}
            {cleanPercent}
            %
          </span>
          <button type="button" className="ac-mini-btn" onClick={props.onOpenFilterClean}>
            拆洗挡风板
          </button>
          <button type="button" className="ac-mini-btn" onClick={props.onSimulateDust}>
            模拟积灰
          </button>
        </div>
      </div>

      {/* 5. 口令控制 (#68) */}
      <div className="ac-panel__row ac-panel__row--stack">
        <span className="ac-panel__label">小爱语音口令</span>
        <VoiceCommandInput onApply={props.onVoiceApply} onUnrecognized={props.onVoiceUnrecognized} />
      </div>
    </section>
  )
}
