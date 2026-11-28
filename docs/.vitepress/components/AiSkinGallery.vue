<script setup lang="ts">
import type { Directive } from 'vue'
import type { AcRemoteCommand, AcState } from '../../../packages/core/src/index'
import { useData } from 'vitepress'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { createAirConditionerHeadless, getAcDisplayText } from '../../../packages/core/src/index'
import SegmentedRadio from './SegmentedRadio.vue'

type Skin = 'retro' | 'cyber' | 'pixel'
type PromptKey = 'retro' | 'cyber' | 'cream'

const { lang } = useData()
const isEn = computed(() => lang.value.startsWith('en'))
const locale = isEn.value ? 'en' : 'zh'

// 三套皮肤共用同一个真实核心：切换外壳时温度、冷暖、开关、风速、扫风原样继承。
const ac = createAirConditionerHeadless({
  locale,
  storage: null,
  initialState: { status: true, mode: 'cold', temperature: 26, swing: true, fan: 'auto' },
})
const state = shallowRef<AcState>(ac.getState())
let unsubscribe: (() => void) | undefined
onMounted(() => {
  unsubscribe = ac.subscribe(() => {
    state.value = ac.getState()
  })
})

const skin = ref<Skin>('retro')

const rootProps = computed(() => {
  void state.value
  return ac.getRootProps()
})
const unitProps = computed(() => {
  void state.value
  return ac.getUnitProps()
})
const displayProps = computed(() => {
  void state.value
  return ac.getDisplayProps()
})
function btn(command: AcRemoteCommand) {
  void state.value
  return ac.getButtonProps(command)
}
function run(command: AcRemoteCommand) {
  ac.run(command)
}

// 温度键：按下立即 +1，按住连续调，到上下限自动停（键盘 Enter / 空格也走这里）。
const tempBindings = new WeakMap<HTMLElement, () => void>()
const vTempRepeat: Directive<HTMLElement, 'increase' | 'decrease'> = {
  mounted(el, binding) {
    tempBindings.set(el, ac.bindTempButton(el, binding.value))
  },
  unmounted(el) {
    tempBindings.get(el)?.()
    tempBindings.delete(el)
  },
}

const t = computed(() => isEn.value
  ? {
      region: 'AI custom skin showroom',
      kicker: 'Couture Lab · One core, three shells',
      skinLabel: 'Skin',
      skins: [
        { value: 'retro', label: 'Retro \'94' },
        { value: 'cyber', label: 'Cyber Neon' },
        { value: 'pixel', label: '8-Bit Pixel' },
      ] as { value: Skin, label: string }[],
      power: 'Power',
      cold: 'Cool',
      hot: 'Heat',
      fan: 'Fan',
      swing: 'Swing',
      modeName: { cold: 'COOL', hot: 'HEAT' },
      fanName: { auto: 'AUTO', low: 'LOW', medium: 'MID', high: 'HIGH' },
      on: 'ON',
      off: 'OFF',
      standby: 'STANDBY',
      pressA: 'PRESS A TO START',
      coreOnline: 'CORE ONLINE',
      coreIdle: 'CORE IDLE',
      stateLabel: 'Shared core state',
      promptTitle: 'Copy an AI re-skin prompt',
      promptHint: 'Install the official skill, then hand your coding agent one of these prompts.',
      promptLabel: 'Prompt',
      prompts: [
        { value: 'retro', label: 'Retro window AC' },
        { value: 'cyber', label: 'Cyber liquid-cooled' },
        { value: 'cream', label: 'Cream · ::part() only' },
      ] as { value: PromptKey, label: string }[],
      copyCommand: 'Copy command',
      copyPrompt: 'Copy prompt',
      copied: 'Copied!',
      failed: 'Copy failed',
    }
  : {
      region: 'AI 定制皮肤展厅',
      kicker: '高定工坊 · 同一颗芯，三套外壳',
      skinLabel: '皮肤',
      skins: [
        { value: 'retro', label: '90s 复古窗机' },
        { value: 'cyber', label: '赛博液冷机' },
        { value: 'pixel', label: '8-Bit 像素机' },
      ] as { value: Skin, label: string }[],
      power: '电源',
      cold: '制冷',
      hot: '制热',
      fan: '风速',
      swing: '扫风',
      modeName: { cold: '制冷', hot: '制热' },
      fanName: { auto: '自动', low: '低', medium: '中', high: '高' },
      on: '开',
      off: '关',
      standby: '待机',
      pressA: '按 A 键开机',
      coreOnline: '机芯在线',
      coreIdle: '机芯待机',
      stateLabel: '共享核心状态',
      promptTitle: '一键复制 AI 换皮指令',
      promptHint: '先装官方 Skill，再把下面任意一条 Prompt 交给你的 AI 编程助手。',
      promptLabel: 'Prompt',
      prompts: [
        { value: 'retro', label: '复古窗机' },
        { value: 'cyber', label: '赛博液冷' },
        { value: 'cream', label: '奶油风 · 仅 ::part()' },
      ] as { value: PromptKey, label: string }[],
      copyCommand: '复制命令',
      copyPrompt: '复制 Prompt',
      copied: '已复制',
      failed: '复制失败',
    })

const fan = computed(() => state.value.fan ?? 'auto')
const fanBars = computed(() => ({ auto: 2, low: 1, medium: 2, high: 3 })[fan.value])
const modeText = computed(() => t.value.modeName[state.value.mode])
const fanText = computed(() => t.value.fanName[fan.value])
const swingText = computed(() => (state.value.swing ? t.value.on : t.value.off))
const displayText = computed(() => getAcDisplayText(state.value, locale))
// 16–31 °C 映射到旋钮 -135° ~ 135°
const knobAngle = computed(() => `${-135 + (state.value.temperature - ac.limits.min) / (ac.limits.max - ac.limits.min) * 270}deg`)
const ringFill = computed(() => (state.value.temperature - ac.limits.min) / (ac.limits.max - ac.limits.min))

