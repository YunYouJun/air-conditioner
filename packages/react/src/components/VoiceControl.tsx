import type { AcVoiceCommandResult } from '@yunlefun-home/air-conditioner-core'
import type { FC, FormEvent } from 'react'
import { parseAcVoiceCommand } from '@yunlefun-home/air-conditioner-core'
import { useEffect, useRef, useState } from 'react'
import { useAcCtx } from '~/context'

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike
  isFinal: boolean
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | undefined {
  if (typeof window === 'undefined')
    return undefined
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition
}

export interface VoiceControlProps {
  onApply: (result: AcVoiceCommandResult) => void
  onUnrecognized?: (transcript: string) => void
}

/**
 * 语音控制（#68）：使用浏览器原生 Web Speech API（零外部调用费用），不支持时自动隐藏。
 */
export const VoiceControl: FC<VoiceControlProps> = ({ onApply, onUnrecognized }) => {
  const { state: ac } = useAcCtx()
  const [ctor] = useState(getSpeechRecognitionCtor)
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const sessionRef = useRef(0)
  const latest = useRef({ ac, onApply, onUnrecognized })
  latest.current = { ac, onApply, onUnrecognized }

  useEffect(() => {
    return () => {
      sessionRef.current++
      const active = recognitionRef.current
      if (active) {
        active.onresult = null
        active.onerror = null
        active.onend = null
        active.abort()
      }
      recognitionRef.current = null
    }
  }, [])

  if (!ctor)
    return null

  function toggleListen() {
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    try {
      const sessionId = ++sessionRef.current
      const recognition = new ctor!()
      recognition.lang = 'zh-CN'
      recognition.interimResults = false
      recognition.maxAlternatives = 1
      recognition.onresult = (event) => {
        if (sessionRef.current !== sessionId)
          return
        const last = event.results[event.results.length - 1]
        const transcript = last?.[0]?.transcript?.trim() ?? ''
        if (!transcript)
          return
        const parsed = parseAcVoiceCommand(transcript, latest.current.ac)
        if (parsed)
          latest.current.onApply(parsed)
        else
          latest.current.onUnrecognized?.(transcript)
      }
      recognition.onerror = () => {
        if (sessionRef.current !== sessionId)
          return
        setListening(false)
      }
      recognition.onend = () => {
        if (sessionRef.current !== sessionId)
          return
        setListening(false)
        recognitionRef.current = null
      }
      recognitionRef.current = recognition
      setListening(true)
      recognition.start()
    }
    catch {
      setListening(false)
    }
  }

  return (
    <button
      type="button"
      className="ac-chip"
      aria-pressed={listening}
      title="用语音控制空调（例：小爱同学，制冷24度开扫风）"
      onClick={toggleListen}
    >
      <span className={listening ? 'i-mdi-microphone ac-chip__icon ac-mic-pulse' : 'i-mdi-microphone-outline ac-chip__icon'} aria-hidden="true" />
      {listening ? '正在听指令…' : '语音控制'}
    </button>
  )
}

const sampleVoiceCommands = [
  '小爱同学，制冷24度开扫风',
  '防直吹',
  '开启加湿',
  '拆洗挡风板',
]

/**
 * 文本口令输入与快捷示例：让不支持 Web Speech API 的浏览器也能体验语音口令解析。
 */
export const VoiceCommandInput: FC<VoiceControlProps> = ({ onApply, onUnrecognized }) => {
  const { state: ac } = useAcCtx()
  const [text, setText] = useState('')

  function submit(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed)
      return
    const parsed = parseAcVoiceCommand(trimmed, ac)
    if (parsed) {
      onApply(parsed)
      setText('')
    }
    else {
      onUnrecognized?.(trimmed)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    submit(text)
  }

  return (
    <div className="ac-voice-box">
      <form className="ac-voice-form" onSubmit={onSubmit}>
        <input
          type="text"
          className="ac-voice-input"
          value={text}
          placeholder="试试输入：小爱同学，制冷24度开扫风"
          aria-label="语音口令输入框"
          onChange={e => setText(e.target.value)}
        />
        <button type="submit" className="ac-mini-btn">
          执行
        </button>
      </form>
      <div className="ac-voice-samples">
        {sampleVoiceCommands.map(cmd => (
          <button key={cmd} type="button" className="ac-sample-chip" onClick={() => submit(cmd)}>
            {cmd}
          </button>
        ))}
      </div>
    </div>
  )
}
