<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  heroAcState,
  resetHeroAcTemperature,
  stepHeroAcTemperature,
} from '../theme/heroAcState'

interface DialogueLine {
  question: string
  reaction: string
}

type ChoreoPhase = 'idle' | 'freeze' | 'stare' | 'reveal'

const { lang } = useData()
const isEn = computed(() => lang.value.startsWith('en'))

const workingSrc = withBase('/meme/master-working.webp')
const stareSrc = withBase('/meme/master-stare.webp')

const zhLines: DialogueLine[] = [
  {
    question: '「那个……师傅，你是做什么工作的？」',
    reaction: '（螺丝刀停在半空。师傅缓缓回头，沉默凝视三秒。这台云空调没有风，但刚才那句已经帮你降完温了。）',
  },
  {
    question: '「师傅，你装的这个空调……吹得出风吗？」',
    reaction: '（师傅看了一眼 CSS 动画，又看了一眼你，默默拧紧了最后一颗螺丝。）',
  },
  {
    question: '「师傅，你们外机一般挂哪儿啊？」',
    reaction: '（师傅面无表情地指了指 DevTools 里的 Shadow DOM，欲言又止。）',
  },
  {
    question: '「师傅，不交电费真的能制冷吗？」',
    reaction: '（师傅摘下手套：只要你多问两句这种问题，房间马上就冷下来了。）',
  },
  {
    question: '「师傅，能帮我换个赛博朋克外壳不？」',
    reaction: '（师傅叹了口气，递来一张 npx skills add 名片：自己找 AI 高定工坊换皮吧。）',
  },
]

const enLines: DialogueLine[] = [
  {
    question: '"So... hey buddy, what do you do for a living?"',
    reaction: '(Freezes mid-screw. Turns slowly. Stares in dead silence for three seconds. Still no wind, yet the room just dropped a degree.)',
  },
  {
    question: '"Quick question—does this thing actually blow air?"',
    reaction: '(Glances at the CSS breeze animation, glances back at you, and quietly tightens the last bolt.)',
  },
  {
    question: '"Where does the outdoor condenser go?"',
    reaction: '(Points silently at the Shadow DOM in DevTools and refuses to elaborate.)',
  },
  {
    question: '"Can it really cool the room with zero electricity?"',
    reaction: '(Takes off her gloves: keep asking questions like that and the whole room will freeze over.)',
  },
  {
    question: '"Wait, could you make it look cyberpunk?"',
    reaction: '(Sighs and hands you an npx skills add card: let an AI design the shell yourself.)',
  },
]

const zhIdleLine: DialogueLine = {
  question: '空气安静得有点尴尬……',
  reaction: '(小云师傅正踩着梯子往网页右上角打膨胀螺丝。点一下按钮搭个话，无需吹风也能物理降温。)',
}

const enIdleLine: DialogueLine = {
  question: 'The silence gets a little awkward...',
  reaction: '(XiaoYun is quietly bolting a mini AC to the corner of your page. Say something to cool the room without wind.)',
}

const zhRapidLine: DialogueLine = {
  question: '「师傅？师傅你怎么不说话呀？」',
  reaction: '（小云师傅闭上眼睛，深吸了一口冷气。）',
}

const enRapidLine: DialogueLine = {
  question: '"Hello? Why are you not saying anything?"',
  reaction: '(She closes her eyes and inhales the cold air.)',
}

const zhFrostLine: DialogueLine = {
  question: '「师傅，还……还有最后一个问题——」',
  reaction: '（小云师傅默默从工具包里掏出一件军大衣披上：16°C 是遥控器的底线，也是我的。）',
}

const enFrostLine: DialogueLine = {
  question: '"Um, one last tiny question—"',
  reaction: '(She silently pulls on a parka: 16°C is the remote\'s floor, and mine too.)',
}

const lines = computed(() => (isEn.value ? enLines : zhLines))

