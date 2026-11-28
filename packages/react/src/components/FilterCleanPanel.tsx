import type { FC, PointerEvent, RefObject } from 'react'
import { getAcDustStage, scrubAcDust } from '@yunlefun-home/air-conditioner-core'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const CLEAN_THRESHOLD = 15

export interface FilterCleanPanelProps {
  open: boolean
  dustLevel: number
  onDustChange: (nextDust: number) => void
  onClose: (washedClean: boolean) => void
  /** 若触发弹窗的按钮（例如「需洗滤网」）在清洗过程中被卸载，关闭时退回到该按钮聚焦 */
  fallbackFocusRef?: RefObject<HTMLElement | null>
}

interface SplashDrop {
  id: number
  x: number
  y: number
}

/**
 * 拆洗挡风板与滤网（#82）：使用原生顶层 `<dialog>` 保证焦点锁定与背景惰性，不受父级 filter 影响。
 */
export const FilterCleanPanel: FC<FilterCleanPanelProps> = ({ open, dustLevel, onDustChange, onClose, fallbackFocusRef }) => {
  const [scrubbing, setScrubbing] = useState(false)
  const [drops, setDrops] = useState<SplashDrop[]>([])
  const dialogRef = useRef<HTMLDialogElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const peakDustRef = useRef(dustLevel)
  const lastPointRef = useRef<{ x: number, y: number } | undefined>(undefined)
  const nextDropId = useRef(0)

  // 记录打开期间到达过的最高积灰值（含面板内「模拟换季积灰」）
  useEffect(() => {
    if (open && dustLevel > peakDustRef.current)
      peakDustRef.current = dustLevel
  }, [open, dustLevel])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog)
      return

    peakDustRef.current = dustLevel
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!dialog.open)
      dialog.showModal()

    return () => {
      if (dialog.open)
        dialog.close()
      const target = openerRef.current?.isConnected ? openerRef.current : fallbackFocusRef?.current
      target?.focus()
      openerRef.current = null
    }
  }, [open, fallbackFocusRef])

  if (!open || typeof document === 'undefined')
    return null

  const stage = getAcDustStage(dustLevel)
  const cleanPercent = Math.max(0, Math.round(100 - dustLevel))
  const isClean = dustLevel <= CLEAN_THRESHOLD
  const washedClean = peakDustRef.current > CLEAN_THRESHOLD && isClean

  function requestClose() {
    onClose(washedClean)
  }

  function spawnDrop(clientX: number, clientY: number, rect: DOMRect) {
    const id = ++nextDropId.current
    const x = Math.round(clientX - rect.left)
    const y = Math.round(clientY - rect.top)
    setDrops(prev => [...prev.slice(-10), { id, x, y }])
    setTimeout(() => {
      setDrops(prev => prev.filter(item => item.id !== id))
    }, 520)
  }

  function handleScrub(event: PointerEvent<HTMLDivElement>, amount: number) {
    const rect = event.currentTarget.getBoundingClientRect()
    spawnDrop(event.clientX, event.clientY, rect)
    if (dustLevel > 0)
      onDustChange(scrubAcDust(dustLevel, amount))
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    setScrubbing(true)
    lastPointRef.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
    handleScrub(event, 18)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!scrubbing || !lastPointRef.current)
      return
    const dx = event.clientX - lastPointRef.current.x
    const dy = event.clientY - lastPointRef.current.y
    if (Math.hypot(dx, dy) < 18)
      return
    lastPointRef.current = { x: event.clientX, y: event.clientY }
    handleScrub(event, 10)
  }

  function onPointerUp() {
    setScrubbing(false)
    lastPointRef.current = undefined
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="ac-filter-dialog"
      aria-label="拆洗挡风板与滤网"
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current)
          requestClose()
      }}
    >
      <div className="ac-filter-modal">
        <div className="ac-filter-modal__head">
          <div>
            <h3>拆洗挡风板与滤网</h3>
            <p>
              当前洁净度
              {' '}
              <strong>
                {cleanPercent}
                %
              </strong>
              {stage === 'heavy' ? '（灰尘较多，建议彻底冲洗）' : stage === 'light' ? '（有一点浮尘）' : '（干净清爽）'}
            </p>
          </div>
          <button type="button" className="ac-mini-btn" aria-label="关闭拆洗面板" onClick={requestClose}>
            ✕
          </button>
        </div>

        <div
          className="ac-filter-mesh"
          data-stage={stage}
          style={{ '--ac-filter-dust': (dustLevel / 100).toFixed(2) } as React.CSSProperties}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="ac-filter-baffle">
            <span>导风挡板</span>
          </div>
          <div className="ac-filter-grid" aria-hidden="true" />
          <div className="ac-filter-dust-coat" aria-hidden="true" />
          <span className="ac-filter-hint">
            {isClean ? '已洗净 ✨ 可以装回啦' : '点击或来回拖动滤网冲洗灰尘 💧'}
          </span>
          {drops.map(drop => (
            <span
              key={drop.id}
              className="ac-filter-drop"
              style={{ left: `${drop.x}px`, top: `${drop.y}px` }}
              aria-hidden="true"
            />
          ))}
        </div>

        <div className="ac-filter-modal__actions">
          <button type="button" className="ac-mini-btn" onClick={() => onDustChange(85)}>
            模拟换季积灰
          </button>
          <button type="button" className="ac-mini-btn" disabled={dustLevel === 0} onClick={() => onDustChange(0)}>
            一键冲净
          </button>
          <button type="button" className="ac-mini-btn ac-mini-btn--primary" onClick={requestClose}>
            装回挡风板
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
