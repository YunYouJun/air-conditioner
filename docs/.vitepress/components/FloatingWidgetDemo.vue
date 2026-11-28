<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

type Placement = 'inline' | 'top-left' | 'top-right'

const { lang } = useData()
const isEn = computed(() => lang.value.startsWith('en'))

const container = ref<HTMLElement>()
const radios = ref<HTMLButtonElement[]>([])
const ready = ref(false)
const failed = ref(false)
const placement = ref<Placement>('inline')
let widget: HTMLElement | undefined
let disposed = false

const options = computed<{ value: Placement, label: string }[]>(() => isEn.value
  ? [
      { value: 'inline', label: 'On the floor' },
      { value: 'top-left', label: 'Left wall' },
      { value: 'top-right', label: 'Right wall' },
    ]
  : [
      { value: 'inline', label: '地上拆箱' },
      { value: 'top-left', label: '挂左墙' },
      { value: 'top-right', label: '挂右墙' },
    ])

const activeIndex = computed(() => Math.max(0, options.value.findIndex(option => option.value === placement.value)))

const statusTone = computed(() => {
  if (failed.value)
    return 'error'
  if (!ready.value)
    return 'loading'
  if (placement.value !== 'inline')
    return 'active'
  return 'idle'
})

const statusText = computed(() => {
  if (isEn.value) {
    if (failed.value)
      return 'Installation failed. The technician is checking the breaker—please refresh to retry.'
    if (!ready.value)
      return 'Technician is unboxing the unit…'
    if (placement.value === 'top-right')
      return 'Mounted on the right wall. Remote is parked bottom-right (tap to test, Esc to fold). Pick “On the floor” anytime to take it down.'
    if (placement.value === 'top-left')
      return 'Mounted on the left wall. Remote is parked bottom-left (tap to test, Esc to fold). Switching walls costs $0 extra.'
    return 'Unboxed on the floor and already cooling. The technician wipes his brow and asks: “Left wall or right wall, boss?”'
  }
  if (failed.value)
    return '装机失败了，师傅正在检查电源，请刷新页面重试。'
  if (!ready.value)
    return '师傅正在拆箱搬机…'
  if (placement.value === 'top-right')
    return '当前：已挂右墙。遥控器放右下角了（点开试机，Esc 收起）；挡正文随时点「地上拆箱」拆回地上。'
  if (placement.value === 'top-left')
    return '当前：已挂左墙。遥控器放左下角了（点开试机，Esc 收起）；换墙不加收高空作业费。'
  return '当前：地上拆箱，已通电试吹。师傅擦了把汗问：「老板，这台挂左墙还是右墙？」'
})

watch(isEn, (en) => {
  widget?.setAttribute('locale', en ? 'en' : 'zh')
})