// 像素图标：用 box-shadow 一格一格画出来
const pixelPatterns = {
  snow: ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#'],
  sun: ['...#...', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '...#...'],
  off: ['...#...', '.#.#.#.', '#..#..#', '#.....#', '#.....#', '.#...#.', '..###..'],
}
function pixelArt(rows: string[], size = 4) {
  const shadows: string[] = []
  rows.forEach((row, y) => {
    ;[...row].forEach((cell, x) => {
      if (cell === '#')
        shadows.push(`${(x + 1) * size}px ${(y + 1) * size}px 0 0 currentColor`)
    })
  })
  return shadows.join(', ')
}
const pixelIcon = computed(() => {
  const key = !state.value.status ? 'off' : state.value.mode === 'hot' ? 'sun' : 'snow'
  return { boxShadow: pixelArt(pixelPatterns[key]) }
})

const SKILL_COMMAND = 'npx skills add YunYouJun/air-conditioner'
const promptKey = ref<PromptKey>('retro')
const prompts = computed<Record<PromptKey, string>>(() => isEn.value
  ? {
      retro: 'Use the air-conditioner-skin skill. Build a Retro \'94 window AC skin for my Vue 3 app with createAirConditionerHeadless from @yunlefun-home/air-conditioner-core: warm beige plastic shell, louver grille, amber seven-segment readout, chunky mechanical keys and a rotary knob. Spread getRootProps() / getButtonProps() onto my elements, use bindTempButton for press-and-hold, keep the 16–31°C limits from core, and respect prefers-reduced-motion.',
      cyber: 'Use the air-conditioner-skin skill. Build a Cyber liquid-cooled AC skin in React with createAirConditionerHeadless + useSyncExternalStore: dark brushed-metal panel, ice-cyan glow strip when cooling and lava-orange when heating, a HUD ring gauge for the target temperature, chamfered neon keys. Drive every data-* and --acw-* value from getRootProps(), never hard-code temperature limits, and keep full keyboard and screen-reader support.',
      cream: 'Use the air-conditioner-skin skill. Re-skin @yunlefun-home/air-conditioner-widget into a cozy cream style using only CSS custom properties and ::part(): cream-white unit, caramel remote, soft rounded keys (::part(unit), ::part(remote), ::part(display), ::part(lcd)). Do not touch JavaScript or internal class names, and keep contrast at WCAG AA.',
    }
  : {
      retro: '使用 air-conditioner-skin 技能，用 @yunlefun-home/air-conditioner-core 的 createAirConditionerHeadless 为我的 Vue 3 项目做一台 90 年代复古窗机皮肤：暖米白塑料机身、百叶栅格、琥珀色数码管、厚实的机械按键和温度旋钮。把 getRootProps() / getButtonProps() 铺到元素上，温度键用 bindTempButton 支持长按，温控边界沿用 core 的 16–31°C，并遵循 prefers-reduced-motion。',
      cyber: '使用 air-conditioner-skin 技能，在 React 里用 createAirConditionerHeadless + useSyncExternalStore 做一台赛博液冷机皮肤：深色拉丝金属面板，制冷亮冰青、制热亮熔岩橙的发光灯带，HUD 环形温度表和切角霓虹按键。所有 data-* 与 --acw-* 都从 getRootProps() 取，不要硬编码温度上下限，保留完整的键盘与读屏支持。',
      cream: '使用 air-conditioner-skin 技能，只用 CSS 变量和 ::part() 给 @yunlefun-home/air-conditioner-widget 换一套奶油风外壳：奶油白机身、焦糖色遥控器、圆润按键（::part(unit)、::part(remote)、::part(display)、::part(lcd)）。不改 JavaScript、不碰 Shadow DOM 内部类名，对比度保持 WCAG AA。',
    })
const prompt = computed(() => prompts.value[promptKey.value])

type CopyState = 'idle' | 'copied' | 'failed'
const copyStates = ref<Record<'command' | 'prompt', CopyState>>({ command: 'idle', prompt: 'idle' })
const copyTokens: Record<'command' | 'prompt', number> = { command: 0, prompt: 0 }
const copyTimers: Partial<Record<'command' | 'prompt', ReturnType<typeof setTimeout>>> = {}
async function copy(target: 'command' | 'prompt') {
  const token = ++copyTokens[target]
  try {
    await navigator.clipboard.writeText(target === 'command' ? SKILL_COMMAND : prompt.value)
    if (token !== copyTokens[target])
      return
    copyStates.value[target] = 'copied'
  }
  catch {
    if (token !== copyTokens[target])
      return
    copyStates.value[target] = 'failed'
  }
  clearTimeout(copyTimers[target])
  copyTimers[target] = setTimeout(() => {
    if (token !== copyTokens[target])
      return
    copyStates.value[target] = 'idle'
  }, 2200)
}
function copyLabel(target: 'command' | 'prompt') {
  const current = copyStates.value[target]
  if (current === 'copied')
    return t.value.copied
  if (current === 'failed')
    return t.value.failed
  return target === 'command' ? t.value.copyCommand : t.value.copyPrompt
}
function selectPrompt(value: PromptKey) {
  promptKey.value = value
  copyTokens.prompt++
  clearTimeout(copyTimers.prompt)
  copyStates.value.prompt = 'idle'
}

onBeforeUnmount(() => {
  unsubscribe?.()
  copyTokens.command++
  copyTokens.prompt++
  clearTimeout(copyTimers.command)
  clearTimeout(copyTimers.prompt)
})
</script>

