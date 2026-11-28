import type { AcAirflowDirection, AcForm, AcSoundProfile, AcVoiceCommandResult } from '@yunlefun-home/air-conditioner-core'
import type { AcUnitStyle } from '~/lib/AirConditioner'
import {
  accumulateAcDust,
  acFormLabels,
  acForms,
  getDefaultRoomTemperature,
  isAcAirflowDirection,
  isAcForm,
  isAcSoundProfile,
  isAcStandby,
  resolveAutoMode,
  stepRoomTemperature,
} from '@yunlefun-home/air-conditioner-core'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useLocalStorage } from 'usehooks-ts'
import * as pkg from '~/../package.json'
import { supportsWebGL } from '~/components/ac3d'
import AcStage from '~/components/AcStage'
import ComputerCooling from '~/components/ComputerCooling'
import { EnergySavingLabel } from '~/components/EnergySavingLabel'
import { ExtraControlsPanel } from '~/components/ExtraControlsPanel'
import { FilterCleanPanel } from '~/components/FilterCleanPanel'
import ProTip from '~/components/ProTip'

import RemoteControl from '~/components/RemoteControl'
import { getAudioController, peekAudioController } from '~/components/RemoteControl/audio'
import { useFloatingRemote } from '~/components/RemoteControl/floating'
import Toast from '~/components/Toast'
import { VoiceControl } from '~/components/VoiceControl'

import { useAcCtx } from '~/context'
import { useToastCtx } from '~/context/toast'
import { useDetectStorage } from '~/hooks'
import { AirConditioner } from '~/lib/AirConditioner'
import { finishBoot } from '~/utils/boot'

/**
 * 主页
 */
