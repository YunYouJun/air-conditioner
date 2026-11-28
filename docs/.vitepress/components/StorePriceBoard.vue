<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed } from 'vue'

interface PriceCard {
  name: string
  artifact: string
  scenario: string
  note: string
  cta: string
  link: string
  badge?: string
}

const { lang } = useData()
const isEn = computed(() => lang.value.startsWith('en'))

const currency = computed(() => (isEn.value ? '$' : '¥'))

const cards = computed<PriceCard[]>(() => isEn.value
  ? [
      { name: 'Floating Wall Widget', artifact: '@yunlefun-home/air-conditioner-widget', scenario: 'Blogs, static sites, any corner of a webpage', note: 'Placebo cooling', cta: 'Book an install', link: '/en/guide/floating-widget', badge: 'Staff pick' },
      { name: 'Vue 3 Wall Unit', artifact: '@yunlefun-home/air-conditioner', scenario: 'Vue 3 / VitePress / Nuxt apps', note: 'Placebo cooling', cta: 'Install guide', link: '/en/guide/vue' },
      { name: 'React Flagship', artifact: '@air-conditioner/react', scenario: 'Workspace apps, wide casing & 3D wall / tower units', note: 'Placebo cooling', cta: 'Install guide', link: '/en/guide/react' },
      { name: 'macOS Desktop Unit', artifact: 'CuteAC.app', scenario: 'Menu bar & desktop widget with one-click 3D wall / tower switch', note: '~0% idle CPU', cta: 'Install guide', link: '/en/guide/macos' },
      { name: 'Yun Home Plugin', artifact: 'air-conditioner.yunplugin', scenario: '3D rooms & Home Assistant real-AC binding', note: 'Connected Home', cta: 'See the integration', link: '/en/guide/yun-home' },
      { name: 'AI Custom Skin', artifact: '@yunlefun-home/air-conditioner-core + SKILL.md', scenario: 'Headless core + official skill: let AI design any shell', note: 'AI Skin Ready', cta: 'Open the couture lab', link: '/en/guide/ai-skin' },
    ]
  : [
      { name: '悬浮挂壁挂件', artifact: '@yunlefun-home/air-conditioner-widget', scenario: '博客、静态站、任意网页角落挂载', note: '心理降温', cta: '预约上门', link: '/guide/floating-widget', badge: '店长推荐' },
      { name: 'Vue 3 挂壁机', artifact: '@yunlefun-home/air-conditioner', scenario: 'Vue 3 / VitePress / Nuxt 项目', note: '心理降温', cta: '看装机指南', link: '/guide/vue' },
      { name: 'React 旗舰机', artifact: '@air-conditioner/react', scenario: '仓库内联开发，支持长款机身与 3D 挂机 / 立式柜机', note: '心理降温', cta: '看装机指南', link: '/guide/react' },
      { name: 'macOS 桌面 3D 机', artifact: 'CuteAC.app', scenario: '菜单栏与桌面透明挂件，一键切换 3D 挂机 / 柜机', note: '待机≈0% CPU', cta: '看装机指南', link: '/guide/macos' },
      { name: '云家居设备插件', artifact: 'air-conditioner.yunplugin', scenario: '全屋 3D 摆放与 Home Assistant 绑定', note: '接入云家居', cta: '看联动方案', link: '/guide/yun-home' },
      { name: 'AI 高定机芯', artifact: '@yunlefun-home/air-conditioner-core + SKILL.md', scenario: '无头机芯 + 官方 Skill，外壳让 AI 随便设计', note: 'AI 自由换皮', cta: '进高定工坊', link: '/guide/ai-skin' },
    ])

function isExternal(link: string) {
  return /^https?:\/\//.test(link)
}

function resolveLink(link: string) {
  return isExternal(link) ? link : withBase(link)
}
</script>

<template>
  <div class="price-board vp-raw" role="list" :aria-label="isEn ? 'Model price tags' : '门店机型价签'">
    <article v-for="card in cards" :key="card.artifact" class="price-card" role="listitem">
      <span v-if="card.badge" class="price-card__badge">{{ card.badge }}</span>
      <div class="price-card__tag">
        <span class="price-card__hole" aria-hidden="true" />
        <span class="price-card__amount"><small>{{ currency }}</small>0</span>
        <span class="price-card__note">{{ card.note }}</span>
      </div>
      <p class="price-card__name">
        {{ card.name }}
      </p>
      <code class="price-card__artifact">{{ card.artifact }}</code>
      <p class="price-card__scenario">
        {{ card.scenario }}
      </p>
      <a
        class="price-card__cta"
        :class="{ 'price-card__cta--alt': !card.badge }"
        :href="resolveLink(card.link)"
        :aria-label="isEn ? `${card.cta}: ${card.name}` : `${card.cta}：${card.name}`"
        :target="isExternal(card.link) ? '_blank' : undefined"
        :rel="isExternal(card.link) ? 'noreferrer noopener' : undefined"
      >
        <span>{{ card.cta }}</span>
        <span class="price-card__cta-icon" aria-hidden="true">{{ isExternal(card.link) ? '↗' : '→' }}</span>
      </a>
    </article>
  </div>
</template>

<style scoped>
/* 6 张价签：桌面 3 × 2，中屏 2 × 3，窄屏 1 列 */
.price-board {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  margin: 20px 0 8px;
}

