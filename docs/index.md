---
layout: home

hero:
  name: 云空调装机店
  text: 给网页、应用与桌面<br>装一台小空调
  tagline: 免打孔、无外机、不走铜管。支持 React、Vue、原生悬浮挂件与 macOS 菜单栏——唯一缺点还是没有风。
  actions:
    - theme: brand
      text: 预约上门装机
      link: /guide/floating-widget
    - theme: alt
      text: 选购机型
      link: /guide/vue
    - theme: alt
      text: 去样板房吹吹
      link: https://ac.yunyoujun.cn/

features:
  - icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2l-5.8 5.8a1.8 1.8 0 0 0 2.5 2.5l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.4 2.4-2.3-.6-.6-2.3z"/></svg>'
    title: 角落悬浮 · 一行装机
    details: 独立 Web Component 与固定版本 CDN 脚本，机身挂上角、遥控器收下角，博客零构建也能直接装。
  - icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/></svg>'
    title: 多端同芯 · 统一手感
    details: 状态机、16–31°C 调温、扫风、冷雾与冷凝水规则集中在 @yunlefun-home/air-conditioner-core，React / Vue / Widget 一致呈现。
  - icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>'
    title: 桌面原生 · CuteAC
    details: SwiftUI + SceneKit 打造的 macOS 菜单栏与桌面 3D 挂件，支持挂机 / 立式柜机切换，可读取 Mac 实时温度与风扇转速，常驻近乎零功耗。
  - icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>'
    title: 云家居联动 · Yun Home
    details: 共用核心状态与 CuteACKit 接入云之彼端的家园，支持 3D 全屋摆放与 Home Assistant 真实空调控制。
---

<script setup>
import MasterMemeCard from './.vitepress/components/MasterMemeCard.vue'
import OutdoorCondenser from './.vitepress/components/OutdoorCondenser.vue'
import StorePriceBoard from './.vitepress/components/StorePriceBoard.vue'
</script>

## 门店机型价目表

全店覆盖标准/长款壁挂机、角落悬浮挂件、3D 挂机与立式柜机、云家居联动设备以及 AI 自由换皮方案：

<StorePriceBoard />

## 师傅，你是做什么工作的？

<MasterMemeCard />

## 赛博室外机（总得找个地方排废热）

<OutdoorCondenser />

想直接进样板房吹一会，可以去 [云空调主站（ac.yunyoujun.cn）](https://ac.yunyoujun.cn/)；想把空调连同风扇、电视一起放进 3D 小家，欢迎光临 [云之彼端的家园（home.yunle.fun）](https://home.yunle.fun)。

## 本地车间开发

```bash
pnpm install
pnpm build
pnpm docs:dev
```