<template>
  <section class="skin-gallery vp-raw" :aria-label="t.region">
    <header class="skin-gallery__head">
      <span class="skin-gallery__kicker">{{ t.kicker }}</span>
      <SegmentedRadio v-model="skin" :options="t.skins" :label="t.skinLabel" class="skin-gallery__switch" />
    </header>

    <div class="skin-stage" :data-skin="skin">
      <Transition name="skin-swap" mode="out-in">
        <!-- 1. 90s 复古窗机 -->
        <div v-if="skin === 'retro'" key="retro" class="retro" v-bind="rootProps">
          <div class="retro__body" v-bind="unitProps">
            <div class="retro__grille" aria-hidden="true">
              <span class="retro__badge">COOLMASTER '94</span>
              <span v-for="i in 9" :key="i" class="retro__slat" />
              <span class="retro__frost" />
            </div>
            <div class="retro__panel">
              <div class="retro__display" v-bind="displayProps">
                <span class="retro__digits">{{ state.status ? state.temperature : '--' }}</span>
                <span class="retro__unit">°C</span>
                <span class="retro__meta">
                  <span>{{ state.status ? modeText : t.standby }}</span>
                  <span class="retro__bars" :data-bars="fanBars"><i /><i /><i /></span>
                </span>
              </div>
              <div class="retro__knob-row">
                <button v-temp-repeat="'decrease'" class="sk-btn retro__key retro__key--round" v-bind="btn('decrease')">
                  −
                </button>
                <span class="retro__knob" :style="{ '--angle': knobAngle }" aria-hidden="true" />
                <button v-temp-repeat="'increase'" class="sk-btn retro__key retro__key--round" v-bind="btn('increase')">
                  +
                </button>
              </div>
              <div class="retro__keys">
                <button class="sk-btn retro__key" v-bind="btn('cold')" @click="run('cold')">
                  {{ t.cold }}
                </button>
                <button class="sk-btn retro__key" v-bind="btn('hot')" @click="run('hot')">
                  {{ t.hot }}
                </button>
                <button class="sk-btn retro__key" v-bind="btn('fan')" @click="run('fan')">
                  {{ t.fan }}
                </button>
                <button class="sk-btn retro__key" v-bind="btn('swing')" @click="run('swing')">
                  {{ t.swing }}
                </button>
              </div>
              <button class="sk-btn retro__power" v-bind="btn('power')" @click="run('power')">
                <span class="retro__led" aria-hidden="true" />
                {{ t.power }}
              </button>
            </div>
          </div>
          <div class="retro__airflow" aria-hidden="true">
            <i /><i /><i /><i /><i />
          </div>
          <span class="retro__drip" aria-hidden="true" />
        </div>

        <!-- 2. 赛博液冷机 -->
        <div v-else-if="skin === 'cyber'" key="cyber" class="cyber" v-bind="rootProps">
          <div class="cyber__frame" v-bind="unitProps">
            <div class="cyber__hud" v-bind="displayProps">
              <div class="cyber__ring" :style="{ '--fill': ringFill }">
                <span class="cyber__temp">{{ state.status ? state.temperature : '--' }}</span>
                <span class="cyber__deg">°C</span>
              </div>
              <dl class="cyber__readouts">
                <div><dt>MODE</dt><dd>{{ state.status ? modeText : t.standby }}</dd></div>
                <div><dt>FAN</dt><dd>{{ fanText }}</dd></div>
                <div><dt>SWING</dt><dd>{{ swingText }}</dd></div>
                <div><dt>SYS</dt><dd>{{ state.status ? t.coreOnline : t.coreIdle }}</dd></div>
              </dl>
            </div>
            <div class="cyber__controls">
              <button class="sk-btn cyber__key cyber__key--power" v-bind="btn('power')" @click="run('power')">
                {{ t.power }}
              </button>
              <button class="sk-btn cyber__key" v-bind="btn('cold')" @click="run('cold')">
                {{ t.cold }}
              </button>
              <button class="sk-btn cyber__key" v-bind="btn('hot')" @click="run('hot')">
                {{ t.hot }}
              </button>
              <button class="sk-btn cyber__key" v-bind="btn('fan')" @click="run('fan')">
                {{ t.fan }}
              </button>
              <button v-temp-repeat="'decrease'" class="sk-btn cyber__key cyber__key--temp" v-bind="btn('decrease')">
                −
              </button>
              <button class="sk-btn cyber__key" v-bind="btn('swing')" @click="run('swing')">
                {{ t.swing }}
              </button>
              <button v-temp-repeat="'increase'" class="sk-btn cyber__key cyber__key--temp" v-bind="btn('increase')">
                +
              </button>
            </div>
          </div>
          <div class="cyber__strip" aria-hidden="true">
            <span />
          </div>
        </div>

        <!-- 3. 8-Bit 像素掌机 -->
        <div v-else key="pixel" class="pixel" v-bind="rootProps">
          <div class="pixel__body" v-bind="unitProps">
            <div class="pixel__bezel">
              <span class="pixel__brand" aria-hidden="true">AC BOY</span>
              <div class="pixel__lcd" v-bind="displayProps">
                <span class="pixel__icon" aria-hidden="true"><span class="pixel__art" :style="pixelIcon" /></span>
                <div class="pixel__readout">
                  <span class="pixel__temp">{{ state.status ? `${state.temperature}°C` : t.off }}</span>
                  <span class="pixel__line">{{ state.status ? `${modeText} · ${t.fan} ${fanText}` : t.pressA }}</span>
                  <span class="pixel__line">{{ t.swing }} {{ swingText }}</span>
                </div>
                <span class="pixel__wind" aria-hidden="true"><i /><i /><i /></span>
              </div>
            </div>
            <div class="pixel__controls">
              <div class="pixel__dpad">
                <button v-temp-repeat="'increase'" class="sk-btn pixel__pad pixel__pad--up" v-bind="btn('increase')">
                  ▲
                </button>
                <button class="sk-btn pixel__pad pixel__pad--left" v-bind="btn('cold')" @click="run('cold')">
                  ❄
                </button>
                <span class="pixel__pad pixel__pad--center" aria-hidden="true" />
                <button class="sk-btn pixel__pad pixel__pad--right" v-bind="btn('hot')" @click="run('hot')">
                  ☀
                </button>
                <button v-temp-repeat="'decrease'" class="sk-btn pixel__pad pixel__pad--down" v-bind="btn('decrease')">
                  ▼
                </button>
              </div>
              <div class="pixel__ab">
                <button class="sk-btn pixel__round pixel__round--b" data-key="B" v-bind="btn('fan')" @click="run('fan')">
                  <span class="pixel__cap">{{ t.fan }}</span>
                </button>
                <button class="sk-btn pixel__round pixel__round--a" data-key="A" v-bind="btn('power')" @click="run('power')">
                  <span class="pixel__cap">{{ t.power }}</span>
                </button>
              </div>
            </div>
            <div class="pixel__menu">
              <button class="sk-btn pixel__pill" v-bind="btn('swing')" @click="run('swing')">
                {{ t.swing }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </div>

    <p class="skin-gallery__state">
      <span class="skin-gallery__dot" :data-tone="state.status ? state.mode : 'off'" aria-hidden="true" />
      <span class="skin-gallery__state-label">{{ t.stateLabel }}</span>
      <span>{{ displayText }}</span>
    </p>

    <div class="skin-prompts">
      <p class="skin-prompts__title">
        {{ t.promptTitle }}
      </p>
      <p class="skin-prompts__hint">
        {{ t.promptHint }}
      </p>
      <div class="skin-prompts__command">
        <code>{{ SKILL_COMMAND }}</code>
        <button type="button" class="copy-key" :data-state="copyStates.command" @click="copy('command')">
          {{ copyLabel('command') }}
        </button>
      </div>
      <SegmentedRadio
        :model-value="promptKey"
        :options="t.prompts"
        :label="t.promptLabel"
        variant="chips"
        class="skin-prompts__switch"
        @update:model-value="selectPrompt"
      />
      <blockquote class="skin-prompts__text">
        {{ prompt }}
      </blockquote>
      <div class="skin-prompts__actions">
        <button type="button" class="copy-key copy-key--brand" :data-state="copyStates.prompt" @click="copy('prompt')">
          {{ copyLabel('prompt') }}
        </button>
      </div>
      <span class="sr-only" role="status">{{ copyStates.command !== 'idle' ? copyLabel('command') : copyStates.prompt !== 'idle' ? copyLabel('prompt') : '' }}</span>
    </div>
  </section>
</template>

<style scoped>
@font-face {
  font-family: 'AC Digital 7';
  src: url('/assets/fonts/digital-7-mono.ttf') format('truetype');
  font-display: swap;
}

.skin-gallery {
  margin: 20px 0 8px;
  padding: 18px;
  border-radius: 18px;
  border: 1px solid var(--vp-c-divider);
  background: var(--ylf-c-surface, var(--vp-c-bg-elv));
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 18px 36px -24px rgba(15, 23, 42, 0.35);
}

.skin-gallery__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin-bottom: 14px;
}