const sizerLines = computed<DialogueLine[]>(() => isEn.value
  ? [enIdleLine, ...enLines, enRapidLine, enFrostLine]
  : [zhIdleLine, ...zhLines, zhRapidLine, zhFrostLine])

const allPrimaryLabels = computed(() => isEn.value
  ? ['Break silence', 'Ask another', 'Warm the room']
  : ['问师傅一句', '再问一句废话', '递瓶热茶暖场'])

const staring = ref(false)
const phase = ref<ChoreoPhase>('idle')
const hasAsked = ref(false)
const lineIndex = ref(-1)
const rapidTriggered = ref(false)
const chillCount = ref(0)
const localTemp = ref(26)
const atFloor = ref(false)
const baselineTemp = ref<number | null>(null)
const pokeSeq = ref(0)
const mounted = ref(false)
const syncToastVisible = ref(false)

let recentClicks: number[] = []
let timers: ReturnType<typeof setTimeout>[] = []
let toastTimer: ReturnType<typeof setTimeout> | undefined

function clearAllTimers() {
  for (const id of timers)
    clearTimeout(id)
  timers = []
}

function schedule(fn: () => void, ms: number) {
  const id = setTimeout(() => {
    timers = timers.filter(item => item !== id)
    fn()
  }, ms)
  timers.push(id)
}

const isShowroomSynced = computed(() => heroAcState.ready && heroAcState.status)
const displayTemp = computed(() => (isShowroomSynced.value ? heroAcState.temperature : localTemp.value))

const currentLine = computed<DialogueLine>(() => {
  if (atFloor.value)
    return isEn.value ? enFrostLine : zhFrostLine
  if (rapidTriggered.value)
    return isEn.value ? enRapidLine : zhRapidLine
  if (!hasAsked.value || lineIndex.value < 0)
    return isEn.value ? enIdleLine : zhIdleLine
  return lines.value[lineIndex.value] ?? lines.value[0]
})

const lineKey = computed(() => {
  if (atFloor.value)
    return `${lang.value}-frost`
  if (rapidTriggered.value)
    return `${lang.value}-rapid-${pokeSeq.value}`
  if (!hasAsked.value)
    return `${lang.value}-idle`
  return `${lang.value}-line-${lineIndex.value}-${pokeSeq.value}`
})

const buttonLabel = computed(() => {
  if (atFloor.value)
    return isEn.value ? 'Warm the room' : '递瓶热茶暖场'
  if (!hasAsked.value)
    return isEn.value ? 'Break silence' : '问师傅一句'
  return isEn.value ? 'Ask another' : '再问一句废话'
})

const resetFullLabel = computed(() => (isEn.value ? 'Stay quiet (reset)' : '闭嘴，让师傅专心干活'))
const resetShortLabel = computed(() => (isEn.value ? 'Hush' : '闭嘴'))

const chillBadgeText = computed(() => {
  if (atFloor.value)
    return isEn.value ? '❄ 16°C frosted' : '❄ 16°C 结霜'
  return isEn.value ? 'Awkward −1°C' : '冷场 −1°C'
})

const footnoteOptions = computed(() => isEn.value
  ? {
      synced: 'Synced directly with Showroom #01 at the top of this page.',
      standby: 'Tip: power on Showroom #01 above to chill the live wall unit directly.',
    }
  : {
      synced: '已直连页面顶部「体验区 1 号机」，冷场时会同步调低设定温度。',
      standby: '提示：保持顶部样机开机时，点搭话会直接把样机温度往下拽。',
    })

const activeFootnote = computed(() => (isShowroomSynced.value ? footnoteOptions.value.synced : footnoteOptions.value.standby))

const syncToastText = computed(() => {
  if (atFloor.value)
    return isEn.value ? '❄ Showroom #01 hit 16°C frost limit' : '❄ 体验区 1 号机已冷到 16°C 极限'
  return isEn.value
    ? `↑ Showroom #01 synced to ${displayTemp.value}°C`
    : `↑ 体验区 1 号机已同步至 ${displayTemp.value}°C`
})

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function showSyncToast() {
  if (typeof window === 'undefined' || window.scrollY <= 180)
    return
  syncToastVisible.value = true
  if (toastTimer)
    clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    syncToastVisible.value = false
    toastTimer = undefined
  }, 2000)
}

