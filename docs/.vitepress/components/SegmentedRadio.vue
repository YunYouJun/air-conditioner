<script setup lang="ts" generic="T extends string">
import { computed, nextTick, ref } from 'vue'

const props = defineProps<{
  options: { value: T, label: string }[]
  label: string
  /** `chips`：可换行的胶囊组，适合较长的选项文案 */
  variant?: 'segmented' | 'chips'
}>()

const model = defineModel<T>({ required: true })
const radios = ref<HTMLButtonElement[]>([])

const activeIndex = computed(() => Math.max(0, props.options.findIndex(option => option.value === model.value)))

// 单选组：方向键在选项间移动并立即选中，Home / End 跳到两端。
async function onKeydown(event: KeyboardEvent) {
  const count = props.options.length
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
  model.value = props.options[next].value
  await nextTick()
  radios.value[next]?.focus()
}
</script>

<template>
  <div
    class="segmented"
    :class="{ 'segmented--chips': variant === 'chips' }"
    role="radiogroup"
    :aria-label="label"
    :style="{ '--active-index': activeIndex, '--count': options.length }"
    @keydown="onKeydown"
  >
    <span v-if="variant !== 'chips'" class="segmented__pill" aria-hidden="true" />
    <button
      v-for="option in options"
      :key="option.value"
      ref="radios"
      type="button"
      role="radio"
      :aria-checked="model === option.value"
      :tabindex="model === option.value ? 0 : -1"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
/* 与 FloatingWidgetDemo 同一套内凹轨道 + 滑动选中块 */
.segmented {
  --_pad: 3px;

  position: relative;
  display: inline-grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  max-width: 100%;
  padding: var(--_pad);
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--ylf-c-surface-inset, var(--vp-c-bg));
  box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.08);
}

.dark .segmented {
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.45);
}

.segmented__pill {
  position: absolute;
  top: var(--_pad);
  bottom: var(--_pad);
  left: var(--_pad);
  width: calc((100% - var(--_pad) * 2) / var(--count, 2));
  border-radius: 999px;
  background: var(--vp-c-brand-1);
  box-shadow:
    0 2px 0 color-mix(in srgb, var(--vp-c-brand-1) 62%, #0b1220),
    0 4px 10px color-mix(in srgb, var(--vp-c-brand-1) 26%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
  transform: translateX(calc(var(--active-index, 0) * 100%));
  transition: transform 160ms cubic-bezier(0.2, 0, 0, 1);
  pointer-events: none;
}

.segmented button {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: 0;
  height: 36px;
  padding: 0 14px;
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

.segmented button:hover:not([aria-checked='true']) {
  color: var(--vp-c-text-1);
}

.segmented button[aria-checked='true'] {
  color: var(--vp-button-brand-text, #fff);
}

.segmented button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

/* 胶囊组：自动换行，每颗胶囊自带底色，选中态为实心品牌色 */
.segmented--chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0;
  border: 0;
  background: none;
  box-shadow: none;
}

.dark .segmented--chips {
  box-shadow: none;
}

.segmented--chips button {
  height: 34px;
  padding: 0 14px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  font-size: 13px;
  transition:
    color 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease;
}

.segmented--chips button[aria-checked='true'] {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-1);
  box-shadow:
    0 2px 0 color-mix(in srgb, var(--vp-c-brand-1) 62%, #0b1220),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
}

@media (prefers-reduced-motion: reduce) {
  .segmented__pill,
  .segmented button {
    transition: none;
  }
}
</style>
