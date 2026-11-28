import type { AcAirflowDirection } from './room'
import type { AcFanSpeed, AcLimits, AcMode, AcSoundMode, AcState } from './types'
import { defaultAcLimits } from './constants'
import { clampTemperature } from './reducer'

/**
 * 语音口令解析出的控制意图（#68）。
 */
export interface AcVoiceIntent {
  status?: boolean
  mode?: AcMode
  autoMode?: boolean
  temperature?: number
  fan?: AcFanSpeed
  swing?: boolean
  direction?: AcAirflowDirection
  sound?: AcSoundMode
  humidify?: boolean
  miteRemoval?: boolean
  openFilterClean?: boolean
}

export interface AcVoiceCommandResult {
  transcript: string
  intent: AcVoiceIntent
  summary: string
}

const digitMap: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  两: 2,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
}

/**
 * 解析 0–99 的中文或阿拉伯数字（支持「二十四」「十六」「两」「24」「24.5」）。
 */
export function parseChineseNumber(text: string): number | undefined {
  const arabic = text.match(/-?\d+(?:\.\d+)?/)
  if (arabic)
    return Number(arabic[0])

  const match = text.match(/[零〇一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九]/)
  if (!match)
    return undefined
  const token = match[0]
  if (token === '十')
    return 10
  if (token.includes('十')) {
    const [tensPart, onesPart] = token.split('十')
    const tens = tensPart ? (digitMap[tensPart] ?? 1) : 1
    const ones = onesPart ? (digitMap[onesPart] ?? 0) : 0
    return tens * 10 + ones
  }
  return digitMap[token]
}

/**
 * 把「小爱同学，打开空调调到制冷 24 度开扫风」这类自然语言口令解析成结构化指令。
 */