function hideSyncToastAndScrollTop() {
  if (toastTimer) {
    clearTimeout(toastTimer)
    toastTimer = undefined
  }
  syncToastVisible.value = false
  if (typeof window !== 'undefined')
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

function resetMeme() {
  clearAllTimers()
  if (toastTimer) {
    clearTimeout(toastTimer)
    toastTimer = undefined
  }
  syncToastVisible.value = false
  recentClicks = []
  const target = baselineTemp.value ?? 26
  staring.value = false
  phase.value = 'idle'
  hasAsked.value = false
  lineIndex.value = -1
  rapidTriggered.value = false
  chillCount.value = 0
  localTemp.value = target
  atFloor.value = false
  baselineTemp.value = null
  resetHeroAcTemperature(target)
}

function askMaster() {
  if (atFloor.value) {
    resetMeme()
    return
  }

  if (baselineTemp.value === null)
    baselineTemp.value = displayTemp.value

  const wasStaring = staring.value
  const now = Date.now()
  recentClicks = recentClicks.filter(ts => now - ts <= 2000)
  recentClicks.push(now)

  hasAsked.value = true
  pokeSeq.value += 1

  const nextLine = (lineIndex.value + 1) % lines.value.length
  const hitRapid = wasStaring && recentClicks.length >= 3 && lineIndex.value >= 1
  lineIndex.value = nextLine
  rapidTriggered.value = hitRapid

  staring.value = true

  if (isShowroomSynced.value) {
    const stepped = stepHeroAcTemperature(-1)
    if (stepped)
      chillCount.value += 1
    atFloor.value = heroAcState.temperature <= 16
    showSyncToast()
  }
  else {
    if (localTemp.value > 16) {
      localTemp.value -= 1
      chillCount.value += 1
    }
    atFloor.value = localTemp.value <= 16
  }

  clearAllTimers()

  if (prefersReducedMotion()) {
    phase.value = 'reveal'
  }
  else if (wasStaring) {
    phase.value = 'reveal'
  }
  else {
    phase.value = 'freeze'
    schedule(() => {
      phase.value = 'stare'
    }, 110)
    schedule(() => {
      phase.value = 'reveal'
    }, 720)
  }

  schedule(() => {
    staring.value = false
    phase.value = 'idle'
  }, 3600)
}

onMounted(() => {
  mounted.value = true
})

onBeforeUnmount(() => {
  clearAllTimers()
  if (toastTimer) {
    clearTimeout(toastTimer)
    toastTimer = undefined
  }
})
</script>

<template>
  <section
    class="master-meme vp-raw"
    :data-staring="staring ? 'true' : 'false'"
    :data-phase="phase"
    :data-frost="atFloor ? 'true' : 'false'"
    :data-idle="hasAsked ? 'false' : 'true'"
    :aria-label="isEn ? 'Awkward AC installer interaction' : '师傅装机社恐冷场互动'"
  >
    <button
      type="button"
      class="master-meme__stage"
      :data-staring="staring ? 'true' : 'false'"
      :data-phase="phase"
      :data-frost="atFloor ? 'true' : 'false'"
      :aria-label="isEn ? 'Poke XiaoYun the AC technician' : '戳一下小云师傅'"
      @click="askMaster"
    >
      <img
        class="master-meme__img master-meme__img--working"
        :src="workingSrc"
        :alt="isEn ? 'Chibi XiaoYun focused on mounting a white mini AC unit on the wall' : '正在埋头往墙上拧螺丝装小空调的 Q 版小云师傅'"
        width="640"
        height="640"
      >
      <img
        class="master-meme__img master-meme__img--stare"
        :src="stareSrc"
        :alt="isEn ? 'Chibi XiaoYun freezes mid-screw and slowly turns around with a deadpan stare' : '小云师傅手一顿，缓缓回头盯着你的无语凝视'"
        width="640"
        height="640"
      >

      <div v-if="staring || atFloor" class="master-meme__snow" :class="{ 'is-frosted': atFloor }" aria-hidden="true">
        <span class="master-meme__flake master-meme__flake--1">❄</span>
        <span class="master-meme__flake master-meme__flake--2">❄</span>
        <span class="master-meme__flake master-meme__flake--3">❄</span>
        <template v-if="atFloor">
          <span class="master-meme__flake master-meme__flake--4">❄</span>
          <span class="master-meme__flake master-meme__flake--5">❄</span>
          <span class="master-meme__flake master-meme__flake--6">❄</span>
        </template>
      </div>

      <span class="master-meme__scene-caption" aria-hidden="true">
        {{ isEn ? 'Silent Install' : '上门装机现场' }}
      </span>

      <span
        v-if="staring"
        :key="`dots-${pokeSeq}`"
        class="master-meme__dots"
        aria-hidden="true"
      >
        <span class="master-meme__dot">·</span>
        <span class="master-meme__dot">·</span>
        <span class="master-meme__dot">·</span>
      </span>

      <span
        v-if="staring || atFloor"
        :key="`chill-${pokeSeq}-${atFloor}`"
        class="master-meme__chill-pill"
        aria-hidden="true"
      >
        {{ chillBadgeText }}
      </span>
    </button>

    <div class="master-meme__body">
      <div v-if="pokeSeq > 0" :key="`sweep-${pokeSeq}`" class="master-meme__chill-sweep" aria-hidden="true" />

      <div class="master-meme__meta">
        <span class="master-meme__tag">
          {{ isEn ? 'Shop Floor · Silent Install' : '上门现场 · 气氛有点安静' }}
        </span>
        <span class="master-meme__temp" :data-frost="atFloor ? 'true' : 'false'">
          <span class="master-meme__temp-stack">
            <span :key="`t-${displayTemp}-${isShowroomSynced}`" class="master-meme__temp-live">
              {{ isShowroomSynced
                ? (isEn ? `Showroom AC ${displayTemp}°C` : `体验机 ${displayTemp}°C`)
                : (isEn ? `Room ${displayTemp}°C` : `室温 ${displayTemp}°C`)
              }}
            </span>
            <span class="master-meme__temp-sizer" aria-hidden="true">
              {{ isEn ? 'Showroom AC 26°C' : '体验机 26°C' }}
            </span>
          </span>
        </span>
        <span class="master-meme__delta" :class="{ 'is-hidden': chillCount === 0 }" :aria-hidden="chillCount === 0 ? 'true' : undefined">
          {{ isEn ? `Chill −${chillCount}°C` : `冷场 −${chillCount}°C` }}
        </span>
      </div>

      <div class="master-meme__dialogue" aria-live="polite">
        <div
          v-for="(line, i) in sizerLines"
          :key="`s-${lang}-${i}`"
          class="master-meme__sizer"
          aria-hidden="true"
        >
          <p class="master-meme__sizer-q">
            {{ line.question }}
          </p>
          <p class="master-meme__sizer-r">
            {{ line.reaction }}
          </p>
        </div>

        <div :key="lineKey" class="master-meme__line" :data-phase="phase" :data-idle="hasAsked ? 'false' : 'true'">
          <p class="master-meme__question">
            {{ currentLine.question }}
          </p>
          <p class="master-meme__reaction">
            {{ currentLine.reaction }}
          </p>
        </div>
      </div>

      <div class="master-meme__actions">
        <button
          type="button"
          class="master-meme__btn master-meme__btn--primary"
          @click="askMaster"
        >
          <span class="master-meme__label-stack">
            <span class="master-meme__label">{{ buttonLabel }}</span>
            <span
              v-for="label in allPrimaryLabels"
              :key="label"
              class="master-meme__label-sizer"
              aria-hidden="true"
            >{{ label }}</span>
          </span>
        </button>

        <button
          type="button"
          class="master-meme__btn master-meme__btn--ghost"
          :class="{ 'is-dormant': !hasAsked }"
          :inert="!hasAsked"
          :aria-hidden="!hasAsked ? 'true' : undefined"
          :aria-label="resetFullLabel"
          @click="resetMeme"
        >
          <span class="master-meme__ghost-full">{{ resetFullLabel }}</span>
          <span class="master-meme__ghost-short" aria-hidden="true">{{ resetShortLabel }}</span>
        </button>
      </div>

      <p class="master-meme__footnote">
        <span class="master-meme__footnote-stack">
          <span class="master-meme__footnote-live">{{ activeFootnote }}</span>
          <span class="master-meme__footnote-sizer" aria-hidden="true">{{ footnoteOptions.synced }}</span>
          <span class="master-meme__footnote-sizer" aria-hidden="true">{{ footnoteOptions.standby }}</span>
        </span>
      </p>
    </div>

    <Teleport v-if="mounted" to="body">
      <button
        v-if="syncToastVisible"
        type="button"
        class="master-meme-toast"
        :aria-label="isEn ? 'Scroll up to view Showroom #01' : '回到顶部查看体验区 1 号机'"
        @click="hideSyncToastAndScrollTop"
      >
        {{ syncToastText }}
      </button>
    </Teleport>
  </section>
</template>

<style scoped>
.master-meme {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  align-items: center;
  overflow: hidden;
  margin: 18px 0 22px;
  padding: 18px;
  border-radius: 18px;
  border: 1px solid var(--vp-c-divider);
  background: var(--ylf-c-surface, var(--vp-c-bg-elv));
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 18px 34px -26px rgba(15, 23, 42, 0.32);
  transition:
    border-color 280ms ease,
    box-shadow 280ms ease;
}

.master-meme[data-staring='true'] {
  border-color: color-mix(in srgb, var(--ac-cool, #06b6d4) 55%, var(--vp-c-divider));
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--ac-cool, #06b6d4) 12%, transparent),
    0 20px 38px -24px color-mix(in srgb, var(--ac-cool, #06b6d4) 36%, transparent);
}

.master-meme[data-frost='true'] {
  border-color: color-mix(in srgb, #7dd3fc 75%, var(--vp-c-divider));
  box-shadow:
    0 0 0 3px rgba(125, 211, 252, 0.18),
    0 20px 42px -22px rgba(56, 189, 248, 0.42);
}

@media (min-width: 680px) {
  .master-meme {
    grid-template-columns: 224px minmax(0, 1fr);
    gap: 24px;
    padding: 20px;
  }
}

.master-meme__stage {
  position: relative;
  display: block;
  width: min(100%, 208px);
  aspect-ratio: 1 / 1;
  margin: 0 auto;
  padding: 0;
  overflow: hidden;
  border-radius: 14px;
  border: 1px solid var(--vp-c-divider);
  background: #edf4fa;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
  cursor: pointer;
  transition:
    border-color 200ms ease,
    box-shadow 200ms ease;
}

@media (min-width: 680px) {
  .master-meme__stage {
    width: 100%;
  }
}

.master-meme__stage:hover {
  border-color: color-mix(in srgb, var(--ac-cool, #06b6d4) 50%, var(--vp-c-divider));
}

.master-meme__stage:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.master-meme__stage::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0;
  background:
    radial-gradient(circle at 0% 0%, rgba(224, 242, 254, 0.72), transparent 46%),
    radial-gradient(circle at 100% 0%, rgba(224, 242, 254, 0.72), transparent 46%),
    radial-gradient(circle at 0% 100%, rgba(186, 230, 253, 0.65), transparent 46%),
    radial-gradient(circle at 100% 100%, rgba(186, 230, 253, 0.65), transparent 46%);
  box-shadow: inset 0 0 22px rgba(224, 242, 254, 0.85);
  transition: opacity 320ms ease;
}

.master-meme__stage[data-frost='true']::after {
  opacity: 1;
}

.dark .master-meme__stage {
  box-shadow:
    inset 0 0 26px rgba(2, 6, 23, 0.35),
    inset 0 0 0 1px rgba(148, 163, 184, 0.16);
}

.master-meme__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  user-select: none;
  pointer-events: none;
  transition:
    opacity 120ms ease,
    filter 280ms ease;
}

.dark .master-meme__img {
  filter: brightness(0.88) saturate(0.94);
}

.master-meme__stage[data-frost='true'] .master-meme__img {
  filter: saturate(0.75) brightness(1.04) hue-rotate(-8deg);
}

.dark .master-meme__stage[data-frost='true'] .master-meme__img {
  filter: brightness(0.88) saturate(0.72) hue-rotate(-8deg);
}

.master-meme__img--stare {
  opacity: 0;
}

.master-meme__stage[data-phase='stare'] .master-meme__img--stare,
.master-meme__stage[data-phase='reveal'] .master-meme__img--stare,
.master-meme__stage[data-staring='true'][data-phase='idle'] .master-meme__img--stare {
  opacity: 1;
}

.master-meme__scene-caption {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.72);
  color: #f8fafc;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
}

@media (min-width: 680px) {
  .master-meme__scene-caption {
    display: none;
  }
}

/* 贴近师傅头部左上侧，带一条小尾巴指向人物 */
.master-meme__dots {
  position: absolute;
  top: 12%;
  left: 7%;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1.5px solid #0f172a;
  background: #fff;
  color: #0f172a;
  font-size: 15px;
  font-weight: 800;
  line-height: 1;
  box-shadow: 0 4px 10px rgba(15, 23, 42, 0.16);
  animation: meme-pop 200ms cubic-bezier(0.2, 0.9, 0.3, 1.3);
}

.master-meme__dots::after {
  content: '';
  position: absolute;
  right: -5px;
  bottom: 5px;
  width: 8px;
  height: 8px;
  background: #fff;
  border-right: 1.5px solid #0f172a;
  border-bottom: 1.5px solid #0f172a;
  transform: rotate(-35deg);
}

.master-meme__dot {
  display: inline-block;
  animation: meme-dot-bounce 420ms ease both;
}

.master-meme__dot:nth-child(2) {
  animation-delay: 160ms;
}

.master-meme__dot:nth-child(3) {
  animation-delay: 320ms;
}

@keyframes meme-dot-bounce {
  from {
    opacity: 0;
    transform: translateY(3px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.master-meme__chill-pill {
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 2;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.9);
  color: #67e8f9;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.25);
  animation: meme-float-up 340ms ease;
}

@keyframes meme-pop {
  from {
    opacity: 0;
    transform: scale(0.75) translateY(4px);
  }

  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

@keyframes meme-float-up {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.master-meme__snow {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}

.master-meme__flake {
  position: absolute;
  color: #0284c7;
  font-size: 13px;
  opacity: 0.72;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.9);
  animation: meme-snow-fall 2.6s linear infinite;
}

.master-meme__snow.is-frosted .master-meme__flake {
  animation-duration: 4.2s;
}

.master-meme__flake--1 {
  top: 12%;
  right: 20%;
}

.master-meme__flake--2 {
  top: 22%;
  left: 16%;
  animation-delay: 0.7s;
}

.master-meme__flake--3 {
  top: 6%;
  right: 42%;
  animation-delay: 1.3s;
}

.master-meme__flake--4 {
  top: 30%;
  right: 14%;
  animation-delay: 1.9s;
}

.master-meme__flake--5 {
  top: 18%;
  left: 38%;
  animation-delay: 2.5s;
}

.master-meme__flake--6 {
  top: 40%;
  left: 12%;
  animation-delay: 3.1s;
}

@keyframes meme-snow-fall {
  0% {
    opacity: 0;
    transform: translateY(-6px);
  }

  25% {
    opacity: 0.8;
  }

  100% {
    opacity: 0;
    transform: translateY(34px);
  }
}

.master-meme__body {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  contain: layout;
}

.master-meme__chill-sweep {
  position: absolute;
  top: -18px;
  left: 0;
  right: 0;
  height: 2px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, var(--ac-cool, #06b6d4), #bae6fd, transparent);
  animation: meme-sweep 600ms ease-out forwards;
}

@keyframes meme-sweep {
  from {
    opacity: 0.9;
    transform: translateX(-45%);
  }

  to {
    opacity: 0;
    transform: translateX(65%);
  }
}

.master-meme__meta {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
}

.master-meme__tag {
  display: none;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

@media (min-width: 680px) {
  .master-meme__tag {
    display: inline-flex;
  }
}

.master-meme__temp {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--ac-cool, #06b6d4) 38%, var(--vp-c-divider));
  background: color-mix(in srgb, var(--ac-cool, #06b6d4) 10%, var(--vp-c-bg));
  color: #0e7490;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;
}

.dark .master-meme__temp {
  background: #0c2430;
  color: #67e8f9;
}

.master-meme__temp[data-frost='true'] {
  border-color: rgba(56, 189, 248, 0.75);
}

.master-meme__temp-stack {
  display: grid;
}

.master-meme__temp-stack > * {
  grid-area: 1 / 1;
  text-align: center;
}

.master-meme__temp-live {
  animation: meme-temp-tick 180ms ease;
}

.master-meme__temp-sizer {
  visibility: hidden;
  pointer-events: none;
}

@keyframes meme-temp-tick {
  from {
    opacity: 0.4;
    transform: translateY(-4px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.master-meme__delta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 8ch;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: #0f172a;
  color: #67e8f9;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;
  transition: opacity 160ms ease;
}

.dark .master-meme__delta {
  background: #164e63;
  color: #cffafe;
}

.master-meme__delta.is-hidden {
  visibility: hidden;
  opacity: 0;
}

.master-meme__dialogue {
  display: grid;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  border: 1px solid color-mix(in srgb, var(--vp-c-divider) 80%, transparent);
}

.master-meme__dialogue > * {
  grid-area: 1 / 1;
}

.master-meme__sizer {
  display: flex;
  flex-direction: column;
  gap: 6px;
  visibility: hidden;
  pointer-events: none;
}

.master-meme__line {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.master-meme__question,
.master-meme__sizer-q {
  margin: 0;
  color: var(--vp-c-text-1);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.5;
  text-wrap: pretty;
}

.master-meme__reaction,
.master-meme__sizer-r {
  margin: 0;
  color: var(--vp-c-text-2);
  font-size: 13.5px;
  line-height: 1.65;
  text-wrap: pretty;
}

.master-meme__line[data-idle='true'] .master-meme__question {
  color: var(--vp-c-text-2);
  font-style: italic;
}

.master-meme__line:not([data-idle='true']) .master-meme__question {
  animation: meme-line-in 180ms ease both;
}

.master-meme__line[data-phase='freeze'] .master-meme__reaction,
.master-meme__line[data-phase='stare'] .master-meme__reaction {
  opacity: 0;
  transform: translateY(4px);
}

.master-meme__line[data-phase='reveal'] .master-meme__reaction {
  opacity: 1;
  transform: translateY(0);
  transition:
    opacity 240ms ease,
    transform 240ms ease;
}

@keyframes meme-line-in {
  from {
    opacity: 0;
    transform: translateY(3px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.master-meme__actions {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
}

@media (min-width: 520px) {
  .master-meme__actions {
    display: flex;
    flex-wrap: nowrap;
  }
}

.master-meme__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    transform 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease,
    box-shadow 160ms ease,
    opacity 160ms ease;
}

.master-meme__label-stack {
  display: grid;
}

.master-meme__label-stack > * {
  grid-area: 1 / 1;
  text-align: center;
}

.master-meme__label-sizer {
  visibility: hidden;
  pointer-events: none;
}

.master-meme__btn--primary {
  border: 1px solid var(--vp-c-brand-1);
  background: var(--vp-c-brand-1);
  color: var(--vp-button-brand-text, #fff);
  box-shadow:
    0 2px 0 color-mix(in srgb, var(--vp-c-brand-1) 62%, #0b1220),
    0 6px 14px color-mix(in srgb, var(--vp-c-brand-1) 22%, transparent);
}

.master-meme__btn--primary:hover,
.master-meme__btn--primary:focus-visible {
  transform: translateY(-1px);
  background: var(--vp-c-brand-2, var(--vp-c-brand-1));
  color: var(--vp-button-brand-text, #fff);
}

.master-meme__btn--ghost {
  border: 1px solid var(--vp-c-border);
  background: var(--ylf-c-surface, var(--vp-c-bg-elv));
  color: var(--vp-c-text-1);
  transition:
    opacity 160ms ease,
    visibility 0s,
    border-color 160ms ease,
    color 160ms ease,
    transform 160ms ease;
}

.master-meme__btn--ghost.is-dormant {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 160ms ease,
    visibility 0s 160ms;
}

.master-meme__ghost-full {
  display: none;
}

@media (min-width: 520px) {
  .master-meme__ghost-full {
    display: inline;
  }

  .master-meme__ghost-short {
    display: none;
  }
}

.master-meme__btn--ghost:hover,
.master-meme__btn--ghost:focus-visible {
  border-color: var(--vp-c-brand-1);
  background: var(--ylf-c-surface, var(--vp-c-bg-elv));
  color: var(--vp-c-brand-1);
}

.master-meme__btn:active {
  transform: translateY(1px);
}

.master-meme__btn:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.master-meme__footnote {
  margin: 0;
  color: var(--vp-c-text-3);
  font-size: 12px;
  line-height: 1.5;
}

.master-meme__footnote-stack {
  display: grid;
}

.master-meme__footnote-stack > * {
  grid-area: 1 / 1;
}

.master-meme__footnote-sizer {
  visibility: hidden;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .master-meme,
  .master-meme__stage,
  .master-meme__stage::after,
  .master-meme__img,
  .master-meme__line[data-phase='reveal'] .master-meme__reaction,
  .master-meme__btn {
    transition: none;
  }

  .master-meme__dots,
  .master-meme__dot,
  .master-meme__chill-pill,
  .master-meme__chill-sweep,
  .master-meme__temp-live,
  .master-meme__line:not([data-idle='true']) .master-meme__question,
  .master-meme__flake {
    animation: none;
  }

  .master-meme__line[data-phase='freeze'] .master-meme__reaction,
  .master-meme__line[data-phase='stare'] .master-meme__reaction {
    opacity: 1;
    transform: none;
  }

  .master-meme__btn:hover,
  .master-meme__btn:active {
    transform: none;
  }
}
</style>

<style>
.master-meme-toast {
  position: fixed;
  top: calc(var(--vp-nav-height, 64px) + 12px);
  left: 50%;
  z-index: 60;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: calc(100vw - 32px);
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.48);
  background: rgba(15, 23, 42, 0.92);
  color: #e0f2fe;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  box-shadow: 0 12px 28px -12px rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(8px);
  cursor: pointer;
  animation: meme-toast-in 200ms ease;
}

.master-meme-toast:hover,
.master-meme-toast:focus-visible {
  background: #0f172a;
  color: #ffffff;
  border-color: #38bdf8;
}

.master-meme-toast:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

@keyframes meme-toast-in {
  from {
    opacity: 0;
    transform: translate(-50%, -6px);
  }

  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .master-meme-toast {
    animation: none;
  }
}
</style>