.skin-gallery__kicker {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}

/* ---------------------------------------------------------------- 展台 */
.skin-stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 360px;
  padding: 28px 16px 36px;
  overflow: hidden;
  border-radius: 14px;
  background:
    radial-gradient(60% 50% at 50% 0%, rgba(255, 255, 255, 0.9), transparent 70%),
    linear-gradient(rgba(15, 23, 42, 0.04) 1px, transparent 1px) 0 0 / 28px 28px,
    linear-gradient(90deg, rgba(15, 23, 42, 0.04) 1px, transparent 1px) 0 0 / 28px 28px,
    #eef2f7;
  transition: background-color 300ms ease;
}

.skin-stage[data-skin='cyber'] {
  background:
    radial-gradient(70% 60% at 50% 0%, rgba(56, 189, 248, 0.16), transparent 70%),
    linear-gradient(rgba(148, 163, 184, 0.06) 1px, transparent 1px) 0 0 / 28px 28px,
    linear-gradient(90deg, rgba(148, 163, 184, 0.06) 1px, transparent 1px) 0 0 / 28px 28px,
    #070b16;
}

.skin-stage[data-skin='pixel'] {
  background:
    linear-gradient(rgba(15, 23, 42, 0.06) 2px, transparent 2px) 0 0 / 16px 16px,
    linear-gradient(90deg, rgba(15, 23, 42, 0.06) 2px, transparent 2px) 0 0 / 16px 16px,
    #dfe7d4;
}

.dark .skin-stage {
  background:
    radial-gradient(60% 50% at 50% 0%, rgba(255, 246, 222, 0.12), transparent 70%),
    linear-gradient(rgba(226, 232, 240, 0.04) 1px, transparent 1px) 0 0 / 28px 28px,
    linear-gradient(90deg, rgba(226, 232, 240, 0.04) 1px, transparent 1px) 0 0 / 28px 28px,
    #131a26;
}

.dark .skin-stage[data-skin='cyber'] {
  background:
    radial-gradient(70% 60% at 50% 0%, rgba(56, 189, 248, 0.14), transparent 70%),
    linear-gradient(rgba(148, 163, 184, 0.05) 1px, transparent 1px) 0 0 / 28px 28px,
    linear-gradient(90deg, rgba(148, 163, 184, 0.05) 1px, transparent 1px) 0 0 / 28px 28px,
    #04070f;
}

.dark .skin-stage[data-skin='pixel'] {
  background:
    linear-gradient(rgba(226, 232, 240, 0.05) 2px, transparent 2px) 0 0 / 16px 16px,
    linear-gradient(90deg, rgba(226, 232, 240, 0.05) 2px, transparent 2px) 0 0 / 16px 16px,
    #1b2318;
}

.skin-swap-enter-active,
.skin-swap-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.skin-swap-enter-from,
.skin-swap-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.98);
}

/* 所有皮肤按钮共用：文字严格居中（写在各皮肤规则之前，同优先级下由后者覆盖） */
.sk-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: 0;
  font: inherit;
  line-height: 1;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  user-select: none;
}

.sk-btn:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.sk-btn[aria-disabled='true'] {
  opacity: 0.45;
  cursor: not-allowed;
}

