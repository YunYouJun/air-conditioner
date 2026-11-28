<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { heroAcState, registerHeroAcController } from '../theme/heroAcState'

const { lang } = useData()
const isEn = computed(() => lang.value.startsWith('en'))

const wallEl = ref<HTMLElement>()
const container = ref<HTMLElement>()
const failed = ref(false)
const remoteEntering = ref(false)
const remoteNudging = ref(false)
const tagGusting = ref(false)
let widget: HTMLElement | undefined
let disposed = false
let enterTimer: ReturnType<typeof setTimeout> | undefined
let nudgeTimer: ReturnType<typeof setTimeout> | undefined
let gustTimer: ReturnType<typeof setTimeout> | undefined
let rafId = 0
let pendingClientX = 0
let pendingClientY = 0

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function setParallaxVars(tx: number, ty: number, rot: number, rx: number, ry: number) {
  const el = wallEl.value
  if (!el)
    return
  el.style.setProperty('--remote-tx', `${tx.toFixed(2)}px`)
  el.style.setProperty('--remote-ty', `${ty.toFixed(2)}px`)
  el.style.setProperty('--remote-rot', `${rot.toFixed(2)}deg`)
  el.style.setProperty('--remote-rx', `${rx.toFixed(2)}deg`)
  el.style.setProperty('--remote-ry', `${ry.toFixed(2)}deg`)
}

function applyParallax() {
  rafId = 0
  const el = wallEl.value
  if (disposed || !el)
    return
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0)
    return
  const nx = Math.max(-1, Math.min(1, ((pendingClientX - rect.left) / rect.width) * 2 - 1))
  const ny = Math.max(-1, Math.min(1, ((pendingClientY - rect.top) / rect.height) * 2 - 1))
  setParallaxVars(nx * 5, ny * 4, nx * 3.2, -ny * 4.5, nx * 5.0)
}

function onWallPointerMove(event: PointerEvent) {
  if (disposed || !wallEl.value || event.pointerType === 'touch' || prefersReducedMotion())
    return
  pendingClientX = event.clientX
  pendingClientY = event.clientY
  if (!rafId)
    rafId = requestAnimationFrame(applyParallax)
}

function onWallPointerLeave() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  setParallaxVars(0, 0, 0, 0, 0)
}

function syncFromState(state: { status?: boolean, mode?: string, temperature?: number } | undefined) {
  if (!state)
    return
  if (typeof state.status === 'boolean')
    heroAcState.status = state.status
  if (state.mode === 'cold' || state.mode === 'hot')
    heroAcState.mode = state.mode
  if (typeof state.temperature === 'number')
    heroAcState.temperature = state.temperature
}

function handleAcChange(event: Event) {
  const custom = event as CustomEvent<{ state?: { status?: boolean, mode?: string, temperature?: number } }>
  syncFromState(custom.detail?.state)
  if (prefersReducedMotion())
    return
  if (nudgeTimer)
    clearTimeout(nudgeTimer)
  remoteNudging.value = true
  nudgeTimer = setTimeout(() => {
    remoteNudging.value = false
  }, 180)
  if (heroAcState.status) {
    if (gustTimer)
      clearTimeout(gustTimer)
    tagGusting.value = true
    gustTimer = setTimeout(() => {
      tagGusting.value = false
    }, 900)
  }
}

const wallTone = computed(() => {
  if (!heroAcState.status)
    return 'off'
  return heroAcState.mode
})

// 顶部小牌只讲“室温变化”，避免和机身、遥控器的数码屏重复显示设定温度。
const chipText = computed(() => {
  if (!heroAcState.status)
    return isEn.value ? 'Standby' : '待机中'
  const room = heroAcState.mode === 'hot' ? 16 : 31
  return isEn.value
    ? `Room ${room}°C → ${heroAcState.temperature}°C`
    : `室温 ${room}°C → ${heroAcState.temperature}°C`
})

const widgetLocale = computed(() => (isEn.value ? 'en' : 'zh'))
const floatingHref = computed(() => withBase(isEn.value ? '/en/guide/floating-widget' : '/guide/floating-widget'))

watch(widgetLocale, (locale) => {
  widget?.setAttribute('locale', locale)
})