onMounted(async () => {
  try {
    const { mountAirConditioner } = await import('../../../packages/widget/src/index')
    if (disposed || !container.value)
      return
    widget = mountAirConditioner(container.value, {
      tagName: 'docs-air-conditioner',
      placement: 'inline',
      locale: isEn.value ? 'en' : 'zh',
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
    ready.value = true
  }
  catch {
    failed.value = true
  }
})

function changePlacement(value: Placement) {
  placement.value = value
  widget?.setAttribute('placement', value)
}

// 单选组：方向键在三面墙之间移动并立即选中，Home / End 跳到两端。
async function onKeydown(event: KeyboardEvent) {
  if (!ready.value)
    return
  const count = options.value.length
  let next: number
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      next = (activeIndex.value + 1) % count
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      next = (activeIndex.value - 1 + count) % count
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = count - 1
      break
    default:
      return
  }
  event.preventDefault()
  changePlacement(options.value[next].value)
  await nextTick()
  radios.value[next]?.focus()
}

onBeforeUnmount(() => {
  disposed = true
  widget?.remove()
  widget = undefined
})
</script>

<template>
  <section
    :aria-label="isEn ? 'Floating widget interactive demo' : '悬浮挂件交互演示'"
    class="widget-demo"
  >
    <header class="demo-header">
      <span class="demo-badge">
        {{ isEn ? 'On-Site Install · Live Wall Demo' : '上门装机 · 现场试挂' }}
      </span>
      <span class="demo-specs">
        {{ isEn ? 'No drilling · No outdoor unit · $0 power bill' : '免打孔 · 无外机 · 零电费' }}
      </span>
    </header>
    <p class="demo-lead">
      {{ isEn
        ? 'The technician just carried the unit in and it is already cooling—pick a wall to mount it, then test the remote. Audio and local storage are muted in this demo.'
        : '师傅已把机器搬进来、通上电了——先指一面墙挂上，再拿遥控器试机。本演示默认静音且不写本地存储。' }}
    </p>
    <div
      class="demo-controls"
      role="radiogroup"
      :aria-label="isEn ? 'Mount placement' : '安装位置'"
      :aria-disabled="!ready || undefined"
      :style="{ '--active-index': activeIndex }"
      @keydown="onKeydown"
    >
      <span class="demo-controls__pill" aria-hidden="true" />
      <button
        v-for="option in options"
        :key="option.value"
        ref="radios"
        type="button"
        role="radio"
        :disabled="!ready"
        :aria-checked="placement === option.value"
        :tabindex="placement === option.value ? 0 : -1"
        @click="changePlacement(option.value)"
      >
        {{ option.label }}
      </button>
    </div>
    <p role="status" class="demo-status" :data-tone="statusTone">
      <span class="demo-status__dot" aria-hidden="true" />
      <span>{{ statusText }}</span>
    </p>
    <div ref="container" class="demo-mount" :class="{ floating: placement !== 'inline' }" />
  </section>
</template>

<style scoped>
.widget-demo {
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  padding: 18px;
}

.demo-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.demo-badge {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}

.demo-specs {
  color: var(--vp-c-text-2);
  font-size: 12px;
  line-height: 1.6;
}

.demo-lead {
  margin: 0 0 14px;
  color: var(--vp-c-text-1);
}

/* 内凹轨道 + 一块滑动的选中块 */
.demo-controls {
  --_pad: 4px;

  position: relative;
  display: inline-grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  max-width: 100%;
  padding: var(--_pad);
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--ylf-c-surface-inset, var(--vp-c-bg));
  box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.08);
}

.dark .demo-controls {
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.45);
}

.demo-controls__pill {
  position: absolute;
  top: var(--_pad);
  bottom: var(--_pad);
  left: var(--_pad);
  width: calc((100% - var(--_pad) * 2) / 3);
  border-radius: 999px;
  background: var(--vp-c-brand-1);
  box-shadow:
    0 2px 0 color-mix(in srgb, var(--vp-c-brand-1) 62%, #0b1220),
    0 4px 10px color-mix(in srgb, var(--vp-c-brand-1) 28%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
  transform: translateX(calc(var(--active-index, 0) * 100%));
  transition: transform 160ms cubic-bezier(0.2, 0, 0, 1);
  pointer-events: none;
}

.demo-controls[aria-disabled='true'] .demo-controls__pill {
  opacity: 0.6;
}

.demo-controls button {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: 0;
  height: 44px;
  padding: 0 18px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: color 160ms ease;
}

.demo-controls button:hover:not(:disabled):not([aria-checked='true']) {
  color: var(--vp-c-text-1);
}

.demo-controls button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.demo-controls button[aria-checked='true'] {
  color: var(--vp-button-brand-text, #fff);
}

.demo-controls button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.demo-status {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px dashed var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 14px;
  line-height: 1.6;
}

.demo-status__dot {
  width: 8px;
  height: 8px;
  margin-top: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--vp-c-text-3);
}

/* 师傅等你指墙：品牌蓝缓慢呼吸 */
.demo-status[data-tone='idle'] .demo-status__dot {
  background: var(--vp-c-brand-1);
  animation: demo-dot-breathe 2.6s ease-in-out infinite;
}

.demo-status[data-tone='active'] .demo-status__dot {
  background: var(--ac-cool, #06b6d4);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ac-cool, #06b6d4) 22%, transparent);
}

.demo-status[data-tone='error'] .demo-status__dot {
  background: #ef4444;
}

@keyframes demo-dot-breathe {
  0%,
  100% {
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--vp-c-brand-1) 18%, transparent);
    opacity: 0.75;
  }

  50% {
    box-shadow: 0 0 0 5px color-mix(in srgb, var(--vp-c-brand-1) 6%, transparent);
    opacity: 1;
  }
}

.demo-mount {
  max-width: 320px;
  margin: 24px auto 8px;
}

.demo-mount.floating {
  margin: 0;
}

@media (max-width: 480px) {
  .demo-controls {
    display: grid;
    width: 100%;
  }

  .demo-controls button {
    padding: 0 8px;
    font-size: 13px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .demo-controls__pill,
  .demo-controls button {
    transition: none;
  }

  .demo-status[data-tone='idle'] .demo-status__dot {
    animation: none;
  }
}
</style>