/* -------------------------------------------------------- 1. 复古窗机 */
.retro {
  --_shell: #efe6d2;
  --_shell-dark: #d9ccb0;
  --_ink: #4a3b25;
  --_amber: #ffb02e;
  --_wind: #8cc4f2;

  position: relative;
  width: min(100%, 560px);
  color: var(--_ink);
  font-family: ui-sans-serif, system-ui, sans-serif;
}

.retro[data-mode='hot'] {
  --_wind: #f6ad7b;
}

.retro__body {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 14px;
  padding: 16px;
  border-radius: 16px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.55), transparent 30%, rgba(0, 0, 0, 0.05)),
    var(--_shell);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.85),
    inset 0 -3px 0 var(--_shell-dark),
    0 2px 0 #c7b894,
    0 22px 40px -18px rgba(74, 59, 37, 0.55);
}

.dark .retro__body {
  filter: brightness(0.92);
}

.retro__grille {
  position: relative;
  display: grid;
  align-content: space-evenly;
  gap: 7px;
  padding: 22px 14px 12px;
  overflow: hidden;
  border-radius: 10px;
  background: linear-gradient(180deg, #d8ccb1, #cdbf9f);
  box-shadow: inset 0 2px 6px rgba(74, 59, 37, 0.35);
}

.retro__badge {
  position: absolute;
  top: 6px;
  left: 10px;
  color: #8a7350;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.18em;
}

.retro__slat {
  display: block;
  height: 9px;
  border-radius: 3px;
  background: linear-gradient(180deg, #f6eedc, #c9b996);
  box-shadow: 0 2px 0 rgba(74, 59, 37, 0.25);
  transform-origin: 50% 0;
  transition: transform 420ms cubic-bezier(0.2, 0, 0, 1);
}

.retro[data-status='on'] .retro__slat {
  transform: perspective(200px) rotateX(28deg);
}

.retro[data-status='on'][data-swing='on'] .retro__slat {
  animation: retro-swing calc(5.2s * var(--acw-wind-pace, 1)) ease-in-out infinite alternate;
}

.retro__frost {
  position: absolute;
  inset: 0;
  background: radial-gradient(80% 60% at 50% 100%, rgba(186, 230, 253, 0.9), transparent 70%);
  opacity: calc(var(--acw-mist, 0) * 0.7);
  pointer-events: none;
  transition: opacity 600ms ease;
}

.retro__panel {
  display: grid;
  align-content: start;
  gap: 10px;
}

.retro__display {
  display: grid;
  grid-template-columns: auto auto 1fr;
  align-items: end;
  gap: 4px 6px;
  padding: 8px 12px;
  border-radius: 8px;
  background: linear-gradient(180deg, #1d1408, #2a1d0c);
  box-shadow:
    inset 0 2px 6px rgba(0, 0, 0, 0.6),
    0 1px 0 rgba(255, 255, 255, 0.6);
  color: var(--_amber);
  text-shadow: 0 0 8px rgba(255, 176, 46, 0.65);
}

.retro[data-status='off'] .retro__display {
  color: #c89a4b;
  text-shadow: none;
}

.retro__digits {
  font-family: 'AC Digital 7', ui-monospace, monospace;
  font-size: 40px;
  line-height: 0.9;
  font-variant-numeric: tabular-nums;
}

.retro__unit {
  padding-bottom: 4px;
  font-family: 'AC Digital 7', ui-monospace, monospace;
  font-size: 14px;
}

.retro__meta {
  display: grid;
  justify-items: end;
  gap: 6px;
  padding-bottom: 3px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.retro__bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 10px;
}

.retro__bars i {
  width: 4px;
  border-radius: 1px;
  background: currentColor;
  opacity: 0.25;
}

.retro__bars i:nth-child(1) {
  height: 4px;
}

.retro__bars i:nth-child(2) {
  height: 7px;
}

.retro__bars i:nth-child(3) {
  height: 10px;
}

.retro__bars[data-bars='1'] i:nth-child(-n + 1),
.retro__bars[data-bars='2'] i:nth-child(-n + 2),
.retro__bars[data-bars='3'] i {
  opacity: 1;
}

.retro__knob-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.retro__knob {
  position: relative;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background:
    repeating-conic-gradient(from 0deg, rgba(74, 59, 37, 0.14) 0 4deg, transparent 4deg 12deg),
    radial-gradient(circle at 35% 30%, #fffaf0, #d6c8a8 70%);
  box-shadow:
    0 3px 0 #b9a77f,
    0 8px 14px -6px rgba(74, 59, 37, 0.5),
    inset 0 1px 0 #fff;
  transform: rotate(var(--angle, 0deg));
  transition: transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.retro__knob::after {
  position: absolute;
  top: 6px;
  left: 50%;
  width: 4px;
  height: 14px;
  margin-left: -2px;
  border-radius: 2px;
  background: #c2410c;
  content: '';
}

.retro__keys {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.retro__key {
  height: 34px;
  padding: 0 8px;
  border-radius: 6px;
  background: linear-gradient(180deg, #fbf6ea, #e4d8bd);
  color: var(--_ink);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  box-shadow:
    0 3px 0 #b9a77f,
    0 5px 8px -4px rgba(74, 59, 37, 0.5),
    inset 0 1px 0 #fff;
  transition:
    transform 60ms ease,
    box-shadow 60ms ease;
}

.retro__key--round {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  font-size: 20px;
}

.retro__key:active,
.retro__key[aria-pressed='true'] {
  transform: translateY(2px);
  box-shadow:
    0 1px 0 #b9a77f,
    inset 0 2px 3px rgba(74, 59, 37, 0.3);
}

.retro__key[aria-pressed='true'] {
  color: #c2410c;
}

.retro__power {
  gap: 8px;
  height: 36px;
  border-radius: 6px;
  background: linear-gradient(180deg, #d9534f, #b52b27);
  color: #fff7ed;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  box-shadow:
    0 3px 0 #7f1d1d,
    0 6px 10px -4px rgba(127, 29, 29, 0.6),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
  transition:
    transform 60ms ease,
    box-shadow 60ms ease;
}

.retro__power:active {
  transform: translateY(2px);
  box-shadow:
    0 1px 0 #7f1d1d,
    inset 0 2px 3px rgba(0, 0, 0, 0.3);
}

.retro__led {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #4b1d1d;
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.5);
}

.retro[data-status='on'] .retro__led {
  background: #86efac;
  box-shadow: 0 0 8px #4ade80;
}

.retro__airflow {
  position: absolute;
  top: 100%;
  left: 6%;
  display: flex;
  justify-content: space-around;
  width: 48%;
  height: 34px;
  pointer-events: none;
}

.retro__airflow i {
  width: 4px;
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(180deg, var(--_wind), transparent);
  opacity: 0;
  transform-origin: 50% 0;
  transition: opacity 300ms ease;
}

.retro[data-status='on'] .retro__airflow i {
  opacity: var(--acw-wind-strength, 1);
  animation: retro-flow calc(1.8s * var(--acw-wind-pace, 1)) ease-in-out infinite;
}

.retro__airflow i:nth-child(2n) {
  animation-delay: -0.6s !important;
}

.retro__airflow i:nth-child(3n) {
  animation-delay: -1.1s !important;
}

.retro[data-swing='on'] .retro__airflow {
  animation: retro-sway calc(5.2s * var(--acw-wind-pace, 1)) ease-in-out infinite alternate;
}

.retro__drip {
  position: absolute;
  top: 100%;
  left: 30%;
  width: 6px;
  height: 8px;
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  background: #7dd3fc;
  opacity: 0;
}

.retro[data-drip='on'] .retro__drip {
  animation: retro-drip var(--acw-drip-cycle, 12000ms) ease-in infinite;
}

@keyframes retro-swing {
  from {
    transform: perspective(200px) rotateX(18deg);
  }

  to {
    transform: perspective(200px) rotateX(40deg);
  }
}

@keyframes retro-flow {
  0% {
    transform: scaleY(0.4);
    opacity: 0;
  }

  40% {
    opacity: var(--acw-wind-strength, 1);
  }

  100% {
    transform: scaleY(1.2) translateY(6px);
    opacity: 0;
  }
}

@keyframes retro-sway {
  from {
    transform: skewX(-12deg);
  }

  to {
    transform: skewX(12deg);
  }
}

@keyframes retro-drip {
  0%,
  88% {
    opacity: 0;
    transform: translateY(0) scale(0.4);
  }

  92% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }

  100% {
    opacity: 0;
    transform: translateY(40px) scale(1);
  }
}

/* -------------------------------------------------------- 2. 赛博液冷机 */
.cyber {
  --_glow: #22d3ee;
  --_glow-soft: rgba(34, 211, 238, 0.35);

  position: relative;
  width: min(100%, 560px);
  color: #e2e8f0;
  font-family: ui-monospace, 'SFMono-Regular', Menlo, monospace;
}

.cyber[data-mode='hot'] {
  --_glow: #fb923c;
  --_glow-soft: rgba(251, 146, 60, 0.38);
}

.cyber[data-status='off'] {
  --_glow: #94a3b8;
  --_glow-soft: rgba(148, 163, 184, 0.2);
}

.cyber__frame {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
  gap: 16px;
  padding: 18px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  clip-path: polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px);
  background:
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.025) 0 1px, transparent 1px 3px),
    linear-gradient(160deg, #1e293b, #0b1220 60%, #111827);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.04);
}

.cyber__hud {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 14px;
}

.cyber__ring {
  position: relative;
  display: flex;
  align-items: baseline;
  justify-content: center;
  width: 108px;
  height: 108px;
  padding-top: 34px;
  border-radius: 50%;
  background:
    radial-gradient(closest-side, #0b1220 78%, transparent 79%),
    conic-gradient(from 225deg, var(--_glow) calc(var(--fill, 0.5) * 270deg), rgba(148, 163, 184, 0.15) 0 270deg, transparent 0);
  box-shadow: 0 0 24px var(--_glow-soft);
  transition: box-shadow 400ms ease;
}

.cyber__temp {
  color: var(--_glow);
  font-size: 34px;
  font-weight: 300;
  line-height: 1;
  letter-spacing: -0.04em;
  text-shadow: 0 0 12px var(--_glow-soft);
  font-variant-numeric: tabular-nums;
}

.cyber__deg {
  margin-left: 2px;
  color: #94a3b8;
  font-size: 12px;
}

.cyber__readouts {
  display: grid;
  gap: 6px;
  margin: 0;
}

.cyber__readouts div {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 4px;
  border-bottom: 1px dashed rgba(148, 163, 184, 0.2);
  font-size: 11px;
  line-height: 1.2;
}

.cyber__readouts dt {
  color: #94a3b8;
  letter-spacing: 0.16em;
}

.cyber__readouts dd {
  margin: 0;
  color: var(--_glow);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-align: right;
}

.cyber__controls {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.cyber__key {
  height: 38px;
  padding: 0 6px;
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  background: linear-gradient(180deg, #1f2a3d, #141c2b);
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  box-shadow: inset 0 0 0 1px rgba(148, 163, 184, 0.25);
  transition:
    color 160ms ease,
    box-shadow 160ms ease,
    transform 60ms ease;
}

.cyber__key:hover {
  color: #fff;
}

.cyber__key:active {
  transform: translateY(1px);
}

.cyber__key[aria-pressed='true'] {
  color: var(--_glow);
  box-shadow:
    inset 0 0 0 1px var(--_glow),
    inset 0 0 14px var(--_glow-soft);
}

/* clip-path 会裁掉外侧 outline，赛博键改用内描边 + 强制色系统轮廓确保焦点可见 */
.cyber__key:focus-visible {
  outline: 2px solid Highlight;
  outline-offset: -4px;
  box-shadow:
    inset 0 0 0 2px #fff,
    inset 0 0 0 4px var(--_glow);
}

.cyber__key--power {
  grid-column: span 3;
}

.cyber__key--temp {
  font-size: 18px;
}

.cyber__strip {
  position: relative;
  height: 6px;
  margin: 10px 18px 0;
  overflow: hidden;
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.12);
  box-shadow: 0 0 18px var(--_glow-soft);
}

.cyber__strip span {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, var(--_glow) 30%, #fff 50%, var(--_glow) 70%, transparent);
  background-size: 50% 100%;
  background-repeat: no-repeat;
  opacity: 0;
}

.cyber[data-status='on'] .cyber__strip span {
  opacity: var(--acw-wind-strength, 1);
  animation: cyber-flow calc(1.8s * var(--acw-wind-pace, 1)) linear infinite;
}

.cyber[data-status='on'][data-swing='on'] .cyber__strip span {
  animation-direction: alternate;
}

@keyframes cyber-flow {
  from {
    background-position: -50% 0;
  }

  to {
    background-position: 150% 0;
  }
}

/* -------------------------------------------------------- 3. 8-Bit 像素机 */
.pixel {
  --_px: 4px;
  --_body: #c9c9c0;
  --_ink: #0f380f;
  --_lcd: #9bbc0f;
  --_lcd-dark: #8bac0f;

  position: relative;
  width: min(100%, 320px);
  color: #1f2937;
  font-family: ui-monospace, 'SFMono-Regular', Menlo, monospace;
}

.pixel[data-mode='cold'][data-status='on'] {
  --_ink: #0b3640;
  --_lcd: #9fd8c8;
  --_lcd-dark: #7cc4b2;
}

.pixel[data-mode='hot'][data-status='on'] {
  --_ink: #4a2405;
  --_lcd: #f3c969;
  --_lcd-dark: #e2b04f;
}

.pixel[data-status='off'] {
  --_ink: #0f172a;
  --_lcd: #8ea06e;
  --_lcd-dark: #7a8b5c;
}

.pixel__body {
  position: relative;
  display: grid;
  gap: 16px;
  padding: 16px 18px 18px;
  background: var(--_body);
  /* 硬朗的像素描边与阶梯投影 */
  box-shadow:
    0 calc(var(--_px) * -1) 0 0 #1f2937,
    0 var(--_px) 0 0 #1f2937,
    calc(var(--_px) * -1) 0 0 0 #1f2937,
    var(--_px) 0 0 0 #1f2937,
    calc(var(--_px) * 2) calc(var(--_px) * 2) 0 0 rgba(31, 41, 55, 0.35);
  image-rendering: pixelated;
}

.pixel__bezel {
  position: relative;
  padding: 18px 16px 14px;
  background: #4b5563;
  box-shadow:
    0 calc(var(--_px) * -1) 0 0 #374151,
    0 var(--_px) 0 0 #374151,
    calc(var(--_px) * -1) 0 0 0 #374151,
    var(--_px) 0 0 0 #374151;
}

.pixel__brand {
  position: absolute;
  top: 4px;
  left: 16px;
  color: #cbd5e1;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.2em;
}

.pixel__lcd {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  min-height: 86px;
  padding: 10px 12px;
  background:
    linear-gradient(rgba(0, 0, 0, 0.05) 1px, transparent 1px) 0 0 / 3px 3px,
    var(--_lcd);
  color: var(--_ink);
  box-shadow: inset 0 0 0 2px var(--_lcd-dark);
  transition:
    background-color 300ms steps(3),
    color 300ms steps(3);
}

.pixel__icon {
  position: relative;
  width: 32px;
  height: 32px;
}

.pixel__art {
  position: absolute;
  top: -4px;
  left: -4px;
  width: 4px;
  height: 4px;
}

.pixel__readout {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.pixel__temp {
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0.04em;
}

.pixel__line {
  overflow: hidden;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: 0.06em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pixel__wind {
  position: absolute;
  right: 10px;
  bottom: 8px;
  display: flex;
  gap: 3px;
}

.pixel__wind i {
  width: 6px;
  height: 4px;
  background: var(--_ink);
  opacity: 0;
}

.pixel[data-status='on'] .pixel__wind i {
  animation: pixel-blink calc(1.2s * var(--acw-wind-pace, 1)) steps(1) infinite;
}

.pixel__wind i:nth-child(2) {
  animation-delay: 0.2s !important;
}

.pixel__wind i:nth-child(3) {
  animation-delay: 0.4s !important;
}

.pixel__controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.pixel__dpad {
  display: grid;
  grid-template-areas:
    '. up .'
    'left center right'
    '. down .';
  grid-template-columns: repeat(3, 34px);
  grid-template-rows: repeat(3, 34px);
}

.pixel__pad {
  background: #1f2937;
  color: #e5e7eb;
  font-size: 16px;
  box-shadow: 0 var(--_px) 0 0 #111827;
  transition: transform 60ms steps(1);
}

.pixel__pad:active {
  transform: translateY(var(--_px));
  box-shadow: none;
}

.pixel__pad[aria-pressed='true'] {
  color: #93c5fd;
}

.pixel__pad--right[aria-pressed='true'] {
  color: #fdba74;
}

.pixel__pad--up {
  grid-area: up;
}

.pixel__pad--left {
  grid-area: left;
}

.pixel__pad--center {
  grid-area: center;
  background: #1f2937;
}

.pixel__pad--right {
  grid-area: right;
}

.pixel__pad--down {
  grid-area: down;
}

.pixel__ab {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  transform: rotate(-18deg);
}

.pixel__round {
  position: relative;
  flex-direction: column;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  color: #fff;
  box-shadow: 0 var(--_px) 0 0 rgba(0, 0, 0, 0.45);
  transition: transform 60ms steps(1);
}

.pixel__round::before {
  font-size: 16px;
  font-weight: 900;
  content: attr(data-key);
}

.pixel__round:active {
  transform: translateY(var(--_px));
  box-shadow: none;
}

.pixel__round--a {
  margin-top: -14px;
  background: #dc2626;
}

.pixel__round--b {
  background: #2563eb;
}

.pixel__cap {
  position: absolute;
  top: calc(100% + 8px);
  left: 50%;
  color: #374151;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  white-space: nowrap;
  transform: translateX(-50%);
}

.pixel__menu {
  display: flex;
  justify-content: center;
  padding-top: 6px;
}

.pixel__pill {
  height: 22px;
  padding: 0 14px;
  border-radius: 999px;
  background: #6b7280;
  color: #f9fafb;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  transform: rotate(-18deg);
  box-shadow: 0 3px 0 0 #374151;
}

.pixel__pill[aria-pressed='true'] {
  background: #059669;
}

@keyframes pixel-blink {
  0%,
  100% {
    opacity: 0;
  }

  50% {
    opacity: 1;
  }
}

/* ---------------------------------------------------------------- 状态与 Prompt 区 */
.skin-gallery__state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px dashed var(--vp-c-divider);
  color: var(--vp-c-text-2);
  font-size: 13px;
  line-height: 1.5;
}

.skin-gallery__state-label {
  color: var(--vp-c-text-1);
  font-weight: 700;
}

.skin-gallery__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--vp-c-text-3);
}

.skin-gallery__dot[data-tone='cold'] {
  background: var(--ac-cool, #06b6d4);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ac-cool, #06b6d4) 22%, transparent);
}

.skin-gallery__dot[data-tone='hot'] {
  background: var(--ac-heat, #f97316);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ac-heat, #f97316) 22%, transparent);
}

.skin-prompts {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  min-width: 0;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1.5px dashed var(--vp-c-divider);
}

.skin-prompts__title {
  margin: 0;
  color: var(--vp-c-text-1);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
}

.skin-prompts__hint {
  margin: -4px 0 2px;
  color: var(--vp-c-text-2);
  font-size: 13px;
  line-height: 1.6;
}

.skin-prompts__command {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 6px 6px 6px 14px;
  border-radius: 12px;
  background: var(--vp-code-block-bg, var(--vp-c-bg-alt));
}

.skin-prompts__command code {
  flex: 1;
  min-width: 0;
  color: var(--vp-code-block-color, var(--vp-c-text-1));
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.skin-prompts__switch {
  justify-self: stretch;
}

.skin-prompts__text {
  margin: 0;
  padding: 12px 14px;
  border-left: 3px solid var(--vp-c-brand-1);
  border-radius: 0 10px 10px 0;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 13.5px;
  line-height: 1.7;
}

.skin-prompts__actions {
  display: flex;
  justify-content: flex-end;
}

.copy-key {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 36px;
  padding: 0 16px;
  border: 1px solid var(--vp-c-border);
  border-radius: 999px;
  background: var(--ylf-c-surface, var(--vp-c-bg-elv));
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  box-shadow:
    0 2px 0 color-mix(in srgb, var(--vp-c-border) 90%, transparent),
    0 4px 10px rgba(15, 23, 42, 0.06);
  transition:
    transform 160ms ease,
    box-shadow 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease,
    color 160ms ease;
}

.copy-key--brand {
  height: 40px;
  padding: 0 20px;
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-1);
  color: var(--vp-button-brand-text, #fff);
  font-size: 14px;
  box-shadow:
    0 3px 0 color-mix(in srgb, var(--vp-c-brand-1) 62%, #0b1220),
    0 6px 14px color-mix(in srgb, var(--vp-c-brand-1) 24%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
}

.copy-key:hover {
  transform: translateY(-1px);
}

.copy-key:active {
  transform: translateY(2px);
  box-shadow:
    0 0 0 transparent,
    inset 0 1px 2px rgba(0, 0, 0, 0.16);
  transition-duration: 60ms;
}

.copy-key:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.copy-key[data-state='copied'] {
  border-color: #047857;
  background: #047857;
  color: #fff;
  box-shadow:
    0 3px 0 #064e3b,
    0 6px 14px rgba(4, 120, 87, 0.28);
}

.copy-key[data-state='failed'] {
  border-color: #b91c1c;
  background: #b91c1c;
  color: #fff;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
}

/* ---------------------------------------------------------------- 窄屏 */
@media (max-width: 640px) {
  .skin-gallery {
    padding: 14px;
  }

  .skin-gallery__switch {
    width: 100%;
  }

  .skin-stage {
    min-height: 0;
    padding: 20px 12px 40px;
  }

  .retro__body,
  .cyber__frame {
    grid-template-columns: minmax(0, 1fr);
  }

  .skin-prompts__command {
    flex-wrap: wrap;
    padding: 10px 12px;
  }

  .skin-prompts__command .copy-key {
    width: 100%;
  }

  .retro__grille {
    min-height: 110px;
  }

  .retro__airflow {
    top: calc(100% - 4px);
    left: 10%;
    width: 80%;
    height: 28px;
  }

  .cyber__hud {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .skin-prompts__actions .copy-key {
    width: 100%;
  }
}

@media (max-width: 480px) {
  .skin-gallery__switch :deep(button) {
    padding: 0 6px;
    font-size: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .skin-swap-enter-active,
  .skin-swap-leave-active,
  .retro__slat,
  .retro__knob,
  .retro__frost,
  .copy-key,
  .cyber__ring,
  .cyber__key,
  .pixel__lcd {
    transition: none;
  }

  .retro[data-status='on'][data-swing='on'] .retro__slat,
  .retro[data-status='on'] .retro__airflow i,
  .retro[data-swing='on'] .retro__airflow,
  .retro[data-drip='on'] .retro__drip,
  .cyber[data-status='on'] .cyber__strip span,
  .pixel[data-status='on'] .pixel__wind i {
    animation: none;
  }

  .retro[data-status='on'] .retro__airflow i {
    opacity: calc(var(--acw-wind-strength, 1) * 0.6);
  }

  .cyber[data-status='on'] .cyber__strip span {
    background-position: 50% 0;
  }

  .pixel[data-status='on'] .pixel__wind i {
    opacity: 1;
  }
}
</style>