onMounted(async () => {
  try {
    const { mountAirConditioner } = await import('../../../packages/widget/src/index')
    if (disposed || !container.value)
      return
    heroAcState.status = true
    heroAcState.mode = 'cold'
    heroAcState.temperature = 26
    heroAcState.ready = true

    widget = mountAirConditioner(container.value, {
      tagName: 'hero-air-conditioner',
      placement: 'inline',
      locale: widgetLocale.value,
      storage: null,
      enableAudio: false,
      logoUrl: '',
      assetsBaseUrl: withBase('/assets'),
      initialState: {
        status: true,
        mode: 'cold',
        temperature: 26,
        swing: true,
      },
    })
    if (!prefersReducedMotion()) {
      remoteEntering.value = true
      enterTimer = setTimeout(() => {
        remoteEntering.value = false
      }, 760)
    }
    widget.addEventListener('ac-change', handleAcChange)
    registerHeroAcController({
      stepTemperature(delta) {
        if (!widget || !heroAcState.status)
          return false
        const next = Math.max(16, Math.min(31, heroAcState.temperature + delta))
        if (next === heroAcState.temperature)
          return false
        widget.setAttribute('temperature', String(next))
        widget.removeAttribute('temperature')
        return true
      },
      resetTemperature(target = 26) {
        const clamped = Math.max(16, Math.min(31, target))
        if (!widget || !heroAcState.status || heroAcState.temperature === clamped)
          return
        widget.setAttribute('temperature', String(clamped))
        widget.removeAttribute('temperature')
      },
    })
  }
  catch {
    failed.value = true
  }
})

onBeforeUnmount(() => {
  disposed = true
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  if (enterTimer)
    clearTimeout(enterTimer)
  if (nudgeTimer)
    clearTimeout(nudgeTimer)
  if (gustTimer)
    clearTimeout(gustTimer)
  registerHeroAcController(undefined)
  widget?.removeEventListener('ac-change', handleAcChange)
  widget?.remove()
  widget = undefined
  heroAcState.ready = false
})
</script>

<template>
  <section
    ref="wallEl"
    class="showroom-wall"
    :class="{
      'is-remote-entering': remoteEntering,
      'is-remote-nudging': remoteNudging,
      'is-tag-gusting': tagGusting,
    }"
    :data-tone="wallTone"
    :aria-label="isEn ? 'Interactive showroom air conditioner' : '门店体验机交互展示'"
    @pointermove="onWallPointerMove"
    @pointerleave="onWallPointerLeave"
  >
    <div class="showroom-spot" aria-hidden="true" />
    <div class="showroom-glow" aria-hidden="true" />

    <header class="showroom-top">
      <span class="showroom-plaque">
        {{ isEn ? 'Showroom #01' : '体验区 1 号机' }}
      </span>
      <span class="showroom-chip" :data-tone="wallTone">
        {{ chipText }}
      </span>
    </header>

    <div class="showroom-stage">
      <p v-if="failed" class="showroom-error">
        {{ isEn ? 'Unable to load the live unit. Refresh to try again.' : '样机加载失败，请刷新页面重试。' }}
      </p>
      <div v-else ref="container" class="showroom-mount" />

      <div class="showroom-aside">
        <div class="showroom-tag" :aria-label="isEn ? 'Demo · $0 Install' : '样机 · ¥0 包安装'" role="note">
          <span class="showroom-tag__kicker" aria-hidden="true">{{ isEn ? 'Demo' : '样机' }}</span>
          <strong class="showroom-tag__price" aria-hidden="true">{{ isEn ? '$0' : '¥0' }}</strong>
          <span class="showroom-tag__note" aria-hidden="true">{{ isEn ? 'Install' : '包安装' }}</span>
        </div>
        <p class="showroom-hint">
          {{ isEn ? 'Try the remote right here' : '直接点遥控器试机' }}
        </p>
        <a :href="floatingHref" class="showroom-link">
          {{ isEn ? 'Try corner mount' : '挂到墙角试试' }}
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </div>

    <div class="showroom-baseboard" aria-hidden="true" />
  </section>
</template>

