---
layout: home

hero:
  name: Cloud AC Workshop
  text: Mount a Pocket AC on Any Page or Desktop
  tagline: No wall drilling, no outdoor condenser, no copper pipes. Built for React, Vue, native floating widgets, and macOS—the only catch is still no actual wind.
  actions:
    - theme: brand
      text: Book an Install
      link: /en/guide/floating-widget
    - theme: alt
      text: Browse Models
      link: /en/guide/vue
    - theme: alt
      text: Visit Showroom
      link: https://ac.yunyoujun.cn/

features:
  - icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2l-5.8 5.8a1.8 1.8 0 0 0 2.5 2.5l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.4 2.4-2.3-.6-.6-2.3z"/></svg>'
    title: Corner Mount · One-Line Install
    details: Standalone Web Component and version-pinned CDN script. Unit stays in the top corner while the remote folds neatly below—zero build step needed for blogs.
  - icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/></svg>'
    title: Shared Core · Identical Feel
    details: State machine, 16–31°C range, swing louvers, mist, and condensation rules live in @yunlefun-home/air-conditioner-core so React, Vue, and Widget stay in sync.
  - icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>'
    title: Native Desktop · CuteAC
    details: Built with SwiftUI and SceneKit for your macOS menu bar and desktop. Switch between 3D wall and tower units while reading live Mac thermal and fan telemetry at ~0% idle CPU.
  - icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>'
    title: Connected Home · Yun Home
    details: Shares core state and CuteACKit with YunLeFun Home for 3D room placement and real Home Assistant climate control.
---

<script setup>
import MasterMemeCard from '../.vitepress/components/MasterMemeCard.vue'
import OutdoorCondenser from '../.vitepress/components/OutdoorCondenser.vue'
import StorePriceBoard from '../.vitepress/components/StorePriceBoard.vue'
</script>

## Model Lineup & Price Tags

Available across standard & wide wall units, corner floating widgets, 3D wall & tower models, Yun Home devices, and AI custom skins:

<StorePriceBoard />

## “Hey, what do you do for a living?”

<MasterMemeCard />

## Cyber Outdoor Condenser

<OutdoorCondenser />

Want to cool down right away? Step into the [Cloud AC Showroom (ac.yunyoujun.cn)](https://ac.yunyoujun.cn/), or furnish a full 3D apartment at [YunLeFun Home (home.yunle.fun)](https://home.yunle.fun).

## Workshop Development

```bash
pnpm install
pnpm build
pnpm docs:dev
```