const Home: React.FC = () => {
  const { state: ac, dispatch } = useAcCtx()
  const { showNote } = useToastCtx()
  const floating = useFloatingRemote()
  // 3D 模式（#184）：记住选择；WebGL 不可用或加载失败时退回 CSS 版
  const [view, setView] = useLocalStorage<'2d' | '3d'>('ac-view', '2d')
  const [storedForm, setForm] = useLocalStorage<AcForm>('ac-form', 'wall')
  const form = isAcForm(storedForm) ? storedForm : 'wall'
  const [webgl] = useState(supportsWebGL)
  const [failed, setFailed] = useState(false)
  const show3D = view === '3d' && webgl && !failed

  // 扩展功能状态：2D 款式 (#47/#147)、风声风格 (#47)、室温待机 (#53)、风向/自动/加湿/除螨 (#35)、滤网积灰 (#82)
  const [storedUnitStyle, setUnitStyle] = useLocalStorage<AcUnitStyle>('ac-unit-style', 'wall')
  const unitStyle: AcUnitStyle = storedUnitStyle === 'tower' || storedUnitStyle === 'central' ? storedUnitStyle : 'wall'
  const [storedSoundProfile, setSoundProfile] = useLocalStorage<AcSoundProfile>('ac-sound-profile', 'classic')
  const soundProfile = isAcSoundProfile(storedSoundProfile) ? storedSoundProfile : 'classic'
  const [storedAmbientTemp, setAmbientTemp] = useLocalStorage<number>('ac-ambient-temp', getDefaultRoomTemperature())
  const ambientTemp = typeof storedAmbientTemp === 'number' && Number.isFinite(storedAmbientTemp)
    ? Math.min(40, Math.max(5, storedAmbientTemp))
    : getDefaultRoomTemperature()
  const [roomTemp, setRoomTemp] = useState<number>(ambientTemp)
  const [storedAutoMode, setAutoMode] = useLocalStorage<boolean>('ac-auto-mode', false)
  const autoMode = storedAutoMode === true
  const [storedDirection, setAirflowDirection] = useLocalStorage<AcAirflowDirection>('ac-airflow-dir', 'auto')
  const airflowDirection = isAcAirflowDirection(storedDirection) ? storedDirection : 'auto'
  const [storedHumidify, setHumidify] = useLocalStorage<boolean>('ac-humidify', false)
  const humidify = storedHumidify === true
  const [storedDustLevel, setDustLevel] = useLocalStorage<number>('ac-dust-level', 0)
  const dustLevel = typeof storedDustLevel === 'number' && Number.isFinite(storedDustLevel)
    ? Math.min(100, Math.max(0, storedDustLevel))
    : 0
  const [miteRemoval, setMiteRemoval] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [lastStandby, setLastStandby] = useState(false)
  const moreButtonRef = useRef<HTMLButtonElement>(null)
  const savedManualTempsRef = useRef(ac.temperatures)

  const standby = isAcStandby(ac, roomTemp, lastStandby)
  const lastStandbyRef = useRef(standby)
  lastStandbyRef.current = standby
  useEffect(() => {
    if (standby !== lastStandby)
      setLastStandby(standby)
  }, [standby, lastStandby])

  const effectiveDirection: AcAirflowDirection = ac.swing
    ? 'auto'
    : (airflowDirection === 'auto' ? 'mid' : airflowDirection)

  // 室温每秒推进一次，保持在拟真的环境与设定区间内（带待机滞回状态）
  const latestAc = useRef(ac)
  latestAc.current = ac
  useEffect(() => {
    const timer = setInterval(() => {
      setRoomTemp(prev => stepRoomTemperature(prev, ambientTemp, latestAc.current, 1, lastStandbyRef.current))
    }, 1000)
    return () => clearInterval(timer)
  }, [ambientTemp])

  // 当用户把环境室温调高/调低而当前处于关机时，室温同步小幅跟进，方便体验待机/启动切换
  function handleAmbientChange(next: number) {
    const clamped = Math.min(40, Math.max(5, next))
    setAmbientTemp(clamped)
    if (!ac.status)
      setRoomTemp(clamped)
  }

  function handleAutoModeChange(enabled: boolean) {
    if (enabled === autoMode)
      return
    if (enabled) {
      savedManualTempsRef.current = ac.temperatures
        ? { ...ac.temperatures }
        : { cold: ac.temperature, hot: ac.temperature }
      setAutoMode(true)
    }
    else {
      setAutoMode(false)
      if (savedManualTempsRef.current) {
        dispatch({
          type: 'update',
          payload: {
            temperatures: { ...savedManualTempsRef.current, [ac.mode]: ac.temperature },
          },
        })
      }
    }
  }

  // 自动模式：根据室温与设定温差自动切制冷 / 制热，除螨期间不抢占模式
  useEffect(() => {
    if (!autoMode || !ac.status || miteRemoval)
      return
    const nextMode = resolveAutoMode(roomTemp, ac.temperature, ac.mode)
    if (nextMode !== ac.mode)
      dispatch({ type: 'update', payload: { mode: nextMode, temperature: ac.temperature } })
  }, [autoMode, ac.status, ac.temperature, ac.mode, miteRemoval, roomTemp, dispatch])

  // 运行时缓慢积灰
  useEffect(() => {
    if (!ac.status)
      return
    const timer = setInterval(() => {
      setDustLevel(prev => accumulateAcDust(typeof prev === 'number' && Number.isFinite(prev) ? prev : 0, 5, latestAc.current.fan))
    }, 5000)
    return () => clearInterval(timer)
  }, [ac.status, setDustLevel])

  // 遥控器打开扫风时，出风方向同步回到「扫风」
  useEffect(() => {
    if (ac.swing && airflowDirection !== 'auto')
      setAirflowDirection('auto')
  }, [ac.swing, airflowDirection, setAirflowDirection])

  // 56°C 高温除螨自清洁定时结束；关机时立即取消
  const miteTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    return () => clearTimeout(miteTimerRef.current)
  }, [])

  useEffect(() => {
    if (!ac.status && miteRemoval) {
      clearTimeout(miteTimerRef.current)
      setMiteRemoval(false)
    }
  }, [ac.status, miteRemoval])

  function startMiteRemoval() {
    clearTimeout(miteTimerRef.current)
    if (!ac.status || ac.mode !== 'hot')
      dispatch({ type: 'mode', mode: 'hot', powerOn: true })
    setMiteRemoval(true)
    showNote({ message: '正在进行 56°C 高温除螨', detail: '约 12 秒后自动完成自清洁', severity: 'info' }, 'hot')
    miteTimerRef.current = setTimeout(() => {
      setMiteRemoval(false)
      showNote({ message: '56°C 高温除螨完成', detail: '风道已焕新，吹出来的风更清新', severity: 'success' }, 'hot')
    }, 12_000)
  }

  function toggleMiteRemoval() {
    if (miteRemoval) {
      clearTimeout(miteTimerRef.current)
      setMiteRemoval(false)
    }
    else {
      startMiteRemoval()
    }
  }

  function handleDirectionChange(dir: AcAirflowDirection) {
    setAirflowDirection(dir)
    if (dir === 'auto' && !ac.swing)
      dispatch({ type: 'swing', swing: true })
    else if (dir !== 'auto' && ac.swing)
      dispatch({ type: 'swing', swing: false })
  }

  function handleVoiceApply(result: AcVoiceCommandResult) {
    const { intent } = result
    if (intent.status !== undefined)
      dispatch({ type: 'status', status: intent.status })
    if (intent.autoMode !== undefined)
      handleAutoModeChange(intent.autoMode)
    if (intent.mode !== undefined)
      dispatch({ type: 'mode', mode: intent.mode, powerOn: intent.status !== false })
    if (intent.temperature !== undefined)
      dispatch({ type: 'update', payload: { temperature: intent.temperature } })
    if (intent.fan !== undefined)
      dispatch({ type: 'fan', fan: intent.fan })
    if (intent.direction !== undefined) {
      setAirflowDirection(intent.direction)
      if (intent.direction !== 'auto' && ac.swing)
        dispatch({ type: 'swing', swing: false })
    }
    if (intent.swing !== undefined) {
      dispatch({ type: 'swing', swing: intent.swing })
      if (intent.swing)
        setAirflowDirection('auto')
    }
    if (intent.sound !== undefined)
      dispatch({ type: 'sound', sound: intent.sound })
    if (intent.humidify !== undefined)
      setHumidify(intent.humidify)
    if (intent.miteRemoval === true) {
      startMiteRemoval()
    }
    else if (intent.miteRemoval === false) {
      clearTimeout(miteTimerRef.current)
      setMiteRemoval(false)
    }
    if (intent.openFilterClean)
      setFilterModalOpen(true)

    getAudioController({ soundMode: ac.sound, fanSpeed: ac.fan, mode: ac.mode, standby, soundProfile }).beep()
    showNote(
      { message: result.summary, detail: `听到：「${result.transcript}」`, severity: 'info' },
      intent.mode ?? ac.mode,
    )
  }

  function handleVoiceUnrecognized(transcript: string) {
    showNote(
      { message: '没太听清指令', detail: `听到：「${transcript}」，试试说“制冷24度开扫风”`, severity: 'info' },
      ac.mode,
    )
  }

  useDetectStorage()
  // 画好后让首屏骨架淡出（子组件的布局 effect 先执行，尺寸已经量好）
  useLayoutEffect(finishBoot, [])

  /**
   * 根据模式返回对应的色温
   */
  function getClassByMode() {
    if (ac.status)
      return ac.mode === 'hot' ? 'hot-color' : 'cold-color'
    else
      return ''
  }

  return (
    <>
      <div className={`max-w-600px m-auto ${getClassByMode()}`}>
        <div className="pt-6">
          <h1 className="text-center text-3xl">
            便携小空调
          </h1>
          <ProTip />
          {/* 平面版与 3D 版之间「把空调转过来」；横向拖动平面机身也能把它拧成 3D */}
          <AcStage
            view={view}
            onViewChange={setView}
            can3D={webgl && !failed}
            state={{ ...ac, direction: effectiveDirection }}
            form={form}
            onFail={() => setFailed(true)}
            onSnap={() => getAudioController(ac.sound, ac.fan).beep()}
          >
            {/* 与组件库同一个空调，用 3 : 1 的长款机身 */}
            <AirConditioner
              size="wide"
              status={ac.status}
              temperature={ac.temperature}
              mode={ac.mode}
              swing={ac.swing}
              fan={ac.fan}
              unitStyle={unitStyle}
              airflowDirection={effectiveDirection}
              humidify={humidify}
              miteRemoval={miteRemoval}
              standby={standby}
              roomTemperature={roomTemp}
              dustLevel={dustLevel}
              onCleanPromptClick={() => setFilterModalOpen(true)}
              title={pkg.description}
              logoUrl={`${import.meta.env.BASE_URL}yun-logo.svg`}
              logoHref={pkg.repository.url}
              onDrip={() => peekAudioController()?.drip()}
            >
              {import.meta.env.VITE_DISABLE_ADSENSE ? null : <EnergySavingLabel />}
            </AirConditioner>
          </AcStage>
          {/* 紧贴出风口：节能建议从这里被风吹出来 */}
          <Toast />
          <div className="ac-actions">
            <button
              type="button"
              className="ac-chip"
              aria-pressed={!!floating.window}
              title={floating.supported ? '把遥控器放进始终置顶的小窗' : '在新窗口打开遥控器'}
              onClick={() => (floating.window ? floating.close() : floating.open())}
            >
              <span className="i-mdi-remote ac-chip__icon" aria-hidden="true" />
              {floating.window ? '收回遥控器' : floating.supported ? '遥控器悬浮窗' : '独立遥控器'}
            </button>
            <button
              type="button"
              className="ac-chip"
              aria-pressed={show3D}
              disabled={!webgl || failed}
              title={!webgl ? '这个浏览器不支持 WebGL' : failed ? '3D 模型没加载出来' : show3D ? '换回平面版（3D 里回正后双击也可以）' : '和桌面版共用同一个 3D 模型（也可以横向拖动空调把它拧过来）'}
              onClick={() => setView(show3D ? '2d' : '3d')}
            >
              {/* 平面时是一个方块，打开 3D 时「弹」成立体方块 */}
              <svg className="ac-cube ac-chip__icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path className="ac-cube__edges" d="M5 9 9 5M15 9l4-4M15 19l4-4" />
                <rect className="ac-cube__back" x="7" y="7" width="10" height="10" rx="1" />
                <rect className="ac-cube__front" x="7" y="7" width="10" height="10" rx="1" />
              </svg>
              3D
            </button>
            {show3D && (
              <div className="ac-segment" role="group" aria-label="机型">
                {acForms.map(item => (
                  <button key={item} type="button" aria-pressed={form === item} onClick={() => setForm(item)}>
                    {acFormLabels[item]}
                  </button>
                ))}
              </div>
            )}
            <ComputerCooling />
            <VoiceControl onApply={handleVoiceApply} onUnrecognized={handleVoiceUnrecognized} />
            <button
              ref={moreButtonRef}
              type="button"
              className="ac-chip"
              aria-expanded={panelOpen}
              aria-controls="ac-extra-panel"
              onClick={() => setPanelOpen(open => !open)}
            >
              <span className="i-mdi-tune-variant ac-chip__icon" aria-hidden="true" />
              更多功能
            </button>
          </div>
          {panelOpen && (
            <ExtraControlsPanel
              show3D={show3D}
              swing={ac.swing}
              unitStyle={unitStyle}
              onUnitStyleChange={setUnitStyle}
              soundProfile={soundProfile}
              onSoundProfileChange={setSoundProfile}
              roomTemp={roomTemp}
              ambientTemp={ambientTemp}
              standby={standby}
              onAmbientChange={handleAmbientChange}
              autoMode={autoMode}
              onAutoModeChange={handleAutoModeChange}
              airflowDirection={effectiveDirection}
              onAirflowDirectionChange={handleDirectionChange}
              humidify={humidify}
              onHumidifyChange={setHumidify}
              miteRemoval={miteRemoval}
              onMiteRemovalToggle={toggleMiteRemoval}
              dustLevel={dustLevel}
              onOpenFilterClean={() => setFilterModalOpen(true)}
              onSimulateDust={() => setDustLevel(85)}
              onVoiceApply={handleVoiceApply}
              onVoiceUnrecognized={handleVoiceUnrecognized}
            />
          )}
          <RemoteControl floating={floating.window} standby={standby} soundProfile={soundProfile} />
          <FilterCleanPanel
            open={filterModalOpen}
            dustLevel={dustLevel}
            onDustChange={setDustLevel}
            fallbackFocusRef={moreButtonRef}
            onClose={(washedClean) => {
              setFilterModalOpen(false)
              if (washedClean) {
                getAudioController({ soundMode: ac.sound, fanSpeed: ac.fan, mode: ac.mode, standby, soundProfile }).beep()
                showNote({ message: '挡风板与滤网已洗净', detail: '吹出来的风都变清甜了', severity: 'success' }, ac.mode)
              }
            }}
          />
          {/* 遥控器被拿去悬浮窗时，原位留一个挂座 */}
          {floating.window && (
            <div className="ac-remote-dock">
              <span className="i-mdi-remote ac-remote-dock__icon" aria-hidden="true" />
              <p>遥控器在悬浮窗里</p>
              <button type="button" className="ac-chip" onClick={floating.close}>放回</button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

export default Home