<style scoped>
.showroom-wall {
  --_wall: #f6f8fb;
  --_grout: rgba(15, 23, 42, 0.045);
  --_tone: var(--ac-cool, #06b6d4);

  position: relative;
  isolation: isolate;
  width: min(100%, 400px);
  margin: 0 auto;
  padding: 12px 16px 22px;
  border-radius: 20px;
  border: 1px solid color-mix(in srgb, var(--vp-c-divider) 80%, transparent);
  /* 展示墙：极淡的方砖缝 + 自上而下的墙面明暗 */
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.55), transparent 38%, rgba(15, 23, 42, 0.035)),
    linear-gradient(var(--_grout) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(90deg, var(--_grout) 1px, transparent 1px) 0 0 / 32px 32px,
    var(--_wall);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.7) inset,
    0 2px 4px rgba(15, 23, 42, 0.06),
    0 28px 56px -28px rgba(15, 23, 42, 0.42);
  overflow: clip;
  text-align: left;
}

.showroom-wall[data-tone='hot'] {
  --_tone: var(--ac-heat, #f97316);
}

.dark .showroom-wall {
  --_wall: #151b26;
  --_grout: rgba(226, 232, 240, 0.045);

  border-color: rgba(148, 163, 184, 0.16);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.02), transparent 38%, rgba(0, 0, 0, 0.25)),
    linear-gradient(var(--_grout) 1px, transparent 1px) 0 0 / 32px 32px,
    linear-gradient(90deg, var(--_grout) 1px, transparent 1px) 0 0 / 32px 32px,
    var(--_wall);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.05) inset,
    0 30px 60px -26px rgba(0, 0, 0, 0.8);
}

/* 暗色：顶上一盏画廊射灯，白色机身是被照亮的，而不是自己在发光 */
.showroom-spot {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  opacity: 0;
  background:
    radial-gradient(48% 36% at 50% 0%, rgba(255, 246, 222, 0.2), transparent 72%),
    conic-gradient(from 180deg at 50% -8%, transparent 152deg, rgba(255, 246, 222, 0.06) 170deg 190deg, transparent 208deg);
}

.dark .showroom-spot {
  opacity: 1;
}

.showroom-glow {
  position: absolute;
  top: 110px;
  right: -10%;
  left: -10%;
  z-index: -1;
  height: 220px;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(46% 60% at 50% 30%, color-mix(in srgb, var(--_tone) 28%, transparent), transparent 72%);
  transition: opacity 600ms ease;
}

.showroom-wall:not([data-tone='off']) .showroom-glow {
  opacity: 1;
}

.showroom-top {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

/* 拉丝金属铭牌，两颗小螺丝 */
.showroom-plaque {
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 16px;
  border-radius: 4px;
  border: 1px solid #aab4c0;
  background:
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.14) 0 1px, transparent 1px 3px),
    linear-gradient(180deg, #f4f6f9, #cfd6de 52%, #e4e9ef);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.9),
    0 1px 2px rgba(15, 23, 42, 0.18);
  color: #334155;
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.06em;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.85);
}

.showroom-plaque::before,
.showroom-plaque::after {
  position: absolute;
  top: 50%;
  width: 4px;
  height: 4px;
  margin-top: -2px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #fff, #8a96a3);
  box-shadow: 0 0 0 0.5px rgba(15, 23, 42, 0.25);
  content: '';
}

.showroom-plaque::before {
  left: 5px;
}

.showroom-plaque::after {
  right: 5px;
}

.dark .showroom-plaque {
  border-color: #64748b;
  background:
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.05) 0 1px, transparent 1px 3px),
    linear-gradient(180deg, #b8c2ce, #8c97a6 52%, #a8b3c0);
  color: #0f172a;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
}

.showroom-chip {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  transition:
    background-color 600ms ease,
    border-color 600ms ease,
    color 600ms ease;
}

