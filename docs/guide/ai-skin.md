<script setup>
import AiSkinGallery from '../.vitepress/components/AiSkinGallery.vue'
</script>

# AI 定制皮肤

> 门店高定工坊：机芯还是那颗压缩机——16–31°C、分模式记温、冷雾、滴水、扫风和音效一样不少；外壳交给你的 AI 设计师，想做成 90 年代窗机、赛博液冷机还是像素掌机都行。

下面三台样机共用**同一个真实核心状态**。先在复古窗机上调到 28°C、切成制热，再换成赛博或像素外壳，温度、冷暖、开关、风速和扫风都会原样带过去。

<ClientOnly>
  <AiSkinGallery />
</ClientOnly>

## 设计理念：行为下沉 core，皮肤交给 AI

思路参考 [Vercel AI SDK UI](https://ai-sdk.dev/docs/ai-sdk-ui) 和 [Reka UI](https://reka-ui.com/)：组件库只负责「怎么工作」，不规定「长什么样」。

- **行为在 core**：`@yunlefun-home/air-conditioner-core` 里的 reducer 决定温控边界、模式切换时恢复上次温度、冷雾浓度、冷凝水节奏和风速；`createAirConditionerHeadless` 再把它们包装成指令和 prop getters。
- **外壳在你手里**：`getRootProps()` 给出 `data-*` 状态和 `--acw-*` CSS 变量，`getButtonProps()` 给出 `aria-pressed`、`aria-disabled` 和读屏文案。你只需要写 HTML 和 CSS——或者让 AI 写。
- **无障碍白送**：读屏摘要、按键状态、长按连续调温和到边界自动停，都来自 core，换十套皮肤也不用重写一遍。

## 两档换皮路径

| | Tier 1 · 轻量换皮 | Tier 2 · 深度无头定制 |
| --- | --- | --- |
| 适合 | 换配色、圆角、阴影、字体 | 换整台机器的造型和按键布局 |
| 依赖 | `@yunlefun-home/air-conditioner-widget` | `@yunlefun-home/air-conditioner-core` |
| 手段 | CSS `--acw-*` 变量 + `::part()` | `createAirConditionerHeadless` + 自己的 DOM |
| 框架 | 任意页面，零 JS 改动 | React / Vue / Svelte / Solid / 原生 |

### Tier 1：只写 CSS 的奶油风

挂件在 Shadow DOM 里渲染，只通过公开的 `::part()` 和 `--acw-*` 换外壳，不依赖内部类名：

```css
air-conditioner-widget {
  --acw-text-color: #3b2f22;
  --acw-led-on: #f59e0b;
  --acw-wind-cold: #a5d8ff;
}

air-conditioner-widget::part(remote) {
  --acw-remote-key: #f6e7cf;
  --acw-remote-icon: #7c4a1e;
  border-radius: 28px;
  background: #fff8ee;
}

air-conditioner-widget::part(lcd) {
  background: #efe3cf;
  color: #4a3420;
}
```

可用的 part：`root`、`unit`、`display`、`wind`、`note`、`dock`、`toggle`、`remote-panel`、`remote`、`lcd`、`energy-label`。

### Tier 2：React + `useSyncExternalStore`

```tsx
import type { CSSProperties } from 'react'
import { createAirConditionerHeadless } from '@yunlefun-home/air-conditioner-core'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

export function CyberAc() {
  const [ac] = useState(() => createAirConditionerHeadless({ locale: 'zh', storage: null }))
  const state = useSyncExternalStore(ac.subscribe, ac.getState, ac.getState)
  const plus = useRef<HTMLButtonElement>(null)
  // 长按连续调温，到 31°C 自动停
  useEffect(() => ac.bindTempButton(plus.current!, 'increase'), [ac])

  const { style, ...root } = ac.getRootProps()
  return (
    <div className="cyber" {...root} style={style as CSSProperties}>
      <output {...ac.getDisplayProps()}>
        {state.temperature}
        °C
      </output>
      <button {...ac.getButtonProps('power')} onClick={() => ac.run('power')}>电源</button>
      <button ref={plus} {...ac.getButtonProps('increase')}>+</button>
    </div>
  )
}
```

### Tier 2：Vue 3

Vue 里把响应式的 `state` 直接喂给纯函数，模板会自动跟着更新：

```vue
<script setup lang="ts">
import type { Directive } from 'vue'
import {
  createAirConditionerHeadless,
  getAcButtonAttrs,
  getAcDisplayAttrs,
  getAcRootAttrs,
} from '@yunlefun-home/air-conditioner-core'
import { onBeforeUnmount, shallowRef } from 'vue'

const ac = createAirConditionerHeadless({ locale: 'zh', storage: null })
const state = shallowRef(ac.getState())
onBeforeUnmount(ac.subscribe(() => {
  state.value = ac.getState()
}))

const cleanups = new WeakMap<HTMLElement, () => void>()
const vTemp: Directive<HTMLElement, 'increase' | 'decrease'> = {
  mounted: (el, { value }) => cleanups.set(el, ac.bindTempButton(el, value)),
  unmounted: el => cleanups.get(el)?.(),
}
</script>

<template>
  <div class="retro" v-bind="getAcRootAttrs(state)">
    <span v-bind="getAcDisplayAttrs(state, 'zh')">{{ state.temperature }}°C</span>
    <button v-bind="getAcButtonAttrs(state, 'power', 'zh', ac.limits)" @click="ac.run('power')">
      电源
    </button>
    <button v-temp="'increase'" v-bind="getAcButtonAttrs(state, 'increase', 'zh', ac.limits)">
      +
    </button>
  </div>
</template>
```

## 官方 Skill：让 AI 编程助手直接上手

仓库自带一份 Agent Skill：[`skills/air-conditioner-skin/SKILL.md`](https://github.com/YunYouJun/air-conditioner/blob/main/skills/air-conditioner-skin/SKILL.md)。里面有两档换皮的完整 API、`AcState` / `AcRemoteCommand` / `data-*` / `--acw-*` / `::part()` 速查表、三套设计配方和避坑清单。

```bash
npx skills add YunYouJun/air-conditioner
```

装好后，直接复制上面展厅里的任意一条 Prompt 交给 AI。也可以自己描述想要的风格，记得提一句「使用 air-conditioner-skin 技能」。

::: tip 换皮避坑
- 不要硬编码 16 / 31，读 `ac.limits`：接入 Home Assistant 等真实设备时，温度范围和步长以设备回报为准。
- 遵循 `prefers-reduced-motion`：关掉扫风摆动、出风流动和滴水动画，只保留颜色和文字上的状态提示。
- 只用 `::part()` 和 `--acw-*` 改挂件，不要伸手进 Shadow DOM 改 `.acw-*` 内部类名。
:::