@media (min-width: 640px) {
  .price-board {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 960px) {
  .price-board {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.price-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px 18px 18px;
  border-radius: 16px;
  border: 1px solid var(--vp-c-divider);
  background: var(--ylf-c-surface, var(--vp-c-bg-elv));
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 12px 24px -18px rgba(15, 23, 42, 0.3);
  transition:
    transform 200ms ease,
    border-color 200ms ease,
    box-shadow 200ms ease;
}

.price-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--ac-cool, #06b6d4) 45%, var(--vp-c-divider));
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 18px 30px -18px color-mix(in srgb, var(--ac-cool, #06b6d4) 40%, transparent);
}

.dark .price-card {
  box-shadow: 0 14px 28px -18px rgba(0, 0, 0, 0.7);
}

.price-card__badge {
  position: absolute;
  top: 14px;
  right: 14px;
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ac-cool, #06b6d4) 14%, var(--vp-c-bg));
  color: #0e7490;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.dark .price-card__badge {
  color: #67e8f9;
}

/* 价签：打孔 + 斜挂 + 大号价格 */
.price-card__tag {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  align-self: flex-start;
  margin: 0 0 6px -4px;
  padding: 8px 14px 8px 24px;
  border-radius: 6px 12px 12px 6px;
  border: 1px solid color-mix(in srgb, #f59e0b 45%, #d6d3d1);
  background: linear-gradient(180deg, #fffdf6, #fff3d6);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.9) inset,
    0 6px 14px -8px rgba(120, 53, 15, 0.45);
  color: #92400e;
  line-height: 1;
  transform: rotate(-3deg);
  transform-origin: 12px 50%;
}

.price-card:hover .price-card__tag {
  animation: price-tag-breeze 760ms ease-out;
}

@keyframes price-tag-breeze {
  0% {
    transform: rotate(-3deg);
  }

  28% {
    transform: rotate(-6deg);
  }

  56% {
    transform: rotate(-1.2deg);
  }

  80% {
    transform: rotate(-3.8deg);
  }

  100% {
    transform: rotate(-3deg);
  }
}

.price-card__hole {
  position: absolute;
  top: 50%;
  left: 9px;
  width: 8px;
  height: 8px;
  margin-top: -4px;
  border-radius: 50%;
  background: var(--ylf-c-surface, var(--vp-c-bg-elv));
  box-shadow: inset 0 1px 1px rgba(120, 53, 15, 0.4);
}

.price-card__amount {
  font-size: 30px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.03em;
  color: #b45309;
}

.price-card__amount small {
  margin-right: 1px;
  font-size: 0.55em;
  font-weight: 700;
  vertical-align: 0.5em;
}

.price-card__note {
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.dark .price-card__tag {
  border-color: rgba(245, 158, 11, 0.4);
  background: linear-gradient(180deg, #2a2216, #211a10);
  color: #fcd34d;
  box-shadow: 0 8px 18px -10px rgba(0, 0, 0, 0.8);
}

.dark .price-card__amount {
  color: #fbbf24;
}

.price-card__name {
  margin: 0;
  color: var(--vp-c-text-1);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.35;
}

.price-card__artifact {
  align-self: flex-start;
  max-width: 100%;
  overflow: hidden;
  padding: 3px 6px;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-family: var(--vp-font-family-mono);
  font-size: 11.5px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.price-card__scenario {
  flex: 1;
  margin: 0;
  color: var(--vp-c-text-2);
  font-size: 13px;
  line-height: 1.6;
}

.price-card__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  height: 40px;
  margin-top: 6px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-brand-1);
  background: var(--vp-c-brand-1);
  color: var(--vp-button-brand-text, #fff);
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  text-decoration: none;
  box-shadow:
    0 3px 0 color-mix(in srgb, var(--vp-c-brand-1) 62%, #0b1220),
    0 6px 14px color-mix(in srgb, var(--vp-c-brand-1) 24%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
  transition:
    transform 160ms ease,
    box-shadow 160ms ease,
    background-color 160ms ease;
}

.price-board a.price-card__cta:hover,
.price-board a.price-card__cta:focus-visible {
  transform: translateY(-1px);
  background: var(--vp-c-brand-2, var(--vp-c-brand-1));
  color: var(--vp-button-brand-text, #fff);
}

.price-board a.price-card__cta:active {
  transform: translateY(2px);
  box-shadow:
    0 0 0 transparent,
    0 2px 6px color-mix(in srgb, var(--vp-c-brand-1) 20%, transparent),
    inset 0 1px 2px rgba(0, 0, 0, 0.16);
  transition-duration: 60ms;
}

/* 只有店长推荐用实心品牌色，其余是描边按键，避免一排蓝块抢戏 */
.price-card__cta--alt {
  border-color: var(--vp-c-border);
  background: var(--ylf-c-surface, var(--vp-c-bg-elv));
  color: var(--vp-c-text-1);
  box-shadow:
    0 2px 0 color-mix(in srgb, var(--vp-c-border) 90%, transparent),
    0 4px 10px rgba(15, 23, 42, 0.06);
}

.price-board a.price-card__cta--alt:hover,
.price-board a.price-card__cta--alt:focus-visible {
  border-color: var(--vp-c-brand-1);
  background: var(--ylf-c-surface, var(--vp-c-bg-elv));
  color: var(--vp-c-brand-1);
}

.price-card__cta:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.price-card__cta-icon {
  opacity: 0.8;
}

@media (prefers-reduced-motion: reduce) {
  .price-card,
  .price-card__cta {
    transition: none;
  }

  .price-card:hover .price-card__tag {
    animation: none;
  }

  .price-card:hover,
  .price-card__cta:hover,
  .price-card__cta:active {
    transform: none;
  }
}
</style>