.showroom-chip[data-tone='cold'] {
  border-color: color-mix(in srgb, var(--ac-cool, #06b6d4) 40%, transparent);
  background: color-mix(in srgb, var(--ac-cool, #06b6d4) 12%, var(--vp-c-bg));
  color: #0e7490;
}

.dark .showroom-chip[data-tone='cold'] {
  color: #67e8f9;
}

.showroom-chip[data-tone='hot'] {
  border-color: color-mix(in srgb, var(--ac-heat, #f97316) 40%, transparent);
  background: color-mix(in srgb, var(--ac-heat, #f97316) 12%, var(--vp-c-bg));
  color: #c2410c;
}

.dark .showroom-chip[data-tone='hot'] {
  color: #fdba74;
}

.showroom-stage {
  position: relative;
  z-index: 1;
  min-height: 220px;
}

.showroom-mount {
  position: relative;
  z-index: 1;
  max-width: 368px;
  margin: 0 auto;
}

/* 内机全宽挂墙；遥控器缩小、微微倾斜，像一只手拿着压在右下角 */
.showroom-mount :deep(hero-air-conditioner) {
  display: block;
  width: 100%;
}

.showroom-mount :deep(hero-air-conditioner::part(wind)) {
  margin: 10px 0 0;
}

.showroom-mount :deep(hero-air-conditioner::part(dock)) {
  position: relative;
  /* 遥控器在吹出的小纸条（z-index: 3）之上 */
  z-index: 4;
  align-self: stretch;
  display: flex;
  justify-content: flex-end;
}

/*
 * 节能小纸条只在内机下方、遥控器左侧那块空墙上飘：不挡遥控器屏幕，也不被遥控器切掉。
 * keep-all 让中文只在空格 / 标点处折行，避免「以下更 / 省电」这种词中孤字。
 */
.showroom-mount :deep(hero-air-conditioner::part(note)) {
  /* 借用墙面左侧留白，和遥控器左缘留出呼吸缝 */
  left: -6px;
  max-width: 180px;
  translate: 0 0;
  transform-origin: 0 0;
  word-break: keep-all;
  overflow-wrap: anywhere;
}

.showroom-mount :deep(hero-air-conditioner::part(remote)) {
  margin: -70px 14px -74px 0;
  transform:
    translate3d(var(--remote-tx, 0px), var(--remote-ty, 0px), 0)
    perspective(900px)
    rotateX(var(--remote-rx, 0deg))
    rotateY(var(--remote-ry, 0deg))
    rotate(calc(-6deg + var(--remote-rot, 0deg)))
    scale(0.82);
  transform-origin: 70% 0;
  transition:
    transform 260ms cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 260ms ease;
  will-change: transform;
  box-shadow:
    0 2px 6px rgba(15, 23, 42, 0.08),
    0 18px 28px -10px rgba(15, 23, 42, 0.35),
    0 36px 48px -24px rgba(15, 23, 42, 0.4);
}

.showroom-wall.is-remote-entering .showroom-mount :deep(hero-air-conditioner::part(remote)) {
  animation: ac-remote-enter 700ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.showroom-wall.is-remote-nudging .showroom-mount :deep(hero-air-conditioner::part(remote)) {
  transform:
    translate3d(var(--remote-tx, 0px), calc(var(--remote-ty, 0px) + 2.5px), 0)
    perspective(900px)
    rotateX(var(--remote-rx, 0deg))
    rotateY(var(--remote-ry, 0deg))
    rotate(calc(-5.2deg + var(--remote-rot, 0deg)))
    scale(0.812);
}

@keyframes ac-remote-enter {
  0% {
    opacity: 0;
    transform: translate3d(54px, 68px, 0) rotate(-16deg) scale(0.74);
  }
  68% {
    opacity: 1;
    transform: translate3d(-4px, -5px, 0) rotate(-4.5deg) scale(0.835);
  }
  100% {
    opacity: 1;
    transform: translate3d(0, 0, 0) rotate(-6deg) scale(0.82);
  }
}

.dark .showroom-mount :deep(hero-air-conditioner::part(unit)),
.dark .showroom-mount :deep(hero-air-conditioner::part(remote)) {
  filter: brightness(0.86) saturate(0.95);
}

.dark .showroom-mount :deep(hero-air-conditioner::part(remote)) {
  box-shadow:
    0 2px 6px rgba(0, 0, 0, 0.4),
    0 22px 36px -12px rgba(0, 0, 0, 0.75);
}

.showroom-aside {
  position: absolute;
  bottom: 4px;
  left: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  max-width: calc(100% - 184px);
}

/* 吊牌：挂在左下空墙上的一根细绳 + 打孔 + 微微倾斜，避开出风区和吹出的小纸条 */
.showroom-tag {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  padding: 8px 12px 8px 22px;
  border-radius: 4px 10px 10px 4px;
  border: 1px solid color-mix(in srgb, #f59e0b 45%, #d6d3d1);
  background: linear-gradient(180deg, #fffdf6, #fff4dc);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.9) inset,
    0 6px 14px -6px rgba(120, 53, 15, 0.35);
  color: #78350f;
  margin: 0 0 6px 8px;
  line-height: 1;
  transform: rotate(-4deg);
  transform-origin: 14px 50%;
  transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.showroom-wall:not([data-tone='off']) .showroom-tag {
  animation: ac-tag-breeze 4.2s ease-in-out infinite;
}

.showroom-wall.is-tag-gusting .showroom-tag,
.showroom-tag:hover {
  animation: ac-tag-gust 1.1s ease-in-out infinite;
}

@keyframes ac-tag-breeze {
  0%,
  100% {
    transform: rotate(-4.6deg);
  }
  50% {
    transform: rotate(-2.2deg);
  }
}

@keyframes ac-tag-gust {
  0%,
  100% {
    transform: rotate(-6.5deg);
  }
  50% {
    transform: rotate(-1.5deg);
  }
}

.showroom-tag::before {
  position: absolute;
  top: 50%;
  left: 8px;
  width: 7px;
  height: 7px;
  margin-top: -3.5px;
  border-radius: 50%;
  background: var(--_wall);
  box-shadow: inset 0 1px 1px rgba(120, 53, 15, 0.35);
  content: '';
}

.showroom-tag::after {
  position: absolute;
  bottom: 50%;
  left: 11px;
  width: 1px;
  height: 30px;
  background: linear-gradient(180deg, transparent, rgba(120, 53, 15, 0.45));
  transform: rotate(18deg);
  transform-origin: 50% 100%;
  content: '';
}

.showroom-tag__kicker,
.showroom-tag__note {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.showroom-tag__price {
  font-size: 22px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  color: #b45309;
}

.dark .showroom-tag {
  border-color: rgba(245, 158, 11, 0.4);
  background: linear-gradient(180deg, #2a2216, #231c12);
  color: #fcd34d;
  box-shadow: 0 8px 18px -8px rgba(0, 0, 0, 0.7);
}

.dark .showroom-tag__price {
  color: #fbbf24;
}

.showroom-hint {
  margin: 0;
  color: var(--vp-c-text-2);
  font-size: 12px;
  line-height: 1.4;
}

.showroom-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 24px;
  color: var(--vp-c-brand-1);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  text-decoration: none;
}

.showroom-link:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.showroom-link:focus-visible {
  border-radius: 4px;
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.showroom-error {
  margin: 24px 0;
  text-align: center;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

/* 踢脚线 */
.showroom-baseboard {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.8);
  background: linear-gradient(180deg, #e2e8f0, #cbd5e1);
  box-shadow: 0 -1px 0 rgba(15, 23, 42, 0.12);
}

.dark .showroom-baseboard {
  border-top-color: rgba(255, 255, 255, 0.06);
  background: linear-gradient(180deg, #1f2937, #111827);
  box-shadow: 0 -1px 0 rgba(0, 0, 0, 0.5);
}

@media (max-width: 420px) {
  .showroom-wall {
    padding-inline: 12px;
  }

  .showroom-aside {
    max-width: calc(100% - 160px);
  }

  .showroom-mount :deep(hero-air-conditioner::part(remote)) {
    margin-right: 18px;
  }
}

/*
 * 窄屏：遥控器左侧放不下纸条。遥控器往下让出一条出风带，纸条在内机正下方横向展开，
 * 两者上下错开、互不遮挡（窄屏不受 1440 宽下 ≤560px 墙高的约束）。
 */
@media (max-width: 459px) {
  .showroom-mount :deep(hero-air-conditioner::part(remote)) {
    margin-top: 16px;
  }

  .showroom-mount :deep(hero-air-conditioner::part(note)) {
    top: -46px;
    left: 4px;
    max-width: calc(100% - 8px);
  }

  .showroom-tag {
    margin-left: 4px;
    padding-left: 20px;
  }

  .showroom-tag__price {
    font-size: 19px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .showroom-glow,
  .showroom-chip,
  .showroom-tag,
  .showroom-mount :deep(hero-air-conditioner::part(remote)) {
    animation: none !important;
    transition: none !important;
  }
}
</style>
