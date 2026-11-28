<script setup lang="ts">
import { useData } from 'vitepress'
import { computed } from 'vue'
import { heroAcState } from '../theme/heroAcState'

const { lang } = useData()
const isEn = computed(() => lang.value.startsWith('en'))

const stateTone = computed(() => {
  if (!heroAcState.status)
    return 'off'
  return heroAcState.mode
})

// 门牌只讲店铺级状态；具体温度留给体验机自己的数码屏。
const label = computed(() => {
  if (!heroAcState.status)
    return isEn.value ? 'Standby · Tap remote to power on' : '样机已关 · 点遥控器开机'
  if (heroAcState.mode === 'hot')
    return isEn.value ? 'Open · Heating live' : '营业中 · 制热运行中'
  return isEn.value ? 'Open · Cooling live' : '营业中 · 制冷运行中'
})
</script>

<template>
  <div class="store-doorplate" :data-tone="stateTone">
    <span class="store-doorplate__led" aria-hidden="true" />
    <span class="store-doorplate__text">{{ label }}</span>
  </div>
</template>

<style scoped>
.store-doorplate {
  --_tone: var(--vp-c-text-3);

  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 0 14px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: color-mix(in srgb, var(--vp-c-bg-elv) 86%, transparent);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.01em;
  backdrop-filter: blur(8px);
  transition:
    border-color 600ms ease,
    box-shadow 600ms ease,
    color 600ms ease;
}

.store-doorplate[data-tone='cold'] {
  --_tone: var(--ac-cool, #06b6d4);
}

.store-doorplate[data-tone='hot'] {
  --_tone: var(--ac-heat, #f97316);
}

/* 运行中：霓虹灯牌式的描边微光 */
.store-doorplate:not([data-tone='off']) {
  border-color: color-mix(in srgb, var(--_tone) 45%, transparent);
  color: var(--vp-c-text-1);
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--_tone) 10%, transparent),
    0 0 18px color-mix(in srgb, var(--_tone) 24%, transparent);
}

.dark .store-doorplate:not([data-tone='off']) .store-doorplate__text {
  text-shadow: 0 0 10px color-mix(in srgb, var(--_tone) 55%, transparent);
}

.store-doorplate__led {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--_tone);
  transition:
    background-color 180ms ease,
    box-shadow 180ms ease;
}

.store-doorplate:not([data-tone='off']) .store-doorplate__led {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--_tone) 22%, transparent);
  animation: store-led-breathe 2.4s ease-in-out infinite;
}

@keyframes store-led-breathe {
  0%,
  100% {
    box-shadow:
      0 0 0 3px color-mix(in srgb, var(--_tone) 22%, transparent),
      0 0 4px color-mix(in srgb, var(--_tone) 40%, transparent);
  }

  50% {
    box-shadow:
      0 0 0 5px color-mix(in srgb, var(--_tone) 8%, transparent),
      0 0 12px color-mix(in srgb, var(--_tone) 70%, transparent);
  }
}

@media (prefers-reduced-motion: reduce) {
  .store-doorplate,
  .store-doorplate__led {
    transition: none;
  }

  .store-doorplate:not([data-tone='off']) .store-doorplate__led {
    animation: none;
  }
}
</style>