export function parseAcVoiceCommand(
  rawTranscript: string,
  currentState: Pick<AcState, 'status' | 'mode' | 'temperature'>,
  limits: AcLimits = defaultAcLimits,
): AcVoiceCommandResult | null {
  const transcript = rawTranscript.trim()
  if (!transcript)
    return null

  const normalized = transcript
    .toLowerCase()
    .replaceAll(/小爱同学|小爱|hey\s*ac|air\s*conditioner/gi, ' ')
    // 保留数字中的小数点（例如 24.5c），只把句子标点转为空格
    .replaceAll(/[，。！？、,!?]/g, ' ')
    .replaceAll(/(^|\s)\.+|\.+(\s|$)/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()

  if (!normalized)
    return null

  const intent: AcVoiceIntent = {}
  const parts: string[] = []

  // 子功能开关先剥离（中英文均覆盖），避免把「关闭高温清洁 / turn off humidifier」误判成「开/关空调」
  const withoutSubToggles = normalized
    .replaceAll(/(?:关闭?|关掉|停止|取消|打开|开启|开)\s*(?:扫风|摆风|防直吹|平吹|下吹|向上吹|向下吹|加湿|补水|高温除螨|高温清洁|除螨|自清洁|清洁|杀菌|静音|睡眠模式?|自动模式)/g, ' ')
    .replaceAll(/(?:turn\s*(?:on|off)|enable|disable|stop|start)\s*(?:swing|humidif\w*|mite(?:\s*removal)?|auto\s*mode|sleep(?:\s*mode)?|mute)/g, ' ')
    .trim()

  if (/关机|关掉|关闭|停掉|turn\s*off|power\s*off|shut\s*down/.test(withoutSubToggles) || /^关(?:了|空调)?$/.test(withoutSubToggles)) {
    intent.status = false
    parts.push('已关机')
  }
  else if (/开机|打开|开启|启动|turn\s*on|power\s*on/.test(withoutSubToggles) || /^开(?:了|空调)?$/.test(withoutSubToggles)) {
    intent.status = true
    parts.push('已开机')
  }

  // 模式（先匹配否定形式，再匹配肯定形式）
  if (/(?:关闭?|关掉|停止|取消)\s*自动模式|(?:turn\s*off|disable|stop)\s*auto\s*mode|auto\s*mode\s*off/.test(normalized)) {
    intent.autoMode = false
    parts.push('关闭自动模式')
  }
  else if (/自动模式|auto\s*mode|切到自动/.test(normalized)) {
    intent.autoMode = true
    parts.push('自动模式')
  }
  else if (/制冷|冷风|开冷气|cool/.test(normalized)) {
    intent.mode = 'cold'
    intent.autoMode = false
    parts.push('制冷')
  }
  else if (/制热|暖风|热风|制暖|heat/.test(normalized)) {
    intent.mode = 'hot'
    intent.autoMode = false
    parts.push('制热')
  }

  // 温度：精确值（支持小数 24.5°C）优先，避免被其它指令里的「加（湿）」字干扰
  const tempDirectMatch = normalized.match(/(?:调到|设为|设定为|设置到|调至|set(?:\s*to)?|到)?\s*([零〇一二两三四五六七八九十\d]+(?:\.\d+)?)\s*(?:度|°c|℃|c\b)/)
  const bareTempMatch = !tempDirectMatch ? normalized.match(/(?:调到|设为|调至|set(?:\s*to)?)\s*(\d{2}(?:\.\d+)?)/) : null
  const exactRaw = tempDirectMatch?.[1] ?? bareTempMatch?.[1]

  const hasExplicitRelativeTemp = /调高|升高|上调|调低|降低|下调|热一点|暖一点|冷一点|凉快一点|warmer|cooler|(?:温度)?(?:加|减)\s*[零〇一二两三四五六七八九十\d]+\s*度/.test(normalized)

  if (exactRaw && !hasExplicitRelativeTemp) {
    const parsed = parseChineseNumber(exactRaw)
    if (parsed !== undefined) {
      const clamped = clampTemperature(parsed, limits)
      intent.temperature = clamped
      parts.push(`${clamped}°C`)
    }
  }
  else if (hasExplicitRelativeTemp) {
    const deltaMatch = normalized.match(/(调高|升高|上调|热一点|暖一点|warmer|调低|降低|下调|冷一点|凉快一点|cooler|加(?=\s*[零〇一二两三四五六七八九十\d]+\s*度)|减(?=\s*[零〇一二两三四五六七八九十\d]+\s*度))[^\d零〇一二两三四五六七八九十]{0,3}([零〇一二两三四五六七八九十\d]+)?/)
    if (deltaMatch) {
      const isUp = /调高|升高|上调|热一点|暖一点|warmer|加/.test(deltaMatch[1])
      const stepCount = deltaMatch[2] ? (parseChineseNumber(deltaMatch[2]) ?? 1) : 1
      const delta = (isUp ? 1 : -1) * Math.max(1, Math.min(10, stepCount)) * limits.step
      const next = clampTemperature(currentState.temperature + delta, limits)
      intent.temperature = next
      parts.push(`${next}°C`)
    }
  }

  // 风速
  if (/高风|强风|大风|最大风|high\s*fan|fan\s*high/.test(normalized)) {
    intent.fan = 'high'
    parts.push('高风')
  }
  else if (/中风|medium\s*fan|fan\s*medium/.test(normalized)) {
    intent.fan = 'medium'
    parts.push('中风')
  }
  else if (/低风|微风|小风|柔风|low\s*fan|fan\s*low/.test(normalized)) {
    intent.fan = 'low'
    parts.push('低风')
  }
  else if (/自动风|auto\s*fan|fan\s*auto/.test(normalized)) {
    intent.fan = 'auto'
    parts.push('自动风速')
  }

  // 风向与扫风（否定优先）
  if (/防直吹|向上吹|上吹/.test(normalized)) {
    intent.direction = 'up'
    intent.swing = false
    parts.push('防直吹')
  }
  else if (/平吹|水平吹/.test(normalized)) {
    intent.direction = 'mid'
    intent.swing = false
    parts.push('平吹')
  }
  else if (/向下吹|下吹/.test(normalized)) {
    intent.direction = 'down'
    intent.swing = false
    parts.push('下吹')
  }
  else if (/(?:关闭?|关掉|停止|取消)\s*[扫摆]风|(?:turn\s*off|disable|stop)\s*swing|swing\s*off/.test(normalized)) {
    intent.swing = false
    parts.push('关闭扫风')
  }
  else if (/扫风|摆风|swing/.test(normalized)) {
    intent.swing = true
    intent.direction = 'auto'
    parts.push('开启扫风')
  }

  // 声音模式
  if (/取消静音|恢复声音|标准声音|正常声音|normal\s*sound/.test(normalized)) {
    intent.sound = 'normal'
    parts.push('标准声音')
  }
  else if (/静音|闭嘴|别吵|mute/.test(normalized)) {
    intent.sound = 'mute'
    parts.push('静音')
  }
  else if (/睡眠|睡觉|安静一点|sleep/.test(normalized)) {
    intent.sound = 'sleep'
    parts.push('睡眠模式')
  }

  // 加湿（否定优先，覆盖中英文）
  if (/(?:关闭?|关掉|停止|取消)\s*(?:加湿|补水)|(?:turn\s*off|disable|stop)\s*humidif\w*|humidif\w*\s*off/.test(normalized)) {
    intent.humidify = false
    parts.push('关闭加湿')
  }
  else if (/加湿|补水|humidif/.test(normalized)) {
    intent.humidify = true
    parts.push('开启加湿')
  }

  // 除螨（否定优先，覆盖「关闭高温清洁 / turn off mite」）
  if (/(?:关闭?|关掉|停止|取消)\s*(?:高温)?(?:除螨|自清洁|清洁|杀菌)|(?:turn\s*off|disable|stop)\s*mite(?:\s*removal)?|mite(?:\s*removal)?\s*off/.test(normalized)) {
    intent.miteRemoval = false
    parts.push('关闭除螨')
  }
  else if (/除螨|自清洁|高温清洁|杀菌|mite/.test(normalized)) {
    intent.miteRemoval = true
    parts.push('56°C 高温除螨')
  }

  if (/(?:拆洗|清洗|洗一下|洗)\s*(?:挡风板|滤网|过滤网|空调)|clean\s*filter/.test(normalized)) {
    intent.openFilterClean = true
    parts.push('打开拆洗面板')
  }

  if (parts.length === 0)
    return null

  // 说具体模式或温度或开启子功能时若空调关着，顺便开机
  if (
    intent.status === undefined
    && !currentState.status
    && (intent.mode !== undefined || intent.autoMode === true || intent.temperature !== undefined || intent.humidify === true || intent.miteRemoval === true)
  ) {
    intent.status = true
  }

  return {
    transcript,
    intent,
    summary: `语音指令：${parts.join(' · ')}`,
  }
}
